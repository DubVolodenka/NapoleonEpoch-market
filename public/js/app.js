// Точка входа: маршрутизатор, шапка и подвал, тема и язык, живой поиск, чат, делегирование событий.
import {
  $, $$, esc, tr, state, storage, api, subscribe, notify, icon, cartCount, router, debounce, clearCache, closeModal,
} from './core.js';
import { actions, forms } from './ui.js';
import * as shop from './pages-shop.js';
import * as content from './pages-content.js';
import * as account from './pages-account.js';

// ---------- Маршруты ----------
const routes = [
  ['/', shop.homePage], ['/catalog', shop.catalogPage], ['/product/:slug', shop.productPage], ['/cart', shop.cartPage], ['/checkout', shop.checkoutPage],
  ['/order-status', shop.orderStatusPage], ['/compare', shop.comparePage], ['/favorites', shop.favoritesPage],
  ['/services', content.servicesPage], ['/workshops', content.workshopsPage], ['/workshops/:slug', content.workshopPage],
  ['/blog', content.blogPage], ['/blog/:slug', content.articlePage], ['/events', content.eventsPage], ['/clubs', content.clubsPage],
  ['/builder', content.builderPage], ['/size-calculator', content.sizeCalcPage], ['/search', content.searchPage], ['/faq', content.faqPage], ['/reviews', content.reviewsPage],
  ['/contacts', content.contactsPage], ['/login', account.loginPage], ['/account', account.accountPage], ['/account/:tab', account.accountPage],
  ...['about', 'delivery', 'returns', 'privacy', 'legal'].map((n) => ['/' + n, (ctx) => content.staticPage({ ...ctx, name: n })]),
].map(([pattern, handler]) => ({ re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '/?$'), handler }));

const SITE = () => tr('По стопам истории', 'Footsteps of History');
const app = $('#app');
let renderId = 0;

function setMeta(page, path) {
  const title = path === '/' ? page.title : `${page.title} — ${SITE()}`;
  document.title = title;
  const set = (sel, attr, val) => { const el = $(sel); if (el) el.setAttribute(attr, val); };
  set('meta[name="description"]', 'content', page.description || '');
  set('meta[property="og:title"]', 'content', title);
  set('meta[property="og:description"]', 'content', page.description || '');
  set('meta[property="og:url"]', 'content', location.origin + path);
  set('link[rel="canonical"]', 'href', location.origin + path);
}

async function render({ keepScroll = false, scroll = true } = {}) {
  const id = ++renderId;
  const url = new URL(location.href);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  let page = null;
  const y = window.scrollY;
  app.setAttribute('aria-busy', 'true');
  for (const r of routes) {
    const m = path.match(r.re);
    if (!m) continue;
    try {
      page = await r.handler({ params: m.groups || {}, query: url.searchParams, path });
    } catch (e) {
      console.error(e);
      page = { title: tr('Ошибка', 'Error'), description: '', html: `<div class="container empty" style="margin:3rem auto" role="alert"><h1>${tr('Что-то пошло не так', 'Something went wrong')}</h1><p>${esc(e.message)}</p><button class="btn" type="button" data-action="reload">${tr('Попробовать снова', 'Try again')}</button></div>` };
    }
    break;
  }
  if (id !== renderId) return;
  if (page && page.skip) return;
  if (!page) page = content.notFoundPage();
  app.innerHTML = page.html;
  app.removeAttribute('aria-busy');
  app.__catalog = undefined;
  if (page.mount) page.mount(app);
  setMeta(page, path);
  highlightNav(path);
  if (keepScroll) window.scrollTo(0, y);
  else if (scroll) {
    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }
}
function navigate(url, { replace = false } = {}) {
  const u = new URL(url, location.origin);
  if (u.origin !== location.origin) return (location.href = url);
  history[replace ? 'replaceState' : 'pushState'](null, '', u.pathname + u.search + u.hash);
  closeMobileNav();
  render().then(() => $('#main') && $('#main').focus({ preventScroll: true }));
}
router.go = navigate;
router.refresh = () => render({ keepScroll: true });
window.addEventListener('popstate', () => render({ scroll: false }));

// ---------- Шапка ----------
const NAV = () => [['/catalog', tr('Каталог', 'Catalogue')], ['/services', tr('Услуги', 'Services')], ['/workshops', tr('Мастер-классы', 'Workshops')], ['/blog', tr('Энциклопедия', 'Encyclopedia')], ['/events', tr('События', 'Events')], ['/builder', tr('Собери образ', 'Build a look')]];

function renderHeader() {
  const links = NAV();
  $('#header').innerHTML = `
  <div class="topbar"><div class="container"><span>${tr('Бесплатная доставка от 20 000 ₽ · скидки для клубов до 12%', 'Free delivery from 20,000 ₽ · club discounts up to 12%')}</span><span class="hide-sm"><a href="/clubs">${tr('Клубам', 'For clubs')}</a> · <a href="/delivery">${tr('Доставка', 'Delivery')}</a> · <a href="/order-status">${tr('Статус заказа', 'Order status')}</a></span></div></div>
  <header class="site-header"><div class="container">
    <button class="icon-btn menu-toggle" type="button" data-action="menu" aria-expanded="false" aria-controls="mobile-nav" aria-label="${tr('Меню', 'Menu')}">${icon('menu', 24)}</button>
    <a class="logo" href="/" aria-label="${SITE()} — ${tr('на главную', 'home')}">${icon('star5', 30)}<span>${SITE()}<small>${tr('Реконструкция 1799–1815', 'Reenactment 1799–1815')}</small></span></a>
    <nav class="nav" aria-label="${tr('Основная навигация', 'Main navigation')}">${links.map(([h, t]) => `<a href="${h}" data-nav="${h}">${t}</a>`).join('')}</nav>
    <div class="search-wrap" role="search">${icon('search', 18)}<label class="sr-only" for="q-desktop">${tr('Поиск по сайту', 'Site search')}</label>
      <input id="q-desktop" type="search" autocomplete="off" placeholder="${tr('Поиск: мундир, сабля…', 'Search: coat, sabre…')}" role="combobox" aria-expanded="false" aria-controls="sg-desktop" aria-autocomplete="list"><div class="suggest" id="sg-desktop" role="listbox" hidden></div></div>
    <div class="header-actions">
      <button class="icon-btn lang-btn" type="button" data-action="lang" aria-label="${tr('Switch to English', 'Переключить на русский')}" title="RU / EN">${state.lang === 'ru' ? 'EN' : 'RU'}</button>
      <button class="icon-btn" type="button" data-action="theme" aria-label="${state.theme === 'dark' ? tr('Светлая тема', 'Light theme') : tr('Тёмная тема', 'Dark theme')}" aria-pressed="${state.theme === 'dark'}">${icon(state.theme === 'dark' ? 'sun' : 'moon', 22)}</button>
      <a class="icon-btn" href="/favorites" aria-label="${tr('Избранное', 'Favourites')}">${icon('heart', 22)}<span class="badge-count" id="cnt-fav" hidden></span></a>
      <a class="icon-btn" href="/compare" aria-label="${tr('Сравнение', 'Compare')}">${icon('compare', 22)}<span class="badge-count" id="cnt-cmp" hidden></span></a>
      <a class="icon-btn" href="/cart" aria-label="${tr('Корзина', 'Cart')}">${icon('cart', 22)}<span class="badge-count" id="cnt-cart" hidden></span></a>
      <a class="icon-btn" id="acc-link" href="/account" aria-label="${tr('Личный кабинет', 'My account')}">${icon('user', 22)}</a>
    </div></div>
    <div class="mobile-nav" id="mobile-nav" hidden><div class="container"><div class="mobile-search" role="search"><label class="sr-only" for="q-mobile">${tr('Поиск по сайту', 'Site search')}</label><input id="q-mobile" type="search" autocomplete="off" placeholder="${tr('Поиск по сайту', 'Site search')}" role="combobox" aria-expanded="false" aria-controls="sg-mobile" aria-autocomplete="list"><div class="suggest" id="sg-mobile" role="listbox" hidden></div></div>
      ${links.map(([h, t]) => `<a href="${h}" data-nav="${h}">${t}</a>`).join('')}<a href="/clubs">${tr('Клубам', 'For clubs')}</a><a href="/faq">${tr('Вопросы и ответы', 'FAQ')}</a></div></div>
  </header>`;
  setupSearch($('#q-desktop'), $('#sg-desktop'));
  setupSearch($('#q-mobile'), $('#sg-mobile'));
  updateBadges();
  highlightNav(location.pathname);
}
function updateBadges() {
  const set = (id, n) => { const el = $(id); if (!el) return; el.textContent = n; el.hidden = !n; };
  set('#cnt-cart', cartCount());
  set('#cnt-fav', state.favs.length);
  set('#cnt-cmp', state.compare.length);
  const a = $('#acc-link');
  if (a) {
    a.setAttribute('aria-label', state.user ? `${tr('Личный кабинет', 'My account')}: ${state.user.name}` : tr('Войти', 'Sign in'));
    a.href = state.user ? '/account' : '/login';
    a.classList.toggle('active', !!state.user);
  }
}
function highlightNav(path) {
  $$('[data-nav]').forEach((a) => {
    const on = path === a.dataset.nav || path.startsWith(a.dataset.nav + '/');
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}
function closeMobileNav() {
  const m = $('#mobile-nav');
  if (m && !m.hidden) {
    m.hidden = true;
    const t = $('.menu-toggle');
    if (t) t.setAttribute('aria-expanded', 'false');
  }
}
actions.menu = (el) => {
  const m = $('#mobile-nav');
  m.hidden = !m.hidden;
  el.setAttribute('aria-expanded', String(!m.hidden));
};

// ---------- Живой поиск с подсказками ----------
function setupSearch(input, list) {
  if (!input) return;
  let items = [];
  let active = -1;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  const typeLabel = { product: tr('Товары', 'Products'), article: tr('Статьи', 'Articles'), workshop: tr('Мастер-классы', 'Workshops'), service: tr('Услуги', 'Services') };
  const setActive = (i) => {
    active = i;
    $$('[role="option"]', list).forEach((o, k) => o.setAttribute('aria-selected', String(k === i)));
    const cur = $$('[role="option"]', list)[i];
    if (cur) input.setAttribute('aria-activedescendant', cur.id);
  };
  const run = debounce(async () => {
    const q = input.value.trim();
    if (q.length < 2) return close();
    try {
      const res = await api(`/api/search?q=${encodeURIComponent(q)}&lang=${state.lang}`);
      if (input.value.trim() !== q) return;
      const top = ['product', 'workshop', 'article', 'service'].flatMap((t) => res.items.filter((i) => i.type === t).slice(0, 3));
      items = top;
      let html = '';
      if (res.suggestion) html += `<div class="note">${tr('Возможно, вы искали', 'Did you mean')}: <a href="/search?q=${encodeURIComponent(res.suggestion)}"><strong>${esc(res.suggestion)}</strong></a>?</div>`;
      if (!top.length) html += `<div class="note">${tr('Ничего не найдено по запросу', 'Nothing found for')} «${esc(q)}». ${tr('Проверьте написание или откройте', 'Check the spelling or open the')} <a href="/catalog">${tr('каталог', 'catalogue')}</a>.</div>`;
      let n = 0, last = '';
      top.forEach((it) => {
        if (it.type !== last) { html += `<div class="group" role="presentation">${typeLabel[it.type]}</div>`; last = it.type; }
        html += `<a role="option" id="${list.id}-o${n}" aria-selected="false" href="${it.url}" data-sg="${n}"><span>${esc(it.title)}</span>${it.price ? `<span class="muted small">${it.type === 'service' ? tr('от ', 'from ') : ''}${new Intl.NumberFormat(state.lang === 'en' ? 'en-US' : 'ru-RU').format(it.price)} ₽</span>` : ''}</a>`;
        n++;
      });
      if (res.total) html += `<a href="/search?q=${encodeURIComponent(q)}" data-sg-all style="justify-content:center;color:var(--accent);font-weight:600">${tr('Все результаты', 'All results')} (${res.total})</a>`;
      list.innerHTML = html;
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      active = -1;
    } catch { close(); }
  }, 160);
  input.addEventListener('input', run);
  input.addEventListener('focus', () => input.value.trim().length >= 2 && run());
  input.addEventListener('keydown', (e) => {
    const opts = $$('[role="option"]', list);
    if (e.key === 'ArrowDown' && opts.length) { e.preventDefault(); setActive((active + 1) % opts.length); }
    else if (e.key === 'ArrowUp' && opts.length) { e.preventDefault(); setActive((active - 1 + opts.length) % opts.length); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'Enter') {
      e.preventDefault();
      const target = active >= 0 && items[active] ? items[active].url : '/search?q=' + encodeURIComponent(input.value.trim());
      close();
      if (input.value.trim() || active >= 0) navigate(target);
    }
  });
  document.addEventListener('click', (e) => { if (!list.contains(e.target) && e.target !== input) close(); });
  list.addEventListener('click', () => { close(); input.value = ''; });
}

// ---------- Подвал ----------
function renderFooter() {
  const col = (title, links) => `<div><h2>${title}</h2><ul>${links.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul></div>`;
  $('#footer').innerHTML = `<footer class="site-footer"><div class="container"><div class="footer-grid">
    <div><a class="logo" href="/" style="color:#f4ecd6">${icon('star5', 30)}<span>${SITE()}</span></a><p style="margin-top:1rem;font-size:.95rem">${tr('Форма, снаряжение и макеты для реконструкторов эпохи 1799–1815. Шьём по источникам, ничего не придумываем.', 'Uniforms, gear and replicas for reenactors of 1799–1815. We sew from sources and invent nothing.')}</p></div>
    ${col(tr('Покупателям', 'Customers'), [['/catalog', tr('Каталог', 'Catalogue')], ['/delivery', tr('Доставка и оплата', 'Delivery and payment')], ['/returns', tr('Возврат', 'Returns')], ['/faq', tr('Вопросы и ответы', 'FAQ')], ['/order-status', tr('Статус заказа', 'Order status')], ['/size-calculator', tr('Калькулятор размера', 'Size calculator')]])}
    ${col(tr('Компания', 'Company'), [['/about', tr('О нас', 'About us')], ['/contacts', tr('Контакты', 'Contacts')], ['/clubs', tr('Клубам и бонусы', 'Clubs and bonuses')], ['/reviews', tr('Отзывы', 'Reviews')], ['/blog', tr('Энциклопедия', 'Encyclopedia')], ['/events', tr('Календарь событий', 'Events calendar')]])}
    ${col(tr('Правовая информация', 'Legal'), [['/privacy', tr('Политика конфиденциальности', 'Privacy policy')], ['/legal', tr('Макеты вооружения: 18+', 'Replica arms: 18+')], ['/returns', tr('Условия возврата', 'Returns policy')]])}
  </div><div class="footer-bottom"><span>© ${new Date().getFullYear()} ${SITE()}</span><span>${tr('Макеты вооружения — нерабочие копии, продаются лицам от 18 лет.', 'Replica arms are non-functional copies sold to persons aged 18+.')}</span></div></div></footer>`;
}

// ---------- Чат с мастером ----------
function renderChat() {
  const open = $('#chat-box') && !$('#chat-box').hidden;
  $('#chat').innerHTML = `<button class="chat-fab" type="button" data-action="toggle-chat" aria-expanded="${!!open}" aria-controls="chat-box">${icon('chat', 20)} ${tr('Написать мастеру', 'Ask the master')}</button>
  <div class="chat-box" id="chat-box" role="dialog" aria-label="${tr('Быстрая связь с мастером', 'Quick message to the master')}" ${open ? '' : 'hidden'}>
    <header><strong>${tr('Мастер на связи', 'The master is online')}</strong><button type="button" data-action="toggle-chat" aria-label="${tr('Закрыть', 'Close')}">${icon('close', 18)}</button></header>
    <div class="chat-body"><div class="bubble">${tr('Здравствуйте! Подскажу по размеру, историчности и срокам пошива. Оставьте контакт — отвечу в течение рабочего дня.', 'Hello! I can help with size, authenticity and tailoring times. Leave your contact — I will reply within one working day.')}</div>${content.contactFormHtml('chat')}</div></div>`;
}
actions['toggle-chat'] = () => {
  const box = $('#chat-box');
  box.hidden = !box.hidden;
  $('.chat-fab').setAttribute('aria-expanded', String(!box.hidden));
  if (!box.hidden) $('input,textarea', box).focus();
};
actions['open-chat'] = () => { const box = $('#chat-box'); if (box.hidden) actions['toggle-chat'](); };
actions['close-modal'] = () => closeModal();
actions.reload = () => router.refresh();

// ---------- Тема и язык ----------
function applyTheme(theme, persist) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0c1220' : '#14264d');
  if (persist) storage.set('theme', theme);
}
actions.theme = () => {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
  renderHeader();
  $('[data-action="theme"]').focus();
};
actions.lang = () => {
  state.lang = state.lang === 'ru' ? 'en' : 'ru';
  storage.set('lang', state.lang);
  document.cookie = `lang=${state.lang}; path=/; max-age=31536000; SameSite=Lax`;
  document.documentElement.lang = state.lang;
  clearCache();
  renderChrome();
  render({ keepScroll: true });
  $('[data-action="lang"]').focus();
};
if (!storage.get('theme', null)) {
  // Следуем системной теме, пока пользователь не выбрал свою
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!storage.get('theme', null)) { applyTheme(e.matches ? 'dark' : 'light', false); renderHeader(); }
  });
}

function renderChrome() {
  renderHeader();
  renderFooter();
  renderChat();
  $('.skip-link').textContent = tr('Перейти к содержимому', 'Skip to content');
}

// ---------- Делегирование событий ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el && actions[el.dataset.action] && !el.matches('select')) {
    if (el.tagName === 'A' && !el.getAttribute('href')) e.preventDefault();
    actions[el.dataset.action](el, e);
    if (el.tagName === 'BUTTON' || !el.getAttribute('href')) return;
  }
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute('href');
  if (!href.startsWith('/') || href.startsWith('//') || a.target === '_blank' || a.hasAttribute('download')) return;
  e.preventDefault();
  navigate(href);
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-action-change], select[data-action]');
  if (!el) return;
  const name = el.dataset.actionChange || el.dataset.action;
  if (actions[name]) actions[name](el, e);
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form || !forms[form.dataset.form]) return;
  e.preventDefault();
  forms[form.dataset.form](form, e);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const box = $('#chat-box');
    if (box && !box.hidden && !$('.modal')) actions['toggle-chat']();
    closeMobileNav();
  }
});
subscribe(updateBadges);

// ---------- Запуск ----------
(async function init() {
  document.documentElement.lang = state.lang;
  document.cookie = `lang=${state.lang}; path=/; max-age=31536000; SameSite=Lax`;
  applyTheme(state.theme, false);
  try {
    const { user } = await api('/api/me');
    if (user) await account.applyUser(user);
  } catch { /* гость */ }
  renderChrome();
  await render({ scroll: false });
  if (location.hash) {
    const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t) t.scrollIntoView();
  }
  // Корзина: убрать товары, которых больше нет в каталоге
  try {
    const slugs = new Set((await api('/api/products')).map((p) => p.slug));
    const clean = state.cart.filter((i) => slugs.has(i.slug));
    if (clean.length !== state.cart.length) { state.cart = clean; storage.set('cart', clean); notify(); }
  } catch { /* не критично */ }
})();
