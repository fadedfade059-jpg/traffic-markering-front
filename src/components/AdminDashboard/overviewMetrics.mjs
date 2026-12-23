// Тип денежной величины здесь и в ответе API — целые центы USD.
const amount = (n) => Number.isSafeInteger(n) ? n : null;
export const delta = (a, b) => amount(a) == null || amount(b) == null ? null : amount(a - b);

export const percent = (part, total) =>
  amount(part) == null || amount(total) == null || total <= 0 ? null : (part / total) * 100;

export function periodMetrics(raw = {}) {
  const values = {};
  for (const [key] of periodFields) values[key] = amount(raw?.[key]);
  values.netKopecks = delta(values.commissionKopecks, values.partnerRewardsKopecks);
  values.firstAuthors = delta(values.authors, values.returningAuthors);
  if (values.firstAuthors < 0) values.firstAuthors = null;
  return values;
}

export const periodFields = [
  ['creators', 'Новые креаторы'],
  ['customers', 'Новые заказчики'],
  ['newCampaigns', 'Создано кампаний вне черновиков'],
  ['authors', 'Уникальные авторы подач'],
  ['firstAuthors', 'Авторы с первой подачей'],
  ['returningAuthors', 'Авторы с подачами до периода'],
  ['submitted', 'Подано видео'],
  ['pending', 'Ещё на проверке'],
  ['approved', 'Одобрено, включая завершённые'],
  ['rejected', 'Отклонено'],
  ['views', 'Просмотры всех поданных видео'],
  ['approvedViews', 'Просмотры одобренных видео'],
  ['accruedKopecks', 'Начислено по одобренным подачам'],
  ['earningKopecks', 'Зачислено креаторам за период'],
  ['topUpsKopecks', 'Пополнения заказчиков'],
  ['commissionKopecks', 'Комиссия платформы'],
  ['partnerRewardsKopecks', 'Начислено партнёрам'],
  ['netKopecks', 'Доход после партнёрских начислений'],
];

export const stockFields = [
  ['pending', 'Ожидают модерации'], ['over24h', 'В очереди более 24 ч'],
  ['over72h', 'В очереди более 72 ч'], ['oldestHours', 'Самое долгое ожидание, ч'],
  ['unknownViews', 'Подачи без подтверждённого замера'],
  ['unpaidApproved', 'Одобренные ролики с незачисленным остатком'],
  ['uncreditedKopecks', 'Остаток к зачислению по одобренным'],
  ['active', 'Активные офферы'], ['paused', 'На паузе'], ['completed', 'Завершены'],
  ['activeCustomers', 'Владельцы активных офферов'], ['handedOff', 'Переданы с историей'],
  ['activeBudgetKopecks', 'Лимиты активных офферов'], ['activeSpentKopecks', 'Расход активных офферов'],
  ['activeRemainingKopecks', 'Остаток активных офферов'],
  ['lowBudget', 'Активные с остатком до 10% включительно'],
  ['idle', 'Активные от 7 дней без подач за неделю'],
];

export const moneyKey = (key) => key.endsWith('Kopecks');
export function queueSegments(queue) {
  const {pending, over24h, over72h} = queue ?? {};
  if (![pending, over24h, over72h].every(Number.isSafeInteger)
      || over72h < 0 || over72h > over24h || over24h > pending) return null;
  return [pending - over24h, over24h - over72h, over72h];
}

export function change(now, before) {
  const difference = delta(now, before);
  return { difference, relative: percent(difference, before) };
}

// Только заранее определённые подписи, ISO-границы и числа. Никаких полей людей и текстов кампаний.
const excelDate = (s) => typeof s === 'string' && Number.isFinite(Date.parse(s))
  ? new Date(s).toISOString() : '';
function numberCell(key, n) {
  if (!Number.isSafeInteger(n)) return '';
  return moneyKey(key) ? (n / 100).toFixed(2).replace('.', ',') : String(n);
}
export function csvReport(data) {
  const current = periodMetrics(data.current);
  const previous = periodMetrics(data.previous);
  const stock = { ...data.queue, ...data.funds };
  const rows = [
    ['Раздел', 'Показатель', 'Единица', 'Значение', 'Предыдущий период', 'Изменение',
      'С (UTC)', 'До или на момент (UTC)', 'Сравнение с (UTC)'],
  ];
  for (const [key, title] of periodFields) {
    if (!data.from && ['returningAuthors', 'firstAuthors'].includes(key)) continue;
    const before = data.previous ? previous[key] : null;
    rows.push(['За период', title, moneyKey(key) ? 'USD' : 'шт.',
      numberCell(key, current[key]), numberCell(key, before), numberCell(key, delta(current[key], before)),
      excelDate(data.from), excelDate(data.to), excelDate(data.previousFrom)]);
  }
  for (const [key, title] of stockFields) {
    rows.push(['Сейчас', title, moneyKey(key) ? 'USD' : key === 'oldestHours' ? 'ч' : 'шт.',
      numberCell(key, stock[key]), '', '', '', excelDate(data.to), '']);
  }
  return '\uFEFF' + rows.map(row => row.map(s => '"' + s.replaceAll('"', '""') + '"').join(';')).join('\r\n');
}
