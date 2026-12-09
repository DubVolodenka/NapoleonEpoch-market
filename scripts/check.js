'use strict';
/**
 * Проверка проекта перед запуском: валидность JSON-данных, ссылочная целостность
 * (кампании, армии, слаги) и синтаксис всех JS-файлов. Запуск: npm run build
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
let errors = 0;
const fail = (msg) => { errors++; console.error('✗ ' + msg); };

// 1. JSON-файлы данных
const data = {};
for (const f of fs.readdirSync(path.join(root, 'data')).filter((x) => x.endsWith('.json'))) {
  try { data[f.replace('.json', '')] = JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8')); }
  catch (e) { fail(`data/${f}: ${e.message}`); }
}

// 2. Минимальный объём и целостность демо-данных
const min = { products: 12, services: 3, workshops: 4, reviews: 6, faq: 8 };
for (const [k, n] of Object.entries(min)) if ((data[k] || []).length < n) fail(`В data/${k}.json меньше ${n} записей`);
const slugs = new Set();
for (const group of ['products', 'services', 'workshops', 'articles']) {
  for (const x of data[group] || []) {
    if (slugs.has(x.slug)) fail(`Повторяющийся slug: ${x.slug}`);
    slugs.add(x.slug);
  }
}
for (const r of data.reviews || []) if (!slugs.has(r.target)) fail(`Отзыв ${r.id} ссылается на неизвестный объект ${r.target}`);

// 3. Синтаксис JS
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === 'node_modules' || d.name === 'data' ? [] : walk(p);
    return p.endsWith('.js') ? [p] : [];
  });
}
for (const f of [path.join(root, 'server.js'), ...walk(path.join(root, 'server')), ...walk(path.join(root, 'scripts')), ...walk(path.join(root, 'public'))]) {
  try {
    // Файлы фронтенда — ES-модули
    const isModule = f.includes(path.sep + 'public' + path.sep);
    if (isModule) {
      const tmp = path.join(require('os').tmpdir(), 'ps-check-' + path.basename(f) + '.mjs');
      fs.copyFileSync(f, tmp);
      execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' });
    } else execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) { fail(`${path.relative(root, f)}: ${String(e.stderr || e.message).split('\n').slice(0, 4).join(' ')}`); }
}

if (errors) { console.error(`\nНайдено ошибок: ${errors}`); process.exit(1); }
console.log('✓ Данные и код в порядке: проект готов к запуску (npm run dev).');
