import { digestRange, moscowToday, rangeError } from './digestRange.mjs';

const clock = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow', hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
});
const unknown = { title: 'Статус подписки неизвестен' };
export const digestTimestamp = (value) => typeof value === 'number' ? Math.round(value * 1000)
  : typeof value === 'string' ? Date.parse(value) : NaN;

// Для подписи за пределами диалога не возвращаем ни получателя, ни данные привязки.
export function digestStatusView(status, now = new Date()) {
  if (!status || (status.connected != null && typeof status.connected !== 'boolean')) return unknown;
  if (status.expiresAt || status.pendingId || status.pendingRecipient) {
    if (status.connected || status.recipient || !(digestTimestamp(status.expiresAt) > now.getTime())) return unknown;
    return { title: status.pendingId ? 'Подтвердите получателя' : 'Завершите подключение в Telegram' };
  }
  if (status.connected === false && !status.recipient) {
    return { title: status.botUsername ? 'Сводка не подключена' : 'Бот недоступен' };
  }
  // Старый ответ без connected не доказывает отключение. Получателя показываем только в диалоге.
  if (!status.recipient || status.connected === false) return unknown;
  if (!status.botUsername) return { title: 'Подписка есть · бот недоступен' };

  const { reportDay, attempts, retryAt, deliveryStatus } = status;
  const today = moscowToday(now);
  const beforeTen = clock.format(now) < '10:00';
  const title = 'Подключена · ' + (beforeTen ? 'сегодня' : 'завтра') + ' в 10:00 МСК';
  if (deliveryStatus === 'NONE' && !reportDay && attempts === 0 && retryAt == null) {
    return { title, delivery: 'Ежедневных отправок ещё не было' };
  }
  const yesterday = digestRange('yesterday', today).from;
  const unclear = { title, delivery: 'Статус отправки неизвестен' };
  if (typeof reportDay !== 'string' || rangeError({ from: reportDay, to: reportDay }, yesterday)
    || !Number.isInteger(attempts) || attempts < 1 || attempts > 3) return unclear;
  const day = reportDay.split('-').reverse().join('.');
  if (deliveryStatus === 'SENT' && retryAt == null) {
    return { title, delivery: 'Telegram принял сводку за ' + day, attempts };
  }
  if (deliveryStatus !== 'UNCONFIRMED') return unclear;
  const result = { title, delivery: 'За ' + day + ' · отправка не подтверждена', attempts };
  const retry = new Date(digestTimestamp(retryAt));
  // Как в DUE, повтор возможен только для вчерашней сводки до конца текущего московского дня.
  if (!beforeTen && reportDay === yesterday && attempts < 3 && Number.isFinite(retry.getTime())
    && moscowToday(retry) === today) {
    result.retry = retry > now ? 'Повтор возможен около ' + clock.format(retry) + ' МСК'
      : 'До конца дня возможен повтор';
  }
  return result;
}
