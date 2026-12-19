import { rememberReferralCode } from './referralInvite.mjs';

const STORAGE_KEY = 'offer_traffic_visit';
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const listeners = new Set();
let pending = null;
let inMemory = null;

export const sourceUrl = (code) => new URL('/?src=' + code, window.location.origin).href;

export function subscribeTraffic(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  listeners.forEach((listener) => listener());
}

function recent(time) {
  const age = Date.now() - time;
  return Number.isSafeInteger(time) && age >= 0 && age < TTL_MS;
}

function preference() {
  try {
    const saved = inMemory ?? JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (recent(saved?.declinedAt)) return { declinedAt: saved.declinedAt };
    if (recent(saved?.acceptedAt) && recent(saved?.savedAt)
      && typeof saved.eventId === 'string' && UUID.test(saved.eventId)) return saved;
    if (saved) window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Повреждённое или недоступное хранилище.
  }
  return null;
}

function save(choice) {
  pending = null;
  try {
    if (choice) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
    else window.localStorage.removeItem(STORAGE_KEY);
    inMemory = null;
  } catch {
    // В закрытом режиме метка доживёт до регистрации внутри текущей страницы.
    inMemory = choice;
  }
  notify();
}

export const forgetVisit = () => save(null);
export const trafficEventId = () => preference()?.eventId;
export const needsTrafficConsent = () => Boolean(pending);

export function chooseTrafficConsent(allow) {
  if (!pending) return;
  // В другой вкладке могли уже подтвердить более поздний клик, пока событие storage ещё в очереди.
  if (allow && preference()?.savedAt > pending.savedAt) {
    pending = null;
    notify();
    return;
  }
  save(allow ? { ...pending, acceptedAt: Date.now() } : { declinedAt: Date.now() });
}

export function syncTrafficChoice(event) {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  inMemory = null;
  const saved = preference();
  // В соседних вкладках могли открыть разные ссылки до ответа на баннер.
  if (saved?.acceptedAt && pending && pending.savedAt > saved.savedAt) {
    save({ ...pending, acceptedAt: saved.acceptedAt });
    return;
  }
  pending = null;
  notify();
}

function offerVisit(eventId) {
  const saved = preference();
  if (saved?.declinedAt) return;
  // До решения гостя идентификатор остаётся только в памяти и не уходит с регистрацией.
  pending = { eventId, savedAt: Date.now() };
  if (saved?.acceptedAt) save({ ...pending, acceptedAt: saved.acceptedAt });
  else notify();
}

export function recordLanding(apiUrl, hasLiveToken = () => false) {
  preference(); // Убираем просроченную метку и при прямом заходе.
  const url = new URL(window.location.href);
  if (!/^\/(?:(?:register|login|adv|creator|board|welcome)\/?)?$/.test(url.pathname)) return;
  // Партнёрское приглашение и согласие на привязку рекламного источника независимы.
  const ref = url.searchParams.get('ref');
  if (ref && !hasLiveToken()) rememberReferralCode(ref);
  const code = url.searchParams.get('src');
  if (!code || !/^[A-Za-z0-9_-]{16}$/.test(code)) return;

  // Убираем только метку, до запуска роутера. Обновление страницы не добавляет переход.
  url.searchParams.delete('src');
  try {
    window.history.replaceState(window.history.state, '', url.href);
  } catch {
    // В некоторых встроенных браузерах History API ограничен.
  }

  const signedIn = hasLiveToken();
  // Скрытую вкладку могут показать уже после выхода и нового гостевого перехода.
  if (signedIn) forgetVisit();
  const record = async () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', record);
    let eventId;
    try {
      eventId = crypto.randomUUID();
      // Порядок кликов определяет сам переход, а не скорость ответа сервера.
      if (!signedIn && !hasLiveToken()) offerVisit(eventId);
      const endpoint = apiUrl.replace(/\/+$/, '') + '/api/public/traffic-links/' + code + '/visit';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId }),
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (response.ok) return;
    } catch {
      // Доступность аналитики не должна влиять на открытие сайта.
    }
    if (!eventId) return;
    if (pending?.eventId === eventId) {
      // Без ответа на баннер этот клик не сохранялся. Общий выбор других вкладок оставляем.
      pending = null;
      notify();
    } else if (trafficEventId() === eventId) {
      forgetVisit();
    }
  };
  document.addEventListener('visibilitychange', record);
  record();
}
