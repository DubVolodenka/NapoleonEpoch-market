'use strict';
/**
 * REST API магазина. Все данные берутся из JSON-файлов через server/store.js.
 * Формат ответов — JSON, ошибки: { error: "текст" } с соответствующим HTTP-кодом.
 */
const crypto = require('crypto');
const store = require('./store');
const { search } = require('./search');

// ---------- Настройки магазина (значения по умолчанию, ничего настраивать не нужно) ----------
const CONFIG = {
  currency: '₽',
  bonusRate: 0.05, // 5% бонусами с заказа
  bonusMaxShare: 0.3, // бонусами можно оплатить до 30% заказа
  clubTiers: [
    { minItems: 20, percent: 12 },
    { minItems: 10, percent: 8 },
    { minItems: 5, percent: 5 },
  ],
  delivery: [
    { id: 'pickup', ru: 'Самовывоз (Москва, ул. Пресненский Вал)', en: 'Pickup (Moscow, Presnensky Val st.)', price: 0, freeFrom: 0, days: '1–2' },
    { id: 'cdek', ru: 'СДЭК до пункта выдачи или двери', en: 'CDEK to pickup point or door', price: 450, freeFrom: 20000, days: '2–7' },
    { id: 'post', ru: 'Почта России', en: 'Russian Post', price: 350, freeFrom: 25000, days: '5–14' },
    { id: 'freight', ru: 'Транспортная компания (крупногабарит)', en: 'Freight carrier (oversized)', price: 3500, freeFrom: 0, days: '5–10' },
    { id: 'intl', ru: 'Международная доставка (DHL)', en: 'International shipping (DHL)', price: 3900, freeFrom: 0, days: '7–14' },
  ],
  payment: [
    { id: 'card', ru: 'Банковская карта онлайн', en: 'Bank card online' },
    { id: 'sbp', ru: 'Система быстрых платежей', en: 'Fast Payments System' },
    { id: 'invoice', ru: 'Счёт для юридических лиц и клубов', en: 'Invoice for legal entities and clubs' },
    { id: 'cod', ru: 'При получении (наложенный платёж)', en: 'Cash on delivery' },
  ],
  // Демо: статус заказа продвигается по времени (минуты от создания), чтобы показать цепочку статусов
  demoStatusSteps: [
    ['new', 0],
    ['confirmed', 1],
    ['processing', 3],
    ['shipped', 8],
    ['delivered', 20],
  ],
};

// ---------- Утилиты ----------
class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}
const str = (v, max = 300) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const num = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

function readBody(req, limit = 900 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new HttpError(413, 'Слишком большой запрос'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Некорректный JSON'));
      }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

// ---------- Пользователи и сессии ----------
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') };
}
function checkPassword(user, password) {
  if (!user.hash) return false;
  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'));
}
function publicUser(u) {
  if (!u) return null;
  const { hash, salt, ...rest } = u;
  return rest;
}
function currentUser(req) {
  const sid = parseCookies(req).sid;
  if (!sid) return null;
  const s = store.read('sessions').find((x) => x.token === sid);
  if (!s) return null;
  return store.read('users').find((u) => u.id === s.userId) || null;
}
function startSession(res, user) {
  const token = crypto.randomBytes(24).toString('hex');
  const sessions = store.read('sessions').filter((s) => Date.now() - s.createdAt < 30 * 864e5).slice(-500);
  sessions.push({ token, userId: user.id, createdAt: Date.now() });
  store.write('sessions', sessions);
  res.setHeader('Set-Cookie', `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}`);
}
function newUser(fields) {
  return store.insert('users', {
    name: '', measurements: {}, addresses: [], favorites: [], bonus: 0,
    settings: { orders: true, workshops: true, stock: true, news: false },
    createdAt: new Date().toISOString(), ...fields,
  });
}
const loginAttempts = new Map(); // ip -> [timestamps]
function throttle(req) {
  const ip = req.socket.remoteAddress || 'x';
  const now = Date.now();
  const list = (loginAttempts.get(ip) || []).filter((t) => now - t < 60000);
  if (list.length >= 10) throw new HttpError(429, 'Слишком много попыток. Попробуйте через минуту.');
  list.push(now);
  loginAttempts.set(ip, list);
}

// ---------- Представления данных ----------
function reviewsFor(slug) {
  return store.read('reviews').filter((r) => r.status === 'approved' && r.target === slug);
}
function productsView() {
  const reviews = store.read('reviews').filter((r) => r.status === 'approved');
  return store.read('products').map((p) => {
    const rs = reviews.filter((r) => r.target === p.slug);
    return { ...p, reviewCount: rs.length, rating: rs.length ? Math.round((rs.reduce((s, r) => s + r.rating, 0) / rs.length) * 10) / 10 : null };
  });
}
function workshopsView() {
  return store
    .read('workshops')
    .map((w) => ({ ...w, date: store.rollDate(w.date), free: Math.max(0, w.seats - w.booked) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
function eventsView() {
  return store
    .read('events')
    .map((e) => {
      const shift = store.rollDate(e.date);
      const diff = (new Date(shift) - new Date(e.date)) / 864e5;
      const end = new Date(new Date(e.endDate).getTime() + diff * 864e5).toISOString().slice(0, 10);
      return { ...e, date: shift, endDate: end };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- Расчёт заказа ----------
function quote(input, user) {
  const products = store.read('products');
  const items = Array.isArray(input.items) ? input.items.slice(0, 50) : [];
  if (!items.length) throw new HttpError(400, 'Корзина пуста');
  const lines = [];
  let hasAdult = false;
  let leadDays = 0;
  let oversize = false;
  for (const it of items) {
    const p = products.find((x) => x.slug === it.slug);
    if (!p) throw new HttpError(400, 'Товар не найден: ' + str(it.slug, 60));
    if (p.availability === 'out_of_stock') throw new HttpError(400, `Нет в наличии: ${p.name.ru}`);
    const qty = Math.round(num(it.qty, 1, 30) || 1);
    if (p.availability === 'in_stock' && qty > p.stock) throw new HttpError(400, `В наличии только ${p.stock} шт.: ${p.name.ru}`);
    const size = str(it.size, 12);
    if (p.sizes.length && size && size !== 'custom' && !p.sizes.includes(size)) throw new HttpError(400, 'Недопустимый размер');
    if (size === 'custom' && p.availability === 'in_stock') throw new HttpError(400, 'Пошив по мерке доступен для товаров «под заказ»');
    if (p.sizes.length && !size) throw new HttpError(400, `Выберите размер: ${p.name.ru}`);
    if (p.age18) hasAdult = true;
    if (p.type === 'cannon') oversize = true;
    if (p.availability !== 'in_stock') leadDays = Math.max(leadDays, p.leadDays);
    lines.push({ slug: p.slug, name: p.name, qty, size, color: str(it.color, 30), price: p.price, sum: p.price * qty, availability: p.availability, leadDays: p.leadDays });
  }
  const subtotal = lines.reduce((s, l) => s + l.sum, 0);
  const totalQty = lines.reduce((s, l) => s + l.qty, 0);
  const tier = CONFIG.clubTiers.find((t) => totalQty >= t.minItems);
  const clubDiscount = tier ? Math.round((subtotal * tier.percent) / 100) : 0;

  let promoDiscount = 0;
  let promo = null;
  const code = str(input.promo, 30).toUpperCase();
  if (code) {
    const pr = store.read('promocodes').find((x) => x.code === code);
    if (!pr) throw new HttpError(400, 'Промокод не найден');
    if (subtotal < pr.minTotal) throw new HttpError(400, `Промокод действует для заказов от ${pr.minTotal} ₽`);
    const base = subtotal - clubDiscount;
    promoDiscount = pr.type === 'percent' ? Math.round((base * pr.value) / 100) : Math.min(pr.value, base);
    promo = { code: pr.code, description: pr.description };
  }

  const afterDiscounts = subtotal - clubDiscount - promoDiscount;
  const method = CONFIG.delivery.find((d) => d.id === (input.delivery && input.delivery.method)) || CONFIG.delivery[1];
  let deliveryPrice = method.price;
  if (method.freeFrom && afterDiscounts >= method.freeFrom) deliveryPrice = 0;
  if (oversize && method.id !== 'pickup') deliveryPrice = CONFIG.delivery.find((d) => d.id === 'freight').price;

  let bonusUsed = 0;
  if (user && input.useBonus) bonusUsed = Math.floor(Math.min(user.bonus || 0, afterDiscounts * CONFIG.bonusMaxShare));
  const total = afterDiscounts - bonusUsed + deliveryPrice;
  return {
    lines, subtotal, totalQty, clubDiscount, clubPercent: tier ? tier.percent : 0, promoDiscount, promo, deliveryPrice, bonusUsed, total,
    bonusEarn: user ? Math.floor(total * CONFIG.bonusRate) : 0, hasAdult, leadDays, oversize,
  };
}

function orderStatus(order) {
  // Демо-прогресс статуса по времени, если заказ ещё не завершён
  if (order.status === 'cancelled') return order;
  const mins = (Date.now() - new Date(order.createdAt).getTime()) / 60000;
  let status = order.status;
  const timeline = [];
  for (const [s, at] of CONFIG.demoStatusSteps) {
    if (mins >= at) {
      status = s;
      timeline.push({ status: s, at: new Date(new Date(order.createdAt).getTime() + at * 60000).toISOString() });
    }
  }
  return { ...order, status, timeline };
}
function nextNumber(list, prefix) {
  const y = new Date().getFullYear();
  return `${prefix}-${y}-${String(list.length + 1).padStart(4, '0')}`;
}

// ---------- Маршруты ----------
const routes = [];
const route = (method, pattern, handler) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '/?$'), handler });

route('GET', '/api/health', () => ({ status: 'ok', time: new Date().toISOString() }));
route('GET', '/api/config', () => CONFIG);

route('GET', '/api/products', () => productsView());
route('GET', '/api/products/:slug', ({ params }) => {
  const all = productsView();
  const product = all.find((p) => p.slug === params.slug);
  if (!product) throw new HttpError(404, 'Товар не найден');
  const similar = all
    .filter((p) => p.slug !== product.slug)
    .map((p) => ({ p, s: (p.type === product.type ? 3 : 0) + (p.army === product.army ? 2 : 0) + (p.branch === product.branch ? 1 : 0) + (p.category === product.category ? 1 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 4)
    .map((x) => x.p);
  return { product, similar, reviews: reviewsFor(product.slug) };
});
route('GET', '/api/services', () => store.read('services'));
route('GET', '/api/workshops', () => workshopsView());
route('GET', '/api/workshops/:slug', ({ params }) => {
  const w = workshopsView().find((x) => x.slug === params.slug);
  if (!w) throw new HttpError(404, 'Мастер-класс не найден');
  return { workshop: w, reviews: reviewsFor(w.slug) };
});
route('GET', '/api/articles', () => store.read('articles').map(({ body, ...a }) => a));
route('GET', '/api/articles/:slug', ({ params }) => {
  const a = store.read('articles').find((x) => x.slug === params.slug);
  if (!a) throw new HttpError(404, 'Статья не найдена');
  return a;
});
route('GET', '/api/faq', () => store.read('faq'));
route('GET', '/api/events', () => eventsView());
route('GET', '/api/reviews', ({ query }) => {
  const list = store.read('reviews').filter((r) => r.status === 'approved' && (!query.get('target') || r.target === query.get('target')));
  return list.sort((a, b) => b.date.localeCompare(a.date));
});
route('GET', '/api/search', ({ query }) => search(str(query.get('q'), 80), query.get('lang') === 'en' ? 'en' : 'ru', str(query.get('type'), 20)));

route('POST', '/api/reviews', async ({ body }) => {
  const rating = Math.round(num(body.rating, 1, 5) || 0);
  const text = str(body.text, 1500);
  const name = str(body.name, 60);
  const target = str(body.target, 100);
  if (!rating) throw new HttpError(400, 'Поставьте оценку');
  if (text.length < 10) throw new HttpError(400, 'Отзыв слишком короткий (минимум 10 символов)');
  if (!name) throw new HttpError(400, 'Укажите имя');
  const known = [...store.read('products'), ...store.read('services'), ...store.read('workshops')].find((x) => x.slug === target);
  if (!known) throw new HttpError(400, 'Выберите товар или услугу');
  let photo = null;
  if (body.photo) {
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(body.photo) || body.photo.length > 500000) throw new HttpError(400, 'Фото не подходит (JPEG/PNG/WebP, до 350 КБ)');
    photo = body.photo;
  }
  const targetType = store.read('products').some((x) => x.slug === target) ? 'product' : store.read('services').some((x) => x.slug === target) ? 'service' : 'workshop';
  // Отзыв попадает на модерацию: в публичную выдачу — только со статусом approved
  store.insert('reviews', { target, targetType, name, rating, text, photo, date: new Date().toISOString().slice(0, 10), status: 'pending' });
  return { ok: true };
});

route('POST', '/api/subscribe', ({ body }) => {
  const email = str(body.email, 120).toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Проверьте адрес email');
  if (!store.read('subscribers').some((s) => s.email === email)) store.insert('subscribers', { email, date: new Date().toISOString() });
  return { ok: true };
});

route('POST', '/api/contact', ({ body, user }) => {
  const message = str(body.message, 2000);
  const contact = str(body.contact, 120);
  if (message.length < 3) throw new HttpError(400, 'Напишите сообщение');
  if (contact.length < 3) throw new HttpError(400, 'Укажите, как с вами связаться');
  store.insert('messages', { name: str(body.name, 60), contact, message, topic: str(body.topic, 40), userId: user ? user.id : null, date: new Date().toISOString() });
  return { ok: true };
});

route('POST', '/api/stock-alerts', ({ body }) => {
  const email = str(body.email, 120).toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Проверьте адрес email');
  const ref = str(body.ref, 100);
  const type = body.type === 'waitlist' ? 'waitlist' : 'stock';
  if (!store.read('stock-alerts').some((a) => a.email === email && a.ref === ref && a.type === type)) store.insert('stock-alerts', { email, ref, type, date: new Date().toISOString() });
  return { ok: true };
});

route('POST', '/api/custom-orders', ({ body, user }) => {
  const email = str(body.email, 120).toLowerCase();
  const name = str(body.name, 80);
  if (!name) throw new HttpError(400, 'Укажите имя');
  if (!isEmail(email)) throw new HttpError(400, 'Проверьте адрес email');
  const m = {};
  ['chest', 'waist', 'hips', 'height', 'shoulders', 'sleeve', 'neck', 'inseam', 'head'].forEach((k) => {
    const v = num(body.measurements && body.measurements[k], 10, 260);
    if (v) m[k] = v;
  });
  const list = store.read('custom-orders');
  const rec = store.insert('custom-orders', {
    number: nextNumber(list, 'ИП'), service: str(body.service, 60), name, email, phone: str(body.phone, 30),
    army: str(body.army, 30), year: str(body.year, 10), branch: str(body.branch, 30), item: str(body.item, 120), regiment: str(body.regiment, 120),
    deadline: str(body.deadline, 20), comment: str(body.comment, 1500), measurements: m, userId: user ? user.id : null, status: 'new', date: new Date().toISOString(),
  });
  return { ok: true, number: rec.number };
});

route('POST', '/api/promo/check', ({ body }) => {
  const code = str(body.code, 30).toUpperCase();
  const pr = store.read('promocodes').find((x) => x.code === code);
  if (!pr) throw new HttpError(404, 'Промокод не найден');
  return { code: pr.code, description: pr.description, minTotal: pr.minTotal };
});

route('POST', '/api/quote', ({ body, user }) => quote(body, user));

route('POST', '/api/orders', ({ body, user }) => {
  const q = quote(body, user);
  const contact = body.contact || {};
  const name = str(contact.name, 80);
  const email = str(contact.email, 120).toLowerCase();
  const phone = str(contact.phone, 30);
  if (!name) throw new HttpError(400, 'Укажите имя');
  if (!isEmail(email)) throw new HttpError(400, 'Проверьте адрес email');
  if (phone.replace(/\D/g, '').length < 7) throw new HttpError(400, 'Укажите телефон');
  const dm = (body.delivery && body.delivery.method) || 'cdek';
  const address = str(body.delivery && body.delivery.address, 300);
  if (dm !== 'pickup' && address.length < 5) throw new HttpError(400, 'Укажите адрес доставки');
  if (q.hasAdult && !body.age18) throw new HttpError(400, 'Подтвердите, что вам исполнилось 18 лет — в заказе есть макеты вооружения');
  const payment = CONFIG.payment.find((p) => p.id === body.payment) || CONFIG.payment[0];
  const orders = store.read('orders');
  const order = {
    id: orders.reduce((m, o) => Math.max(m, o.id), 0) + 1,
    number: nextNumber(orders, 'ПС'),
    userId: user ? user.id : null,
    contact: { name, email, phone },
    delivery: { method: dm, address, city: str(body.delivery && body.delivery.city, 80) },
    payment: payment.id, paid: payment.id === 'card' || payment.id === 'sbp', // демо: онлайн-оплата считается успешной
    comment: str(body.comment, 500),
    items: q.lines, subtotal: q.subtotal, clubDiscount: q.clubDiscount, promo: q.promo, promoDiscount: q.promoDiscount,
    bonusUsed: q.bonusUsed, deliveryPrice: q.deliveryPrice, total: q.total, leadDays: q.leadDays,
    status: 'new', createdAt: new Date().toISOString(),
  };
  store.insert('orders', order);
  if (user) {
    store.update('users', (u) => u.id === user.id, (u) => ({ ...u, bonus: Math.max(0, (u.bonus || 0) - q.bonusUsed + q.bonusEarn) }));
  }
  return { ok: true, order: orderStatus(order) };
});

route('GET', '/api/orders/lookup', ({ query }) => {
  const number = str(query.get('number'), 30).toUpperCase();
  const email = str(query.get('email'), 120).toLowerCase();
  const o = store.read('orders').find((x) => x.number.toUpperCase() === number && x.contact.email === email);
  if (!o) throw new HttpError(404, 'Заказ не найден. Проверьте номер и email.');
  return orderStatus(o);
});

route('POST', '/api/workshops/:slug/book', ({ params, body, user }) => {
  const w = workshopsView().find((x) => x.slug === params.slug);
  if (!w) throw new HttpError(404, 'Мастер-класс не найден');
  const seats = Math.round(num(body.seats, 1, 4) || 1);
  const name = str(body.name, 80);
  const email = str(body.email, 120).toLowerCase();
  if (!name) throw new HttpError(400, 'Укажите имя');
  if (!isEmail(email)) throw new HttpError(400, 'Проверьте адрес email');
  if (w.free < seats) throw new HttpError(409, w.free ? `Осталось мест: ${w.free}` : 'Свободных мест нет', { full: w.free === 0 });
  store.update('workshops', (x) => x.slug === w.slug, (x) => ({ ...x, booked: x.booked + seats }));
  const list = store.read('bookings');
  const rec = store.insert('bookings', {
    number: nextNumber(list, 'МК'), workshop: w.slug, workshopTitle: w.title, date: w.date, time: w.time, format: w.format, seats, name, email, phone: str(body.phone, 30),
    total: w.price * seats, payment: str(body.payment, 20) || 'card', paid: true, status: 'confirmed', userId: user ? user.id : null, createdAt: new Date().toISOString(),
  });
  return { ok: true, booking: rec };
});

route('POST', '/api/bookings/:id/cancel', ({ params, user }) => {
  if (!user) throw new HttpError(401, 'Войдите в аккаунт');
  const b = store.read('bookings').find((x) => String(x.id) === params.id && x.userId === user.id);
  if (!b) throw new HttpError(404, 'Запись не найдена');
  if (b.status === 'cancelled') return { ok: true };
  store.update('bookings', (x) => x.id === b.id, { status: 'cancelled' });
  store.update('workshops', (x) => x.slug === b.workshop, (x) => ({ ...x, booked: Math.max(0, x.booked - b.seats) }));
  return { ok: true };
});

// ----- Аккаунт -----
route('GET', '/api/me', ({ user }) => ({ user: publicUser(user) }));
route('POST', '/api/auth/register', ({ req, res, body }) => {
  throttle(req);
  const email = str(body.email, 120).toLowerCase();
  const name = str(body.name, 80);
  const password = String(body.password || '');
  if (!name) throw new HttpError(400, 'Укажите имя');
  if (!isEmail(email)) throw new HttpError(400, 'Проверьте адрес email');
  if (password.length < 6) throw new HttpError(400, 'Пароль — минимум 6 символов');
  if (store.read('users').some((u) => u.email === email)) throw new HttpError(409, 'Этот email уже зарегистрирован. Войдите в аккаунт.');
  const user = newUser({ email, name, ...hashPassword(password) });
  startSession(res, user);
  return { user: publicUser(user) };
});
route('POST', '/api/auth/login', ({ req, res, body }) => {
  throttle(req);
  const email = str(body.email, 120).toLowerCase();
  const user = store.read('users').find((u) => u.email === email);
  if (!user || !checkPassword(user, String(body.password || ''))) throw new HttpError(401, 'Неверный email или пароль');
  startSession(res, user);
  return { user: publicUser(user) };
});
// Вход через соцсети. Без внешних ключей это демонстрационный режим:
// аккаунт создаётся по введённому email и помечается провайдером.
route('POST', '/api/auth/social', ({ req, res, body }) => {
  throttle(req);
  const provider = ['vk', 'google', 'telegram'].includes(body.provider) ? body.provider : null;
  const email = str(body.email, 120).toLowerCase();
  if (!provider) throw new HttpError(400, 'Неизвестный провайдер');
  if (!isEmail(email)) throw new HttpError(400, 'Укажите email для входа через соцсеть');
  let user = store.read('users').find((u) => u.email === email);
  if (!user) user = newUser({ email, name: str(body.name, 80) || email.split('@')[0], provider });
  startSession(res, user);
  return { user: publicUser(user) };
});
route('POST', '/api/auth/logout', ({ req, res }) => {
  const sid = parseCookies(req).sid;
  store.write('sessions', store.read('sessions').filter((s) => s.token !== sid));
  res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  return { ok: true };
});
route('PUT', '/api/me', ({ body, user }) => {
  if (!user) throw new HttpError(401, 'Войдите в аккаунт');
  const patch = {};
  if (body.name !== undefined) patch.name = str(body.name, 80);
  if (body.phone !== undefined) patch.phone = str(body.phone, 30);
  if (body.measurements) {
    const m = {};
    ['chest', 'waist', 'hips', 'height', 'shoulders', 'sleeve', 'neck', 'inseam', 'head'].forEach((k) => {
      const v = num(body.measurements[k], 10, 260);
      if (v) m[k] = v;
    });
    patch.measurements = { ...m, updatedAt: new Date().toISOString() };
  }
  if (Array.isArray(body.addresses)) {
    patch.addresses = body.addresses.slice(0, 10).map((a, i) => ({ id: str(a.id, 20) || 'a' + Date.now() + i, label: str(a.label, 40), city: str(a.city, 60), address: str(a.address, 200), phone: str(a.phone, 30) }));
  }
  if (body.settings) {
    patch.settings = { orders: !!body.settings.orders, workshops: !!body.settings.workshops, stock: !!body.settings.stock, news: !!body.settings.news };
  }
  if (Array.isArray(body.favorites)) {
    const slugs = new Set(store.read('products').map((p) => p.slug));
    patch.favorites = [...new Set(body.favorites.map((s) => str(s, 100)))].filter((s) => slugs.has(s)).slice(0, 100);
  }
  const updated = store.update('users', (u) => u.id === user.id, patch);
  return { user: publicUser(updated) };
});
route('GET', '/api/me/orders', ({ user }) => {
  if (!user) throw new HttpError(401, 'Войдите в аккаунт');
  return store.read('orders').filter((o) => o.userId === user.id || o.contact.email === user.email).map(orderStatus).reverse();
});
route('GET', '/api/me/bookings', ({ user }) => {
  if (!user) throw new HttpError(401, 'Войдите в аккаунт');
  return store.read('bookings').filter((b) => b.userId === user.id || b.email === user.email).reverse();
});

/** Обработать API-запрос. Возвращает true, если путь принадлежит API. */
async function handle(req, res, url) {
  if (!url.pathname.startsWith('/api/')) return false;
  try {
    const match = routes.find((r) => r.method === req.method && r.re.test(url.pathname));
    if (!match) {
      if (routes.some((r) => r.re.test(url.pathname))) throw new HttpError(405, 'Метод не поддерживается');
      throw new HttpError(404, 'Не найдено');
    }
    const params = url.pathname.match(match.re).groups || {};
    const body = req.method === 'GET' ? {} : await readBody(req);
    const result = await match.handler({ req, res, params, body, query: url.searchParams, user: currentUser(req) });
    sendJson(res, 200, result);
  } catch (err) {
    if (err instanceof HttpError) sendJson(res, err.status, { error: err.message, ...(err.extra || {}) });
    else {
      console.error(err);
      sendJson(res, 500, { error: 'Внутренняя ошибка сервера' });
    }
  }
  return true;
}

module.exports = { handle, productsView, workshopsView, eventsView, reviewsFor, CONFIG };
