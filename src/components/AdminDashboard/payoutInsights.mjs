const moscow = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit',
});

const isDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const amount = value => Number.isSafeInteger(value) && value >= 0;
const validSum = row => amount(row?.grossKopecks) && amount(row.netKopecks);
const validTotal = row => validSum(row) && amount(row.count);

export const payoutTime = value => isDate(value) ? moscow.format(new Date(value)) : '—';

// Сервер уже распределил сроки по календарным дням Москвы.
export function payoutDay(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split('-').reverse().join('.') : '—';
}

export function deadlineBasis(request) {
  return 'Подача · ' + payoutTime(request.createdAt);
}

const submittedStates = [
  ['submittedPending', 'Ждут отправки'],
  ['submittedSent', 'Ждут подтверждения'],
  ['submittedConfirmed', 'Подтверждены'],
  ['submittedCancelled', 'Отменены'],
  ['submittedRejected', 'Отклонены'],
  ['submittedOther', 'Другие статусы'],
];

// В выборку за период не подмешиваем очередь на сейчас. Неполные данные не считаем нулём.
export function payoutReport(data, days) {
  if (!isDate(data?.asOf) || (days == null ? data.from != null : !isDate(data.from)) || !amount(data.holdDays) ||
      (data.nextCreditAt != null && !isDate(data.nextCreditAt)) ||
      ['pending', 'overdue', 'dueWithinDay', 'sent', 'submitted', ...submittedStates.map(([key]) => key)]
        .some(key => !validTotal(data[key])) ||
      !Array.isArray(data.deadlines) || !data.deadlines.every(day => payoutDay(day?.date) !== '—' && validTotal(day.pending)) ||
      !Array.isArray(data.urgent) || !data.urgent.every(row => validSum(row) && row.publicId && isDate(row.dueAt) &&
        isDate(row.createdAt) &&
        typeof row.overdue === 'boolean' && typeof row.claimed === 'boolean') ||
      !Array.isArray(data.forecast) || !data.forecast.every(row => isDate(row?.creditAt) &&
        amount(row.creditKopecks) && amount(row.newlyEligible) && amount(row.newBalanceKopecks))) return null;

  const forecast = [...data.forecast].sort((a, b) => Date.parse(a.creditAt) - Date.parse(b.creditAt));
  return {
    holdHours: data.holdDays * 24,
    period: (data.from ? payoutTime(data.from) + ' — ' : 'Всё время по ') + payoutTime(data.asOf) + ' МСК',
    submitted: submittedStates.filter(([key]) => data[key].count > 0)
      .map(([key, label]) => ({ label, ...data[key] })),
    deadlines: [...data.deadlines].sort((a, b) => a.date.localeCompare(b.date)),
    urgent: [...data.urgent].sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt)),
    forecast,
    // Порог и комиссии учитывает сервер по каждому кошельку, прирост и полный баланс не складываем.
    firstCrossing: forecast.find(row => row.newlyEligible > 0) ?? null,
  };
}
