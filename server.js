'use strict';
/**
 * Сервер магазина «По стопам истории».
 * Только встроенные модули Node.js: http, fs, path, zlib. Данные — в папке data/.
 * Запуск: npm run dev  →  http://localhost:3000
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const store = require('./server/store');
const api = require('./server/api');
const seo = require('./server/seo');
const placeholder = require('./server/placeholder');

const PORT = Number(process.env.PORT) || 3000; // значение по умолчанию — 3000, настройка не требуется
const PUBLIC = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};
const COMPRESSIBLE = /^(text\/|application\/(json|javascript)|image\/svg)/;

function send(req, res, status, type, body, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  const h = { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', ...headers };
  if (COMPRESSIBLE.test(type) && buf.length > 800 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    h['Content-Encoding'] = 'gzip';
    h['Vary'] = 'Accept-Encoding';
    const z = zlib.gzipSync(buf);
    h['Content-Length'] = z.length;
    res.writeHead(status, h);
    return res.end(req.method === 'HEAD' ? undefined : z);
  }
  h['Content-Length'] = buf.length;
  res.writeHead(status, h);
  res.end(req.method === 'HEAD' ? undefined : buf);
}

function cookieLang(req) {
  const m = /(?:^|;\s*)lang=(ru|en)/.exec(req.headers.cookie || '');
  return m ? m[1] : 'ru';
}
function originOf(req) {
  return 'http://' + (req.headers.host || 'localhost:' + PORT);
}

/** Генерация SVG-заглушек: /img/{product|workshop|article|service}/{slug}/{n}.svg и /img/og/default.svg */
function serveImage(req, res, url) {
  const m = url.pathname.match(/^\/img\/(product|workshop|article|service|og)\/([^/]+?)(?:\/(\d+))?\.svg$/);
  if (!m) return false;
  const lang = url.searchParams.get('l') === 'en' ? 'en' : 'ru';
  const [, kind, slug, n] = m;
  let opts = null;
  if (kind === 'product') {
    const p = store.read('products').find((x) => x.slug === slug);
    if (p) opts = { palette: p.army, icon: p.type, title: p.name[lang], view: placeholder.VIEWS[lang][(Number(n || 1) - 1) % 4], wide: false };
  } else if (kind === 'workshop') {
    const w = store.read('workshops').find((x) => x.slug === slug);
    if (w) opts = { palette: 'workshop', icon: w.format === 'online' ? 'book' : 'needle', title: w.title[lang], view: lang === 'en' ? 'workshop cover' : 'обложка мастер-класса', wide: true };
  } else if (kind === 'article') {
    const a = store.read('articles').find((x) => x.slug === slug);
    if (a) opts = { palette: 'blog', icon: 'book', title: a.title[lang], view: lang === 'en' ? 'article illustration' : 'иллюстрация к статье', wide: true };
  } else if (kind === 'service') {
    const s = store.read('services').find((x) => x.slug === slug);
    if (s) opts = { palette: 'service', icon: s.icon, title: s.title[lang], view: lang === 'en' ? 'service photo' : 'фото услуги', wide: true };
  } else {
    opts = { palette: 'france', icon: 'coat', title: seo.SITE[lang], view: lang === 'en' ? 'Napoleonic reenactment shop' : 'Магазин для реконструкторов', wide: true };
  }
  if (!opts) {
    send(req, res, 404, 'text/plain; charset=utf-8', 'Not found');
    return true;
  }
  send(req, res, 200, MIME['.svg'], placeholder.render({ ...opts, lang }), { 'Cache-Control': 'public, max-age=86400' });
  return true;
}

function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) return false;
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  const ext = path.extname(file).toLowerCase();
  const etag = `"${stat.size}-${Math.round(stat.mtimeMs)}"`;
  const cache = ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=86400';
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { ETag: etag, 'Cache-Control': cache });
    res.end();
    return true;
  }
  send(req, res, 200, MIME[ext] || 'application/octet-stream', fs.readFileSync(file), { ETag: etag, 'Cache-Control': cache });
  return true;
}

function servePage(req, res, url) {
  const lang = cookieLang(req);
  const origin = originOf(req);
  const template = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
  const meta = seo.pageMeta(url.pathname, lang, origin);
  send(req, res, meta.status, MIME['.html'], seo.render(template, meta, lang, origin), { 'Cache-Control': 'no-cache' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (await api.handle(req, res, url)) return;
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(req, res, 405, 'text/plain; charset=utf-8', 'Method not allowed');
    if (url.pathname.startsWith('/img/') && serveImage(req, res, url)) return;
    if (url.pathname === '/robots.txt') {
      return send(req, res, 200, MIME['.txt'], `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /account\nSitemap: ${originOf(req)}/sitemap.xml\n`);
    }
    if (url.pathname === '/sitemap.xml') return send(req, res, 200, 'application/xml; charset=utf-8', seo.sitemap(originOf(req)));
    if (url.pathname !== '/' && url.pathname !== '/index.html' && serveStatic(req, res, url.pathname)) return;
    if (path.extname(url.pathname) && url.pathname !== '/') return send(req, res, 404, 'text/plain; charset=utf-8', 'Not found');
    servePage(req, res, url);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(req, res, 500, 'text/plain; charset=utf-8', 'Internal server error');
  }
});

server.listen(PORT, () => {
  console.log(`«По стопам истории» запущен: http://localhost:${PORT}`);
});
