// Переиспользуемые компоненты интерфейса и реестры обработчиков действий.
import { $, $$, esc, tr, L, money, fmtDate, icon, ornament, img, lbl, state, api, cached, toast, openModal, closeModal } from './core.js';

/** Реестры делегированных обработчиков: data-action="..." и data-form="..." */
export const actions = {};
export const forms = {};

export const stars = (rating, label = true) => {
  const r = Math.round(rating || 0);
  return `<span class="stars" ${label ? `role="img" aria-label="${tr('Оценка', 'Rating')} ${rating} / 5"` : 'aria-hidden="true"'}>${[1, 2, 3, 4, 5].map((i) => icon('star', 16, '', i <= r ? 'currentColor' : 'none', i <= r ? '' : 'off')).join('')}</span>`;
};

export const authTag = (a) => `<span class="tag tag-${a}" title="${tr('Метка аутентичности', 'Authenticity label')}">${esc(lbl('auth', a))}</span>`;

export function availInfo(p) {
  switch (p.availability) {
    case 'in_stock': return { cls: 'ok', text: `${lbl('avail', 'in_stock')}${p.stock <= 5 ? ` · ${tr('осталось', 'left')} ${p.stock}` : ''}` };
    case 'made_to_order': return { cls: 'warn', text: `${lbl('avail', 'made_to_order')} · ${tr('пошив', 'sewing')} ${p.leadDays} ${tr('дн.', 'days')}` };
    case 'preorder': return { cls: 'warn', text: `${lbl('avail', 'preorder')} · ${tr('отправка через', 'ships in')} ${p.leadDays} ${tr('дн.', 'days')}` };
    default: return { cls: 'bad', text: lbl('avail', 'out_of_stock') };
  }
}

export function breadcrumbs(items) {
  return `<nav class="breadcrumbs container" aria-label="${tr('Хлебные крошки', 'Breadcrumbs')}"><ol>${[[tr('Главная', 'Home'), '/'], ...items]
    .map(([t, h], i, a) => `<li>${i < a.length - 1 && h ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`}</li>`)
    .join('')}</ol></nav>`;
}

export const sectionHead = (title, sub = '', left = false) =>
  `<div class="section-head${left ? ' left' : ''}"><h2>${esc(title)}</h2>${ornament()}${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;

export function pageHead(title, sub = '') {
  return `<header class="page-head container"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</header>`;
}

/** Карточка товара (сетка или список). */
export function productCard(p) {
  const av = availInfo(p);
  const fav = state.favs.includes(p.slug);
  const cmp = state.compare.includes(p.slug);
  const name = L(p.name);
  const canBuy = p.availability !== 'out_of_stock';
  return `<article class="product-card" data-slug="${p.slug}">
    <a class="media" href="/product/${p.slug}" tabindex="-1" aria-hidden="true">${img('product', p.slug, 1, '')}
      <span class="flags">${authTag(p.authenticity)}${p.age18 ? `<span class="tag tag-age">18+</span>` : ''}${p.oldPrice ? `<span class="tag tag-ok">${tr('Скидка', 'Sale')}</span>` : ''}</span></a>
    <div class="quick">
      <button type="button" data-action="fav" data-slug="${p.slug}" aria-pressed="${fav}" aria-label="${fav ? tr('Убрать из избранного', 'Remove from favourites') : tr('В избранное', 'Add to favourites')}: ${esc(name)}">${icon('heart', 18)}</button>
      <button type="button" data-action="compare" data-slug="${p.slug}" aria-pressed="${cmp}" aria-label="${tr('Сравнить', 'Compare')}: ${esc(name)}">${icon('compare', 18)}</button>
    </div>
    <div class="info">
      <div class="meta">${esc(lbl('army', p.army))} · ${esc(lbl('branch', p.branch))}</div>
      <h3><a href="/product/${p.slug}">${esc(name)}</a></h3>
      <p class="summary">${esc(L(p.summary))}</p>
      ${p.rating ? `<div>${stars(p.rating)} <span class="small muted">${p.rating} (${p.reviewCount})</span></div>` : ''}
      <div class="avail ${av.cls}">${esc(av.text)}</div>
      <div class="price">${money(p.price)}${p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : ''}</div>
    </div>
    <div class="actions">${canBuy ? `<a class="btn btn-sm btn-block ${p.availability === 'in_stock' ? '' : 'btn-ghost'}" href="/product/${p.slug}">${p.availability === 'in_stock' ? tr('Подробнее и купить', 'Details & buy') : p.availability === 'preorder' ? tr('Предзаказ', 'Preorder') : tr('Заказать', 'Order')}</a>` : `<button type="button" class="btn btn-sm btn-block btn-ghost" data-action="notify" data-slug="${p.slug}">${tr('Сообщить о поступлении', 'Notify me')}</button>`}</div>
  </article>`;
}

export function workshopCard(w) {
  const d = new Date(w.date + 'T00:00:00');
  const pct = Math.round(((w.seats - w.free) / w.seats) * 100);
  return `<article class="card">
    <a class="media" href="/workshops/${w.slug}" tabindex="-1" aria-hidden="true">${img('workshop', w.slug, 1, '')}</a>
    <div class="body">
      <div class="row" style="gap:.8rem;align-items:center">
        <div class="date-chip" aria-hidden="true"><b>${d.getDate()}</b><span>${d.toLocaleDateString(state.lang === 'en' ? 'en-GB' : 'ru-RU', { month: 'short' })}</span></div>
        <div><div class="tags"><span class="tag tag-muted">${esc(lbl('format', w.format))}</span><span class="tag tag-museum">${esc(lbl('level', w.level))}</span></div>
        <div class="small muted" style="margin-top:.3rem">${fmtDate(w.date)} · ${w.time}</div></div>
      </div>
      <h3><a href="/workshops/${w.slug}">${esc(L(w.title))}</a></h3>
      <p class="muted small">${esc(L(w.summary))}</p>
      <div class="progress ${w.free <= 3 ? 'low' : ''}" aria-hidden="true"><i style="width:${pct}%"></i></div>
      <div class="foot"><span class="seats ${w.free === 0 ? 'avail bad' : w.free <= 3 ? 'avail warn' : ''}">${w.free === 0 ? tr('Мест нет — лист ожидания', 'Sold out — waitlist') : `${tr('Свободно мест', 'Seats left')}: ${w.free}`}</span><strong>${money(w.price)}</strong></div>
    </div></article>`;
}

export function articleCard(a) {
  return `<article class="card">
    <a class="media" href="/blog/${a.slug}" tabindex="-1" aria-hidden="true">${img('article', a.slug, 1, '')}</a>
    <div class="body"><div class="tags"><span class="tag tag-museum">${esc(lbl('blog', a.category))}</span></div>
      <h3><a href="/blog/${a.slug}">${esc(L(a.title))}</a></h3>
      <p class="muted small">${esc(L(a.excerpt))}</p>
      <div class="foot small muted"><span>${fmtDate(a.date)}</span><span>${a.readMinutes} ${tr('мин чтения', 'min read')}</span></div></div></article>`;
}

// ---------- FAQ ----------
export function faqBlock(items, idPrefix = 'faq') {
  return `<div class="accordion">${items
    .map((f, i) => `<div class="acc-item"><h3><button class="acc-btn" type="button" id="${idPrefix}-b${i}" aria-expanded="false" aria-controls="${idPrefix}-p${i}" data-action="acc">${esc(L(f.q))}${icon('chevron', 20)}</button></h3>
      <div class="acc-panel" id="${idPrefix}-p${i}" role="region" aria-labelledby="${idPrefix}-b${i}" hidden><p>${esc(L(f.a))}</p></div></div>`)
    .join('')}</div>`;
}
actions.acc = (el) => {
  const open = el.getAttribute('aria-expanded') === 'true';
  el.setAttribute('aria-expanded', String(!open));
  const panel = document.getElementById(el.getAttribute('aria-controls'));
  if (panel) panel.hidden = open;
};

// ---------- Отзывы ----------
export const reviewText = (r) => L(r.text);
export function reviewCard(r, names = {}) {
  return `<article class="review engraved">
    <header><span class="who">${esc(r.name)}</span>${stars(r.rating)}</header>
    ${names[r.target] ? `<div class="target"><a href="${esc(names[r.target].url)}">${esc(names[r.target].name)}</a> · ${fmtDate(r.date)}</div>` : `<div class="target">${fmtDate(r.date)}</div>`}
    <blockquote>${esc(reviewText(r))}</blockquote>
    ${r.photo ? `<img class="photo" loading="lazy" decoding="async" width="160" height="100" src="${r.photo === true ? `/img/${(names[r.target] || {}).kind || 'product'}/${r.target}/${(names[r.target] || {}).kind === 'product' ? 4 : 1}.svg?l=${state.lang}` : r.photo}" alt="${tr('Фото из отзыва', 'Review photo')}">` : ''}
  </article>`;
}

/** Названия товаров/услуг/мастер-классов для фильтра и формы отзыва. */
export const reviewTargets = () =>
  cached('review-targets', async () => {
    const [p, s, w] = await Promise.all([api('/api/products'), api('/api/services'), api('/api/workshops')]);
    const map = {};
    p.forEach((x) => (map[x.slug] = { name: x.name, url: '/product/' + x.slug, kind: 'product', group: 'product' }));
    s.forEach((x) => (map[x.slug] = { name: x.title, url: '/services#' + x.slug, kind: 'service', group: 'service' }));
    w.forEach((x) => (map[x.slug] = { name: x.title, url: '/workshops/' + x.slug, kind: 'workshop', group: 'workshop' }));
    return map;
  });

const localize = (map) => Object.fromEntries(Object.entries(map).map(([k, v]) => [k, { ...v, name: L(v.name) }]));

/** Блок отзывов: список с фильтром + форма добавления (модерация). */
export async function reviewsSection({ target = '', filterable = true, formTarget = '' } = {}) {
  const [reviews, map] = await Promise.all([api('/api/reviews' + (target ? '?target=' + encodeURIComponent(target) : '')), reviewTargets()]);
  const names = localize(map);
  const used = [...new Set(reviews.map((r) => r.target))];
  const avg = reviews.length ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10 : 0;
  const options = Object.entries(names);
  const groups = { product: tr('Товары', 'Products'), service: tr('Услуги', 'Services'), workshop: tr('Мастер-классы', 'Workshops') };
  const optHtml = (list) => ['product', 'service', 'workshop'].map((g) => `<optgroup label="${groups[g]}">${list.filter(([, v]) => v.group === g).map(([k, v]) => `<option value="${k}" ${k === formTarget ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</optgroup>`).join('');
  return `<div data-reviews data-target="${esc(target)}">
    <div class="row between" style="margin-bottom:1rem">
      ${reviews.length ? `<div class="rating-summary"><strong>${avg}</strong><div>${stars(avg)}<div class="small muted">${reviews.length} ${tr('отзывов', 'reviews')}</div></div></div>` : `<p class="muted">${tr('Пока нет отзывов. Будьте первым!', 'No reviews yet. Be the first!')}</p>`}
      <div class="row">
        ${filterable && reviews.length ? `<div><label for="rf" class="sr-only">${tr('Фильтр отзывов', 'Filter reviews')}</label><select id="rf" data-action="review-filter" style="min-width:220px"><option value="">${tr('Все товары и услуги', 'All products and services')}</option>${used.map((k) => `<option value="${k}">${esc((names[k] || {}).name || k)}</option>`).join('')}</select></div>` : ''}
        <button class="btn btn-ghost" type="button" data-action="review-form" data-target="${esc(formTarget || target)}">${tr('Оставить отзыв', 'Write a review')}</button>
      </div>
    </div>
    <div class="grid reviews-grid" id="review-list">${reviews.map((r) => `<div data-rt="${r.target}">${reviewCard(r, filterable ? names : {})}</div>`).join('')}</div>
    <template id="review-options">${optHtml(options)}</template>
  </div>`;
}
actions['review-filter'] = (el) => {
  $$('#review-list > [data-rt]').forEach((n) => (n.hidden = !!el.value && n.dataset.rt !== el.value));
};
actions['review-form'] = async (el) => {
  const map = localize(await reviewTargets());
  const groups = { product: tr('Товары', 'Products'), service: tr('Услуги', 'Services'), workshop: tr('Мастер-классы', 'Workshops') };
  const opts = ['product', 'service', 'workshop'].map((g) => `<optgroup label="${groups[g]}">${Object.entries(map).filter(([, v]) => v.group === g).map(([k, v]) => `<option value="${k}" ${k === el.dataset.target ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</optgroup>`).join('');
  openModal(tr('Ваш отзыв', 'Your review'), `<form data-form="review" novalidate>
    <div class="field"><label for="rv-target">${tr('О чём отзыв', 'What is it about')}</label><select id="rv-target" name="target" required>${opts}</select></div>
    <fieldset style="border:0;padding:0;margin-bottom:1rem"><legend style="font-size:1rem;font-family:inherit;padding:0 0 .3rem">${tr('Оценка', 'Rating')}</legend>
      <div class="rating-input">${[5, 4, 3, 2, 1].map((i) => `<input type="radio" name="rating" id="rt${i}" value="${i}"><label for="rt${i}" title="${i}"><span class="sr-only">${i}</span>${icon('star', 30)}</label>`).join('')}</div></fieldset>
    <div class="field"><label for="rv-name">${tr('Имя', 'Name')}</label><input id="rv-name" name="name" required maxlength="60" autocomplete="name" value="${esc(state.user ? state.user.name : '')}"></div>
    <div class="field"><label for="rv-text">${tr('Отзыв', 'Review')}</label><textarea id="rv-text" name="text" required minlength="10" maxlength="1500"></textarea></div>
    <div class="field"><label for="rv-photo">${tr('Фото (необязательно)', 'Photo (optional)')}</label><input id="rv-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp"><div class="help">${tr('Отзывы публикуются после проверки модератором.', 'Reviews are published after moderation.')}</div></div>
    <div class="error-text" role="alert" data-error></div>
    <button class="btn" type="submit">${tr('Отправить на модерацию', 'Submit for moderation')}</button></form>`);
};

/** Уменьшить фото на клиенте, чтобы оно уместилось в отзыв (до ~350 КБ). */
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const scale = Math.min(1, 900 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * scale);
      c.height = Math.round(im.height * scale);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let q = 0.82, out = c.toDataURL('image/jpeg', q);
      while (out.length > 340000 && q > 0.3) { q -= 0.12; out = c.toDataURL('image/jpeg', q); }
      resolve(out);
    };
    im.onerror = () => reject(new Error(tr('Не удалось прочитать файл', 'Could not read the file')));
    im.src = url;
  });
}
forms.review = async (form) => {
  const err = $('[data-error]', form);
  const fd = new FormData(form);
  err.textContent = '';
  try {
    const file = fd.get('photo');
    const photo = file && file.size ? await shrinkImage(file) : null;
    await api('/api/reviews', { method: 'POST', body: { target: fd.get('target'), rating: fd.get('rating'), name: fd.get('name'), text: fd.get('text'), photo } });
    closeModal();
    toast(tr('Спасибо! Отзыв появится на сайте после проверки.', 'Thank you! Your review will appear after moderation.'));
  } catch (e) {
    err.textContent = e.message;
  }
};

// ---------- Подписка на рассылку ----------
export const newsletterBlock = () => `<section class="section container" aria-labelledby="nl-h"><div class="newsletter">
  <h2 id="nl-h">${tr('Письма из лагеря', 'Letters from the camp')}</h2>${ornament()}
  <p>${tr('Новые поступления, даты мастер-классов и фестивалей — раз в две недели, без спама. В подарок: промокод WELCOME на −5%.', 'New arrivals, workshop and festival dates — every two weeks, no spam. A gift: promo code WELCOME for −5%.')}</p>
  <form data-form="subscribe" novalidate><label class="sr-only" for="nl-email">Email</label><input id="nl-email" name="email" type="email" required autocomplete="email" placeholder="you@example.com"><button class="btn btn-gold" type="submit">${tr('Подписаться', 'Subscribe')}</button>
  <div class="error-text" role="alert" data-error style="flex-basis:100%"></div></form></div></section>`;
forms.subscribe = async (form) => {
  const err = $('[data-error]', form);
  try {
    await api('/api/subscribe', { method: 'POST', body: { email: new FormData(form).get('email') } });
    form.innerHTML = `<p role="status" style="margin:0;flex:1"><strong>${tr('Готово! Вы подписаны. Промокод WELCOME — ваш.', 'Done! You are subscribed. Promo code WELCOME is yours.')}</strong></p>`;
  } catch (e) {
    err.textContent = e.message;
  }
};

// ---------- «Сообщить о поступлении» ----------
actions.notify = async (el) => {
  const slug = el.dataset.slug;
  openModal(tr('Сообщить о поступлении', 'Notify me when available'), `<p>${tr('Оставьте email — мы напишем, когда товар снова будет в наличии.', 'Leave your email and we will write when the item is back in stock.')}</p>
    <form data-form="stock-alert" novalidate data-ref="${esc(slug)}" data-type="${el.dataset.type || 'stock'}"><div class="field"><label for="sa-email">Email</label><input id="sa-email" name="email" type="email" required autocomplete="email" value="${esc(state.user ? state.user.email : '')}"></div>
    <div class="error-text" role="alert" data-error></div><button class="btn" type="submit">${tr('Сообщить мне', 'Notify me')}</button></form>`);
};
forms['stock-alert'] = async (form) => {
  const err = $('[data-error]', form);
  try {
    await api('/api/stock-alerts', { method: 'POST', body: { email: new FormData(form).get('email'), ref: form.dataset.ref, type: form.dataset.type } });
    closeModal();
    toast(tr('Хорошо, мы вам напишем.', 'Got it — we will write to you.'));
  } catch (e) {
    err.textContent = e.message;
  }
};

export const legalNote = () => `<div class="notice legal" role="note"><strong>${tr('Только 18+. Макет, не оружие', '18+ only. A replica, not a weapon')}</strong>${tr('Нерабочая массогабаритная копия: стрельба невозможна, клинок затуплен. Продаётся лицам, достигшим 18 лет. Правила хранения и перевозки — на странице', 'A non-functional mass-and-dimension copy: it cannot fire and the blade is blunt. Sold to persons aged 18+. Rules for storage and carrying are on the page')} <a href="/legal">${tr('«Правовая информация»', '“Legal information”')}</a>.</div>`;
