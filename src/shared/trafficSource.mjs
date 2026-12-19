// Один случайный идентификатор на открытие, без идентификатора посетителя.
export const sourceUrl = (code) => new URL('/?src=' + code, window.location.origin).href;

export function recordLanding(apiUrl) {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('src');
  if (url.pathname !== '/' || !code || !/^[A-Za-z0-9_-]{16}$/.test(code)) return;

  // Убираем только метку, до запуска роутера. Обновление страницы не добавляет переход.
  url.searchParams.delete('src');
  try {
    window.history.replaceState(window.history.state, '', url.href);
  } catch {
    // В некоторых встроенных браузерах History API ограничен.
  }

  const record = async () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', record);
    try {
      const endpoint = apiUrl.replace(/\/+$/, '') + '/api/public/traffic-links/' + code + '/visit';
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: crypto.randomUUID() }),
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
    } catch {
      // Доступность аналитики не должна влиять на открытие сайта.
    }
  };
  document.addEventListener('visibilitychange', record);
  record();
}
