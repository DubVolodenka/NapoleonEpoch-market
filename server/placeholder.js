'use strict';
/**
 * Генератор SVG-заглушек в стиле гравюры. Каждая заглушка подписана,
 * какое именно фото здесь будет, — позже её заменят настоящие снимки.
 */

const PALETTE = {
  france: ['#22407a', '#122448'],
  russia: ['#46603a', '#223019'],
  britain: ['#8a2433', '#4a1019'],
  prussia: ['#26335a', '#10172f'],
  austria: ['#76736a', '#3d3b35'],
  any: ['#5a4630', '#2b2118'],
  blog: ['#5b1f2c', '#2a0e14'],
  workshop: ['#3a4a2e', '#1b2415'],
  service: ['#22407a', '#10213f'],
};

const VIEWS = {
  ru: ['общий вид', 'вид сзади', 'деталь: фурнитура и швы', 'на реконструкторе'],
  en: ['overall view', 'rear view', 'detail: trim and seams', 'worn by a reenactor'],
};

// Контурные иконки в рамке 100x100
const ICONS = {
  coat: '<path d="M30 20 L42 14 Q50 22 58 14 L70 20 L84 42 L74 48 L70 42 L70 88 L30 88 L30 42 L26 48 L16 42 Z"/><path d="M42 14 L50 44 L58 14"/><path d="M50 44 V88"/><circle cx="44" cy="54" r="1.6"/><circle cx="44" cy="64" r="1.6"/><circle cx="44" cy="74" r="1.6"/><circle cx="56" cy="54" r="1.6"/><circle cx="56" cy="64" r="1.6"/><circle cx="56" cy="74" r="1.6"/>',
  greatcoat: '<path d="M30 16 L42 12 Q50 20 58 12 L70 16 L82 42 L74 48 L70 42 L74 92 L26 92 L30 42 L26 48 L18 42 Z"/><path d="M50 20 V92"/><path d="M30 62 H70"/><circle cx="45" cy="40" r="1.6"/><circle cx="45" cy="52" r="1.6"/><circle cx="55" cy="40" r="1.6"/><circle cx="55" cy="52" r="1.6"/>',
  headwear: '<path d="M32 70 L34 32 L66 32 L68 70 Z"/><path d="M30 32 H70"/><path d="M30 70 H70 L76 77 H24 Z"/><path d="M50 32 Q46 16 54 8 Q62 18 52 32"/><circle cx="50" cy="52" r="7"/><path d="M50 46 V58 M44 52 H56"/>',
  trousers: '<path d="M32 14 H68 L72 90 H54 L50 40 L46 90 H28 Z"/><path d="M32 22 H68"/><circle cx="46" cy="28" r="1.5"/><circle cx="54" cy="28" r="1.5"/>',
  gaiters: '<path d="M26 12 H44 V72 L58 78 V90 H20 V78 L26 72 Z"/><path d="M56 12 H74 V72 L84 78 V90 H62 V78 L56 72 Z" transform="translate(-4 0)"/><path d="M30 24 H40 M30 34 H40 M30 44 H40 M30 54 H40"/>',
  musket: '<path d="M8 82 L92 24" stroke-width="3.2"/><path d="M8 82 L30 68 L34 76 L14 88 Z"/><path d="M52 52 q4 -6 8 -2" /><circle cx="70" cy="38" r="2"/><circle cx="80" cy="31" r="2"/><path d="M60 52 l6 6" />',
  saber: '<path d="M22 84 Q76 66 86 14" stroke-width="3"/><path d="M86 14 L88 22 Q80 62 28 82"/><path d="M12 78 L30 90 M10 88 L24 76"/><path d="M18 82 L12 94"/>',
  pistol: '<path d="M14 40 H70 L74 34 H88 V46 H78 L72 50 H56 L52 70 H38 L40 50 H14 Z"/><circle cx="60" cy="42" r="2"/>',
  cannon: '<circle cx="36" cy="68" r="20"/><circle cx="36" cy="68" r="4"/><path d="M36 48 V88 M16 68 H56 M22 54 L50 82 M50 54 L22 82"/><path d="M30 58 L86 34 L92 46 L38 72 Z"/><path d="M60 46 L66 58"/>',
  pack: '<rect x="22" y="26" width="56" height="50" rx="4"/><path d="M22 42 H78"/><path d="M34 26 V10 M66 26 V10 M34 76 V92 M66 76 V92"/><rect x="42" y="50" width="16" height="12" rx="2"/><circle cx="50" cy="56" r="1.6"/>',
  'cartridge-box': '<rect x="22" y="40" width="56" height="34" rx="3"/><path d="M22 52 H78"/><circle cx="50" cy="62" r="6"/><path d="M18 8 L30 40 M82 8 L70 40"/>',
  belt: '<rect x="8" y="42" width="84" height="16" rx="2"/><rect x="42" y="38" width="16" height="24" rx="2"/><path d="M14 50 H38 M62 50 H86"/>',
  flask: '<path d="M30 26 Q50 14 70 26 L72 76 Q50 88 28 76 Z"/><path d="M29 40 Q50 48 71 40 M28 62 Q50 70 72 62"/><circle cx="50" cy="20" r="4"/><path d="M40 18 Q50 4 60 18"/>',
  tent: '<path d="M10 80 L50 22 L90 80 Z"/><path d="M50 22 V80"/><path d="M50 22 L36 80 M50 22 L64 80"/><path d="M10 80 L2 86 M90 80 L98 86"/>',
  medal: '<path d="M38 8 L50 36 L62 8"/><circle cx="50" cy="60" r="8"/><path d="M50 36 L56 48 L70 50 L60 60 L62 74 L50 68 L38 74 L40 60 L30 50 L44 48 Z"/>',
  tailor: '<path d="M18 82 L82 18" stroke-width="3"/><circle cx="76" cy="24" r="3"/><path d="M20 80 Q40 90 30 60 Q20 40 50 50"/><path d="M14 70 L34 90"/>',
  needle: '<path d="M20 84 L80 16"/><ellipse cx="78" cy="19" rx="2.5" ry="6" transform="rotate(42 78 19)"/><path d="M26 78 Q10 62 36 56 Q62 50 46 30"/>',
  book: '<path d="M12 22 Q32 16 50 26 Q68 16 88 22 V78 Q68 72 50 82 Q32 72 12 78 Z"/><path d="M50 26 V82"/><path d="M20 34 Q34 30 44 36 M20 46 Q34 42 44 48 M56 36 Q66 30 80 34 M56 48 Q66 42 80 46"/>',
};

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Разбить подпись на строки по ~34 символа. */
function wrap(text, max) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

/**
 * @param {{palette:string, icon:string, title:string, view:string, wide:boolean, lang:string}} o
 */
function render(o) {
  const [c1, c2] = PALETTE[o.palette] || PALETTE.any;
  const W = 800;
  const H = o.wide ? 500 : 800;
  const iconSize = o.wide ? 240 : 380;
  const ix = (W - iconSize) / 2;
  const iy = o.wide ? 70 : 120;
  const gold = '#d4b062';
  const lines = wrap(o.title, o.wide ? 46 : 34);
  const photoWord = o.lang === 'en' ? 'PHOTO PLACEHOLDER' : 'ЗДЕСЬ БУДЕТ ФОТО';
  const viewY = H - 52;
  const firstY = viewY - 26 - (lines.length - 1) * 28;
  const labelY = firstY - 34;
  const tspans = lines
    .map((l, i) => `<text x="${W / 2}" y="${firstY + i * 28}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="24" fill="#f6efdc">${esc(l)}</text>`)
    .join('');
  const corner = (x, y, sx, sy) =>
    `<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill="none" stroke="${gold}" stroke-width="2"><path d="M0 40 V0 H40"/><path d="M10 28 V10 H28"/><circle cx="4" cy="4" r="2.5" fill="${gold}"/></g>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(photoWord + ': ' + o.title + ' — ' + o.view)}">
<defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>
<pattern id="p" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 H14" stroke="#ffffff" stroke-opacity=".035" stroke-width="1"/></pattern></defs>
<rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#p)"/>
<rect x="18" y="18" width="${W - 36}" height="${H - 36}" fill="none" stroke="${gold}" stroke-width="2"/>
<rect x="28" y="28" width="${W - 56}" height="${H - 56}" fill="none" stroke="${gold}" stroke-opacity=".5" stroke-width="1"/>
${corner(30, 30, 1, 1)}${corner(W - 30, 30, -1, 1)}${corner(30, H - 30, 1, -1)}${corner(W - 30, H - 30, -1, -1)}
<g transform="translate(${ix} ${iy}) scale(${iconSize / 100})" fill="none" stroke="${gold}" stroke-width="${o.wide ? 1.8 : 1.5}" stroke-linecap="round" stroke-linejoin="round">${ICONS[o.icon] || ICONS.coat}</g>
<text x="${W / 2}" y="${labelY}" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" letter-spacing="4" fill="${gold}">${esc(photoWord)}</text>
${tspans}
<text x="${W / 2}" y="${viewY}" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#f6efdc" fill-opacity=".75">${esc(o.view)}</text>
</svg>`;
}

module.exports = { render, VIEWS };
