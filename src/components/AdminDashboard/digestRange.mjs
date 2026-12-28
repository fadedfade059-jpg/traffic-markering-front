const moscow = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit',
});

export const moscowToday = (now = new Date()) => moscow.format(now);

// Сдвигаем календарные даты без зависимости от часового пояса устройства.
const shift = (day, offset) => {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};

export function digestRange(preset, today = moscowToday()) {
  const to = preset === 'yesterday' ? shift(today, -1) : today;
  const days = preset === 'week' ? 7 : preset === 'month' ? 30 : 1;
  return { from: shift(to, 1 - days), to };
}

const isDate = (day) => /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day)
  && !day.startsWith('0000') && Number.isFinite(Date.parse(day)) && shift(day, 0) === day;

export function rangeError({ from, to }, today = moscowToday()) {
  if (!isDate(from) || !isDate(to)) return 'Укажите обе даты.';
  if (from > today || to > today) return 'Выберите даты не позже сегодняшнего дня по Москве.';
  if (from > to) return 'Дата начала должна быть не позже даты окончания.';
  if (to > shift(from, 364)) return 'Выберите период не длиннее 365 дней с учётом обеих дат.';
  return '';
}
