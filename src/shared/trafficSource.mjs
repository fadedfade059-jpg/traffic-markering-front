import { rememberReferralCode } from './referralInvite.mjs';

const STORAGE_KEY = 'offer_traffic_visit';
const RETRY_KEY = 'offer_traffic_retry';
const RETRY_MS = 60_000;
const SOURCE = /^[A-Za-z0-9_-]{16}$/;
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const listeners = new Set();
// Сначала новые клики. До ответа /visit и разрешения гостя они остаются только в памяти.
let visits = [];
let acceptedAt;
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
  try {
    if (choice) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
    else window.localStorage.removeItem(STORAGE_KEY);
    inMemory = null;
  } catch {
    // В закрытом режиме метка доживёт до регистрации внутри текущей страницы.
    inMemory = choice;
  }
}

function resetVisits() {
  visits = [];
  acceptedAt = undefined;
  clearRetry();
}

function clearRetry() {
  try { window.sessionStorage.removeItem(RETRY_KEY); } catch { /* Хранилище недоступно. */ }
}

// После разрешения можно один раз дослать тот же клик, если страницу обновили до ответа.
// Прежний подтверждённый переход при этом не меняется. Никаких записей до согласия.
function saveRetry() {
  const visit = visits[0];
  if (acceptedAt == null || !visit || visit.confirmed || visit.restored) {
    clearRetry();
    return;
  }
  const { eventId, code, savedAt } = visit;
  try {
    window.sessionStorage.setItem(RETRY_KEY, JSON.stringify({
      eventId, code, savedAt, acceptedAt, previousId: trafficEventId(),
    }));
  } catch { /* Без sessionStorage запрос продолжится в текущей вкладке. */ }
}

function takeRetry() {
  try {
    const raw = window.sessionStorage.getItem(RETRY_KEY);
    if (!raw) return null;
    clearRetry();
    if (window.performance?.getEntriesByType?.('navigation')?.[0]?.type !== 'reload') return null;
    const retry = JSON.parse(raw);
    const saved = preference();
    if (saved?.declinedAt != null || saved?.eventId !== retry.previousId) return null;
    if (!recent(retry.savedAt) || Date.now() - retry.savedAt >= RETRY_MS || !recent(retry.acceptedAt)
      || typeof retry.eventId !== 'string' || !UUID.test(retry.eventId)
      || typeof retry.code !== 'string' || !SOURCE.test(retry.code)) return null;
    return retry;
  } catch {
    return null;
  }
}

export function forgetVisit() {
  resetVisits();
  save(null);
  notify();
}

export const trafficEventId = () => preference()?.eventId;
export const needsTrafficConsent = () => visits.length > 0 && acceptedAt == null;

// Стабильное значение для useSyncExternalStore. Отсутствие решения не означает отказ.
export function trafficChoice() {
  const saved = preference();
  return saved?.declinedAt != null ? false : saved?.eventId;
}

// null отличает уже данное согласие с незавершённым /visit от отсутствия решения.
export const trafficSnapshot = () => acceptedAt != null && visits.length ? null : trafficChoice();

export async function registrationTraffic(hasLiveToken = () => false) {
  if (hasLiveToken()) return {};
  // Быстрая регистрация может обогнать запись клика. При сбое аналитики вход всё равно доступен.
  if (acceptedAt != null && visits.length) {
    await new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        unsubscribe();
        resolve();
      };
      const unsubscribe = subscribeTraffic(() => {
        if (acceptedAt == null || !visits.length) finish();
      });
      const timer = setTimeout(finish, 800);
    });
  }
  if (hasLiveToken()) return {};
  const choice = trafficChoice();
  if (choice === false) return { trafficDeclined: true };
  return choice ? { trafficEventId: choice } : {};
}

function reconcile() {
  const saved = preference();
  if (saved?.declinedAt != null) resetVisits();
  if (saved?.acceptedAt != null) {
    acceptedAt ??= saved.acceptedAt;
    // В другой вкладке могли уже подтвердить более поздний клик.
    visits = visits.filter((visit) => visit.savedAt >= saved.savedAt);
  }
  const index = visits.findIndex((visit) => visit.confirmed);
  if (index >= 0) {
    const { eventId, savedAt } = visits[index];
    // Более новые запросы ещё могут завершиться. Старые уже не должны менять результат.
    if (acceptedAt != null) {
      save({ eventId, savedAt, acceptedAt });
      visits.length = index;
    } else {
      visits.length = index + 1;
    }
  }
  if (!visits.length) acceptedAt = undefined;
  saveRetry();
  notify();
}

export function chooseTrafficConsent(allow) {
  if (!needsTrafficConsent()) return;
  if (!allow) {
    resetVisits();
    save({ declinedAt: Date.now() });
    notify();
    return;
  }
  acceptedAt = Date.now();
  reconcile();
}

export function syncTrafficChoice(event) {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  inMemory = null;
  const saved = preference();
  if (!saved?.acceptedAt) resetVisits();
  else visits = visits.filter((visit) => !visit.restored && visit.savedAt > saved.savedAt);
  reconcile();
}

function offerVisit(eventId, code, retry) {
  const saved = preference();
  if (saved?.declinedAt != null) return null;
  const visit = { eventId, code, savedAt: retry?.savedAt ?? Date.now(), confirmed: false, restored: !!retry };
  visits.unshift(visit);
  acceptedAt ??= retry?.acceptedAt ?? saved?.acceptedAt;
  saveRetry();
  notify();
  return visit;
}

export function recordLanding(apiUrl, hasLiveToken = () => false) {
  preference(); // Убираем просроченную метку и при прямом заходе.
  const url = new URL(window.location.href);
  if (!/^\/(?:(?:register|login|adv|creator|board|welcome)\/?)?$/.test(url.pathname)) return;
  // Партнёрское приглашение и согласие на привязку рекламного источника независимы.
  const ref = url.searchParams.get('ref');
  if (ref && !hasLiveToken()) rememberReferralCode(ref);
  const fresh = url.searchParams.has('src');
  if (fresh) clearRetry();
  const retry = !fresh && !visits.length ? takeRetry() : null;
  const code = retry?.code ?? url.searchParams.get('src');
  if (!code || !SOURCE.test(code)) return;

  // Убираем только метку, до запуска роутера. Обновление страницы не добавляет переход.
  if (fresh) {
    url.searchParams.delete('src');
    try {
      window.history.replaceState(window.history.state, '', url.href);
    } catch {
      // В некоторых встроенных браузерах History API ограничен.
    }
  }

  const signedIn = hasLiveToken();
  if (retry && signedIn) return;
  // Скрытую вкладку могут показать уже после выхода и нового гостевого перехода.
  if (signedIn) forgetVisit();
  const record = async () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', record);
    let visit;
    let recorded = false;
    try {
      if (retry && (hasLiveToken() || trafficChoice() !== retry.previousId)) return;
      const eventId = retry?.eventId ?? crypto.randomUUID();
      // Порядок кликов определяет сам переход, а не скорость ответа сервера.
      if (!signedIn && !hasLiveToken()) visit = offerVisit(eventId, code, retry);
      const endpoint = apiUrl.replace(/\/+$/, '') + '/api/public/traffic-links/' + code + '/visit';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId }),
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      // Прежний сервер отвечал без заголовка.
      recorded = response.ok && response.headers?.get('X-Offer-Visit') !== 'ignored';
    } catch {
      // Доступность аналитики не должна влиять на открытие сайта.
    }
    if (!visit || !visits.includes(visit)) return;
    if (recorded && !hasLiveToken()) visit.confirmed = true;
    else visits.splice(visits.indexOf(visit), 1);
    reconcile();
  };
  document.addEventListener('visibilitychange', record);
  record();
}
