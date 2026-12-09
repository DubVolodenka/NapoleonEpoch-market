// Контентные страницы: услуги, мастер-классы, блог, события, клубы, конструктор образа, калькулятор размера, поиск, статические страницы.
import {
  $, $$, esc, tr, L, money, fmtDate, icon, ornament, img, lbl, LABELS, state, api, getProducts, getConfig, storage, toast, router, plural, debounce, addToCart, askAge18, openModal, closeModal,
} from './core.js';
import {
  actions, forms, authTag, availInfo, breadcrumbs, sectionHead, pageHead, productCard, workshopCard, articleCard, faqBlock, reviewsSection, newsletterBlock, stars,
} from './ui.js';
import { recommend, MEASURE_FIELDS } from './sizes.js';

const DAY = 864e5;
const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const dateOf = (iso) => new Date(iso + 'T00:00:00');
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// =============================== События: «успеете ли с заказом» ===============================
const TAILOR_DAYS = 35; // пошив + доставка
const READY_DAYS = 7; // готовая вещь + доставка
export const orderDeadline = (e) => iso(new Date(dateOf(e.date).getTime() - TAILOR_DAYS * DAY));
export function eventBadge(e) {
  const left = Math.ceil((dateOf(e.date) - today()) / DAY);
  if (left >= TAILOR_DAYS + 5) return `<span class="tag tag-ok">${tr('Успеете с пошивом', 'Time for tailoring')}</span>`;
  if (left >= READY_DAYS) return `<span class="tag tag-warn">${tr('Успеете с готовым', 'Ready-made only')}</span>`;
  return `<span class="tag tag-age">${tr('Не успеть с доставкой', 'Too late to ship')}</span>`;
}

// =============================== Календарная сетка ===============================
/**
 * Универсальный месячный календарь. items: [{date:'YYYY-MM-DD', label, href, cls}]
 * Возвращает HTML-обёртку и функцию mount(root), которая оживляет переключение месяцев.
 */
export function calendarWidget(items, startIso) {
  const start = startIso ? dateOf(startIso) : today();
  const id = 'cal' + Math.random().toString(36).slice(2, 7);
  function grid(y, m) {
    const first = new Date(y, m, 1);
    const offset = (first.getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(state.lang === 'en' ? 'en-GB' : 'ru-RU', { weekday: 'short' }));
    let cells = '';
    for (let i = 0; i < Math.ceil((offset + days) / 7) * 7; i++) {
      const d = i - offset + 1;
      if (i % 7 === 0) cells += '<tr>';
      if (d < 1 || d > days) cells += '<td class="out"></td>';
      else {
        const key = iso(new Date(y, m, d));
        const its = items.filter((x) => key >= x.date && key <= (x.end || x.date));
        const isToday = key === iso(today());
        cells += `<td class="${isToday ? 'today' : ''}"><span class="d">${d}</span>${its.map((x) => `<a class="${x.cls || ''}" href="${x.href}" title="${esc(x.label)}">${esc(x.label)}</a>`).join('')}</td>`;
      }
      if (i % 7 === 6) cells += '</tr>';
    }
    return `<table class="cal" role="grid" aria-label="${tr('Календарь', 'Calendar')}"><thead><tr>${names.map((n) => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${cells}</tbody></table>`;
  }
  const html = `<div id="${id}" data-y="${start.getFullYear()}" data-m="${start.getMonth()}"><div class="cal-nav"><button class="btn btn-ghost btn-sm" type="button" data-cal="-1" aria-label="${tr('Предыдущий месяц', 'Previous month')}">←</button><h3 aria-live="polite"></h3><button class="btn btn-ghost btn-sm" type="button" data-cal="1" aria-label="${tr('Следующий месяц', 'Next month')}">→</button></div><div class="cal-grid"></div></div>`;
  function mount(root) {
    const box = $('#' + id, root);
    if (!box) return;
    const draw = () => {
      const y = Number(box.dataset.y), m = Number(box.dataset.m);
      $('h3', box).textContent = new Date(y, m, 1).toLocaleDateString(state.lang === 'en' ? 'en-GB' : 'ru-RU', { month: 'long', year: 'numeric' });
      $('.cal-grid', box).innerHTML = grid(y, m);
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cal]');
      if (!b) return;
      const d = new Date(Number(box.dataset.y), Number(box.dataset.m) + Number(b.dataset.cal), 1);
      box.dataset.y = d.getFullYear();
      box.dataset.m = d.getMonth();
      draw();
    });
    draw();
  }
  return { html, mount };
}

// =============================== Услуги ===============================
export async function servicesPage({ query }) {
  const [services, faq, events] = await Promise.all([api('/api/services'), api('/api/faq'), api('/api/events')]);
  const draft = storage.get('measure-draft', {}) || {};
  const m = { ...(state.user && state.user.measurements), ...draft };
  const preselect = query.get('service') || 'individualnyj-poshiv';
  const steps = [
    [tr('Заявка', 'Request'), tr('Заполните форму ниже: армия, год, полк, предмет и мерки.', 'Fill in the form below: army, year, regiment, item and measurements.')],
    [tr('Консультация и смета', 'Consultation and quote'), tr('Мастер уточняет детали, подбирает сукно и фурнитуру, присылает смету в течение 2 рабочих дней.', 'The master clarifies details, selects cloth and trim and sends a quote within 2 working days.')],
    [tr('Предоплата 50%', '50% deposit'), tr('Подтверждаем мерки, вы вносите предоплату — работа ставится в график.', 'We confirm the measurements, you pay the deposit and work is scheduled.')],
    [tr('Пошив и примерка', 'Sewing and fitting'), tr('Раскрой по лекалам, сметка, примерка (очно или по видео), финальная сборка.', 'Cutting from patterns, basting, fitting (in person or by video) and final assembly.')],
    [tr('Выдача и доставка', 'Handover and delivery'), tr('Оплачиваете остаток и получаете заказ: самовывоз или доставка по всему миру.', 'You pay the balance and receive the order: pickup or worldwide delivery.')],
  ];
  const html = `${breadcrumbs([[tr('Услуги', 'Services')]])}
  ${pageHead(tr('Услуги', 'Services'), tr('Пошив по меркам, ремонт и консультации по историчности — от одной вещи до экипировки целого клуба.', 'Made-to-measure tailoring, repair and authenticity advice — from a single item to an entire club.'))}
  <div class="container stack" style="padding-bottom:3rem">
    ${services.map((s) => `<article class="engraved service-card" id="${s.slug}"><a href="#request" data-action="pick-service" data-service="${s.slug}" tabindex="-1" aria-hidden="true">${img('service', s.slug, 1, '')}</a>
      <div class="body"><h2 style="font-size:2rem">${esc(L(s.title))}</h2><p>${esc(L(s.description))}</p><ul>${L(s.features).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <div class="row between"><div><strong style="font-size:1.4rem">${tr('от', 'from')} ${money(s.priceFrom)}</strong><div class="small muted">${tr('срок от', 'from')} ${s.leadDays} ${tr('дн.', 'days')}</div></div><a class="btn" href="#request" data-action="pick-service" data-service="${s.slug}">${tr('Оставить заявку', 'Send a request')}</a></div></div></article>`).join('')}
  </div>
  <section class="section alt" aria-labelledby="proc-h"><div class="container">${sectionHead(tr('Как мы работаем', 'How we work'), tr('Пять шагов от заявки до готовой формы.', 'Five steps from request to finished uniform.')).replace('<h2>', '<h2 id="proc-h">')}
    <ol class="steps">${steps.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol></div></section>
  <section class="section container" id="request" aria-labelledby="req-h">${sectionHead(tr('Заявка на индивидуальный пошив', 'Tailoring request'), tr('Не уверены в мерках? Оставьте поля пустыми — мастер свяжется и подскажет.', 'Not sure about measurements? Leave them blank — the master will get in touch.')).replace('<h2>', '<h2 id="req-h">')}
    <form class="engraved form-card" data-form="custom-order" novalidate style="max-width:900px;margin:auto">
      <fieldset><legend>${tr('Что шьём', 'What to make')}</legend>
        <div class="field-row"><div class="field"><label for="co-service">${tr('Услуга', 'Service')}</label><select id="co-service" name="service">${services.map((s) => `<option value="${s.slug}" ${s.slug === preselect ? 'selected' : ''}>${esc(L(s.title))}</option>`).join('')}</select></div>
        <div class="field"><label for="co-item">${tr('Предмет', 'Item')}</label><input id="co-item" name="item" placeholder="${tr('Мундир, шинель, панталоны…', 'Coat, greatcoat, trousers…')}"></div></div>
        <div class="field-row"><div class="field"><label for="co-army">${tr('Армия', 'Army')}</label><select id="co-army" name="army"><option value="">—</option>${['france', 'russia', 'britain', 'prussia', 'austria'].map((a) => `<option value="${a}">${lbl('army', a)}</option>`).join('')}</select></div>
        <div class="field"><label for="co-year">${tr('Год / кампания', 'Year / campaign')}</label><select id="co-year" name="year"><option value="">—</option>${Object.keys(LABELS.campaign).map((y) => `<option value="${y}">${lbl('campaign', y)}</option>`).join('')}</select></div>
        <div class="field"><label for="co-branch">${tr('Род войск', 'Branch')}</label><select id="co-branch" name="branch"><option value="">—</option>${Object.keys(LABELS.branch).map((b) => `<option value="${b}">${lbl('branch', b)}</option>`).join('')}</select></div></div>
        <div class="field-row"><div class="field"><label for="co-reg">${tr('Полк / подразделение', 'Regiment / unit')}</label><input id="co-reg" name="regiment"></div>
        <div class="field"><label for="co-event">${tr('К какому событию нужна форма', 'Which event is it for')}</label><select id="co-event" name="event"><option value="">—</option>${events.map((e) => `<option value="${e.date}">${esc(L(e.title))} (${fmtDate(e.date, { day: 'numeric', month: 'short', year: 'numeric' })})</option>`).join('')}</select></div></div>
        <p class="small muted" id="deadline-hint" role="status"></p>
      </fieldset>
      <fieldset><legend>${tr('Мерки, см', 'Measurements, cm')}</legend>
        ${state.user ? `<p class="small muted">${tr('Мерки подставлены из вашего профиля.', 'Measurements are filled in from your profile.')}</p>` : `<p class="small muted"><a href="/size-calculator">${tr('Калькулятор размера', 'Size calculator')}</a> · <a href="/login?next=/services">${tr('Войдите, чтобы сохранять мерки', 'Sign in to save your measurements')}</a></p>`}
        <div class="field-row">${MEASURE_FIELDS.map(([k, ru, en, hint]) => `<div class="field"><label for="m-${k}">${tr(ru, en)}</label><input id="m-${k}" name="m_${k}" type="number" min="10" max="260" step="0.5" inputmode="decimal" value="${m[k] || ''}"><div class="help">${tr(hint, '')}</div></div>`).join('')}</div>
      </fieldset>
      <fieldset><legend>${tr('Контакты', 'Contacts')}</legend>
        <div class="field-row"><div class="field"><label for="co-name">${tr('Имя', 'Name')}</label><input id="co-name" name="name" required autocomplete="name" value="${esc(state.user ? state.user.name : '')}"></div>
        <div class="field"><label for="co-email">Email</label><input id="co-email" name="email" type="email" required autocomplete="email" value="${esc(state.user ? state.user.email : '')}"></div>
        <div class="field"><label for="co-phone">${tr('Телефон', 'Phone')}</label><input id="co-phone" name="phone" type="tel" autocomplete="tel"></div></div>
        <div class="field"><label for="co-comment">${tr('Пожелания', 'Notes')}</label><textarea id="co-comment" name="comment" placeholder="${tr('Цвета, отделка, источники, особенности фигуры…', 'Colours, trim, sources, figure peculiarities…')}"></textarea></div>
        <label class="check"><input type="checkbox" name="agree" required> <span>${tr('Согласен на обработку данных по', 'I agree to data processing under the')} <a href="/privacy" target="_blank" rel="noopener">${tr('политике конфиденциальности', 'privacy policy')}</a>.</span></label>
      </fieldset>
      <div class="error-text" role="alert" data-error></div>
      <button class="btn btn-accent" type="submit">${tr('Отправить заявку', 'Send request')}</button>
    </form></section>
  <section class="section alt" aria-labelledby="sf-h"><div class="container">${sectionHead(tr('Вопросы о пошиве', 'Tailoring questions'), '').replace('<h2>', '<h2 id="sf-h">')}${faqBlock(faq.filter((f) => ['sizes', 'tailoring', 'returns', 'authenticity'].includes(f.topic)), 'svc-faq')}</div></section>`;
  function mount(root) {
    const form = $('[data-form="custom-order"]', root);
    const ev = $('#co-event', root);
    const hint = $('#deadline-hint', root);
    ev.addEventListener('change', () => {
      if (!ev.value) return (hint.textContent = '');
      const left = Math.ceil((dateOf(ev.value) - today()) / DAY);
      const last = iso(new Date(dateOf(ev.value).getTime() - TAILOR_DAYS * DAY));
      hint.textContent = left >= TAILOR_DAYS ? `${tr('Успеваем! Подать заявку нужно не позднее', 'We can make it! Submit your request no later than')} ${fmtDate(last)}.` : `${tr('До события', 'Days until the event')}: ${left} ${tr('дн. — пошив займёт около', '— tailoring takes about')} ${TAILOR_DAYS}. ${tr('Рекомендуем выбрать готовые вещи из каталога или написать нам — обсудим срочный заказ.', 'We recommend ready-made items from the catalogue, or write to us to discuss a rush order.')}`;
    });
  }
  return { title: tr('Услуги: пошив, ремонт, консультации', 'Services: tailoring, repair, consultations'), description: tr('Индивидуальный пошив по меркам, ремонт и реставрация формы, консультации по историчности.', 'Made-to-measure tailoring, restoration and authenticity consultations.'), html, mount };
}
actions['pick-service'] = (el) => {
  const s = $('#co-service');
  if (s) s.value = el.dataset.service;
};
forms['custom-order'] = async (form) => {
  const err = $('[data-error]', form);
  const fd = new FormData(form);
  err.textContent = '';
  if (!fd.get('agree')) return (err.textContent = tr('Подтвердите согласие на обработку данных', 'Please accept data processing'));
  const measurements = {};
  MEASURE_FIELDS.forEach(([k]) => fd.get('m_' + k) && (measurements[k] = Number(fd.get('m_' + k))));
  try {
    const r = await api('/api/custom-orders', { method: 'POST', body: { service: fd.get('service'), name: fd.get('name'), email: fd.get('email'), phone: fd.get('phone'), army: fd.get('army'), year: fd.get('year'), branch: fd.get('branch'), item: fd.get('item'), regiment: fd.get('regiment'), deadline: fd.get('event'), comment: fd.get('comment'), measurements } });
    form.innerHTML = `<div class="notice ok" role="status"><strong>${tr('Заявка принята', 'Request received')} № ${esc(r.number)}</strong>${tr('Мастер свяжется с вами в течение 2 рабочих дней и пришлёт смету.', 'The master will contact you within 2 working days with a quote.')}</div>`;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) {
    err.textContent = e.message;
  }
};

// =============================== Мастер-классы ===============================
export async function workshopsPage({ query }) {
  const list = await api('/api/workshops');
  const f = { format: query.get('format') || '', level: query.get('level') || '', view: query.get('view') === 'calendar' ? 'calendar' : 'list' };
  const html = `${breadcrumbs([[tr('Мастер-классы', 'Workshops')]])}${pageHead(tr('Мастер-классы', 'Workshops'), tr('Пошив, кожа, строевая подготовка и история быта — очно и онлайн. Запись и оплата прямо на сайте.', 'Sewing, leather, drill and daily-life history — in person and online. Book and pay on the site.'))}
  <div class="container" style="padding-bottom:3rem">
    <form class="toolbar" data-ws-filters>
      <div class="row">
        <div><label for="wf-format">${tr('Формат', 'Format')}</label><select id="wf-format" name="format"><option value="">${tr('Любой', 'Any')}</option>${['offline', 'online'].map((v) => `<option value="${v}" ${f.format === v ? 'selected' : ''}>${lbl('format', v)}</option>`).join('')}</select></div>
        <div><label for="wf-level">${tr('Сложность', 'Level')}</label><select id="wf-level" name="level"><option value="">${tr('Любая', 'Any')}</option>${['beginner', 'intermediate', 'advanced'].map((v) => `<option value="${v}" ${f.level === v ? 'selected' : ''}>${lbl('level', v)}</option>`).join('')}</select></div>
      </div>
      <div class="view-switch" role="group" aria-label="${tr('Вид', 'View')}"><button type="button" data-ws-view="list" aria-pressed="${f.view === 'list'}">${icon('list', 18)} ${tr('Список', 'List')}</button><button type="button" data-ws-view="calendar" aria-pressed="${f.view === 'calendar'}">${icon('calendar', 18)} ${tr('Календарь', 'Calendar')}</button></div>
    </form>
    <div id="ws-out" role="region" aria-live="polite"></div>
  </div>`;
  function mount(root) {
    const form = $('[data-ws-filters]', root);
    const out = $('#ws-out', root);
    function run() {
      const fd = new FormData(form);
      const shown = list.filter((w) => (!fd.get('format') || w.format === fd.get('format')) && (!fd.get('level') || w.level === fd.get('level')));
      if (!shown.length) out.innerHTML = `<div class="empty"><h3>${tr('Подходящих мастер-классов пока нет', 'No matching workshops yet')}</h3><p>${tr('Измените фильтры или подпишитесь на рассылку — мы сообщим о новых датах.', 'Change filters or subscribe — we will announce new dates.')}</p></div>`;
      else if (f.view === 'list') out.innerHTML = `<div class="grid cards">${shown.map(workshopCard).join('')}</div>`;
      else {
        const cal = calendarWidget(shown.map((w) => ({ date: w.date, label: `${w.time} ${L(w.title)}`, href: '/workshops/' + w.slug })), shown[0].date);
        out.innerHTML = cal.html;
        cal.mount(out);
      }
      const q = new URLSearchParams();
      if (fd.get('format')) q.set('format', fd.get('format'));
      if (fd.get('level')) q.set('level', fd.get('level'));
      if (f.view === 'calendar') q.set('view', 'calendar');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
    }
    form.addEventListener('change', run);
    $$('[data-ws-view]', root).forEach((b) => b.addEventListener('click', () => {
      f.view = b.dataset.wsView;
      $$('[data-ws-view]', root).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      run();
    }));
    run();
  }
  return { title: tr('Мастер-классы для реконструкторов', 'Workshops for reenactors'), description: tr('Пошив, работа с кожей, строевая подготовка и история быта — очно и онлайн.', 'Sewing, leatherwork, drill and daily-life history — in person and online.'), html, mount };
}

export async function workshopPage({ params }) {
  let data;
  try {
    data = await api('/api/workshops/' + params.slug);
  } catch {
    return null;
  }
  const w = data.workshop;
  const reviewsHtml = await reviewsSection({ target: w.slug, filterable: false, formTarget: w.slug });
  const pct = Math.round(((w.seats - w.free) / w.seats) * 100);
  const u = state.user;
  const html = `${breadcrumbs([[tr('Мастер-классы', 'Workshops'), '/workshops'], [L(w.title)]])}
  <div class="container product-layout">
    <div><div class="engraved">${img('workshop', w.slug, 1, L(w.title), { eager: true })}</div>
      <h2 style="margin-top:1.5rem">${tr('Программа', 'Programme')}</h2><ul>${L(w.program).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h3>${tr('Что входит', 'Included')}</h3><ul>${L(w.included).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div><div class="tags" style="margin-bottom:.8rem"><span class="tag tag-muted">${lbl('format', w.format)}</span><span class="tag tag-museum">${lbl('level', w.level)}</span></div>
      <h1 style="font-size:clamp(1.9rem,4vw,2.6rem)">${esc(L(w.title))}</h1><p class="muted">${esc(L(w.summary))}</p>
      <ul style="list-style:none;padding:0;display:grid;gap:.5rem">
        <li>${icon('calendar', 18)} <strong>${fmtDate(w.date)}</strong>, ${w.time} · ${w.durationHours} ${tr('ч', 'h')}</li>
        <li>${icon('pin', 18)} ${esc(L(w.city))}</li><li>${icon('user', 18)} ${esc(L(w.teacher))}</li></ul>
      <div class="engraved form-card" style="margin-top:1rem"><div class="row between"><strong style="font-size:1.6rem;font-family:var(--font-head)" id="ws-price" data-price="${w.price}">${money(w.price)}</strong><span class="seats ${w.free === 0 ? 'avail bad' : w.free <= 3 ? 'avail warn' : ''}" aria-live="polite">${w.free === 0 ? tr('Свободных мест нет', 'Sold out') : `${tr('Свободно мест', 'Seats left')}: ${w.free} ${tr('из', 'of')} ${w.seats}`}</span></div>
        <div class="progress ${w.free <= 3 ? 'low' : ''}" style="margin:.6rem 0 1rem" aria-hidden="true"><i style="width:${pct}%"></i></div>
        ${w.free > 0 ? `<form data-form="book" data-slug="${w.slug}" novalidate>
          <div class="field-row"><div class="field"><label for="b-name">${tr('Имя', 'Name')}</label><input id="b-name" name="name" required autocomplete="name" value="${esc(u ? u.name : '')}"></div>
          <div class="field"><label for="b-email">Email</label><input id="b-email" name="email" type="email" required autocomplete="email" value="${esc(u ? u.email : '')}"></div></div>
          <div class="field-row"><div class="field"><label for="b-phone">${tr('Телефон', 'Phone')}</label><input id="b-phone" name="phone" type="tel" autocomplete="tel"></div>
          <div class="field"><label for="b-seats">${tr('Количество мест', 'Seats')}</label><select id="b-seats" name="seats">${Array.from({ length: Math.min(4, w.free) }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></div></div>
          <div class="field"><label for="b-pay">${tr('Оплата', 'Payment')}</label><select id="b-pay" name="payment"><option value="card">${tr('Банковская карта', 'Bank card')}</option><option value="sbp">${tr('СБП', 'Fast Payments')}</option></select><div class="help">${tr('Демонстрационный режим — деньги не списываются.', 'Demo mode — no money is charged.')}</div></div>
          <div class="error-text" role="alert" data-error></div>
          <button class="btn btn-accent btn-block" type="submit">${tr('Записаться и оплатить', 'Book and pay')} · <span id="ws-total">${money(w.price)}</span></button>
          <p class="small muted" style="margin-top:.6rem">${tr('Полный возврат при отмене за 7 дней до начала.', 'Full refund if cancelled 7 days before the start.')}</p></form>`
        : `<div class="notice"><strong>${tr('Лист ожидания', 'Waitlist')}</strong>${tr('Оставьте email — сообщим, если освободится место или назначим новую дату.', 'Leave your email — we will tell you if a seat frees up or a new date is set.')}</div><button class="btn btn-block" style="margin-top:1rem" type="button" data-action="notify" data-type="waitlist" data-slug="${w.slug}">${tr('Встать в лист ожидания', 'Join the waitlist')}</button>`}
      </div></div></div>
  <div class="container" style="padding-bottom:3rem"><section aria-labelledby="wr-h"><h2 id="wr-h">${tr('Отзывы', 'Reviews')}</h2>${reviewsHtml}</section></div>`;
  function mount(root) {
    const seats = $('#b-seats', root);
    if (seats) seats.addEventListener('change', () => ($('#ws-total', root).textContent = money(w.price * Number(seats.value))));
  }
  return { title: L(w.title), description: L(w.summary), html, mount };
}
forms.book = async (form) => {
  const err = $('[data-error]', form);
  const fd = new FormData(form);
  err.textContent = '';
  try {
    const { booking } = await api(`/api/workshops/${form.dataset.slug}/book`, { method: 'POST', body: Object.fromEntries(fd) });
    form.parentElement.innerHTML = `<div class="notice ok" role="status"><strong>${tr('Вы записаны!', 'You are booked!')} № ${esc(booking.number)}</strong>${tr('Оплачено', 'Paid')}: ${money(booking.total)}. ${tr('Подтверждение отправлено на', 'Confirmation sent to')} ${esc(booking.email)}.${state.user ? ` <a href="/account/bookings">${tr('Мои записи', 'My bookings')}</a>` : ''}</div>`;
  } catch (e) {
    err.textContent = e.message;
    if (e.data && e.data.full) setTimeout(() => router.refresh(), 1200);
  }
};

// =============================== Блог ===============================
export async function blogPage({ query }) {
  const articles = await api('/api/articles');
  const cat = query.get('cat') || '';
  const shown = articles.filter((a) => !cat || a.category === cat);
  const html = `${breadcrumbs([[tr('Энциклопедия', 'Encyclopedia')]])}${pageHead(tr('Энциклопедия и блог', 'Encyclopedia and blog'), tr('История формы, гайды по сборке комплекта и разборы источников.', 'Uniform history, kit-building guides and source reviews.'))}
  <div class="container" style="padding-bottom:3rem"><div class="chips" role="group" aria-label="${tr('Рубрики', 'Categories')}"><a class="chip" href="/blog" ${!cat ? 'aria-current="true" style="border-color:var(--gold-bright)"' : ''}>${tr('Все', 'All')}</a>${Object.keys(LABELS.blog).map((c) => `<a class="chip" href="/blog?cat=${c}" ${cat === c ? 'aria-current="true" style="border-color:var(--gold-bright)"' : ''}>${lbl('blog', c)}</a>`).join('')}</div>
  <div class="grid cards">${shown.map(articleCard).join('')}</div></div>`;
  return { title: tr('Энциклопедия и блог', 'Encyclopedia and blog'), description: tr('Статьи об истории формы, гайды и разборы источников.', 'Articles on uniform history, guides and source reviews.'), html };
}
export async function articlePage({ params }) {
  let a;
  try {
    a = await api('/api/articles/' + params.slug);
  } catch {
    return null;
  }
  const all = await api('/api/articles');
  const body = L(a.body).map((t) => (t.startsWith('## ') ? `<h2>${esc(t.slice(3))}</h2>` : /^\d\. /.test(t) ? `<p style="margin-left:1rem">${esc(t)}</p>` : `<p>${esc(t)}</p>`)).join('');
  const html = `${breadcrumbs([[tr('Энциклопедия', 'Encyclopedia'), '/blog'], [L(a.title)]])}
  <article class="container" style="padding-bottom:2rem"><header class="page-head" style="max-width:72ch;margin:auto"><div class="tags"><span class="tag tag-museum">${lbl('blog', a.category)}</span></div><h1 style="font-size:clamp(2rem,4.5vw,3rem);margin-top:.6rem">${esc(L(a.title))}</h1><p class="muted">${fmtDate(a.date)} · ${a.readMinutes} ${tr('мин чтения', 'min read')}</p></header>
  <div class="article-hero engraved">${img('article', a.slug, 1, L(a.title), { eager: true })}</div><div class="article-body">${body}
  <div class="notice" style="margin-top:2rem"><strong>${tr('Соберите комплект', 'Build your kit')}</strong>${tr('Подберём предметы по вашей армии и году:', 'We will pick items for your army and year:')} <a href="/builder">${tr('конструктор «Собери образ»', '“Build your look” tool')}</a>.</div></div></article>
  <section class="section alt"><div class="container">${sectionHead(tr('Читайте также', 'Read next'), '')}<div class="grid cards">${all.filter((x) => x.slug !== a.slug).slice(0, 3).map(articleCard).join('')}</div></div></section>`;
  return { title: L(a.title), description: L(a.excerpt), html };
}

// =============================== События ===============================
export async function eventsPage() {
  const [events, workshops] = await Promise.all([api('/api/events'), api('/api/workshops')]);
  const cal = calendarWidget([
    ...events.map((e) => ({ date: e.date, end: e.endDate, label: L(e.title), href: '#ev-' + e.slug, cls: 'ev' })),
    ...workshops.map((w) => ({ date: w.date, label: L(w.title), href: '/workshops/' + w.slug })),
  ], events[0].date);
  const html = `${breadcrumbs([[tr('События', 'Events')]])}${pageHead(tr('Календарь событий', 'Events calendar'), tr('Фестивали и реконструкции, к которым можно успеть с заказом. Пошив занимает около 5 недель с доставкой, готовые вещи — около недели.', 'Festivals and reenactments you can order for in time. Tailoring takes about 5 weeks including delivery; ready-made items about a week.'))}
  <div class="container stack" style="padding-bottom:3rem">
    <div class="engraved form-card">${cal.html}<p class="small muted">${tr('Красным — фестивали, синим — наши мастер-классы.', 'Red — festivals, blue — our workshops.')}</p></div>
    <div class="stack">${events.map((e) => {
      const d = dateOf(e.date);
      const dead = orderDeadline(e);
      const left = Math.ceil((d - today()) / DAY);
      return `<article class="event-row engraved" id="ev-${e.slug}"><div class="date-chip" aria-hidden="true"><b>${d.getDate()}</b><span>${d.toLocaleDateString(state.lang === 'en' ? 'en-GB' : 'ru-RU', { month: 'short' })}</span></div>
        <div><h2 style="font-size:1.6rem;margin:0 0 .2rem">${esc(L(e.title))}</h2><p class="muted small" style="margin:0 0 .4rem">${icon('pin', 14)} ${esc(L(e.place))} · ${fmtDate(e.date)}${e.endDate !== e.date ? ' – ' + fmtDate(e.endDate) : ''} · ${left} ${tr('дн. до события', 'days to go')}</p>
        <p style="margin:0 0 .5rem">${esc(L(e.text))}</p><div class="tags">${e.armies.map((a) => `<a class="tag tag-muted" href="/catalog?army=${a}" style="text-decoration:none">${lbl('army', a)}</a>`).join('')}</div></div>
        <div style="text-align:right">${eventBadge(e)}<p class="small muted" style="margin:.5rem 0">${left >= TAILOR_DAYS ? `${tr('Пошив — заказать до', 'Order tailoring by')} ${fmtDate(dead, { day: 'numeric', month: 'short' })}` : tr('Только готовые вещи', 'Ready-made items only')}</p><a class="btn btn-sm btn-ghost" href="/catalog?avail=in_stock&army=${e.armies[0]}">${tr('Готовое в наличии', 'In-stock items')}</a></div></article>`;
    }).join('')}</div></div>`;
  return { title: tr('Календарь фестивалей и реконструкций', 'Festival and reenactment calendar'), description: tr('Бородино, Ватерлоо, Аустерлиц и другие события — успейте заказать форму вовремя.', 'Borodino, Waterloo, Austerlitz and more — order your kit in time.'), html, mount: (root) => cal.mount(root) };
}

// =============================== Клубы и бонусы ===============================
export async function clubsPage() {
  const cfg = await getConfig();
  const html = `${breadcrumbs([[tr('Клубам', 'For clubs')]])}${pageHead(tr('Скидки и бонусы для клубов', 'Club discounts and bonuses'), tr('Одевайте клуб целиком: чем больше предметов в заказе, тем выше скидка.', 'Outfit your whole club: the more items in an order, the bigger the discount.'))}
  <div class="container stack" style="padding-bottom:3rem">
    <div class="two-col"><div class="engraved form-card"><h2>${tr('Групповые заказы', 'Group orders')}</h2><div class="table-wrap"><table class="data"><thead><tr><th scope="col">${tr('Предметов в заказе', 'Items in order')}</th><th scope="col">${tr('Скидка', 'Discount')}</th></tr></thead><tbody>${[...cfg.clubTiers].reverse().map((t) => `<tr><td>${tr('от', 'from')} ${t.minItems}</td><td><strong>${t.percent}%</strong></td></tr>`).join('')}</tbody></table></div><p class="muted small" style="margin-top:.8rem">${tr('Скидка применяется автоматически в корзине и суммируется с промокодом.', 'The discount applies automatically in the cart and stacks with a promo code.')}</p></div>
    <div class="engraved form-card"><h2>${tr('Бонусная программа', 'Loyalty programme')}</h2><ul><li>${tr('5% от суммы каждого заказа возвращаются бонусами (1 бонус = 1 ₽).', '5% of every order comes back as bonus points (1 point = 1 ₽).')}</li><li>${tr('Бонусами можно оплатить до 30% следующего заказа.', 'Points can pay up to 30% of your next order.')}</li><li>${tr('Бонусы начисляются зарегистрированным пользователям.', 'Points are credited to registered users.')}</li></ul><a class="btn" href="/login?tab=register">${tr('Создать аккаунт', 'Create an account')}</a></div></div>
    <div class="engraved form-card"><h2>${tr('Что ещё мы делаем для клубов', 'What else we do for clubs')}</h2><div class="grid features" style="margin-top:1rem">
      ${[['scroll', tr('Аудит единого образа', 'Common look audit'), tr('Проверим соответствие формы полку и году, подготовим памятку для участников.', 'We check uniforms against regiment and year and prepare a guide for members.')], ['needle', tr('Единый крой и цвета', 'Unified cut and colours'), tr('Все мундиры из одной партии сукна — без разнобоя на построении.', 'All coats from one batch of cloth — no mismatch on parade.')], ['truck', tr('Счёт и доставка на клуб', 'Invoice and club delivery'), tr('Выставим счёт на организацию и отправим одной посылкой.', 'We invoice the organisation and ship in one parcel.')]].map(([i, t, d]) => `<div class="feature"><div class="ico">${icon(i, 24)}</div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
      <p class="center" style="margin-top:1rem"><a class="btn btn-accent" href="/contacts">${tr('Обсудить заказ для клуба', 'Discuss a club order')}</a></p></div></div>`;
  return { title: tr('Скидки и бонусы для клубов', 'Club discounts and bonuses'), description: tr('Групповые заказы со скидкой до 12% и бонусная программа.', 'Group orders with up to 12% off and a loyalty programme.'), html };
}

// =============================== Конструктор «Собери образ» ===============================
const SLOTS = [
  { key: 'headwear', types: ['headwear'], title: () => tr('Головной убор', 'Headwear') },
  { key: 'coat', types: ['coat'], title: () => tr('Мундир', 'Coat') },
  { key: 'trousers', types: ['trousers'], title: () => tr('Панталоны', 'Trousers') },
  { key: 'gaiters', types: ['gaiters'], title: () => tr('Гетры', 'Gaiters') },
  { key: 'pack', types: ['pack'], title: () => tr('Ранец', 'Pack') },
  { key: 'cartridge', types: ['cartridge-box'], title: () => tr('Патронная сумка', 'Cartridge box') },
  { key: 'flask', types: ['flask'], title: () => tr('Фляга', 'Canteen') },
  { key: 'weapon', types: (b) => (['cavalry', 'hussars', 'artillery'].includes(b) ? ['saber'] : ['musket']), title: () => tr('Оружие (макет, 18+)', 'Arms (replica, 18+)') },
  { key: 'greatcoat', types: ['greatcoat'], title: () => tr('Шинель (по сезону)', 'Greatcoat (seasonal)'), optional: true },
  { key: 'tent', types: ['tent'], title: () => tr('Палатка (для лагеря)', 'Tent (for camp)'), optional: true },
  { key: 'medal', types: ['medal'], title: () => tr('Знак отличия', 'Decoration'), optional: true },
];
function pickForSlot(products, slot, sel) {
  const types = typeof slot.types === 'function' ? slot.types(sel.branch) : slot.types;
  const pool = products.filter((p) => types.includes(p.type) && p.availability !== 'out_of_stock');
  const yearOk = (p) => p.years.includes(Number(sel.year));
  const score = (p) => (p.army === sel.army ? 4 : p.army === 'any' ? 2 : 0) + (p.branch === sel.branch ? 3 : 0) + (yearOk(p) ? 3 : 0) + (p.availability === 'in_stock' ? 1 : 0);
  const best = pool.slice().sort((a, b) => score(b) - score(a))[0];
  if (!best) return { slot };
  const exact = (best.army === sel.army || best.army === 'any') && yearOk(best) && (best.branch === sel.branch || best.army === 'any' || slot.key !== 'coat');
  return { slot, product: best, analog: !exact };
}
export async function builderPage({ query }) {
  const products = await getProducts();
  const sel = { army: query.get('army') || 'russia', year: query.get('year') || '1812', branch: query.get('branch') || 'infantry' };
  const html = `${breadcrumbs([[tr('Собери образ', 'Build your look')]])}${pageHead(tr('Собери образ', 'Build your look'), tr('Выберите армию, год и род войск — мы подберём предметы комплекта, посчитаем стоимость и добавим всё в корзину одним нажатием.', 'Choose army, year and branch — we will pick the kit items, calculate the price and add everything to the cart in one click.'))}
  <div class="container two-col" style="padding-bottom:3rem;align-items:start;grid-template-columns:minmax(0,1fr)">
    <form class="engraved form-card" data-builder><div class="field-row">
      <div class="field"><label for="bd-army">${tr('Армия', 'Army')}</label><select id="bd-army" name="army">${['france', 'russia', 'britain', 'prussia', 'austria'].map((a) => `<option value="${a}" ${sel.army === a ? 'selected' : ''}>${lbl('army', a)}</option>`).join('')}</select></div>
      <div class="field"><label for="bd-year">${tr('Год / кампания', 'Year / campaign')}</label><select id="bd-year" name="year">${Object.keys(LABELS.campaign).map((y) => `<option value="${y}" ${sel.year === y ? 'selected' : ''}>${lbl('campaign', y)}</option>`).join('')}</select></div>
      <div class="field"><label for="bd-branch">${tr('Род войск', 'Branch')}</label><select id="bd-branch" name="branch">${Object.keys(LABELS.branch).map((b) => `<option value="${b}" ${sel.branch === b ? 'selected' : ''}>${lbl('branch', b)}</option>`).join('')}</select></div></div></form>
    <div id="builder-out" aria-live="polite"></div></div>`;
  function mount(root) {
    const form = $('[data-builder]', root);
    const out = $('#builder-out', root);
    const rec = recommend(state.user ? state.user.measurements || {} : {});
    function run() {
      const fd = new FormData(form);
      const s = { army: fd.get('army'), year: fd.get('year'), branch: fd.get('branch') };
      history.replaceState(null, '', `/builder?army=${s.army}&year=${s.year}&branch=${s.branch}`);
      const picks = SLOTS.map((sl) => pickForSlot(products, sl, s));
      out.innerHTML = `<h2 style="margin-top:1.5rem">${tr('Ваш комплект', 'Your kit')}: ${lbl('army', s.army)}, ${s.year}, ${lbl('branch', s.branch).toLowerCase()}</h2>
        <ul class="builder-result" data-picks>${picks.map(({ slot, product: p, analog }) => p ? `<li><label class="sr-only" for="pk-${slot.key}">${tr('Включить', 'Include')}</label><div style="display:flex;gap:.8rem;align-items:center;grid-column:1/3"><input type="checkbox" id="pk-${slot.key}" data-pick="${p.slug}" data-price="${p.price}" ${slot.optional ? '' : 'checked'} aria-label="${esc(slot.title())}">${img('product', p.slug, 1, '').replace('<img', '<img style="width:64px;height:64px;object-fit:cover"')}<div><div class="small muted">${esc(slot.title())}</div><a href="/product/${p.slug}"><strong>${esc(L(p.name))}</strong></a><div class="tags" style="margin-top:.2rem">${authTag(p.authenticity)}${analog ? `<span class="tag tag-warn">${tr('Ближайший аналог', 'Closest match')}</span>` : ''}</div>${p.sizes.length ? `<div style="margin-top:.4rem"><label class="sr-only" for="sz-${slot.key}">${tr('Размер', 'Size')}</label><select id="sz-${slot.key}" data-size style="width:auto;min-height:36px;padding:.2rem .5rem">${p.sizes.map((x) => `<option ${rec.tunic && String(rec.tunic.size) === x && p.sizeChart === 'tunic' ? 'selected' : ''}>${x}</option>`).join('')}${p.availability !== 'in_stock' ? `<option value="custom">${tr('По моим меркам', 'Custom')}</option>` : ''}</select></div>` : ''}</div></div><strong>${money(p.price)}</strong></li>` : `<li><div class="builder-missing" style="grid-column:1/-1"><strong>${esc(slot.title())}</strong> — ${tr('в каталоге пока нет подходящего предмета. Закажите пошив или консультацию:', 'no suitable item in the catalogue yet. Order tailoring or a consultation:')} <a href="/services#request">${tr('заявка', 'request')}</a></div></li>`).join('')}</ul>
        <div class="engraved result-box"><div class="row between"><div><div class="small muted">${tr('Итого за выбранное', 'Total for selected')}</div><div class="big" id="builder-total">0</div></div><button class="btn btn-accent" type="button" data-action="builder-add">${icon('cart', 18)} ${tr('Добавить всё в корзину', 'Add all to cart')}</button></div>
        <p class="small muted" style="margin:.8rem 0 0">${tr('Метка «Ближайший аналог» означает, что точного предмета для этой армии, года или рода войск пока нет — проверьте историчность или закажите пошив.', '“Closest match” means there is no exact item for this army, year or branch yet — check authenticity or order tailoring.')}</p></div>`;
      updateTotal();
    }
    function updateTotal() {
      const total = $$('[data-pick]', out).filter((c) => c.checked).reduce((s, c) => s + Number(c.dataset.price), 0);
      $('#builder-total', out).textContent = money(total);
    }
    form.addEventListener('change', run);
    out.addEventListener('change', (e) => e.target.matches('[data-pick]') && updateTotal());
    run();
  }
  return { title: tr('Собери образ — конструктор комплекта', 'Build your look — kit builder'), description: tr('Выберите армию, год и род войск — получите список предметов для комплекта.', 'Choose army, year and branch to get a kit list.'), html, mount };
}
actions['builder-add'] = async () => {
  const picks = $$('[data-pick]').filter((c) => c.checked);
  if (!picks.length) return toast(tr('Отметьте предметы', 'Select some items'), 'error');
  const products = await getProducts();
  if (picks.some((c) => products.find((p) => p.slug === c.dataset.pick).age18) && !(await askAge18())) return;
  picks.forEach((c) => {
    const sel = c.closest('li').querySelector('[data-size]');
    addToCart({ slug: c.dataset.pick, qty: 1, size: sel ? sel.value : '' });
  });
  toast(tr('Комплект добавлен в корзину', 'Kit added to cart'));
};

// =============================== Калькулятор размера ===============================
export async function sizeCalcPage() {
  const m = (state.user && state.user.measurements) || {};
  const fields = MEASURE_FIELDS.filter(([k]) => ['chest', 'waist', 'hips', 'height', 'head'].includes(k));
  const html = `${breadcrumbs([[tr('Калькулятор размера', 'Size calculator')]])}${pageHead(tr('Калькулятор размера', 'Size calculator'), tr('Введите мерки в сантиметрах — подскажем российский размер или предложим пошив по меркам.', 'Enter measurements in centimetres — we will suggest a Russian size or offer made-to-measure tailoring.'))}
  <div class="container two-col" style="padding-bottom:3rem;align-items:start">
    <form class="engraved form-card" data-form="size-calc" novalidate><div class="field-row">${fields.map(([k, ru, en, hint]) => `<div class="field"><label for="sc-${k}">${tr(ru, en)}${['chest'].includes(k) ? ' *' : ''}</label><input id="sc-${k}" name="${k}" type="number" min="30" max="260" step="0.5" inputmode="decimal" value="${m[k] || ''}" ${k === 'chest' ? 'required' : ''}><div class="help">${tr(hint, '')}</div></div>`).join('')}</div>
      <div class="error-text" role="alert" data-error></div><button class="btn" type="submit">${tr('Подобрать размер', 'Find my size')}</button></form>
    <div id="size-result" aria-live="polite"><div class="notice"><strong>${tr('Как снять мерки', 'How to measure')}</strong>${tr('Мерки снимаются по нательному белью, лента проходит горизонтально и не стягивает тело. Лучше, если вам поможет другой человек.', 'Measure over underwear with the tape horizontal and not tight. It is easier with help.')}</div></div></div>`;
  return { title: tr('Калькулятор размера', 'Size calculator'), description: tr('Подберём размер по меркам или предложим индивидуальный пошив.', 'We will suggest a size from your measurements or offer tailoring.'), html };
}
forms['size-calc'] = (form) => {
  const fd = new FormData(form);
  const v = Object.fromEntries(['chest', 'waist', 'hips', 'height', 'head'].map((k) => [k, Number(fd.get(k)) || 0]));
  const err = $('[data-error]', form);
  err.textContent = '';
  if (!v.chest) return (err.textContent = tr('Укажите обхват груди', 'Please enter your chest measurement'));
  const r = recommend(v);
  storage.set('measure-draft', Object.fromEntries(Object.entries(v).filter(([, x]) => x)));
  $('#size-result').innerHTML = `<div class="engraved result-box" style="margin-top:0"><div class="small muted">${tr('Рекомендуемый размер мундира', 'Recommended coat size')}</div><div class="big">${r.tunic.size} <span style="font-size:1.4rem">(${r.tunic.intl})</span></div>
    ${r.trousers ? `<p style="margin:.8rem 0 0">${tr('Панталоны', 'Trousers')}: <strong>${r.trousers.size} (${r.trousers.intl})</strong></p>` : ''}${r.head ? `<p style="margin:.3rem 0 0">${tr('Головной убор', 'Headwear')}: <strong>${r.head.size}</strong></p>` : ''}
    ${r.custom ? `<div class="notice" style="margin-top:1rem"><strong>${tr('Рекомендуем пошив по меркам', 'We recommend tailoring')}</strong><ul style="margin:.4rem 0 .8rem">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><a class="btn btn-accent btn-sm" href="/services?service=individualnyj-poshiv#request">${tr('Заказать пошив', 'Order tailoring')}</a></div>` : `<div class="notice ok" style="margin-top:1rem"><strong>${tr('Ваши пропорции стандартные', 'Your proportions are standard')}</strong>${tr('Готовая вещь будет сидеть хорошо.', 'A ready-made garment will fit well.')}</div>`}
    <div class="row" style="margin-top:1rem"><a class="btn btn-sm" href="/catalog?size=${r.tunic.size}">${tr('Показать товары размера', 'Show items in size')} ${r.tunic.size}</a>${state.user ? `<button class="btn btn-ghost btn-sm" type="button" data-action="save-measures" data-m='${esc(JSON.stringify(v))}'>${tr('Сохранить мерки в профиль', 'Save to my profile')}</button>` : `<a class="btn btn-ghost btn-sm" href="/login?next=/size-calculator">${tr('Войти, чтобы сохранить', 'Sign in to save')}</a>`}</div></div>`;
};
actions['save-measures'] = async (el) => {
  try {
    const v = JSON.parse(el.dataset.m);
    const { user } = await api('/api/me', { method: 'PUT', body: { measurements: { ...(state.user.measurements || {}), ...Object.fromEntries(Object.entries(v).filter(([, x]) => x)) } } });
    state.user = user;
    toast(tr('Мерки сохранены в профиле', 'Measurements saved to your profile'));
  } catch (e) {
    toast(e.message, 'error');
  }
};

// =============================== Поиск (страница результатов) ===============================
const TYPE_LABEL = () => ({ product: tr('Товары', 'Products'), article: tr('Статьи', 'Articles'), workshop: tr('Мастер-классы', 'Workshops'), service: tr('Услуги', 'Services') });
export async function searchPage({ query }) {
  const q = (query.get('q') || '').trim();
  const type = query.get('type') || '';
  let res = null;
  if (q) res = await api(`/api/search?q=${encodeURIComponent(q)}&lang=${state.lang}${type ? '&type=' + type : ''}`);
  const labels = TYPE_LABEL();
  const popular = [tr('мундир', 'coat'), tr('кивер', 'kiver'), tr('сабля', 'sabre'), tr('ранец', 'pack'), tr('мастер-класс', 'workshop'), tr('шинель', 'greatcoat')];
  const row = (it) => `<article class="engraved form-card" style="padding:1rem 1.2rem"><div class="row between"><div><div class="tags"><span class="tag tag-muted">${labels[it.type]}</span>${it.partial ? `<span class="tag tag-warn">${tr('частичное совпадение', 'partial match')}</span>` : ''}</div><h3 style="margin:.4rem 0 .2rem"><a href="${it.url}" style="color:inherit">${esc(it.title)}</a></h3><p class="muted small" style="margin:0">${esc(it.subtitle)}</p></div>${it.price ? `<strong>${it.type === 'service' ? tr('от ', 'from ') : ''}${money(it.price)}</strong>` : ''}</div></article>`;
  const html = `${breadcrumbs([[tr('Поиск', 'Search')]])}${pageHead(tr('Поиск по сайту', 'Site search'))}
  <div class="container" style="padding-bottom:3rem"><form action="/search" method="get" data-form="search-page" role="search" class="row" style="margin-bottom:1.2rem"><label class="sr-only" for="sp-q">${tr('Запрос', 'Query')}</label><input id="sp-q" name="q" value="${esc(q)}" placeholder="${tr('Мундир, сабля, мастер-класс…', 'Coat, sabre, workshop…')}" style="flex:1;min-width:220px" autocomplete="off"><button class="btn" type="submit">${icon('search', 18)} ${tr('Найти', 'Search')}</button></form>
  ${res ? `${res.suggestion ? `<p role="status">${tr('Возможно, вы искали', 'Did you mean')}: <a href="/search?q=${encodeURIComponent(res.suggestion)}"><strong>${esc(res.suggestion)}</strong></a>?</p>` : ''}
    ${res.total ? `<div class="chips" role="group" aria-label="${tr('Фильтр по типу', 'Filter by type')}"><a class="chip" href="/search?q=${encodeURIComponent(q)}" ${!type ? 'style="border-color:var(--gold-bright)" aria-current="true"' : ''}>${tr('Всё', 'All')} (${res.total})</a>${Object.entries(res.counts).map(([t, c]) => `<a class="chip" href="/search?q=${encodeURIComponent(q)}&type=${t}" ${type === t ? 'style="border-color:var(--gold-bright)" aria-current="true"' : ''}>${labels[t]} (${c})</a>`).join('')}</div>
    <p class="muted" role="status">${tr('Найдено', 'Found')}: ${res.total}</p><div class="stack">${res.items.map(row).join('')}</div>`
    : `<div class="empty"><h2>${tr('Ничего не найдено', 'Nothing found')}</h2><p>${tr('По запросу', 'for')} «${esc(q)}» ${tr('нет результатов. Проверьте написание или попробуйте другое слово.', 'there are no results. Check the spelling or try another word.')}</p><div class="chips" style="justify-content:center">${popular.map((w) => `<a class="chip" href="/search?q=${encodeURIComponent(w)}">${esc(w)}</a>`).join('')}</div><p style="margin-top:1rem"><a class="btn" href="/catalog">${tr('Открыть каталог', 'Open catalogue')}</a> <a class="btn btn-ghost" href="/contacts">${tr('Спросить мастера', 'Ask the master')}</a></p></div>`}`
    : `<div class="empty"><p>${tr('Введите запрос. Например:', 'Enter a query. For example:')}</p><div class="chips" style="justify-content:center">${popular.map((w) => `<a class="chip" href="/search?q=${encodeURIComponent(w)}">${esc(w)}</a>`).join('')}</div></div>`}</div>`;
  return { title: q ? `${tr('Поиск', 'Search')}: ${q}` : tr('Поиск по сайту', 'Site search'), description: tr('Поиск товаров, статей, мастер-классов и услуг.', 'Search products, articles, workshops and services.'), html };
}
forms['search-page'] = (form) => router.go('/search?q=' + encodeURIComponent(new FormData(form).get('q') || ''));

// =============================== FAQ и отзывы ===============================
export async function faqPage({ query }) {
  const faq = await api('/api/faq');
  const topic = query.get('topic') || '';
  const topics = { sizes: tr('Размеры', 'Sizes'), tailoring: tr('Пошив', 'Tailoring'), delivery: tr('Доставка', 'Delivery'), returns: tr('Возврат', 'Returns'), authenticity: tr('Историчность', 'Authenticity'), legal: tr('Макеты и закон', 'Replicas and law'), clubs: tr('Клубам', 'Clubs'), workshops: tr('Мастер-классы', 'Workshops') };
  const html = `${breadcrumbs([[tr('Вопросы и ответы', 'FAQ')]])}${pageHead(tr('Частые вопросы', 'Frequently asked questions'), tr('Размеры, сроки пошива, доставка, возврат, историчность и юридические вопросы по макетам.', 'Sizes, tailoring times, delivery, returns, authenticity and legal questions about replicas.'))}
  <div class="container" style="padding-bottom:3rem"><div class="chips" role="group" aria-label="${tr('Темы', 'Topics')}" style="justify-content:center"><a class="chip" href="/faq" ${!topic ? 'style="border-color:var(--gold-bright)"' : ''}>${tr('Все', 'All')}</a>${Object.entries(topics).map(([k, v]) => `<a class="chip" href="/faq?topic=${k}" ${topic === k ? 'style="border-color:var(--gold-bright)"' : ''}>${v}</a>`).join('')}</div>
  ${faqBlock(faq.filter((f) => !topic || f.topic === topic), 'faq-page')}<p class="center muted" style="margin-top:2rem">${tr('Не нашли ответ?', 'Did not find an answer?')} <button class="link-btn" type="button" data-action="open-chat">${tr('Напишите мастеру', 'Message the master')}</button></p></div>`;
  return { title: tr('Частые вопросы', 'FAQ'), description: tr('Ответы на частые вопросы о размерах, пошиве, доставке и макетах.', 'Answers about sizes, tailoring, delivery and replicas.'), html };
}
export async function reviewsPage() {
  const section = await reviewsSection({ filterable: true });
  const html = `${breadcrumbs([[tr('Отзывы', 'Reviews')]])}${pageHead(tr('Отзывы', 'Reviews'), tr('Отзывы реконструкторов о товарах, услугах и мастер-классах. Новые отзывы публикуются после модерации.', 'Reenactors’ reviews of products, services and workshops. New reviews appear after moderation.'))}<div class="container" style="padding-bottom:3rem">${section}</div>`;
  return { title: tr('Отзывы', 'Reviews'), description: tr('Отзывы покупателей и участников мастер-классов.', 'Reviews from customers and workshop participants.'), html };
}

// =============================== Статические страницы ===============================
const STATIC = {
  about: () => ({
    title: tr('О нас', 'About us'), lead: tr('Мастерская и магазин, созданные реконструкторами для реконструкторов.', 'A workshop and shop created by reenactors, for reenactors.'),
    sections: [
      [tr('История', 'Our story'), [tr('Мы начинали как клуб любителей 1812 года: шили мундиры для себя, потому что готовые варианты не соответствовали источникам. Постепенно к нам стали обращаться другие клубы и музеи — так появилась мастерская «По стопам истории».', 'We began as a club of 1812 enthusiasts sewing coats for ourselves because ready-made options did not match the sources. Gradually other clubs and museums approached us — and the “Footsteps of History” workshop was born.')]],
      [tr('Наши принципы', 'Our principles'), [tr('Каждая вещь привязана к источнику: музейному экземпляру, приказу или иконографии.', 'Every item is tied to a source: a museum piece, an order or iconography.'), tr('Мы честно указываем уровень аутентичности — от «Для начинающих» до «Музейного уровня».', 'We state the level of authenticity honestly — from “For beginners” to “Museum level”.'), tr('Макеты вооружения продаются только совершеннолетним и только как нерабочие.', 'Replica arms are sold only to adults and only as non-functional items.')]],
      [tr('Команда', 'Team'), [tr('Мастера-портные, кожевники и историки-консультанты. Мы работаем с музейными коллекциями и частными собраниями, чтобы снимать лекала с подлинных вещей.', 'Master tailors, leatherworkers and historian consultants. We work with museum and private collections to take patterns from genuine pieces.')]],
    ],
  }),
  delivery: () => ({ title: tr('Доставка и оплата', 'Delivery and payment'), lead: tr('Отправляем по России и в другие страны.', 'We ship across Russia and abroad.'), table: true, sections: [
    [tr('Сроки изготовления', 'Production times'), [tr('Готовые товары отправляем в течение 1–3 рабочих дней. Товары «под заказ» и «предзаказ» изготавливаются в срок, указанный в карточке.', 'Ready-made items ship within 1–3 working days. Made-to-order and preorder items are produced within the time shown on the product page.')]],
    [tr('Оплата', 'Payment'), [tr('Картой онлайн, через СБП, по счёту для организаций и клубов или наложенным платежом при получении. Для пошива по меркам вносится предоплата 50%.', 'By card online, Fast Payments, invoice for organisations and clubs, or cash on delivery. Made-to-measure orders require a 50% deposit.')]],
    [tr('Макеты и крупногабарит', 'Replicas and oversized items'), [tr('Макеты вооружения отправляются в защитной упаковке и только совершеннолетним получателям. Орудия и другие крупные изделия — транспортной компанией.', 'Replica arms ship in protective packaging to adult recipients only. Guns and other large items go by freight carrier.')]],
  ] }),
  returns: () => ({ title: tr('Возврат и обмен', 'Returns and exchange'), lead: tr('Простые и честные условия.', 'Simple and honest terms.'), sections: [
    [tr('Готовые товары', 'Ready-made items'), [tr('Вы можете вернуть товар надлежащего качества в течение 14 дней после получения, если он не был в использовании и сохранены бирки и упаковка. Стоимость обратной доставки оплачивает покупатель.', 'You may return an item in good condition within 14 days of receipt if it has not been used and tags and packaging are intact. Return shipping is paid by the buyer.')]],
    [tr('Пошив по меркам', 'Made-to-measure garments'), [tr('Изделия, сшитые по индивидуальным меркам, возврату не подлежат. Если изделие не соответствует согласованным меркам — мы бесплатно переделаем его.', 'Made-to-measure garments cannot be returned. If a garment does not match the agreed measurements, we will alter it free of charge.')]],
    [tr('Мастер-классы', 'Workshops'), [tr('Полный возврат оплаты при отмене за 7 дней до начала. Позже — перенос на другую дату.', 'Full refund when cancelling 7 days before the start. Later — transfer to another date.')]],
    [tr('Макеты вооружения', 'Replica arms'), [tr('Возврат осуществляется на общих условиях при сохранении упаковки и отсутствии следов использования.', 'Returns follow the general terms provided the packaging is intact and there are no signs of use.')]],
  ] }),
  privacy: () => ({ title: tr('Политика конфиденциальности', 'Privacy policy'), lead: tr('Мы собираем только то, что нужно для работы магазина.', 'We collect only what the shop needs to operate.'), sections: [
    [tr('Какие данные мы храним', 'What data we store'), [tr('Имя, email, телефон, адреса доставки, мерки и история заказов — только те, что вы указали сами. Пароли хранятся в виде хэша.', 'Name, email, phone, delivery addresses, measurements and order history — only what you provide. Passwords are stored as hashes.')]],
    [tr('Как мы используем данные', 'How we use data'), [tr('Для выполнения заказов, связи с вами и, с вашего согласия, для рассылки. Мы не передаём данные третьим лицам, кроме служб доставки и платёжных сервисов.', 'To fulfil orders, contact you and, with your consent, send newsletters. We do not share data with third parties except delivery and payment services.')]],
    [tr('Ваши права', 'Your rights'), [tr('Вы можете изменить или удалить свои данные, написав нам на info@po-stopam-istorii.example. Уведомления настраиваются в личном кабинете.', 'You may change or delete your data by writing to info@po-stopam-istorii.example. Notifications can be configured in your account.')]],
    [tr('Cookies', 'Cookies'), [tr('Мы используем сессионный cookie для входа и локальное хранилище браузера для корзины, избранного, темы и языка.', 'We use a session cookie for sign-in and browser local storage for the cart, favourites, theme and language.')]],
  ] }),
  legal: () => ({ title: tr('Правовая информация о макетах вооружения', 'Legal information on replica arms'), lead: tr('Только 18+. Макеты — не оружие.', '18+ only. Replicas are not weapons.'), legal: true, sections: [
    [tr('Что такое наши макеты', 'What our replicas are'), [tr('Это нерабочие массогабаритные макеты: конструкция исключает стрельбу и не допускает переделки. Клинки затуплены (толщина кромки не менее 3 мм).', 'These are non-functional mass-and-dimension replicas: the construction rules out firing and conversion. Blades are blunt (edge thickness of at least 3 mm).')]],
    [tr('Возрастной ценз', 'Age limit'), [tr('Макеты продаются лицам, достигшим 18 лет. При оформлении заказа требуется подтверждение возраста; при получении курьер вправе попросить документ.', 'Replicas are sold to persons aged 18 or over. Age confirmation is required at checkout; the courier may ask for ID on delivery.')]],
    [tr('Хранение и перевозка', 'Storage and transport'), [tr('Перевозите макеты в чехле или упаковке. В общественных местах, на транспорте и при пересечении границы соблюдайте местные правила. Для поездок за границу уточняйте требования страны назначения.', 'Carry replicas cased or packed. Follow local rules in public places, on transport and when crossing borders. Check the requirements of the destination country before travelling abroad.')]],
    [tr('Ограничение ответственности', 'Disclaimer'), [tr('Информация носит справочный характер и не заменяет консультацию юриста. Законодательство может отличаться в разных регионах и странах.', 'This information is for reference and does not replace legal advice. Laws may differ between regions and countries.')]],
  ] }),
};
export async function staticPage({ name }) {
  const def = STATIC[name]();
  const cfg = def.table ? await getConfig() : null;
  const reviews = name === 'about' ? await reviewsSection({ filterable: true }) : '';
  const html = `${breadcrumbs([[def.title]])}${pageHead(def.title, def.lead)}
  <div class="container" style="padding-bottom:3rem"><div class="stack" style="max-width:820px">
    ${def.legal ? `<div class="notice legal"><strong>18+</strong>${tr('Продажа макетов вооружения — только совершеннолетним.', 'Replica arms are sold to adults only.')}</div>` : ''}
    ${def.sections.map(([h, ps]) => `<section><h2 style="font-size:1.7rem">${esc(h)}</h2>${ps.map((p) => `<p>${esc(p)}</p>`).join('')}</section>`).join('')}
    ${cfg ? `<section><h2 style="font-size:1.7rem">${tr('Способы доставки', 'Delivery methods')}</h2><div class="table-wrap"><table class="data"><thead><tr><th scope="col">${tr('Способ', 'Method')}</th><th scope="col">${tr('Срок', 'Time')}</th><th scope="col">${tr('Стоимость', 'Cost')}</th></tr></thead><tbody>${cfg.delivery.map((d) => `<tr><td>${esc(L(d))}</td><td>${d.days} ${tr('дн.', 'days')}</td><td>${d.price ? money(d.price) : tr('бесплатно', 'free')}${d.freeFrom ? `<br><span class="small muted">${tr('бесплатно от', 'free from')} ${money(d.freeFrom)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
  </div>${reviews ? `<section id="reviews" style="margin-top:3rem"><h2>${tr('Отзывы', 'Reviews')}</h2>${reviews}</section>` : ''}</div>`;
  return { title: def.title, description: def.lead, html };
}
export async function contactsPage() {
  const html = `${breadcrumbs([[tr('Контакты', 'Contacts')]])}${pageHead(tr('Контакты', 'Contacts'), tr('Напишите мастеру — ответим в течение рабочего дня.', 'Write to the master — we reply within one working day.'))}
  <div class="container two-col" style="padding-bottom:3rem;align-items:start">
    <div class="stack"><div class="engraved form-card"><ul style="list-style:none;padding:0;margin:0;display:grid;gap:.8rem">
      <li>${icon('pin', 18)} ${tr('Москва, Пресненский Вал, 12, мастерская (по записи)', 'Moscow, Presnensky Val 12, workshop (by appointment)')}</li>
      <li>${icon('phone', 18)} <a href="tel:+74950000000">+7 (495) 000-00-00</a></li>
      <li>${icon('mail', 18)} <a href="mailto:info@po-stopam-istorii.example">info@po-stopam-istorii.example</a></li>
      <li>${icon('clock', 18)} ${tr('Пн–Пт 10:00–19:00, Сб 11:00–16:00', 'Mon–Fri 10:00–19:00, Sat 11:00–16:00')}</li></ul></div>
      <div class="engraved form-card"><h2 style="font-size:1.5rem">${tr('Реквизиты для клубов и организаций', 'Details for clubs and organisations')}</h2><p class="muted small">${tr('Выставляем счёт на организацию. Запросите реквизиты и договор — пришлём в день обращения.', 'We invoice organisations. Request details and a contract — we send them the same day.')}</p></div></div>
    <div class="engraved form-card"><h2 style="font-size:1.6rem">${tr('Быстрая связь с мастером', 'Quick message to the master')}</h2>${contactFormHtml('contacts')}</div></div>`;
  return { title: tr('Контакты', 'Contacts'), description: tr('Адрес, телефон, email и форма быстрой связи с мастером.', 'Address, phone, email and a quick message form.'), html };
}
export function contactFormHtml(prefix) {
  const u = state.user;
  return `<form data-form="contact" novalidate>
    <div class="field"><label for="${prefix}-name">${tr('Имя', 'Name')}</label><input id="${prefix}-name" name="name" autocomplete="name" value="${esc(u ? u.name : '')}"></div>
    <div class="field"><label for="${prefix}-contact">${tr('Email или телефон', 'Email or phone')}</label><input id="${prefix}-contact" name="contact" required autocomplete="email" value="${esc(u ? u.email : '')}"></div>
    <div class="field"><label for="${prefix}-topic">${tr('Тема', 'Topic')}</label><select id="${prefix}-topic" name="topic"><option value="advice">${tr('Консультация по историчности', 'Authenticity advice')}</option><option value="tailoring">${tr('Пошив и мерки', 'Tailoring and measurements')}</option><option value="club">${tr('Заказ для клуба', 'Club order')}</option><option value="other">${tr('Другое', 'Other')}</option></select></div>
    <div class="field"><label for="${prefix}-msg">${tr('Сообщение', 'Message')}</label><textarea id="${prefix}-msg" name="message" required style="min-height:90px"></textarea></div>
    <div class="error-text" role="alert" data-error></div><button class="btn" type="submit">${tr('Отправить', 'Send')}</button></form>`;
}
forms.contact = async (form) => {
  const err = $('[data-error]', form);
  err.textContent = '';
  try {
    await api('/api/contact', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
    form.innerHTML = `<div class="notice ok" role="status"><strong>${tr('Сообщение отправлено', 'Message sent')}</strong>${tr('Мастер ответит в течение рабочего дня.', 'The master will reply within one working day.')}</div>`;
  } catch (e) {
    err.textContent = e.message;
  }
};

export function notFoundPage() {
  return { title: tr('Страница не найдена', 'Page not found'), description: '', html: `<div class="container empty" style="margin:3rem auto"><h1>404</h1><p>${tr('Такой страницы нет — возможно, она ушла в поход.', 'There is no such page — perhaps it marched away.')}</p><a class="btn" href="/">${tr('На главную', 'Home')}</a> <a class="btn btn-ghost" href="/catalog">${tr('В каталог', 'Catalogue')}</a></div>` };
}
