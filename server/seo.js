'use strict';
/**
 * SEO: мета-теги, Open Graph, микроразметка schema.org и базовое содержимое страницы
 * для поисковых роботов. Вставляется в public/index.html на стороне сервера.
 */
const store = require('./store');
const api = require('./api');

const SITE = { ru: 'По стопам истории', en: 'Footsteps of History' };
const SLOGAN = {
  ru: 'Форма, снаряжение и макеты для реконструкторов эпохи 1799–1815',
  en: 'Uniforms, gear and replicas for Napoleonic reenactors, 1799–1815',
};

const PAGES = {
  '/': { ru: [SITE.ru + ' — магазин для реконструкторов наполеоновских войн', SLOGAN.ru + '. Пошив по меркам, мастер-классы, консультации по историчности.'], en: [SITE.en + ' — Napoleonic reenactment shop', SLOGAN.en + '. Made-to-measure tailoring, workshops and authenticity advice.'] },
  '/catalog': { ru: ['Каталог формы, снаряжения и макетов', 'Мундиры, кивера, ранцы и макеты вооружения Франции, России, Англии, Пруссии и Австрии.'], en: ['Catalogue of uniforms, gear and replicas', 'Coats, shakos, packs and replica arms of France, Russia, Britain, Prussia and Austria.'] },
  '/services': { ru: ['Услуги: пошив, ремонт, консультации', 'Индивидуальный пошив по меркам, ремонт и реставрация формы, консультации по историчности.'], en: ['Services: tailoring, repair, consultations', 'Made-to-measure tailoring, uniform restoration and authenticity consultations.'] },
  '/workshops': { ru: ['Мастер-классы для реконструкторов', 'Пошив, работа с кожей, строевая подготовка и история быта — очно и онлайн.'], en: ['Workshops for reenactors', 'Sewing, leatherwork, drill and daily-life history — in person and online.'] },
  '/blog': { ru: ['Энциклопедия и блог', 'Статьи об истории формы, гайды по сборке комплекта и разборы источников.'], en: ['Encyclopedia and blog', 'Articles on uniform history, kit-building guides and source reviews.'] },
  '/events': { ru: ['Календарь фестивалей и реконструкций', 'Бородино, Ватерлоо, Аустерлиц и другие события — успейте заказать форму вовремя.'], en: ['Festival and reenactment calendar', 'Borodino, Waterloo, Austerlitz and more — order your kit in time.'] },
  '/builder': { ru: ['Собери образ — конструктор комплекта', 'Выберите армию, год и род войск — получите список предметов для комплекта.'], en: ['Build your look — kit builder', 'Choose army, year and branch to get a list of items for your kit.'] },
  '/size-calculator': { ru: ['Калькулятор размера', 'Подберём размер по меркам или предложим индивидуальный пошив.'], en: ['Size calculator', 'We will suggest a size from your measurements or offer tailoring.'] },
  '/clubs': { ru: ['Скидки и бонусы для клубов', 'Групповые заказы со скидкой до 12% и бонусная программа.'], en: ['Club discounts and bonuses', 'Group orders with up to 12% off and a loyalty programme.'] },
  '/about': { ru: ['О нас', 'Мастерская и магазин для реконструкторов: история, команда и принципы работы.'], en: ['About us', 'A workshop and shop for reenactors: our story, team and principles.'] },
  '/contacts': { ru: ['Контакты', 'Адрес, телефон, email и форма быстрой связи с мастером.'], en: ['Contacts', 'Address, phone, email and a quick message form for the master.'] },
  '/delivery': { ru: ['Доставка и оплата', 'Способы доставки, сроки и варианты оплаты.'], en: ['Delivery and payment', 'Shipping methods, terms and payment options.'] },
  '/returns': { ru: ['Возврат и обмен', 'Условия возврата готовых товаров и переделки пошитых по мерке.'], en: ['Returns and exchange', 'Return conditions for ready-made items and alterations for tailored ones.'] },
  '/privacy': { ru: ['Политика конфиденциальности', 'Как мы храним и используем ваши данные.'], en: ['Privacy policy', 'How we store and use your data.'] },
  '/legal': { ru: ['Правовая информация о макетах вооружения', 'Ограничения, возрастной ценз 18+ и правила хранения и перевозки макетов.'], en: ['Legal information on replica arms', 'Restrictions, 18+ age limit and rules for storing and carrying replicas.'] },
  '/faq': { ru: ['Частые вопросы', 'Ответы о размерах, сроках пошива, доставке, возврате, историчности и макетах вооружения.'], en: ['FAQ', 'Answers about sizes, tailoring times, delivery, returns, authenticity and replica arms.'] },
  '/reviews': { ru: ['Отзывы', 'Отзывы покупателей и участников мастер-классов.'], en: ['Reviews', 'Reviews from customers and workshop participants.'] },
  '/favorites': { ru: ['Избранное', 'Список желаний.'], en: ['Favourites', 'Wish list.'] },
  '/cart': { ru: ['Корзина', 'Ваши выбранные товары.'], en: ['Cart', 'Your selected items.'] },
  '/checkout': { ru: ['Оформление заказа', 'Доставка, оплата и промокод.'], en: ['Checkout', 'Delivery, payment and promo code.'] },
  '/search': { ru: ['Поиск по сайту', 'Поиск товаров, статей, мастер-классов и услуг.'], en: ['Site search', 'Search products, articles, workshops and services.'] },
  '/compare': { ru: ['Сравнение товаров', 'Сравните характеристики выбранных товаров.'], en: ['Compare products', 'Compare features of selected products.'] },
  '/login': { ru: ['Вход и регистрация', 'Личный кабинет реконструктора.'], en: ['Sign in and register', 'Your reenactor account.'] },
  '/account': { ru: ['Личный кабинет', 'Заказы, мерки, избранное и записи на мастер-классы.'], en: ['My account', 'Orders, measurements, favourites and workshop bookings.'] },
  '/order-status': { ru: ['Статус заказа', 'Узнайте, на каком этапе ваш заказ.'], en: ['Order status', 'Find out where your order is.'] },
};

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
const AVAIL = { in_stock: 'InStock', made_to_order: 'PreOrder', preorder: 'PreOrder', out_of_stock: 'OutOfStock' };

/** Вернуть данные мета-разметки для пути. */
function pageMeta(pathname, lang, origin) {
  const l = lang === 'en' ? 'en' : 'ru';
  const path = pathname.replace(/\/+$/, '') || '/';
  const meta = { status: 200, title: '', description: '', image: origin + '/img/og/default.svg', type: 'website', jsonLd: [], body: '' };
  let m;

  if ((m = path.match(/^\/product\/([^/]+)$/))) {
    const p = api.productsView().find((x) => x.slug === m[1]);
    if (p) {
      meta.title = p.name[l];
      meta.description = p.summary[l];
      meta.image = `${origin}/img/product/${p.slug}/1.svg?l=${l}`;
      meta.type = 'product';
      const reviews = api.reviewsFor(p.slug);
      meta.jsonLd.push({
        '@context': 'https://schema.org', '@type': 'Product', name: p.name[l], description: p.description[l], image: meta.image, sku: 'PS-' + String(p.id).padStart(4, '0'),
        brand: { '@type': 'Brand', name: SITE[l] }, category: p.category, material: p.materials.join(', '),
        offers: { '@type': 'Offer', url: origin + path, priceCurrency: 'RUB', price: p.price, availability: 'https://schema.org/' + AVAIL[p.availability], itemCondition: 'https://schema.org/NewCondition' },
        ...(p.rating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviewCount }, review: reviews.slice(0, 5).map((r) => ({ '@type': 'Review', author: { '@type': 'Person', name: r.name }, reviewRating: { '@type': 'Rating', ratingValue: r.rating }, reviewBody: typeof r.text === 'string' ? r.text : r.text[l] })) } : {}),
      });
      meta.body = `<h1>${esc(p.name[l])}</h1><p>${esc(p.description[l])}</p><p>${esc(p.source[l])}</p><p>${money(p.price)}</p>`;
      return finish(meta, l, origin, path);
    }
    meta.status = 404;
  } else if ((m = path.match(/^\/blog\/([^/]+)$/))) {
    const a = store.read('articles').find((x) => x.slug === m[1]);
    if (a) {
      meta.title = a.title[l];
      meta.description = a.excerpt[l];
      meta.type = 'article';
      meta.image = `${origin}/img/article/${a.slug}/1.svg?l=${l}`;
      meta.jsonLd.push({ '@context': 'https://schema.org', '@type': 'Article', headline: a.title[l], description: a.excerpt[l], image: meta.image, datePublished: a.date, author: { '@type': 'Organization', name: SITE[l] }, inLanguage: l });
      meta.body = `<h1>${esc(a.title[l])}</h1>` + a.body[l].map((t) => (t.startsWith('## ') ? `<h2>${esc(t.slice(3))}</h2>` : `<p>${esc(t)}</p>`)).join('');
      return finish(meta, l, origin, path);
    }
    meta.status = 404;
  } else if ((m = path.match(/^\/workshops\/([^/]+)$/))) {
    const w = api.workshopsView().find((x) => x.slug === m[1]);
    if (w) {
      meta.title = w.title[l];
      meta.description = w.summary[l];
      meta.image = `${origin}/img/workshop/${w.slug}/1.svg?l=${l}`;
      meta.jsonLd.push({
        '@context': 'https://schema.org', '@type': 'Event', name: w.title[l], description: w.summary[l], startDate: `${w.date}T${w.time}`, image: meta.image,
        eventAttendanceMode: w.format === 'online' ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
        eventStatus: 'https://schema.org/EventScheduled', location: { '@type': w.format === 'online' ? 'VirtualLocation' : 'Place', name: w.city[l], url: origin + path },
        offers: { '@type': 'Offer', price: w.price, priceCurrency: 'RUB', availability: w.free ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut', url: origin + path }, organizer: { '@type': 'Organization', name: SITE[l] },
      });
      meta.body = `<h1>${esc(w.title[l])}</h1><p>${esc(w.summary[l])}</p><p>${esc(w.date)} ${esc(w.time)} · ${esc(w.city[l])} · ${money(w.price)}</p>`;
      return finish(meta, l, origin, path);
    }
    meta.status = 404;
  } else if (path.startsWith('/account/')) {
    const base = PAGES['/account'][l];
    meta.title = base[0];
    meta.description = base[1];
  } else if (PAGES[path]) {
    meta.title = PAGES[path][l][0];
    meta.description = PAGES[path][l][1];
    if (path === '/') {
      meta.jsonLd.push(
        { '@context': 'https://schema.org', '@type': 'Organization', name: SITE[l], url: origin, logo: origin + '/img/og/default.svg', description: SLOGAN[l] },
        { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE[l], url: origin, potentialAction: { '@type': 'SearchAction', target: origin + '/search?q={search_term_string}', 'query-input': 'required name=search_term_string' } },
      );
      meta.body = `<h1>${esc(SITE[l])}</h1><p>${esc(SLOGAN[l])}</p>`;
    }
    if (path === '/' || path === '/catalog') {
      meta.body = (meta.body || `<h1>${esc(meta.title)}</h1>`) + '<ul>' + api.productsView().map((p) => `<li><a href="/product/${p.slug}">${esc(p.name[l])}</a> — ${money(p.price)}</li>`).join('') + '</ul>';
    }
    if (path === '/blog') meta.body = `<h1>${esc(meta.title)}</h1><ul>` + store.read('articles').map((a) => `<li><a href="/blog/${a.slug}">${esc(a.title[l])}</a></li>`).join('') + '</ul>';
    if (path === '/workshops') meta.body = `<h1>${esc(meta.title)}</h1><ul>` + api.workshopsView().map((w) => `<li><a href="/workshops/${w.slug}">${esc(w.title[l])}</a> — ${esc(w.date)}</li>`).join('') + '</ul>';
    if (path === '/search') meta.jsonLd = [];
  } else {
    meta.status = 404;
    meta.title = l === 'en' ? 'Page not found' : 'Страница не найдена';
    meta.description = meta.title;
  }
  return finish(meta, l, origin, path);
}

function finish(meta, l, origin, path) {
  if (!meta.title) meta.title = l === 'en' ? 'Page not found' : 'Страница не найдена';
  meta.fullTitle = path === '/' ? meta.title : `${meta.title} — ${SITE[l]}`;
  meta.canonical = origin + (path === '/' ? '/' : path);
  return meta;
}

/** Подставить мета-теги в HTML-шаблон. */
function render(template, meta, lang, origin) {
  const l = lang === 'en' ? 'en' : 'ru';
  const tags = [
    `<title>${esc(meta.fullTitle)}</title>`,
    `<meta name="description" content="${esc(meta.description)}">`,
    `<link rel="canonical" href="${esc(meta.canonical)}">`,
    `<meta property="og:site_name" content="${esc(SITE[l])}">`,
    `<meta property="og:type" content="${meta.type === 'product' ? 'product' : meta.type === 'article' ? 'article' : 'website'}">`,
    `<meta property="og:title" content="${esc(meta.fullTitle)}">`,
    `<meta property="og:description" content="${esc(meta.description)}">`,
    `<meta property="og:url" content="${esc(meta.canonical)}">`,
    `<meta property="og:image" content="${esc(meta.image)}">`,
    `<meta property="og:locale" content="${l === 'en' ? 'en_US' : 'ru_RU'}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    ...meta.jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ].join('\n');
  return template
    .replace('<html lang="ru"', `<html lang="${l}"`)
    .replace('<!--SEO-->', tags)
    .replace('<!--SSR-->', meta.body ? `<div class="ssr-fallback container">${meta.body}</div>` : '');
}

function sitemap(origin) {
  const urls = Object.keys(PAGES).filter((p) => !['/cart', '/checkout', '/account', '/login', '/search', '/order-status', '/compare'].includes(p));
  api.productsView().forEach((p) => urls.push('/product/' + p.slug));
  store.read('articles').forEach((a) => urls.push('/blog/' + a.slug));
  store.read('workshops').forEach((w) => urls.push('/workshops/' + w.slug));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${origin}${u}</loc></url>`).join('\n')}\n</urlset>`;
}

module.exports = { pageMeta, render, sitemap, SITE };
