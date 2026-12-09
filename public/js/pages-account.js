// Личный кабинет: вход и регистрация, заказы, мерки, избранное, записи на мастер-классы, адреса, настройки.
import { $, $$, esc, tr, L, money, fmtDate, icon, state, api, storage, toast, router, notify, openModal, closeModal } from './core.js';
import { actions, forms, breadcrumbs, pageHead } from './ui.js';
import { MEASURE_FIELDS } from './sizes.js';
import { orderDetails, favoritesView } from './pages-shop.js';

/** Применить пользователя после входа/загрузки: объединить избранное и обновить интерфейс. */
export async function applyUser(user) {
  state.user = user;
  if (user) {
    const merged = [...new Set([...(user.favorites || []), ...state.favs])];
    state.favs = merged;
    storage.set('favs', merged);
    if (merged.length !== (user.favorites || []).length) {
      try { await api('/api/me', { method: 'PUT', body: { favorites: merged } }); } catch { /* не критично */ }
    }
  }
  notify();
}

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/account');

// =============================== Вход и регистрация ===============================
export async function loginPage({ query }) {
  if (state.user) {
    router.go(safeNext(query.get('next')));
    return { skip: true };
  }
  const tab = query.get('tab') === 'register' ? 'register' : 'login';
  const next = safeNext(query.get('next'));
  const social = (id, name) => `<button class="btn btn-ghost" type="button" data-action="social" data-provider="${id}" data-next="${esc(next)}">${tr('Войти через', 'Continue with')} ${name}</button>`;
  const html = `${breadcrumbs([[tr('Вход', 'Sign in')]])}
  <div class="container"><div class="auth-box engraved form-card">
    <div class="tabs" role="tablist"><a href="/login?tab=login&next=${encodeURIComponent(next)}" role="tab" aria-selected="${tab === 'login'}" ${tab === 'login' ? 'aria-current="page"' : ''}>${tr('Вход', 'Sign in')}</a><a href="/login?tab=register&next=${encodeURIComponent(next)}" role="tab" aria-selected="${tab === 'register'}" ${tab === 'register' ? 'aria-current="page"' : ''}>${tr('Регистрация', 'Register')}</a></div>
    <h1 style="font-size:2rem">${tab === 'login' ? tr('С возвращением', 'Welcome back') : tr('Создать аккаунт', 'Create an account')}</h1>
    <div class="social-btns">${social('vk', 'VK')}${social('google', 'Google')}${social('telegram', 'Telegram')}</div>
    <div class="divider-text">${tr('или по email', 'or with email')}</div>
    <form data-form="${tab}" data-next="${esc(next)}" novalidate>
      ${tab === 'register' ? `<div class="field"><label for="a-name">${tr('Имя', 'Name')}</label><input id="a-name" name="name" required autocomplete="name"></div>` : ''}
      <div class="field"><label for="a-email">Email</label><input id="a-email" name="email" type="email" required autocomplete="email"></div>
      <div class="field"><label for="a-pass">${tr('Пароль', 'Password')}</label><input id="a-pass" name="password" type="password" required minlength="6" autocomplete="${tab === 'login' ? 'current-password' : 'new-password'}">${tab === 'register' ? `<div class="help">${tr('Минимум 6 символов', 'At least 6 characters')}</div>` : ''}</div>
      <div class="error-text" role="alert" data-error></div>
      <button class="btn btn-block" type="submit">${tab === 'login' ? tr('Войти', 'Sign in') : tr('Зарегистрироваться', 'Register')}</button>
    </form>
    <p class="small muted" style="margin-top:1rem">${tr('Вход через соцсети работает в демонстрационном режиме: подтверждение выполняется по введённому email.', 'Social sign-in runs in demo mode: it is confirmed by the email you enter.')}</p>
  </div></div>`;
  return { title: tr('Вход и регистрация', 'Sign in and register'), description: tr('Личный кабинет реконструктора.', 'Your reenactor account.'), html };
}
async function authSubmit(url, form, body) {
  const err = $('[data-error]', form);
  err.textContent = '';
  try {
    const { user } = await api(url, { method: 'POST', body });
    await applyUser(user);
    toast(tr('Добро пожаловать, ', 'Welcome, ') + user.name);
    router.go(safeNext(form.dataset.next));
  } catch (e) {
    err.textContent = e.message;
  }
}
forms.login = (form) => authSubmit('/api/auth/login', form, Object.fromEntries(new FormData(form)));
forms.register = (form) => authSubmit('/api/auth/register', form, Object.fromEntries(new FormData(form)));
actions.social = (el) => {
  const provider = el.dataset.provider;
  const next = el.dataset.next;
  openModal(`${tr('Вход через', 'Sign in with')} ${provider.toUpperCase()}`, `<p class="muted small">${tr('Демонстрационный режим: введите email, и мы создадим аккаунт или войдём в существующий.', 'Demo mode: enter an email and we will create an account or sign you in.')}</p>
    <form data-form="social" data-provider="${provider}" data-next="${esc(next)}" novalidate><div class="field"><label for="s-email">Email</label><input id="s-email" name="email" type="email" required autocomplete="email"></div><div class="field"><label for="s-name">${tr('Имя', 'Name')}</label><input id="s-name" name="name" autocomplete="name"></div><div class="error-text" role="alert" data-error></div><button class="btn btn-block" type="submit">${tr('Продолжить', 'Continue')}</button></form>`);
};
forms.social = async (form) => {
  const body = { ...Object.fromEntries(new FormData(form)), provider: form.dataset.provider };
  await authSubmit('/api/auth/social', form, body);
  closeModal();
};
actions.logout = async () => {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
  state.user = null;
  notify();
  toast(tr('Вы вышли из аккаунта', 'You have signed out'));
  router.go('/');
};

// =============================== Кабинет ===============================
const TABS = () => [
  ['orders', tr('Мои заказы', 'My orders')], ['measurements', tr('Мои мерки', 'My measurements')], ['favorites', tr('Избранное', 'Favourites')],
  ['bookings', tr('Мои записи', 'My bookings')], ['addresses', tr('Адреса доставки', 'Addresses')], ['settings', tr('Настройки', 'Settings')],
];

export async function accountPage({ params, path }) {
  if (!state.user) {
    router.go('/login?next=' + encodeURIComponent(path));
    return { skip: true };
  }
  const tab = params.tab || 'orders';
  if (!TABS().some(([k]) => k === tab)) return null;
  const u = state.user;
  let body = '';
  if (tab === 'orders') {
    const orders = await api('/api/me/orders');
    body = orders.length ? orders.map((o) => `<div class="order-card">${orderDetails(o)}</div>`).join('') : `<div class="empty"><h3>${tr('Заказов пока нет', 'No orders yet')}</h3><a class="btn" href="/catalog">${tr('В каталог', 'To the catalogue')}</a></div>`;
    body = `<div class="notice" style="margin-bottom:1rem"><strong>${tr('Бонусный счёт', 'Bonus balance')}: ${u.bonus || 0}</strong>${tr('1 бонус = 1 ₽. Можно оплатить до 30% заказа.', '1 point = 1 ₽. Can pay up to 30% of an order.')}</div>` + body;
  } else if (tab === 'measurements') {
    const m = u.measurements || {};
    body = `<form class="engraved form-card" data-form="measurements" novalidate><p class="muted">${tr('Сохранённые мерки подставляются в заявки на пошив и в конструктор образа.', 'Saved measurements are filled into tailoring requests and the kit builder.')} ${m.updatedAt ? `<span class="small">(${tr('обновлено', 'updated')} ${fmtDate(m.updatedAt.slice(0, 10))})</span>` : ''}</p>
      <div class="field-row">${MEASURE_FIELDS.map(([k, ru, en, hint]) => `<div class="field"><label for="pm-${k}">${tr(ru, en)}, ${tr('см', 'cm')}</label><input id="pm-${k}" name="${k}" type="number" min="10" max="260" step="0.5" inputmode="decimal" value="${m[k] || ''}"><div class="help">${tr(hint, '')}</div></div>`).join('')}</div>
      <div class="row"><button class="btn" type="submit">${tr('Сохранить мерки', 'Save measurements')}</button><a class="btn btn-ghost" href="/size-calculator">${tr('Подобрать размер', 'Find my size')}</a></div><div class="error-text" role="alert" data-error></div></form>`;
  } else if (tab === 'favorites') body = await favoritesView();
  else if (tab === 'bookings') {
    const list = await api('/api/me/bookings');
    body = list.length ? list.map((b) => `<div class="order-card engraved form-card"><div class="row between"><div><strong>${esc(L(b.workshopTitle))}</strong><div class="muted small">${fmtDate(b.date)}, ${b.time} · ${tr('мест', 'seats')}: ${b.seats} · ${money(b.total)}</div><div class="small">№ ${esc(b.number)}</div></div><div class="row"><span class="tag ${b.status === 'cancelled' ? 'tag-muted' : 'tag-ok'}">${b.status === 'cancelled' ? tr('Отменена', 'Cancelled') : tr('Подтверждена', 'Confirmed')}</span>${b.status !== 'cancelled' ? `<button class="btn btn-ghost btn-sm" type="button" data-action="booking-cancel" data-id="${b.id}">${tr('Отменить', 'Cancel')}</button>` : ''}<a class="btn btn-ghost btn-sm" href="/workshops/${b.workshop}">${tr('Страница', 'Page')}</a></div></div></div>`).join('') : `<div class="empty"><h3>${tr('Записей пока нет', 'No bookings yet')}</h3><a class="btn" href="/workshops">${tr('Выбрать мастер-класс', 'Choose a workshop')}</a></div>`;
  } else if (tab === 'addresses') {
    const list = u.addresses || [];
    body = `${list.map((a) => `<div class="order-card engraved form-card"><div class="row between"><div><strong>${esc(a.label || a.city)}</strong><div class="muted">${esc(a.city)}, ${esc(a.address)}</div><div class="small muted">${esc(a.phone || '')}</div></div><button class="btn btn-ghost btn-sm" type="button" data-action="address-del" data-id="${esc(a.id)}">${icon('trash', 14)} ${tr('Удалить', 'Delete')}</button></div></div>`).join('') || `<p class="muted">${tr('Адресов пока нет.', 'No addresses yet.')}</p>`}
      <form class="engraved form-card" data-form="address-add" novalidate style="margin-top:1rem"><h2 style="font-size:1.5rem">${tr('Новый адрес', 'New address')}</h2><div class="field-row"><div class="field"><label for="ad-label">${tr('Название', 'Label')}</label><input id="ad-label" name="label" placeholder="${tr('Дом, клуб…', 'Home, club…')}"></div><div class="field"><label for="ad-city">${tr('Город', 'City')}</label><input id="ad-city" name="city" required></div></div><div class="field"><label for="ad-address">${tr('Адрес', 'Address')}</label><input id="ad-address" name="address" required></div><div class="field"><label for="ad-phone">${tr('Телефон', 'Phone')}</label><input id="ad-phone" name="phone" type="tel"></div><div class="error-text" role="alert" data-error></div><button class="btn" type="submit">${tr('Добавить адрес', 'Add address')}</button></form>`;
  } else {
    const s = u.settings || {};
    const sw = (k, ru, en) => `<label class="switch"><span>${tr(ru, en)}</span><input type="checkbox" name="${k}" ${s[k] ? 'checked' : ''} role="switch"></label>`;
    body = `<form class="engraved form-card" data-form="settings" novalidate><h2 style="font-size:1.5rem">${tr('Профиль', 'Profile')}</h2><div class="field-row"><div class="field"><label for="st-name">${tr('Имя', 'Name')}</label><input id="st-name" name="name" value="${esc(u.name)}" autocomplete="name"></div><div class="field"><label for="st-phone">${tr('Телефон', 'Phone')}</label><input id="st-phone" name="phone" type="tel" value="${esc(u.phone || '')}" autocomplete="tel"></div></div><p class="muted small">Email: ${esc(u.email)}</p>
      <h2 style="font-size:1.5rem;margin-top:1.5rem">${tr('Уведомления', 'Notifications')}</h2>${sw('orders', 'Статусы заказов', 'Order status updates')}${sw('workshops', 'Напоминания о мастер-классах', 'Workshop reminders')}${sw('stock', 'Поступление товаров из избранного', 'Back-in-stock alerts for favourites')}${sw('news', 'Новости и акции', 'News and offers')}
      <div class="row" style="margin-top:1.5rem"><button class="btn" type="submit">${tr('Сохранить', 'Save')}</button><button class="btn btn-ghost" type="button" data-action="logout">${tr('Выйти из аккаунта', 'Sign out')}</button></div><div class="error-text" role="status" data-error></div></form>`;
  }
  const html = `${breadcrumbs([[tr('Личный кабинет', 'My account'), '/account'], [TABS().find(([k]) => k === tab)[1]]])}${pageHead(tr('Здравствуйте, ', 'Hello, ') + u.name)}
  <div class="container account-layout"><nav class="account-nav" aria-label="${tr('Разделы кабинета', 'Account sections')}">${TABS().map(([k, t]) => `<a href="/account/${k}" ${k === tab ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav><section aria-live="polite">${body}</section></div>`;
  return { title: tr('Личный кабинет', 'My account'), description: tr('Заказы, мерки, избранное.', 'Orders, measurements, favourites.'), html };
}
async function saveMe(patch, form, okMsg) {
  const err = form && $('[data-error]', form);
  try {
    const { user } = await api('/api/me', { method: 'PUT', body: patch });
    state.user = user;
    notify();
    toast(okMsg);
    return true;
  } catch (e) {
    if (err) err.textContent = e.message;
    return false;
  }
}
forms.measurements = async (form) => {
  const m = {};
  new FormData(form).forEach((v, k) => v && (m[k] = Number(v)));
  if (await saveMe({ measurements: m }, form, tr('Мерки сохранены', 'Measurements saved'))) router.refresh();
};
forms.settings = async (form) => {
  const fd = new FormData(form);
  await saveMe({ name: fd.get('name'), phone: fd.get('phone'), settings: { orders: fd.has('orders'), workshops: fd.has('workshops'), stock: fd.has('stock'), news: fd.has('news') } }, form, tr('Настройки сохранены', 'Settings saved'));
};
forms['address-add'] = async (form) => {
  const fd = new FormData(form);
  if (!fd.get('city') || !fd.get('address')) return ($('[data-error]', form).textContent = tr('Заполните город и адрес', 'Please fill in city and address'));
  if (await saveMe({ addresses: [...(state.user.addresses || []), Object.fromEntries(fd)] }, form, tr('Адрес добавлен', 'Address added'))) router.refresh();
};
actions['address-del'] = async (el) => {
  if (await saveMe({ addresses: state.user.addresses.filter((a) => a.id !== el.dataset.id) }, null, tr('Адрес удалён', 'Address deleted'))) router.refresh();
};
actions['booking-cancel'] = async (el) => {
  try {
    await api(`/api/bookings/${el.dataset.id}/cancel`, { method: 'POST' });
    toast(tr('Запись отменена', 'Booking cancelled'));
    router.refresh();
  } catch (e) {
    toast(e.message, 'error');
  }
};
