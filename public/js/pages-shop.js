// Страницы магазина: главная, каталог, карточка товара, корзина, оформление заказа, статус заказа, сравнение, избранное.
import {
  $, $$, esc, tr, L, money, fmtDate, icon, ornament, img, lbl, LABELS, state, api, getProducts, getConfig, storage, toast, router, plural, debounce,
  addToCart, setCartQty, removeFromCart, clearCart, cartKey, toggleFav, toggleCompare, askAge18, age18Confirmed, openModal,
} from './core.js';
import {
  actions, forms, stars, authTag, availInfo, breadcrumbs, sectionHead, pageHead, productCard, workshopCard, faqBlock, reviewCard, reviewsSection,
  reviewTargets, newsletterBlock, legalNote,
} from './ui.js';
import { sizeTable } from './sizes.js';
import { eventBadge } from './pages-content.js';

const byId = (list) => Object.fromEntries(list.map((p) => [p.slug, p]));

// =============================== Главная ===============================
export async function homePage() {
  const [products, workshops, events, faq, reviews, targets] = await Promise.all([
    getProducts(), api('/api/workshops'), api('/api/events'), api('/api/faq'), api('/api/reviews'), reviewTargets(),
  ]);
  const names = Object.fromEntries(Object.entries(targets).map(([k, v]) => [k, { ...v, name: L(v.name) }]));
  const hits = products.filter((p) => p.bestseller).slice(0, 8);
  const cats = [
    { href: '/catalog?cat=clothing', title: tr('Одежда и форма', 'Clothing and uniforms'), text: tr('Мундиры, кивера, шинели, панталоны и гетры пяти армий.', 'Coats, shakos, greatcoats, trousers and gaiters of five armies.'), slug: products.find((p) => p.type === 'coat').slug },
    { href: '/catalog?cat=replicas', title: tr('Макеты вооружения', 'Replica arms'), text: tr('Нерабочие массогабаритные макеты ружей, сабель и орудий. 18+.', 'Non-functional replicas of muskets, sabres and guns. 18+.'), slug: products.find((p) => p.type === 'musket').slug },
    { href: '/catalog?cat=gear', title: tr('Снаряжение и аксессуары', 'Gear and accessories'), text: tr('Ранцы, патронные сумки, фляги, палатки и знаки отличия.', 'Packs, cartridge boxes, canteens, tents and decorations.'), slug: products.find((p) => p.type === 'pack').slug },
  ];
  const html = `
  <section class="hero" aria-labelledby="hero-h"><div class="container">
    <div>
      <div class="eyebrow">${tr('Эпоха 1799–1815 · мастерская реконструктора', 'The 1799–1815 era · reenactor’s workshop')}</div>
      <h1 id="hero-h">${state.lang === 'en' ? 'In the <em>footsteps</em> of history' : 'По стопам <em>истории</em>'}</h1>
      <p class="lead">${tr('Мундиры, снаряжение и макеты, сшитые по музейным лекалам. Соберите свой комплект для Бородино, Ватерлоо или Аустерлица — мы подскажем, что носили в вашем полку.', 'Uniforms, gear and replicas made from museum patterns. Build your kit for Borodino, Waterloo or Austerlitz — we will tell you what your regiment wore.')}</p>
      <div class="row"><a class="btn btn-gold" href="/catalog">${tr('Открыть каталог', 'Browse the catalogue')}</a><a class="btn btn-ghost" href="/builder">${tr('Собрать образ', 'Build your look')}</a></div>
      <div class="hero-stats"><div><strong>5</strong><span>${tr('армий в ассортименте', 'armies covered')}</span></div><div><strong>30</strong><span>${tr('дней — срок пошива', 'days to tailor')}</span></div><div><strong>100%</strong><span>${tr('товаров с указанием источника', 'items with cited sources')}</span></div></div>
    </div>
    <div class="hero-art">${img('product', 'mundir-francuzskoj-linejnoj-pehoty-1812', 1, tr('Фото: мундир французской линейной пехоты 1812 года', 'Photo: French line infantry coat of 1812'), { eager: true })}</div>
  </div></section>

  <section class="section container" aria-labelledby="cat-h">${sectionHead(tr('Что мы предлагаем', 'What we offer'), tr('Всё для комплекта реконструктора — от рубахи до орудия.', 'Everything for a reenactor’s kit — from shirt to gun.')).replace('<h2>', '<h2 id="cat-h">')}
    <div class="grid cat-grid">
      ${cats.map((c) => `<a class="cat-card engraved" href="${c.href}">${img('product', c.slug, 1, '').replace('width="800" height="800"', 'width="800" height="800" style="aspect-ratio:16/10;object-fit:cover;width:100%"')}<div class="body"><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p><span class="go">${tr('Смотреть →', 'Browse →')}</span></div></a>`).join('')}
      <a class="cat-card engraved" href="/services">${img('service', 'individualnyj-poshiv', 1, '').replace('width="800" height="500"', 'width="800" height="500" style="aspect-ratio:16/10;object-fit:cover;width:100%"')}<div class="body"><h3>${tr('Услуги', 'Services')}</h3><p>${tr('Пошив по меркам, ремонт и реставрация, консультации по историчности.', 'Made-to-measure tailoring, restoration, authenticity advice.')}</p><span class="go">${tr('Подробнее →', 'Learn more →')}</span></div></a>
      <a class="cat-card engraved" href="/workshops">${img('workshop', 'poshiv-polotnyanoj-rubahi', 1, '').replace('width="800" height="500"', 'width="800" height="500" style="aspect-ratio:16/10;object-fit:cover;width:100%"')}<div class="body"><h3>${tr('Мастер-классы', 'Workshops')}</h3><p>${tr('Пошив, кожа, строевая подготовка и быт эпохи — очно и онлайн.', 'Sewing, leather, drill and period daily life — in person and online.')}</p><span class="go">${tr('Расписание →', 'Schedule →')}</span></div></a>
    </div></section>

  <section class="section alt" aria-labelledby="hits-h"><div class="container">
    ${sectionHead(tr('Хиты продаж', 'Bestsellers'), tr('То, что чаще всего берут клубы и участники фестивалей.', 'What clubs and festival participants choose most often.')).replace('<h2>', '<h2 id="hits-h">')}
    <div class="grid product-grid">${hits.map(productCard).join('')}</div>
    <p class="center" style="margin-top:2rem"><a class="btn btn-ghost" href="/catalog">${tr('Весь каталог', 'Full catalogue')}</a></p>
  </div></section>

  <section class="section container" aria-labelledby="ws-h">
    ${sectionHead(tr('Ближайшие мастер-классы', 'Upcoming workshops'), tr('Очные и онлайн-занятия с записью и онлайн-оплатой.', 'In-person and online classes with booking and online payment.')).replace('<h2>', '<h2 id="ws-h">')}
    <div class="grid cards">${workshops.slice(0, 3).map(workshopCard).join('')}</div>
    <p class="center" style="margin-top:2rem"><a class="btn btn-ghost" href="/workshops">${tr('Все мастер-классы', 'All workshops')}</a></p>
  </section>

  <section class="section alt" aria-labelledby="tools-h"><div class="container">
    ${sectionHead(tr('Поможем собрать комплект', 'We will help you build a kit'), tr('Три инструмента, которые экономят время и деньги новичку.', 'Three tools that save beginners time and money.')).replace('<h2>', '<h2 id="tools-h">')}
    <div class="grid features">
      <a class="feature engraved" href="/builder" style="text-decoration:none;color:inherit"><div class="ico">${icon('crown', 26)}</div><h3>${tr('Собери образ', 'Build your look')}</h3><p>${tr('Выберите армию, год и род войск — получите список предметов и итоговую цену.', 'Pick army, year and branch — get a list of items and the total price.')}</p></a>
      <a class="feature engraved" href="/size-calculator" style="text-decoration:none;color:inherit"><div class="ico">${icon('ruler', 26)}</div><h3>${tr('Калькулятор размера', 'Size calculator')}</h3><p>${tr('Введите мерки — подскажем размер или предложим пошив.', 'Enter measurements — we will suggest a size or tailoring.')}</p></a>
      <a class="feature engraved" href="/events" style="text-decoration:none;color:inherit"><div class="ico">${icon('calendar', 26)}</div><h3>${tr('Календарь фестивалей', 'Festival calendar')}</h3><p>${tr('Узнайте, успеете ли вы заказать форму к нужному событию.', 'See whether you can order your kit in time for the event.')}</p></a>
    </div></div></section>

  <section class="section container" aria-labelledby="why-h">
    ${sectionHead(tr('Почему мы', 'Why us'), tr('Мы сами реконструкторы — и шьём так, как хотели бы носить.', 'We are reenactors ourselves — and make what we would want to wear.')).replace('<h2>', '<h2 id="why-h">')}
    <div class="grid features">
      ${[
        ['scroll', tr('Историческая точность', 'Historical accuracy'), tr('У каждой вещи — прототип и источник: музейный экземпляр, приказ или планшет.', 'Every item cites its prototype and source: a museum piece, order or plate.')],
        ['needle', tr('Пошив по музейным лекалам', 'Patterns from museums'), tr('Крой снимается с оригиналов, швы там, где они видны на подлинных вещах, — ручные.', 'Patterns are taken from originals; visible seams are hand-finished as on genuine pieces.')],
        ['shield', tr('Честные метки аутентичности', 'Honest authenticity labels'), tr('«Строго по источникам», «Музейный уровень» или «Для начинающих» — вы знаете, что покупаете.', '“Strictly by sources”, “Museum level” or “For beginners” — you know what you are buying.')],
        ['gift', tr('Скидки для клубов', 'Club discounts'), tr('От 5 предметов — скидка до 12%, бонусы 5% с каждого заказа для участников.', 'From 5 items — up to 12% off, plus 5% bonus points on every order.')],
      ].map(([i, t, d]) => `<div class="feature engraved"><div class="ico">${icon(i, 26)}</div><h3>${t}</h3><p>${d}</p></div>`).join('')}
    </div></section>

  <section class="section alt" aria-labelledby="ev-h"><div class="container">
    ${sectionHead(tr('Ближайшие события', 'Upcoming events'), tr('Фестивали и реконструкции, к которым можно успеть с заказом.', 'Festivals and reenactments you can still order for.')).replace('<h2>', '<h2 id="ev-h">')}
    <div class="stack">${events.slice(0, 3).map((e) => {
      const d = new Date(e.date + 'T00:00:00');
      return `<div class="event-row engraved"><div class="date-chip" aria-hidden="true"><b>${d.getDate()}</b><span>${d.toLocaleDateString(state.lang === 'en' ? 'en-GB' : 'ru-RU', { month: 'short' })}</span></div><div><h3 style="margin:0">${esc(L(e.title))}</h3><p class="muted" style="margin:.2rem 0 0">${esc(L(e.place))} · ${fmtDate(e.date)}</p></div><div>${eventBadge(e)}</div></div>`;
    }).join('')}</div>
    <p class="center" style="margin-top:1.5rem"><a class="btn btn-ghost" href="/events">${tr('Весь календарь', 'Full calendar')}</a></p>
  </div></section>

  <section class="section container" aria-labelledby="rev-h">
    ${sectionHead(tr('Отзывы', 'Reviews'), tr('Что говорят реконструкторы и клубы.', 'What reenactors and clubs say.')).replace('<h2>', '<h2 id="rev-h">')}
    <div class="grid reviews-grid">${reviews.slice(0, 6).map((r) => reviewCard(r, names)).join('')}</div>
    <p class="center" style="margin-top:1.5rem"><a class="btn btn-ghost" href="/reviews">${tr('Все отзывы и форма отзыва', 'All reviews and review form')}</a></p>
  </section>

  <section class="section alt" aria-labelledby="faq-h"><div class="container">
    ${sectionHead(tr('Частые вопросы', 'Frequently asked questions'), '').replace('<h2>', '<h2 id="faq-h">')}
    ${faqBlock(faq, 'home-faq')}
  </div></section>
  ${newsletterBlock()}`;
  return { title: tr('По стопам истории — магазин для реконструкторов наполеоновских войн', 'Footsteps of History — Napoleonic reenactment shop'), description: tr('Форма, снаряжение и макеты для реконструкторов эпохи 1799–1815.', 'Uniforms, gear and replicas for Napoleonic reenactors, 1799–1815.'), html };
}

// =============================== Каталог ===============================
const FILTERS = [
  { key: 'cat', group: 'category', get: (p) => [p.category], title: () => tr('Категория', 'Category') },
  { key: 'army', group: 'army', get: (p) => [p.army], title: () => tr('Армия / страна', 'Army / country') },
  { key: 'year', group: 'campaign', get: (p) => p.years.map(String), title: () => tr('Год / кампания', 'Year / campaign') },
  { key: 'branch', group: 'branch', get: (p) => [p.branch], title: () => tr('Род войск', 'Branch') },
  { key: 'size', group: null, get: (p) => p.sizes, title: () => tr('Размер', 'Size') },
  { key: 'material', group: 'material', get: (p) => p.materials, title: () => tr('Материал', 'Material') },
  { key: 'avail', group: 'avail', get: (p) => [p.availability], title: () => tr('Наличие', 'Availability') },
  { key: 'auth', group: 'auth', get: (p) => [p.authenticity], title: () => tr('Метка аутентичности', 'Authenticity') },
];
const SORTS = {
  popular: [() => tr('Сначала популярные', 'Most popular'), (a, b) => Number(b.bestseller) - Number(a.bestseller) || (b.rating || 0) - (a.rating || 0)],
  priceAsc: [() => tr('Цена: по возрастанию', 'Price: low to high'), (a, b) => a.price - b.price],
  priceDesc: [() => tr('Цена: по убыванию', 'Price: high to low'), (a, b) => b.price - a.price],
  rating: [() => tr('По рейтингу', 'By rating'), (a, b) => (b.rating || 0) - (a.rating || 0)],
  newest: [() => tr('Новинки', 'Newest'), (a, b) => b.id - a.id],
};

function filterOptions(products, f) {
  const vals = [...new Set(products.flatMap(f.get))];
  if (f.key === 'size') return vals.sort((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0) || a.localeCompare(b)).map((v) => [v, v]);
  if (f.key === 'avail') return ['in_stock', 'made_to_order', 'preorder', 'out_of_stock'].map((v) => [v, lbl('avail', v) + (v === 'made_to_order' || v === 'preorder' ? '' : '')]);
  return vals.sort().map((v) => [v, lbl(f.group, v)]);
}

export async function catalogPage({ query }) {
  const products = await getProducts();
  const sel = Object.fromEntries(FILTERS.map((f) => [f.key, new Set((query.get(f.key) || '').split(',').filter(Boolean))]));
  const price = { min: query.get('min') || '', max: query.get('max') || '' };
  const maxPrice = Math.ceil(Math.max(...products.map((p) => p.price)) / 1000) * 1000;
  const ui = { sort: SORTS[query.get('sort')] ? query.get('sort') : 'popular', view: query.get('view') === 'list' ? 'list' : storage.get('view', 'grid') };

  const html = `${breadcrumbs([[tr('Каталог', 'Catalogue')]])}
  ${pageHead(tr('Каталог', 'Catalogue'), tr('Форма, снаряжение и макеты наполеоновской эпохи. Фильтруйте по армии, кампании и роду войск.', 'Uniforms, gear and replicas of the Napoleonic era. Filter by army, campaign and branch.'))}
  <div class="container catalog-layout">
    <aside aria-label="${tr('Фильтры', 'Filters')}">
      <button class="btn btn-ghost filter-toggle btn-block" type="button" data-action="filters-toggle" aria-expanded="false" aria-controls="filters-panel">${icon('filter', 18)} ${tr('Фильтры', 'Filters')}</button>
      <form class="filters filters-panel" id="filters-panel" data-catalog-filters style="margin-top:.6rem">
        <h2>${tr('Фильтры', 'Filters')}</h2>
        ${FILTERS.map((f) => `<details ${['cat', 'army', 'avail'].includes(f.key) || sel[f.key].size ? 'open' : ''}><summary>${f.title()}</summary><div class="opts">${filterOptions(products, f).map(([v, t]) => `<label class="check"><input type="checkbox" name="${f.key}" value="${esc(v)}" ${sel[f.key].has(String(v)) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div></details>`).join('')}
        <details open><summary>${tr('Цена, ₽', 'Price, ₽')}</summary><div class="opts"><div class="range-row"><div><label class="sr-only" for="pmin">${tr('Цена от', 'Price from')}</label><input id="pmin" name="min" type="number" min="0" step="500" placeholder="0" value="${esc(price.min)}"></div><div><label class="sr-only" for="pmax">${tr('Цена до', 'Price to')}</label><input id="pmax" name="max" type="number" min="0" step="500" placeholder="${maxPrice}" value="${esc(price.max)}"></div></div></div></details>
        <button type="button" class="btn btn-ghost btn-block" data-action="filters-reset" style="margin-top:.8rem">${tr('Сбросить фильтры', 'Reset filters')}</button>
      </form>
    </aside>
    <section aria-labelledby="results-h">
      <h2 id="results-h" class="sr-only">${tr('Результаты', 'Results')}</h2>
      <div class="toolbar">
        <div id="results-count" role="status" aria-live="polite" class="muted"></div>
        <div class="row">
          <div><label for="sort" class="sr-only">${tr('Сортировка', 'Sort')}</label><select id="sort" name="sort">${Object.entries(SORTS).map(([k, [t]]) => `<option value="${k}" ${k === ui.sort ? 'selected' : ''}>${t()}</option>`).join('')}</select></div>
          <div class="view-switch" role="group" aria-label="${tr('Вид', 'View')}">
            <button type="button" data-action="view" data-view="grid" aria-pressed="${ui.view === 'grid'}" aria-label="${tr('Сетка', 'Grid')}">${icon('grid', 18)}</button>
            <button type="button" data-action="view" data-view="list" aria-pressed="${ui.view === 'list'}" aria-label="${tr('Список', 'List')}">${icon('list', 18)}</button>
          </div>
        </div>
      </div>
      <div class="chips" id="active-chips"></div>
      <div id="catalog-results"></div>
    </section>
  </div>`;

  function mount(root) {
    const form = $('[data-catalog-filters]', root);
    const sortEl = $('#sort', root);
    const results = $('#catalog-results', root);
    function read() {
      const fd = new FormData(form);
      const s = {};
      FILTERS.forEach((f) => (s[f.key] = new Set(fd.getAll(f.key))));
      return { s, min: Number(fd.get('min')) || 0, max: Number(fd.get('max')) || 0 };
    }
    function run() {
      const { s, min, max } = read();
      let list = products.filter((p) => FILTERS.every((f) => !s[f.key].size || f.get(p).some((v) => s[f.key].has(String(v)))) && (!min || p.price >= min) && (!max || p.price <= max));
      list = list.slice().sort(SORTS[sortEl.value][1]);
      $('#results-count', root).textContent = `${tr('Найдено', 'Found')}: ${list.length} ${plural(list.length, tr('товар', 'item'), tr('товара', 'items'), tr('товаров', 'items'))}`;
      results.innerHTML = list.length
        ? `<div class="grid product-grid ${ui.view === 'list' ? 'list' : ''}">${list.map(productCard).join('')}</div>`
        : `<div class="empty"><h3>${tr('Ничего не найдено', 'Nothing found')}</h3><p>${tr('Попробуйте убрать часть фильтров или расширить диапазон цены.', 'Try removing some filters or widening the price range.')}</p><button class="btn" type="button" data-action="filters-reset">${tr('Сбросить фильтры', 'Reset filters')}</button> <a class="btn btn-ghost" href="/services#request">${tr('Заказать пошив', 'Order tailoring')}</a></div>`;
      // Активные фильтры в виде «чипов»
      const chips = [];
      FILTERS.forEach((f) => s[f.key].forEach((v) => chips.push(`<button type="button" class="chip" data-action="chip" data-key="${f.key}" data-val="${esc(v)}">${esc(f.group ? lbl(f.group, v) : v)} ${icon('close', 12)}<span class="sr-only">${tr('убрать', 'remove')}</span></button>`)));
      if (min) chips.push(`<button type="button" class="chip" data-action="chip" data-key="min">${tr('от', 'from')} ${min} ₽ ${icon('close', 12)}</button>`);
      if (max) chips.push(`<button type="button" class="chip" data-action="chip" data-key="max">${tr('до', 'to')} ${max} ₽ ${icon('close', 12)}</button>`);
      $('#active-chips', root).innerHTML = chips.join('');
      // Состояние фильтров — в адресной строке (можно делиться ссылкой)
      const q = new URLSearchParams();
      FILTERS.forEach((f) => s[f.key].size && q.set(f.key, [...s[f.key]].join(',')));
      if (min) q.set('min', min);
      if (max) q.set('max', max);
      if (sortEl.value !== 'popular') q.set('sort', sortEl.value);
      if (ui.view === 'list') q.set('view', 'list');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
    }
    form.addEventListener('input', debounce(run, 120));
    sortEl.addEventListener('change', run);
    root.__catalog = { run, form, ui };
    run();
  }
  return { title: tr('Каталог формы, снаряжения и макетов', 'Catalogue of uniforms, gear and replicas'), description: tr('Мундиры, кивера, ранцы и макеты вооружения пяти армий.', 'Coats, shakos, packs and replica arms of five armies.'), html, mount };
}
actions['filters-toggle'] = (el) => {
  const p = $('#filters-panel');
  const open = !p.classList.contains('open');
  p.classList.toggle('open', open);
  el.setAttribute('aria-expanded', String(open));
};
actions['filters-reset'] = () => {
  const c = $('#app').__catalog;
  if (!c) return;
  c.form.reset();
  $$('input[type="checkbox"]', c.form).forEach((i) => (i.checked = false));
  $$('input[type="number"]', c.form).forEach((i) => (i.value = ''));
  c.run();
};
actions.chip = (el) => {
  const c = $('#app').__catalog;
  const { key, val } = el.dataset;
  if (val === undefined) {
    const n = c.form.elements[key];
    if (n) n.value = '';
  } else $$(`input[name="${key}"]`, c.form).forEach((i) => i.value === val && (i.checked = false));
  c.run();
};
actions.view = (el) => {
  const c = $('#app').__catalog;
  c.ui.view = el.dataset.view;
  storage.set('view', c.ui.view);
  $$('[data-action="view"]').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
  c.run();
};

// =============================== Карточка товара ===============================
export async function productPage({ params }) {
  let data;
  try {
    data = await api('/api/products/' + params.slug);
  } catch {
    return null;
  }
  const { product: p, similar } = data;
  const av = availInfo(p);
  const name = L(p.name);
  const fav = state.favs.includes(p.slug);
  const cmp = state.compare.includes(p.slug);
  const table = sizeTable(p.sizeChart);
  const canOrder = p.availability !== 'out_of_stock';
  const custom = p.availability === 'made_to_order' || p.availability === 'preorder';
  const reviewsHtml = await reviewsSection({ target: p.slug, filterable: false, formTarget: p.slug });
  const html = `${breadcrumbs([[tr('Каталог', 'Catalogue'), '/catalog'], [lbl('category', p.category), '/catalog?cat=' + p.category], [name]])}
  <div class="container product-layout" itemscope>
    <div class="gallery" data-gallery>
      <div class="main engraved" id="gal-main">${img('product', p.slug, 1, `${tr('Фото', 'Photo')}: ${name}`, { eager: true })}</div>
      <div class="thumbs" role="group" aria-label="${tr('Галерея', 'Gallery')}">${[1, 2, 3, 4].map((n) => `<button type="button" data-action="gal" data-n="${n}" aria-label="${tr('Фото', 'Photo')} ${n}" aria-current="${n === 1}">${img('product', p.slug, n, '')}</button>`).join('')}</div>
    </div>
    <div class="buy-box">
      <div class="tags" style="margin-bottom:.8rem">${authTag(p.authenticity)}${p.age18 ? '<span class="tag tag-age">18+</span>' : ''}<span class="tag tag-muted">${esc(lbl('army', p.army))}</span><span class="tag tag-muted">${esc(lbl('branch', p.branch))}</span></div>
      <h1 style="font-size:clamp(1.9rem,4vw,2.7rem)" itemprop="name">${esc(name)}</h1>
      ${p.rating ? `<div class="row" style="gap:.5rem">${stars(p.rating)}<a href="#reviews" class="small">${p.rating} · ${p.reviewCount} ${tr('отзывов', 'reviews')}</a></div>` : ''}
      <p class="muted" style="margin-top:.8rem">${esc(L(p.summary))}</p>
      <div class="price">${money(p.price)}${p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : ''}</div>
      <p class="avail ${av.cls}" style="font-weight:600">${esc(av.text)}</p>
      ${p.age18 ? legalNote() : ''}
      <form data-form="buy" data-slug="${p.slug}" novalidate style="margin-top:1.2rem">
        ${p.sizes.length ? `<fieldset style="border:0;padding:0;margin:0 0 1rem"><legend style="font-size:1rem;font-family:inherit;font-weight:600;padding:0">${tr('Размер', 'Size')} <a href="#sizes" class="small" style="font-weight:400">${tr('таблица размеров', 'size chart')}</a></legend><div class="options" style="margin-top:.4rem">${p.sizes.map((s) => `<label class="opt"><input type="radio" name="size" value="${s}"><span>${s}</span></label>`).join('')}${custom ? `<label class="opt"><input type="radio" name="size" value="custom"><span>${tr('По моим меркам', 'Made to my measurements')}</span></label>` : ''}</div>${state.user && state.user.measurements && state.user.measurements.chest ? `<div class="help">${tr('Ваши сохранённые мерки доступны в кабинете.', 'Your saved measurements are available in your account.')}</div>` : ''}</fieldset>` : ''}
        ${p.colors.length > 1 ? `<fieldset style="border:0;padding:0;margin:0 0 1rem"><legend style="font-size:1rem;font-family:inherit;font-weight:600;padding:0">${tr('Цвет / вариант', 'Colour / variant')}</legend><div class="options" style="margin-top:.4rem">${p.colors.map((c, i) => `<label class="opt"><input type="radio" name="color" value="${esc(c)}" ${i === 0 ? 'checked' : ''}><span>${esc(c)}</span></label>`).join('')}</div></fieldset>` : ''}
        <div class="error-text" role="alert" data-error></div>
        <div class="row" style="margin-bottom:1rem">
          ${canOrder ? `<div class="qty"><button type="button" data-action="qty-minus" aria-label="${tr('Меньше', 'Less')}">−</button><input type="number" name="qty" value="1" min="1" max="${p.availability === 'in_stock' ? p.stock : 30}" aria-label="${tr('Количество', 'Quantity')}"><button type="button" data-action="qty-plus" aria-label="${tr('Больше', 'More')}">+</button></div>
          <button class="btn ${custom ? 'btn-accent' : ''}" type="submit" style="flex:1;min-width:200px">${icon('cart', 18)} ${p.availability === 'preorder' ? tr('Оформить предзаказ', 'Preorder') : custom ? tr('Заказать пошив', 'Order now') : tr('В корзину', 'Add to cart')}</button>` : `<button class="btn" type="button" data-action="notify" data-slug="${p.slug}" style="flex:1">${icon('mail', 18)} ${tr('Сообщить о поступлении', 'Notify me when available')}</button>`}
        </div>
        <div class="row">
          <button class="btn btn-ghost btn-sm" type="button" data-action="fav" data-slug="${p.slug}" aria-pressed="${fav}">${icon('heart', 16, '', fav ? 'currentColor' : 'none')} <span>${fav ? tr('В избранном', 'In favourites') : tr('В избранное', 'Add to favourites')}</span></button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="compare" data-slug="${p.slug}" aria-pressed="${cmp}">${icon('compare', 16)} <span>${cmp ? tr('В сравнении', 'In comparison') : tr('Сравнить', 'Compare')}</span></button>
          ${p.sizeChart !== 'none' ? `<a class="btn btn-ghost btn-sm" href="/size-calculator">${icon('ruler', 16)} ${tr('Калькулятор размера', 'Size calculator')}</a>` : ''}
        </div>
      </form>
      ${custom ? `<div class="notice" style="margin-top:1rem"><strong>${p.availability === 'preorder' ? tr('Предзаказ', 'Preorder') : tr('Изготовление под заказ', 'Made to order')}</strong>${tr('Срок изготовления', 'Production time')}: ${p.leadDays} ${tr('дней', 'days')}. ${tr('Для нестандартной фигуры оформите', 'For non-standard figures submit a')} <a href="/services?service=individualnyj-poshiv#request">${tr('заявку на индивидуальный пошив', 'tailoring request')}</a>.</div>` : ''}
    </div>
  </div>

  <div class="container stack" style="padding-bottom:2rem">
    <section aria-labelledby="desc-h"><h2 id="desc-h">${tr('Описание', 'Description')}</h2><p itemprop="description" style="max-width:75ch">${esc(L(p.description))}</p>
      <div class="two-col" style="margin-top:1rem">
        <div class="engraved source-box"><h3>${tr('Историческая справка', 'Historical background')}</h3><p style="margin:0">${esc(L(p.source))}</p><p class="small muted" style="margin:.8rem 0 0">${tr('Кампании', 'Campaigns')}: ${p.years.map((y) => y).join(', ')}</p></div>
        <div class="engraved source-box"><h3>${tr('Материалы', 'Materials')}</h3><ul style="margin:0">${p.materials.map((m) => `<li>${esc(lbl('material', m))}</li>`).join('')}</ul>${p.colors.length ? `<p class="small muted" style="margin:.8rem 0 0">${tr('Варианты', 'Variants')}: ${esc(p.colors.join(', '))}</p>` : ''}</div>
      </div></section>
    ${table ? `<section id="sizes" aria-labelledby="size-h"><h2 id="size-h">${tr('Размерная таблица', 'Size chart')}</h2><div class="table-wrap"><table class="data"><thead><tr>${table.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${table.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('')}</tbody></table></div><p class="small muted" style="margin-top:.6rem">${tr('Мерки в сантиметрах. Между размерами выбирайте больший или закажите пошив по меркам.', 'Measurements in centimetres. Between sizes choose the larger one or order tailoring.')}</p></section>` : ''}
    <section id="reviews" aria-labelledby="rev-h"><h2 id="rev-h">${tr('Отзывы', 'Reviews')}</h2>${reviewsHtml}</section>
    <section aria-labelledby="sim-h"><h2 id="sim-h">${tr('Похожие товары', 'Similar products')}</h2><div class="grid product-grid">${similar.map(productCard).join('')}</div></section>
  </div>`;
  return { title: name, description: L(p.summary), html };
}
actions.gal = (el) => {
  const n = el.dataset.n;
  const main = $('#gal-main img');
  main.src = main.src.replace(/\/\d+\.svg/, `/${n}.svg`);
  $$('[data-action="gal"]').forEach((b) => b.setAttribute('aria-current', String(b === el)));
};
actions['qty-plus'] = (el) => {
  const i = el.parentElement.querySelector('input');
  i.value = Math.min(Number(i.max) || 30, Number(i.value || 1) + 1);
};
actions['qty-minus'] = (el) => {
  const i = el.parentElement.querySelector('input');
  i.value = Math.max(1, Number(i.value || 1) - 1);
};
actions.fav = async (el) => {
  const on = await toggleFav(el.dataset.slug);
  $$(`[data-action="fav"][data-slug="${el.dataset.slug}"]`).forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    const s = b.querySelector('span');
    if (s) s.textContent = on ? tr('В избранном', 'In favourites') : tr('В избранное', 'Add to favourites');
    const svg = b.querySelector('svg');
    if (svg && b.classList.contains('btn')) svg.setAttribute('fill', on ? 'currentColor' : 'none');
  });
  toast(on ? tr('Добавлено в избранное', 'Added to favourites') : tr('Убрано из избранного', 'Removed from favourites'));
};
actions.compare = (el) => {
  const on = toggleCompare(el.dataset.slug);
  $$(`[data-action="compare"][data-slug="${el.dataset.slug}"]`).forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    const s = b.querySelector('span');
    if (s) s.textContent = on ? tr('В сравнении', 'In comparison') : tr('Сравнить', 'Compare');
  });
  if (on) toast(tr('Добавлено к сравнению', 'Added to comparison'));
};
forms.buy = async (form) => {
  const slug = form.dataset.slug;
  const err = $('[data-error]', form);
  const fd = new FormData(form);
  const products = await getProducts();
  const p = products.find((x) => x.slug === slug);
  err.textContent = '';
  if (p.sizes.length && !fd.get('size')) {
    err.textContent = tr('Выберите размер', 'Please choose a size');
    return;
  }
  if (p.age18 && !(await askAge18())) {
    err.textContent = tr('Макеты вооружения продаются только с 18 лет', 'Replica arms are sold only to persons 18+');
    return;
  }
  addToCart({ slug, qty: Number(fd.get('qty')) || 1, size: fd.get('size') || '', color: fd.get('color') || '' });
  toast(tr('Добавлено в корзину', 'Added to cart'));
};

// =============================== Корзина ===============================
export async function cartPage() {
  const products = await getProducts();
  const map = byId(products);
  const lines = state.cart.filter((i) => map[i.slug]);
  const promo = storage.get('promo', '');
  let q = null;
  let promoError = '';
  if (lines.length) {
    try {
      q = await api('/api/quote', { method: 'POST', body: { items: lines, promo, delivery: { method: 'cdek' }, useBonus: false } });
    } catch (e) {
      promoError = e.message;
      if (promo) {
        storage.set('promo', '');
        try { q = await api('/api/quote', { method: 'POST', body: { items: lines, delivery: { method: 'cdek' } } }); } catch { /* показываем без итогов */ }
      }
    }
  }
  const cfg = await getConfig();
  const html = `${breadcrumbs([[tr('Корзина', 'Cart')]])}${pageHead(tr('Корзина', 'Cart'))}
  <div class="container cart-layout">${lines.length ? `
    <section aria-label="${tr('Товары в корзине', 'Items in cart')}">
      ${lines.map((i) => {
        const p = map[i.slug];
        const av = availInfo(p);
        return `<div class="cart-line">
          <a href="/product/${p.slug}">${img('product', p.slug, 1, '')}</a>
          <div><h3 style="margin:0 0 .2rem;font-size:1.3rem"><a href="/product/${p.slug}" style="color:inherit;text-decoration:none">${esc(L(p.name))}</a></h3>
            <div class="small muted">${i.size ? `${tr('Размер', 'Size')}: ${i.size === 'custom' ? tr('по моим меркам', 'custom') : esc(i.size)}` : ''}${i.color ? ` · ${esc(i.color)}` : ''}</div>
            <div class="small avail ${av.cls}">${esc(av.text)}</div>
            <div class="row" style="margin-top:.6rem"><div class="qty"><button type="button" data-action="cart-qty" data-key="${esc(cartKey(i))}" data-d="-1" aria-label="${tr('Меньше', 'Less')}">−</button><input type="number" value="${i.qty}" min="1" max="30" data-action-change="cart-qty-set" data-key="${esc(cartKey(i))}" aria-label="${tr('Количество', 'Quantity')}"><button type="button" data-action="cart-qty" data-key="${esc(cartKey(i))}" data-d="1" aria-label="${tr('Больше', 'More')}">+</button></div>
            <button class="link-btn small" type="button" data-action="cart-remove" data-key="${esc(cartKey(i))}">${icon('trash', 14)} ${tr('Удалить', 'Remove')}</button></div></div>
          <div class="sum">${money(p.price * i.qty)}</div></div>`;
      }).join('')}
      <p style="margin-top:1rem"><a href="/catalog">← ${tr('Продолжить покупки', 'Continue shopping')}</a></p>
    </section>
    <aside class="summary-card engraved" aria-label="${tr('Итого', 'Summary')}">
      <h2 style="font-size:1.6rem">${tr('Ваш заказ', 'Your order')}</h2>
      ${q ? `<div class="sum-row"><span>${tr('Товары', 'Items')} (${q.totalQty})</span><span>${money(q.subtotal)}</span></div>
        ${q.clubDiscount ? `<div class="sum-row"><span>${tr('Клубная скидка', 'Club discount')} ${q.clubPercent}%</span><span class="minus">−${money(q.clubDiscount)}</span></div>` : ''}
        ${q.promoDiscount ? `<div class="sum-row"><span>${tr('Промокод', 'Promo')} ${esc(q.promo.code)}</span><span class="minus">−${money(q.promoDiscount)}</span></div>` : ''}
        <div class="sum-row total"><span>${tr('Итого', 'Total')}</span><span>${money(q.subtotal - q.clubDiscount - q.promoDiscount)}</span></div>
        <p class="small muted">${tr('Стоимость доставки рассчитывается при оформлении.', 'Delivery cost is calculated at checkout.')}</p>
        ${(() => { const next = [...cfg.clubTiers].reverse().find((t) => q.totalQty < t.minItems); return next ? `<p class="notice small">${tr('Добавьте ещё', 'Add')} ${next.minItems - q.totalQty} ${tr('шт. — и получите скидку', 'more items to get a discount of')} ${next.percent}%.</p>` : ''; })()}
        ${q.hasAdult ? `<p class="small muted">${tr('В заказе есть макеты вооружения — потребуется подтверждение возраста 18+.', 'The order contains replica arms — 18+ confirmation is required.')}</p>` : ''}
        ${q.leadDays ? `<p class="small muted">${tr('Часть позиций изготавливается под заказ: срок до', 'Some items are made to order: up to')} ${q.leadDays} ${tr('дн.', 'days')}</p>` : ''}` : ''}
      <form data-form="promo" novalidate style="margin:1rem 0"><label for="promo">${tr('Промокод', 'Promo code')}</label><div class="row" style="flex-wrap:nowrap"><input id="promo" name="code" value="${esc(promo)}" placeholder="EMPIRE10" autocomplete="off"><button class="btn btn-ghost" type="submit">${tr('Применить', 'Apply')}</button></div><div class="error-text" role="alert">${esc(promoError)}</div></form>
      <a class="btn btn-block" href="/checkout" ${q ? '' : 'aria-disabled="true"'}>${tr('Перейти к оформлению', 'Proceed to checkout')}</a>
    </aside>` : `<div class="empty" style="grid-column:1/-1"><h2>${tr('В корзине пока пусто', 'Your cart is empty')}</h2><p>${tr('Загляните в каталог или соберите образ в конструкторе.', 'Visit the catalogue or build a look in the kit builder.')}</p><a class="btn" href="/catalog">${tr('В каталог', 'To the catalogue')}</a> <a class="btn btn-ghost" href="/builder">${tr('Собрать образ', 'Build your look')}</a></div>`}
  </div>`;
  return { title: tr('Корзина', 'Cart'), description: tr('Ваши выбранные товары.', 'Your selected items.'), html };
}
actions['cart-qty'] = (el) => {
  const it = state.cart.find((i) => cartKey(i) === el.dataset.key);
  if (it) setCartQty(el.dataset.key, it.qty + Number(el.dataset.d));
  router.refresh();
};
actions['cart-remove'] = (el) => {
  removeFromCart(el.dataset.key);
  router.refresh();
};
forms.promo = async (form) => {
  const code = String(new FormData(form).get('code') || '').trim().toUpperCase();
  storage.set('promo', code);
  router.refresh();
};

// =============================== Оформление заказа ===============================
export async function checkoutPage() {
  if (!state.cart.length) {
    router.go('/cart');
    return { skip: true };
  }
  const [products, cfg] = await Promise.all([getProducts(), getConfig()]);
  const map = byId(products);
  const lines = state.cart.filter((i) => map[i.slug]);
  const hasAdult = lines.some((i) => map[i.slug].age18);
  const u = state.user;
  const addr = u && u.addresses && u.addresses[0];
  const html = `${breadcrumbs([[tr('Корзина', 'Cart'), '/cart'], [tr('Оформление', 'Checkout')]])}${pageHead(tr('Оформление заказа', 'Checkout'))}
  <div class="container cart-layout">
    <form data-form="checkout" novalidate class="stack" id="checkout-form">
      <fieldset><legend>${tr('Контакты', 'Contacts')}</legend>
        <div class="field-row"><div class="field"><label for="c-name">${tr('Имя и фамилия', 'Full name')}</label><input id="c-name" name="name" required autocomplete="name" value="${esc(u ? u.name : '')}"></div>
        <div class="field"><label for="c-phone">${tr('Телефон', 'Phone')}</label><input id="c-phone" name="phone" type="tel" required autocomplete="tel" value="${esc(u ? u.phone || (addr && addr.phone) || '' : '')}" placeholder="+7 900 000-00-00"></div></div>
        <div class="field"><label for="c-email">Email</label><input id="c-email" name="email" type="email" required autocomplete="email" value="${esc(u ? u.email : '')}"></div>
        ${u ? '' : `<p class="small muted"><a href="/login?next=/checkout">${tr('Войдите', 'Sign in')}</a> ${tr('— чтобы копить бонусы и видеть статус заказов в кабинете.', 'to earn bonus points and track orders in your account.')}</p>`}
      </fieldset>
      <fieldset><legend>${tr('Доставка', 'Delivery')}</legend>
        ${cfg.delivery.map((d, i) => `<label class="radio-card"><input type="radio" name="delivery" value="${d.id}" ${i === 1 ? 'checked' : ''}><span><strong>${esc(L(d))}</strong><br><span class="small muted">${d.days} ${tr('дн.', 'days')} · ${d.price ? `${tr('от', 'from')} ${money(d.price)}` : tr('бесплатно', 'free')}${d.freeFrom ? ` · ${tr('бесплатно от', 'free from')} ${money(d.freeFrom)}` : ''}</span></span></label>`).join('')}
        <div id="address-box"><div class="field-row"><div class="field"><label for="c-city">${tr('Город', 'City')}</label><input id="c-city" name="city" autocomplete="address-level2" value="${esc(addr ? addr.city : '')}"></div>
        <div class="field"><label for="c-address">${tr('Адрес или пункт выдачи', 'Address or pickup point')}</label><input id="c-address" name="address" autocomplete="street-address" value="${esc(addr ? addr.address : '')}"></div></div>
        ${u && u.addresses && u.addresses.length > 1 ? `<div class="field"><label for="c-saved">${tr('Сохранённые адреса', 'Saved addresses')}</label><select id="c-saved" data-action-change="fill-address">${u.addresses.map((a, i) => `<option value="${i}">${esc(a.label || a.city)} — ${esc(a.address)}</option>`).join('')}</select></div>` : ''}</div>
      </fieldset>
      <fieldset><legend>${tr('Оплата', 'Payment')}</legend>
        ${cfg.payment.map((p, i) => `<label class="radio-card"><input type="radio" name="payment" value="${p.id}" ${i === 0 ? 'checked' : ''}><span>${esc(L(p))}</span></label>`).join('')}
        <p class="small muted">${tr('Демонстрационный режим: реальные платежи не списываются.', 'Demo mode: no real payments are taken.')}</p>
      </fieldset>
      <fieldset><legend>${tr('Дополнительно', 'Extra')}</legend>
        <div class="field"><label for="c-promo">${tr('Промокод', 'Promo code')}</label><input id="c-promo" name="promo" value="${esc(storage.get('promo', ''))}" autocomplete="off"></div>
        ${u ? `<label class="check"><input type="checkbox" name="useBonus"> ${tr('Списать бонусы', 'Use bonus points')} (${tr('доступно', 'available')}: ${u.bonus || 0})</label>` : ''}
        <div class="field"><label for="c-comment">${tr('Комментарий к заказу', 'Order comment')}</label><textarea id="c-comment" name="comment" style="min-height:80px"></textarea></div>
        ${hasAdult ? `<label class="check"><input type="checkbox" name="age18" ${age18Confirmed() ? 'checked' : ''}> <span>${tr('Подтверждаю, что мне исполнилось 18 лет. Я ознакомился с', 'I confirm that I am 18 or older. I have read the')} <a href="/legal" target="_blank" rel="noopener">${tr('правилами для макетов вооружения', 'rules for replica arms')}</a>.</span></label>` : ''}
        <label class="check"><input type="checkbox" name="agree" required> <span>${tr('Согласен с', 'I agree to the')} <a href="/privacy" target="_blank" rel="noopener">${tr('политикой конфиденциальности', 'privacy policy')}</a> ${tr('и условиями', 'and the')} <a href="/returns" target="_blank" rel="noopener">${tr('возврата', 'returns policy')}</a>.</span></label>
      </fieldset>
      <div class="error-text" role="alert" data-error></div>
      <button class="btn btn-accent" type="submit" id="place-order">${tr('Подтвердить заказ', 'Place order')}</button>
    </form>
    <aside class="summary-card engraved" aria-label="${tr('Итого', 'Summary')}" aria-live="polite"><h2 style="font-size:1.6rem">${tr('Ваш заказ', 'Your order')}</h2>
      ${lines.map((i) => `<div class="sum-row small"><span>${esc(L(map[i.slug].name))} × ${i.qty}${i.size ? ` (${i.size === 'custom' ? tr('по меркам', 'custom') : esc(i.size)})` : ''}</span><span>${money(map[i.slug].price * i.qty)}</span></div>`).join('')}
      <div id="quote-box" style="margin-top:.6rem"></div></aside>
  </div>`;
  function mount(root) {
    const form = $('#checkout-form', root);
    async function refresh() {
      const fd = new FormData(form);
      const box = $('#quote-box', root);
      const method = fd.get('delivery');
      $('#address-box', root).hidden = method === 'pickup';
      try {
        const q = await api('/api/quote', { method: 'POST', body: { items: lines, promo: String(fd.get('promo') || '').trim(), delivery: { method }, useBonus: !!fd.get('useBonus') } });
        box.innerHTML = `<div class="sum-row"><span>${tr('Товары', 'Items')}</span><span>${money(q.subtotal)}</span></div>
          ${q.clubDiscount ? `<div class="sum-row"><span>${tr('Клубная скидка', 'Club discount')} ${q.clubPercent}%</span><span class="minus">−${money(q.clubDiscount)}</span></div>` : ''}
          ${q.promoDiscount ? `<div class="sum-row"><span>${tr('Промокод', 'Promo')}</span><span class="minus">−${money(q.promoDiscount)}</span></div>` : ''}
          ${q.bonusUsed ? `<div class="sum-row"><span>${tr('Бонусы', 'Bonus points')}</span><span class="minus">−${money(q.bonusUsed)}</span></div>` : ''}
          <div class="sum-row"><span>${tr('Доставка', 'Delivery')}</span><span>${q.deliveryPrice ? money(q.deliveryPrice) : tr('бесплатно', 'free')}</span></div>
          <div class="sum-row total"><span>${tr('К оплате', 'To pay')}</span><span>${money(q.total)}</span></div>
          ${state.user ? `<p class="small muted">${tr('Начислим бонусов', 'You will earn')}: ${q.bonusEarn}</p>` : ''}`;
        $('#place-order', root).disabled = false;
      } catch (e) {
        box.innerHTML = `<p class="error-text" role="alert">${esc(e.message)}</p>`;
      }
    }
    form.addEventListener('change', refresh);
    form.addEventListener('input', debounce((e) => e.target.name === 'promo' && refresh(), 400));
    refresh();
  }
  return { title: tr('Оформление заказа', 'Checkout'), description: tr('Доставка, оплата и промокод.', 'Delivery, payment and promo code.'), html, mount };
}
actions['fill-address'] = (el) => {
  const a = state.user && state.user.addresses[Number(el.value)];
  if (!a) return;
  $('#c-city').value = a.city || '';
  $('#c-address').value = a.address || '';
};
actions['cart-qty-set'] = (el) => {
  setCartQty(el.dataset.key, Number(el.value) || 1);
  router.refresh();
};
forms.checkout = async (form) => {
  const err = $('[data-error]', form);
  const fd = new FormData(form);
  err.textContent = '';
  if (!fd.get('agree')) {
    err.textContent = tr('Подтвердите согласие с условиями', 'Please accept the terms');
    return;
  }
  const btn = $('#place-order');
  btn.disabled = true;
  try {
    const { order } = await api('/api/orders', {
      method: 'POST',
      body: {
        items: state.cart, promo: String(fd.get('promo') || '').trim(), useBonus: !!fd.get('useBonus'), age18: !!fd.get('age18'), payment: fd.get('payment'), comment: fd.get('comment'),
        contact: { name: fd.get('name'), email: fd.get('email'), phone: fd.get('phone') }, delivery: { method: fd.get('delivery'), address: fd.get('address'), city: fd.get('city') },
      },
    });
    clearCart();
    storage.set('promo', '');
    if (state.user) router.reloadUser && router.reloadUser();
    router.go(`/order-status?number=${encodeURIComponent(order.number)}&email=${encodeURIComponent(order.contact.email)}&new=1`);
  } catch (e) {
    err.textContent = e.message;
    btn.disabled = false;
  }
};

// =============================== Статус заказа ===============================
const FLOW = ['new', 'confirmed', 'processing', 'shipped', 'delivered'];
export function orderDetails(o, { heading = true } = {}) {
  const idx = Math.max(0, FLOW.indexOf(o.status));
  const at = (s) => (o.timeline || []).find((t) => t.status === s);
  return `<div class="engraved form-card">
    ${heading ? `<div class="row between"><h2 style="margin:0">${tr('Заказ', 'Order')} ${esc(o.number)}</h2><span class="tag tag-ok">${esc(lbl('status', o.status))}</span></div>` : ''}
    <p class="muted">${fmtDate(o.createdAt.slice(0, 10))} · ${o.paid ? tr('оплачен', 'paid') : tr('оплата при получении / по счёту', 'payment on delivery / invoice')}</p>
    <div class="two-col">
      <div><h3>${tr('Статус', 'Status')}</h3><ol class="status-track">${FLOW.map((s, i) => `<li class="${i < idx ? 'done' : i === idx ? 'done current' : ''}"><span>${esc(lbl('status', s))}${at(s) ? ` <span class="small muted">· ${new Date(at(s).at).toLocaleTimeString(state.lang === 'en' ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}</span>` : ''}</span></li>`).join('')}</ol>
        ${o.leadDays ? `<p class="small muted">${tr('В заказе есть позиции под заказ — срок до', 'The order contains made-to-order items — up to')} ${o.leadDays} ${tr('дн.', 'days')}.</p>` : ''}</div>
      <div><h3>${tr('Состав', 'Items')}</h3>${o.items.map((i) => `<div class="sum-row small"><span><a href="/product/${i.slug}">${esc(L(i.name))}</a> × ${i.qty}${i.size ? ` (${i.size === 'custom' ? tr('по меркам', 'custom') : esc(i.size)})` : ''}</span><span>${money(i.sum)}</span></div>`).join('')}
        ${o.clubDiscount ? `<div class="sum-row small"><span>${tr('Клубная скидка', 'Club discount')}</span><span class="minus">−${money(o.clubDiscount)}</span></div>` : ''}${o.promoDiscount ? `<div class="sum-row small"><span>${tr('Промокод', 'Promo')}</span><span class="minus">−${money(o.promoDiscount)}</span></div>` : ''}${o.bonusUsed ? `<div class="sum-row small"><span>${tr('Бонусы', 'Bonus points')}</span><span class="minus">−${money(o.bonusUsed)}</span></div>` : ''}
        <div class="sum-row small"><span>${tr('Доставка', 'Delivery')}</span><span>${o.deliveryPrice ? money(o.deliveryPrice) : tr('бесплатно', 'free')}</span></div>
        <div class="sum-row total"><span>${tr('Итого', 'Total')}</span><span>${money(o.total)}</span></div>
        <p class="small muted">${o.delivery.method === 'pickup' ? tr('Самовывоз', 'Pickup') : esc(`${o.delivery.city ? o.delivery.city + ', ' : ''}${o.delivery.address}`)}</p></div>
    </div></div>`;
}
export async function orderStatusPage({ query }) {
  const number = query.get('number') || '';
  const email = query.get('email') || (state.user ? state.user.email : '');
  let result = '';
  if (number && email) {
    try {
      const o = await api(`/api/orders/lookup?number=${encodeURIComponent(number)}&email=${encodeURIComponent(email)}`);
      result = `${query.get('new') ? `<div class="notice ok" style="margin-bottom:1rem"><strong>${tr('Спасибо за заказ!', 'Thank you for your order!')}</strong>${tr('Мы отправили подтверждение на', 'We sent a confirmation to')} ${esc(o.contact.email)}. ${tr('Номер заказа сохраните — по нему можно узнать статус.', 'Keep your order number — you can use it to check the status.')}</div>` : ''}${orderDetails(o)}`;
    } catch (e) {
      result = `<div class="notice" role="alert"><strong>${tr('Заказ не найден', 'Order not found')}</strong>${esc(e.message)}</div>`;
    }
  }
  const html = `${breadcrumbs([[tr('Статус заказа', 'Order status')]])}${pageHead(tr('Статус заказа', 'Order status'), tr('Введите номер заказа и email, указанный при оформлении.', 'Enter your order number and the email used at checkout.'))}
  <div class="container stack" style="padding-bottom:3rem"><form class="engraved form-card row" method="get" action="/order-status" data-form="order-lookup" style="align-items:flex-end"><div class="field" style="margin:0;flex:1;min-width:200px"><label for="o-num">${tr('Номер заказа', 'Order number')}</label><input id="o-num" name="number" required value="${esc(number)}" placeholder="ПС-2026-0001"></div><div class="field" style="margin:0;flex:1;min-width:200px"><label for="o-email">Email</label><input id="o-email" name="email" type="email" required value="${esc(email)}"></div><button class="btn" type="submit">${tr('Проверить', 'Check')}</button></form>${result}</div>`;
  return { title: tr('Статус заказа', 'Order status'), description: tr('Узнайте, на каком этапе ваш заказ.', 'Find out where your order is.'), html };
}
forms['order-lookup'] = (form) => {
  const fd = new FormData(form);
  router.go(`/order-status?number=${encodeURIComponent(fd.get('number'))}&email=${encodeURIComponent(fd.get('email'))}`);
};

// =============================== Сравнение и избранное ===============================
export async function comparePage() {
  const products = await getProducts();
  const list = state.compare.map((s) => products.find((p) => p.slug === s)).filter(Boolean);
  const rows = [
    [tr('Армия', 'Army'), (p) => lbl('army', p.army)],
    [tr('Род войск', 'Branch'), (p) => lbl('branch', p.branch)],
    [tr('Категория', 'Category'), (p) => lbl('category', p.category)],
    [tr('Аутентичность', 'Authenticity'), (p) => lbl('auth', p.authenticity)],
    [tr('Материалы', 'Materials'), (p) => p.materials.map((m) => lbl('material', m)).join(', ')],
    [tr('Кампании', 'Campaigns'), (p) => p.years.join(', ')],
    [tr('Размеры', 'Sizes'), (p) => p.sizes.join(', ') || '—'],
    [tr('Наличие', 'Availability'), (p) => availInfo(p).text],
    [tr('Рейтинг', 'Rating'), (p) => (p.rating ? `${p.rating} (${p.reviewCount})` : '—')],
    [tr('Цена', 'Price'), (p) => `<strong>${money(p.price)}</strong>`, true],
  ];
  const html = `${breadcrumbs([[tr('Сравнение', 'Compare')]])}${pageHead(tr('Сравнение товаров', 'Compare products'), tr('До четырёх товаров рядом.', 'Up to four products side by side.'))}
  <div class="container" style="padding-bottom:3rem">${list.length ? `<div class="table-wrap"><table class="data compare-table"><thead><tr><th scope="col"><span class="sr-only">${tr('Параметр', 'Feature')}</span></th>${list.map((p) => `<th scope="col"><a href="/product/${p.slug}">${img('product', p.slug, 1, '')}</a><div style="margin:.5rem 0"><a href="/product/${p.slug}">${esc(L(p.name))}</a></div><button class="link-btn small" type="button" data-action="compare-remove" data-slug="${p.slug}">${tr('Убрать', 'Remove')}</button></th>`).join('')}</tr></thead>
    <tbody>${rows.map(([t, f, raw]) => `<tr><th scope="row">${t}</th>${list.map((p) => `<td>${raw ? f(p) : esc(f(p))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : `<div class="empty"><h2>${tr('Нечего сравнивать', 'Nothing to compare')}</h2><p>${tr('Нажмите значок сравнения на карточках товаров.', 'Press the compare icon on product cards.')}</p><a class="btn" href="/catalog">${tr('В каталог', 'To the catalogue')}</a></div>`}</div>`;
  return { title: tr('Сравнение товаров', 'Compare products'), description: tr('Сравните характеристики выбранных товаров.', 'Compare features of selected products.'), html };
}
actions['compare-remove'] = (el) => {
  toggleCompare(el.dataset.slug);
  router.refresh();
};

export async function favoritesView() {
  const products = await getProducts();
  const list = state.favs.map((s) => products.find((p) => p.slug === s)).filter(Boolean);
  return list.length
    ? `<div class="grid product-grid">${list.map(productCard).join('')}</div>`
    : `<div class="empty"><h3>${tr('Список желаний пуст', 'Your wish list is empty')}</h3><p>${tr('Нажмите сердечко на карточке товара, чтобы сохранить его.', 'Press the heart on a product card to save it.')}</p><a class="btn" href="/catalog">${tr('В каталог', 'To the catalogue')}</a></div>`;
}
export async function favoritesPage() {
  const body = await favoritesView();
  return { title: tr('Избранное', 'Favourites'), description: tr('Список желаний.', 'Wish list.'), html: `${breadcrumbs([[tr('Избранное', 'Favourites')]])}${pageHead(tr('Избранное', 'Favourites'), tr('Товары, которые вы отложили на потом.', 'Products you have saved for later.'))}<div class="container" style="padding-bottom:3rem">${body}</div>` };
}

// Реэкспорт для кабинета
export { reviewCard };
