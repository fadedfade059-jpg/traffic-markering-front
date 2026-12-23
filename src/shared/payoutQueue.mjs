import { PAYOUT_NETWORKS, payoutAddressError } from './payout.mjs';

const moscowDate = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

// У времени без часового пояса нет однозначного значения на разных устройствах.
const timestamp = (iso) => typeof iso === 'string' && /T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(iso)
  ? Date.parse(iso) : NaN;

export const payoutDate = (iso) =>
  Number.isFinite(timestamp(iso)) ? `${moscowDate.format(new Date(iso))} МСК` : '—';

export const payoutDue = (row, now = Date.now()) => {
  if (row.type !== 'PAYOUT' || row.status !== 'PENDING') return null;
  // Точный срок определяет сервер. Не восстанавливаем дату из одобрения или подачи.
  const dueAt = row.dueAt;
  const remaining = timestamp(dueAt) - now;
  if (!Number.isFinite(remaining)) return null;
  const urgency = remaining <= 0 ? 'overdue' : remaining <= 86_400_000 ? 'soon' : 'normal';
  return { dueAt, urgency };
};

// Сохранённый срок отправленных и закрытых заявок показываем только как часть истории.
export const historicalDeadline = (row) =>
  row?.type === 'PAYOUT' && ['SENT', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'DONE'].includes(row.status)
    && Number.isFinite(timestamp(row.dueAt)) ? row.dueAt : null;

export const pendingFirst = (a, b) => {
  if (a.status !== 'PENDING') return b.status === 'PENDING' ? 1 : 0;
  if (b.status !== 'PENDING') return -1;
  const aDeadline = timestamp(a.dueAt);
  const bDeadline = timestamp(b.dueAt);
  if (Number.isFinite(aDeadline) !== Number.isFinite(bDeadline)) return Number.isFinite(aDeadline) ? -1 : 1;
  if (Number.isFinite(aDeadline) && aDeadline !== bDeadline) return aDeadline - bDeadline;
  return Date.parse(a.createdAt) - Date.parse(b.createdAt);
};

// В журнале amountKopecks — полное списание. Для перевода используем только
// сохранённую при подаче сумму после обеих комиссий, включая старые заявки.
export const netPayout = (transfer) => {
  const net = transfer?.transferKopecks;
  return Number.isSafeInteger(net) && net > 0 ? net : null;
};

// Тесты доступны из той же очереди, но не попадают в реальные суммы и задачи.
export const splitPayoutQueue = (data) => {
  const all = Array.isArray(data) ? data : [];
  const trials = all.filter((row) => row.trial);
  return {
    rows: all.filter((row) => !row.trial),
    trials,
    activeTrial: trials.find((row) => ['PENDING', 'SENT'].includes(row.status)),
  };
};

export const totalPayout = (rows, status) => {
  let total = 0;
  for (const row of rows) {
    if (row.trial || row.status !== status) continue;
    const net = netPayout(row);
    if (net === null || !Number.isSafeInteger(total + net)) return null;
    total += net;
  }
  return total;
};

export const payoutAddress = (transfer) =>
  transfer?.walletAddress || (!transfer?.network || transfer.network === 'TRC20' ? transfer?.tronAddress : null);

export const isClaimed = (transfer) => transfer?.claimedById != null || Boolean(transfer?.claimedAt);

export const payoutActions = ({ transaction, transfer }, userId) => {
  const pending = transaction?.type === 'PAYOUT' && transaction.status === 'PENDING' && Boolean(transfer);
  const available = pending && !isClaimed(transfer);
  const owned = pending && userId != null && transfer.claimedById === userId && Boolean(transfer.claimedAt);
  const valid = pending && PAYOUT_NETWORKS.includes(transfer.network) &&
    (transfer.trial === true || !payoutAddressError(transfer.network, payoutAddress(transfer) || '')) &&
    netPayout(transfer) != null && Number.isSafeInteger(transaction.amountKopecks) &&
    [transfer.commissionKopecks, transfer.networkFeeKopecks].every(
      (fee) => Number.isSafeInteger(fee) && fee >= 0
    ) &&
    -transaction.amountKopecks === transfer.transferKopecks + transfer.commissionKopecks + transfer.networkFeeKopecks;
  return {
    claim: available && valid,
    reject: available,
    send: owned && valid,
    release: owned,
  };
};

export const payoutHashError = (text) => {
  const hash = text.trim();
  if (!hash || hash.length > 255 || /^0x$/i.test(hash) || /[\s\p{Cc}]/u.test(hash)) {
    return 'Укажите хеш транзакции без пробелов';
  }
  return '';
};
