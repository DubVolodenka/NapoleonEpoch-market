'use strict';
/**
 * Поиск по сайту: товары, статьи, мастер-классы и услуги.
 * Нормализация (ё→е, регистр), поиск по началу слова (учёт падежей),
 * исправление опечаток по расстоянию Левенштейна и подсказка «Возможно, вы искали…».
 */
const store = require('./store');

// Ключевые слова для армий и типов предметов (RU + EN), чтобы находить по смыслу
const ARMY_WORDS = {
  france: 'франция французский французская французской французы наполеон france french napoleon',
  russia: 'россия русский русская русской российский russia russian',
  britain: 'англия британия британский английский англичане wellington britain british english',
  prussia: 'пруссия прусский прусская пруссаки prussia prussian',
  austria: 'австрия австрийский австрийская austria austrian',
  any: 'универсальный',
};
const TYPE_WORDS = {
  coat: 'мундир китель колет доломан форма coat uniform',
  greatcoat: 'шинель пальто greatcoat',
  headwear: 'кивер шако шапка головной убор headwear hat shako kiver',
  trousers: 'панталоны штаны брюки trousers pants',
  gaiters: 'гетры gaiters',
  musket: 'ружье мушкет макет оружие musket gun replica',
  saber: 'сабля палаш клинок макет sabre sword replica',
  cannon: 'пушка орудие артиллерия макет cannon artillery replica',
  pack: 'ранец рюкзак pack knapsack',
  'cartridge-box': 'патронташ патронная сумка сумка cartridge pouch',
  flask: 'фляга бочонок canteen flask',
  tent: 'палатка шатер tent',
  medal: 'орден знак награда медаль order badge medal',
};
const BRANCH_WORDS = {
  infantry: 'пехота пехотный infantry',
  cavalry: 'кавалерия кавалерийский cavalry',
  artillery: 'артиллерия artillery',
  hussars: 'гусары гусарский hussar',
  guard: 'гвардия гвардейский guard',
};

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9\s-]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function tokens(s) {
  return norm(s).split(' ').filter(Boolean);
}

function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

function buildIndex() {
  const docs = [];
  for (const p of store.read('products')) {
    const text = [p.name.ru, p.name.en, p.summary.ru, p.summary.en, ARMY_WORDS[p.army], TYPE_WORDS[p.type], BRANCH_WORDS[p.branch], (p.materials || []).join(' '), p.category === 'replicas' ? 'макет муляж' : ''].join(' ');
    docs.push({ type: 'product', slug: p.slug, title: p.name, sub: p.summary, price: p.price, text, titleTokens: tokens(p.name.ru + ' ' + p.name.en), url: '/product/' + p.slug, meta: { category: p.category, army: p.army } });
  }
  for (const a of store.read('articles')) {
    const text = [a.title.ru, a.title.en, a.excerpt.ru, a.excerpt.en, a.body.ru.join(' ')].join(' ');
    docs.push({ type: 'article', slug: a.slug, title: a.title, sub: a.excerpt, text, titleTokens: tokens(a.title.ru + ' ' + a.title.en), url: '/blog/' + a.slug, meta: {} });
  }
  for (const w of store.read('workshops')) {
    const text = [w.title.ru, w.title.en, w.summary.ru, w.summary.en, 'мастер-класс мастер класс мастерская workshop class', w.format === 'online' ? 'онлайн online' : 'очно offline', w.teacher.ru].join(' ');
    docs.push({ type: 'workshop', slug: w.slug, title: w.title, sub: w.summary, price: w.price, text, titleTokens: tokens(w.title.ru + ' ' + w.title.en), url: '/workshops/' + w.slug, meta: {} });
  }
  for (const s of store.read('services')) {
    const text = [s.title.ru, s.title.en, s.summary.ru, s.summary.en, 'пошив ремонт реставрация консультация tailoring repair'].join(' ');
    docs.push({ type: 'service', slug: s.slug, title: s.title, sub: s.summary, price: s.priceFrom, text, titleTokens: tokens(s.title.ru + ' ' + s.title.en), url: '/services#' + s.slug, meta: {} });
  }
  const vocab = new Set();
  for (const d of docs) {
    d.tokens = [...new Set(tokens(d.text))];
    d.tokens.forEach((t) => t.length > 3 && vocab.add(t));
  }
  return { docs, vocab: [...vocab] };
}

// Индекс пересобирается, если изменились файлы данных
let idx = null;
let idxKey = '';
function getIndex() {
  const key = ['products', 'articles', 'workshops', 'services'].map((n) => store.read(n).length).join('-') + store.read('products').map((p) => p.price + p.availability).join('');
  if (!idx || key !== idxKey) {
    idx = buildIndex();
    idxKey = key;
  }
  return idx;
}

/** Оценка совпадения одного слова запроса со словом документа (0 — нет совпадения). */
function matchScore(q, t) {
  if (q === t) return 3;
  if (q.length >= 2 && t.startsWith(q)) return 2.4;
  // Общий корень для разных падежей: мундира ~ мундир
  if (q.length >= 4 && t.length >= 4) {
    let i = 0;
    while (i < q.length && i < t.length && q[i] === t[i]) i++;
    if (i >= Math.max(4, Math.min(q.length, t.length) - 2)) return 2;
  }
  if (q.length >= 4) {
    const max = q.length >= 8 ? 2 : 1;
    const d = lev(q, t.slice(0, Math.max(q.length, Math.min(t.length, q.length + 1))), max);
    if (d <= max) return 1.4 - d * 0.2;
    const d2 = lev(q, t, max);
    if (d2 <= max) return 1.3 - d2 * 0.2;
  }
  return 0;
}

function search(query, lang = 'ru', type = '') {
  const qTokens = tokens(query);
  if (!qTokens.length) return { query, items: [], counts: {}, suggestion: null };
  const { docs, vocab } = getIndex();
  const scored = [];
  const unmatched = new Set();
  for (const d of docs) {
    let total = 0;
    let matched = 0;
    for (const q of qTokens) {
      let best = 0;
      for (const t of d.tokens) {
        const s = matchScore(q, t);
        if (s > best) best = s;
        if (best === 3) break;
      }
      if (best > 0) {
        matched++;
        total += best;
        if (d.titleTokens.some((t) => matchScore(q, t) >= 2)) total += 1.5;
      }
    }
    total += d.type === 'product' ? 0.6 : d.type === 'workshop' ? 0.3 : 0;
    if (matched === qTokens.length) scored.push({ d, score: total });
    else if (matched > 0 && qTokens.length > 1) scored.push({ d, score: total * 0.4, partial: true });
  }
  scored.sort((a, b) => b.score - a.score);

  // Подсказка «возможно, вы искали»: ищем ближайшее слово словаря для слов без точных совпадений
  let suggestion = null;
  const corrected = qTokens.map((q) => {
    if (q.length < 4) return q;
    if (vocab.some((v) => v === q || v.startsWith(q))) return q;
    let best = null;
    let bd = 3;
    for (const v of vocab) {
      const d = lev(q, v, 2);
      if (d < bd) {
        bd = d;
        best = v;
      }
    }
    if (best && bd <= (q.length >= 8 ? 2 : 1)) {
      unmatched.add(q);
      return best;
    }
    return q;
  });
  if (unmatched.size) suggestion = corrected.join(' ');

  const counts = {};
  for (const s of scored) counts[s.d.type] = (counts[s.d.type] || 0) + 1;
  const filtered = type ? scored.filter((s) => s.d.type === type) : scored;
  const items = filtered.slice(0, 40).map((s) => ({
    type: s.d.type,
    slug: s.d.slug,
    url: s.d.url,
    title: lang === 'en' ? s.d.title.en : s.d.title.ru,
    subtitle: lang === 'en' ? s.d.sub.en : s.d.sub.ru,
    price: s.d.price || null,
    partial: !!s.partial,
    meta: s.d.meta,
  }));
  return { query, items, counts, total: scored.length, suggestion };
}

module.exports = { search, norm };
