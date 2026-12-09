// Ядро клиента: состояние, перевод, форматирование, работа с API, корзина, избранное, модальные окна.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Экранирование HTML для вставки пользовательских и серверных строк. */
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Локальное хранилище ----------
export const storage = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem('ps.' + key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem('ps.' + key, JSON.stringify(value));
    } catch { /* приватный режим */ }
  },
};

// ---------- Состояние приложения ----------
export const state = {
  lang: storage.get('lang', null) === 'en' ? 'en' : 'ru', // по умолчанию русский, выбор пользователя сохраняется
  theme: document.documentElement.getAttribute('data-theme') || 'light',
  user: null,
  cart: storage.get('cart', []),
  favs: storage.get('favs', []),
  compare: storage.get('compare', []),
  config: null,
};

const listeners = new Set();
export const subscribe = (fn) => listeners.add(fn);
export const notify = () => listeners.forEach((fn) => fn());

// ---------- Перевод ----------
/** tr('по-русски', 'in English') — короткий перевод строки интерфейса. */
export const tr = (ru, en) => (state.lang === 'en' ? en : ru);
/** L({ru, en}) — выбрать значение для текущего языка (строки возвращаются как есть). */
export const L = (o) => (o == null ? '' : typeof o === 'string' ? o : o[state.lang] ?? o.ru ?? '');
const locale = () => (state.lang === 'en' ? 'en-GB' : 'ru-RU');
export const money = (n) => new Intl.NumberFormat(state.lang === 'en' ? 'en-US' : 'ru-RU').format(Math.round(n)) + '\u00a0₽';
export const fmtDate = (iso, opts = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString(locale(), opts);
export const plural = (n, one, few, many) => {
  if (state.lang === 'en') return n === 1 ? one : many;
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};

// ---------- Справочники ----------
export const LABELS = {
  army: {
    france: { ru: 'Франция', en: 'France' }, russia: { ru: 'Россия', en: 'Russia' }, britain: { ru: 'Англия', en: 'Britain' },
    prussia: { ru: 'Пруссия', en: 'Prussia' }, austria: { ru: 'Австрия', en: 'Austria' }, any: { ru: 'Универсально', en: 'Universal' },
  },
  branch: {
    infantry: { ru: 'Пехота', en: 'Infantry' }, cavalry: { ru: 'Кавалерия', en: 'Cavalry' }, artillery: { ru: 'Артиллерия', en: 'Artillery' },
    hussars: { ru: 'Гусары', en: 'Hussars' }, guard: { ru: 'Гвардия', en: 'Guard' },
  },
  category: {
    clothing: { ru: 'Одежда и форма', en: 'Clothing and uniforms' }, replicas: { ru: 'Макеты вооружения', en: 'Replica arms' },
    gear: { ru: 'Снаряжение и аксессуары', en: 'Gear and accessories' },
  },
  type: {
    coat: { ru: 'Мундир', en: 'Coat' }, greatcoat: { ru: 'Шинель', en: 'Greatcoat' }, headwear: { ru: 'Головной убор', en: 'Headwear' },
    trousers: { ru: 'Панталоны', en: 'Trousers' }, gaiters: { ru: 'Гетры', en: 'Gaiters' }, musket: { ru: 'Ружьё (макет)', en: 'Musket (dummy)' },
    saber: { ru: 'Сабля (макет)', en: 'Sabre (dummy)' }, cannon: { ru: 'Орудие (макет)', en: 'Gun (dummy)' }, pack: { ru: 'Ранец', en: 'Pack' },
    'cartridge-box': { ru: 'Патронная сумка', en: 'Cartridge box' }, flask: { ru: 'Фляга', en: 'Canteen' }, tent: { ru: 'Палатка', en: 'Tent' }, medal: { ru: 'Орден / знак', en: 'Order / badge' },
  },
  material: {
    wool: { ru: 'Шерсть, сукно', en: 'Wool cloth' }, linen: { ru: 'Лён', en: 'Linen' }, brass: { ru: 'Латунь', en: 'Brass' }, felt: { ru: 'Фетр', en: 'Felt' },
    leather: { ru: 'Кожа', en: 'Leather' }, steel: { ru: 'Сталь', en: 'Steel' }, wood: { ru: 'Дерево', en: 'Wood' }, silk: { ru: 'Шёлк', en: 'Silk' }, enamel: { ru: 'Эмаль', en: 'Enamel' },
  },
  auth: {
    strict: { ru: 'Строго по источникам', en: 'Strictly by sources' }, museum: { ru: 'Музейный уровень', en: 'Museum level' }, beginner: { ru: 'Для начинающих', en: 'For beginners' },
  },
  avail: {
    in_stock: { ru: 'В наличии', en: 'In stock' }, made_to_order: { ru: 'Под заказ', en: 'Made to order' }, preorder: { ru: 'Предзаказ', en: 'Preorder' }, out_of_stock: { ru: 'Нет в наличии', en: 'Out of stock' },
  },
  campaign: {
    1805: { ru: '1805 — Аустерлиц', en: '1805 — Austerlitz' }, 1807: { ru: '1807 — Фридланд', en: '1807 — Friedland' }, 1809: { ru: '1809 — Ваграм', en: '1809 — Wagram' },
    1812: { ru: '1812 — Бородино', en: '1812 — Borodino' }, 1813: { ru: '1813 — Лейпциг', en: '1813 — Leipzig' }, 1814: { ru: '1814 — Кампания во Франции', en: '1814 — Campaign in France' }, 1815: { ru: '1815 — Ватерлоо', en: '1815 — Waterloo' },
  },
  level: { beginner: { ru: 'Для начинающих', en: 'Beginner' }, intermediate: { ru: 'Средний', en: 'Intermediate' }, advanced: { ru: 'Продвинутый', en: 'Advanced' } },
  format: { offline: { ru: 'Очно', en: 'In person' }, online: { ru: 'Онлайн', en: 'Online' } },
  status: {
    new: { ru: 'Новый', en: 'New' }, confirmed: { ru: 'Подтверждён', en: 'Confirmed' }, processing: { ru: 'В работе', en: 'In progress' },
    shipped: { ru: 'Отправлен', en: 'Shipped' }, delivered: { ru: 'Доставлен', en: 'Delivered' }, cancelled: { ru: 'Отменён', en: 'Cancelled' },
  },
  blog: { guide: { ru: 'Гайд', en: 'Guide' }, history: { ru: 'История формы', en: 'Uniform history' }, sources: { ru: 'Разбор источников', en: 'Source review' } },
};
export const lbl = (group, key) => L(LABELS[group] && LABELS[group][key]) || String(key);

// ---------- Иконки (контурные, 24×24) ----------
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.600-9 9-9 9z"/>',
  compare: '<path d="M7 4v16M17 4v16M3 8l4-4 4 4M13 16l4 4 4-4"/>',
  cart: '<path d="M3 4h2l2.4 11h10.200L20 8H6.200"/><circle cx="9" cy="19.500" r="1.400"/><circle cx="17" cy="19.500" r="1.400"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-7 8-7s8 3 8 7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/>',
  moon: '<path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  star: '<path d="M12 3l2.800 5.800 6.200.9-4.500 4.400 1.100 6.200L12 17.300 6.400 20.300l1.100-6.200L3 9.700l6.200-.9z"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
  grid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  pin: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
  scroll: '<path d="M6 4h12v13a3 3 0 0 0 3 3H9a3 3 0 0 1-3-3z"/><path d="M6 4a2 2 0 0 0-2 2v2h2M10 9h6M10 13h6"/>',
  needle: '<path d="M5 19L19 5"/><ellipse cx="17.800" cy="6.200" rx=".8" ry="2" transform="rotate(45 17.800 6.200)"/><path d="M7 17c-3-2-2-4 1-4s3-3 1-5"/>',
  truck: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/>',
  crown: '<path d="M3 8l4.500 4L12 5l4.500 7L21 8l-2 11H5z"/>',
  gift: '<rect x="3" y="9" width="18" height="11"/><path d="M3 13h18M12 9v11M12 9S10 4 7.500 5 8 9 12 9s6-3 4.500-4S12 9 12 9z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 7l9 6 9-6"/>',
  phone: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  ruler: '<rect x="2" y="8" width="20" height="8" rx="1"/><path d="M6 8v4M10 8v3M14 8v4M18 8v3"/>',
  star5: '<path d="M12 2l2.500 7.500H22l-6 4.500 2.300 7.500L12 17l-6.300 4.500L8 14 2 9.500h7.500z"/>',
};
export function icon(name, size = 20, extra = '', fill = 'none', cls = '') {
  return `<svg class="ico ico-${name} ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" ${extra}>${ICONS[name] || ''}</svg>`;
}

/** Ампирный орнаментальный разделитель. */
export const ornament = () => `<div class="ornament" aria-hidden="true">${icon('star5', 22)}</div>`;

// ---------- Изображения-заглушки ----------
export function img(kind, slug, n = 1, alt = '', { eager = false } = {}) {
  const wide = kind !== 'product';
  const [w, h] = wide ? [800, 500] : [800, 800];
  return `<img src="/img/${kind}/${encodeURIComponent(slug)}/${n}.svg?l=${state.lang}" alt="${esc(alt)}" width="${w}" height="${h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

// ---------- API ----------
export async function api(url, { method = 'GET', body } = {}) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  let data = {};
  try {
    data = await res.json();
  } catch { /* пустой ответ */ }
  if (!res.ok) {
    const err = new Error(data.error || tr('Не удалось выполнить запрос', 'Request failed'));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// Кэш справочных данных на короткое время
const cache = new Map();
export function cached(key, loader, ttl = 20000) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.p;
  const p = loader().catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { t: Date.now(), p });
  return p;
}
export const clearCache = () => cache.clear();
export const getProducts = () => cached('products', () => api('/api/products'));
export const getConfig = () => cached('config', () => api('/api/config'), 3600000);

// ---------- Корзина ----------
export const cartKey = (i) => [i.slug, i.size || '', i.color || ''].join('|');
function saveCart() {
  storage.set('cart', state.cart);
  notify();
}
export function addToCart(item) {
  const key = cartKey(item);
  const found = state.cart.find((i) => cartKey(i) === key);
  if (found) found.qty = Math.min(30, found.qty + (item.qty || 1));
  else state.cart.push({ slug: item.slug, qty: item.qty || 1, size: item.size || '', color: item.color || '' });
  saveCart();
}
export function setCartQty(key, qty) {
  const it = state.cart.find((i) => cartKey(i) === key);
  if (!it) return;
  it.qty = Math.max(1, Math.min(30, qty));
  saveCart();
}
export function removeFromCart(key) {
  state.cart = state.cart.filter((i) => cartKey(i) !== key);
  saveCart();
}
export function clearCart() {
  state.cart = [];
  saveCart();
}
export const cartCount = () => state.cart.reduce((s, i) => s + i.qty, 0);

// ---------- Избранное и сравнение ----------
export async function toggleFav(slug) {
  const on = !state.favs.includes(slug);
  state.favs = on ? [...state.favs, slug] : state.favs.filter((s) => s !== slug);
  storage.set('favs', state.favs);
  notify();
  if (state.user) {
    try {
      await api('/api/me', { method: 'PUT', body: { favorites: state.favs } });
    } catch { /* локальный список сохранён */ }
  }
  return on;
}
export function toggleCompare(slug) {
  if (state.compare.includes(slug)) state.compare = state.compare.filter((s) => s !== slug);
  else {
    if (state.compare.length >= 4) {
      toast(tr('Можно сравнить не более 4 товаров', 'You can compare up to 4 products'), 'error');
      return false;
    }
    state.compare = [...state.compare, slug];
  }
  storage.set('compare', state.compare);
  notify();
  return state.compare.includes(slug);
}

// ---------- Уведомления и модальные окна ----------
export function toast(message, type = 'info') {
  const box = $('#toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'error' ? ' error' : '');
  el.textContent = message;
  box.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

let lastFocus = null;
export function closeModal() {
  const m = $('.modal-back');
  if (m) m.remove();
  document.removeEventListener('keydown', trapKeys, true);
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
function trapKeys(e) {
  const modal = $('.modal');
  if (!modal) return;
  if (e.key === 'Escape') return closeModal();
  if (e.key !== 'Tab') return;
  const f = $$('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])', modal).filter((x) => x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
/** Открыть модальное окно с доступной разметкой (role=dialog, фокус внутри, Esc). */
export function openModal(title, html) {
  closeModal();
  lastFocus = document.activeElement;
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button class="close" data-action="close-modal" aria-label="${tr('Закрыть', 'Close')}">${icon('close')}</button><h2 id="modal-title">${esc(title)}</h2>${html}</div>`;
  back.addEventListener('mousedown', (e) => { if (e.target === back) closeModal(); });
  document.body.appendChild(back);
  document.addEventListener('keydown', trapKeys, true);
  const first = $('input,select,textarea,button:not(.close)', back.firstElementChild);
  (first || $('.close', back)).focus();
  return back.firstElementChild;
}

// ---------- Подтверждение возраста (макеты вооружения) ----------
export const age18Confirmed = () => storage.get('age18', false);
export function askAge18() {
  return new Promise((resolve) => {
    if (age18Confirmed()) return resolve(true);
    const m = openModal(tr('Подтвердите возраст', 'Confirm your age'), `
      <p>${tr('Макеты вооружения продаются только лицам, достигшим 18 лет. Это нерабочие массогабаритные копии, не являющиеся оружием.', 'Replica arms are sold only to persons aged 18 or over. They are non-functional mass-and-dimension copies and are not weapons.')}</p>
      <div class="row"><button class="btn" data-age="yes">${tr('Мне исполнилось 18 лет', 'I am 18 or older')}</button><button class="btn btn-ghost" data-age="no">${tr('Мне нет 18 лет', 'I am under 18')}</button></div>
      <p class="small muted" style="margin-top:1rem"><a href="/legal">${tr('Правовая информация о макетах', 'Legal information on replicas')}</a></p>`);
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-age]');
      if (!b) return;
      const ok = b.dataset.age === 'yes';
      if (ok) storage.set('age18', true);
      closeModal();
      resolve(ok);
    });
  });
}

/** Аккуратный дебаунс для живого поиска. */
export const debounce = (fn, ms = 180) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};

/** Навигация без перезагрузки; реальная реализация подставляется роутером (app.js). */
export const router = { go: (url) => { location.href = url; }, refresh: () => location.reload() };
