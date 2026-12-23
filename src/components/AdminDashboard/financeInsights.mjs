// Суммы в центах. Данные API приходят числами, пропуск не означает нулевую операцию.
const amount = (value) => Number.isSafeInteger(value) ? value : null;
const share = (part, total) => part != null && total > 0 ? (part / total) * 100 : null;

export function financeTotals(data, days) {
  // В режиме «Всё время» dashboard запрошен с days=365. Поле period там относится только к году.
  if (!data || (days != null && data.periodDays != null && days !== data.periodDays)) return null;
  const field = days == null ? 'total' : 'period';
  const read = (key) => amount(data[key]?.[field]);
  const commission = read('commissionKopecks');
  const rewards = read('partnerRewardsKopecks');
  const income = read('platformIncomeKopecks');
  const balanced = commission != null && rewards != null && income != null && commission - rewards === income;
  return {
    turnover: read('adTurnoverKopecks'),
    topUps: read('topUpsKopecks'),
    commission, rewards, income,
    rewardsShare: share(rewards, commission),
    incomeShare: share(income, commission),
    showSplit: balanced && commission > 0 && rewards >= 0 && income >= 0,
  };
}

// Сервер отдаёт целые календарные интервалы, а сводка охватывает последние N × 24 часа.
// Для динамики исключаем оба неполных края. Итоги сводки не получаем суммированием ряда.
export function financeActivity(series, days, generatedAt) {
  if (!['DAY', 'WEEK', 'MONTH'].includes(series?.step) || !Array.isArray(series.points)
      || !series.points.length) return null;
  const until = Date.parse(generatedAt);
  if (!Number.isFinite(until)) return null;
  const from = days == null ? -Infinity : until - days * 86_400_000;
  const full = [];
  let lastEnd;
  for (const point of series.points) {
    const start = Date.parse(point?.start);
    const end = Date.parse(point?.end);
    if (!(start < end) || (lastEnd != null && lastEnd !== start)) return null;
    lastEnd = end;
    if (start >= from && end <= until) full.push(point);
  }
  if (!full.length) return { count: 0 };

  // При пропуске одной суммы неизвестны и активность, и максимум за весь набор.
  const known = full.every((point) => amount(point.commissionKopecks) != null);
  const positive = full.filter((point) => point.commissionKopecks > 0);
  const peak = known ? positive.reduce((best, point) =>
    !best || point.commissionKopecks >= best.commissionKopecks ? point : best, null) : null;
  const current = full.at(-1);
  const previous = full.at(-2);
  const income = amount(current.platformIncomeKopecks);
  const priorIncome = amount(previous?.platformIncomeKopecks);
  return {
    count: full.length,
    active: known ? positive.length : null,
    peak, current, previous,
    change: income != null && priorIncome != null ? amount(income - priorIncome) : null,
  };
}

export function financeDate(point, { step, timeZone }) {
  if (!point) return '—';
  const start = Date.parse(point.start);
  const end = Date.parse(point.end);
  if (!(start < end)) return '—';
  try {
    const formatter = new Intl.DateTimeFormat('ru-RU', {
      timeZone: timeZone === 'Z' ? 'UTC' : timeZone,
      year: 'numeric', month: 'short', day: step === 'MONTH' ? undefined : 'numeric',
    });
    return step === 'WEEK' ? formatter.formatRange(start, end - 1) : formatter.format(start);
  } catch {
    return '—';
  }
}
