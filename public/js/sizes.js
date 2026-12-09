// Размерные сетки и подбор размера по меркам (размеры — российские, мерки в сантиметрах).
import { tr } from './core.js';

const INTL = { 44: 'XS', 46: 'S', 48: 'M', 50: 'L', 52: 'XL', 54: 'XXL', 56: '3XL' };
const SIZES = [44, 46, 48, 50, 52, 54, 56];

/** Таблицы для карточки товара. */
export function sizeTable(chart) {
  if (chart === 'tunic') {
    return { head: [tr('Размер (RU)', 'Size (RU)'), 'INT', tr('Обхват груди', 'Chest'), tr('Обхват талии', 'Waist'), tr('Рост', 'Height')], rows: SIZES.map((s) => [s, INTL[s], `${2 * s - 2}–${2 * s + 2}`, `${2 * s - 20}–${2 * s - 6}`, '164–196']) };
  }
  if (chart === 'trousers') {
    return { head: [tr('Размер (RU)', 'Size (RU)'), 'INT', tr('Обхват талии', 'Waist'), tr('Обхват бёдер', 'Hips'), tr('Длина по внутр. шву', 'Inseam')], rows: SIZES.map((s) => [s, INTL[s], `${2 * s - 16}–${2 * s - 8}`, `${2 * s - 4}–${2 * s + 4}`, '76–84']) };
  }
  if (chart === 'head') {
    return { head: [tr('Размер', 'Size'), tr('Обхват головы, см', 'Head circumference, cm')], rows: [55, 56, 57, 58, 59, 60, 61].map((s) => [s, `${s}–${s + 1}`]) };
  }
  return null;
}

const nearest = (v, list) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

/**
 * Подбор размера. Если пропорции выходят за пределы стандартной сетки,
 * возвращаем рекомендацию индивидуального пошива.
 */
export function recommend({ chest, waist, height, hips, head }) {
  const out = { tunic: null, trousers: null, head: null, custom: false, reasons: [] };
  if (chest) {
    const size = nearest(chest / 2, SIZES);
    out.tunic = { size, intl: INTL[size] };
    if (chest < 86 || chest > 114) out.reasons.push(tr('Обхват груди выходит за пределы стандартной сетки (86–114 см).', 'Chest is outside the standard range (86–114 cm).'));
    if (waist && (waist < chest - 20 || waist > chest - 6)) out.reasons.push(tr('Разница между грудью и талией нестандартная — готовая вещь будет сидеть неидеально.', 'The chest-to-waist difference is non-standard — a ready-made coat will not fit perfectly.'));
    if (height && (height < 164 || height > 196)) out.reasons.push(tr('Рост вне диапазона 164–196 см.', 'Height is outside 164–196 cm.'));
  }
  if (hips || waist) {
    const byHips = hips ? hips / 2 : null;
    const byWaist = waist ? (waist + 12) / 2 : null;
    const v = byHips && byWaist ? (byHips + byWaist) / 2 : byHips || byWaist;
    const size = nearest(v, SIZES);
    out.trousers = { size, intl: INTL[size] };
    if (hips && waist && hips - waist > 30) out.reasons.push(tr('Большая разница между талией и бёдрами — рекомендуем пошив панталон по мерке.', 'A large waist-to-hip difference — we recommend tailored trousers.'));
  }
  if (head) {
    out.head = { size: Math.min(61, Math.max(55, Math.round(head))) };
    if (head < 54 || head > 62.5) out.reasons.push(tr('Обхват головы вне стандартных размеров 55–61 — головной убор лучше сделать на заказ.', 'Head size is outside 55–61 — a custom hat is better.'));
  }
  out.custom = out.reasons.length > 0;
  return out;
}

export const MEASURE_FIELDS = [
  ['chest', 'Обхват груди', 'Chest', 'по самым выступающим точкам, лента горизонтально'],
  ['waist', 'Обхват талии', 'Waist', 'по естественной линии талии'],
  ['hips', 'Обхват бёдер', 'Hips', 'по самым выступающим точкам'],
  ['height', 'Рост', 'Height', 'без обуви'],
  ['shoulders', 'Ширина плеч', 'Shoulder width', 'от плечевой точки до плечевой точки по спине'],
  ['sleeve', 'Длина рукава', 'Sleeve length', 'от плеча до запястья по согнутой руке'],
  ['neck', 'Обхват шеи', 'Neck', 'у основания шеи'],
  ['inseam', 'Длина по внутр. шву', 'Inseam', 'от паха до пола'],
  ['head', 'Обхват головы', 'Head', 'по линии лба над бровями'],
];
