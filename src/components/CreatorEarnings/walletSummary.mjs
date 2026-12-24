import { isClaimed, netPayout, payoutDate, payoutDue } from '../../shared/payoutQueue.mjs';

export const cents = (n) => Number.isSafeInteger(n) && n >= 0 ? n : null;

export const isPartialCredit = item => cents(item.creditedKopecks) > 0 && cents(item.amountKopecks) > 0 &&
  cents(item.accruedKopecks) === item.creditedKopecks + item.amountKopecks;

// Сумма за приглашения — часть списания до комиссий. У старых заявок состава может не быть.
const referralLookup = parts => {
  const amounts = new Map();
  for (const part of Array.isArray(parts) ? parts : []) {
    const id = part?.publicId;
    if (!id) continue;
    amounts.set(id, amounts.has(id) ? null : part);
  }
  return row => {
    const part = amounts.get(row.publicId);
    if (!part || cents(part.grossKopecks) <= 0 || !Number.isSafeInteger(row.amountKopecks) ||
        part.grossKopecks !== -row.amountKopecks || part.referralKopecks > part.grossKopecks) return null;
    return cents(part.referralKopecks);
  };
};

export const reductionOf = (item) => {
  const percent = item.payoutReductionPercent;
  if (!Number.isInteger(percent) || percent < 1 || percent > 99) return null;
  const reason = typeof item.payoutReductionReason === 'string' ? item.payoutReductionReason.trim() : '';
  return {percent, reason};
};

export function chartParts(available, held, reserved) {
  const amounts = [available, held, reserved];
  if (amounts.some(value => cents(value) == null)) return [];
  const total = amounts.reduce((sum,n) => sum + n, 0);
  if (!Number.isSafeInteger(total) || total <= 0) return [];
  let start = 0;
  return amounts.map((value,i) => {
    const fraction = value / total;
    const part = {i, start, fraction, value};
    start += fraction;
    return part;
  });
}

export const walletSummary = (wallet, rows, now = Date.now()) => {
  const available = cents(wallet?.balanceKopecks);
  const held = cents(wallet?.pendingKopecks);
  const reserved = cents(wallet?.reservedKopecks);
  const referralPart = referralLookup(wallet?.payoutReferrals);
  // При отсутствии разбивки не превращаем неподтверждённое время в обещание.
  const items = Array.isArray(wallet?.holds) ? wallet.holds : [];
  const matches = held !== null && items.every(item => cents(item?.amountKopecks) > 0) &&
    items.reduce((sum, item) => sum + item.amountKopecks, 0) === held;
  const holds = matches ? items.map(item => {
    const start = Date.parse(item.approvedAt);
    const end = Date.parse(item.availableFrom);
    const known = payoutDate(item.approvedAt) !== '—' && payoutDate(item.availableFrom) !== '—' && end > start;
    const percent = known ? Math.max(0, Math.min(100, 100 * (now - start) / (end - start))) : null;
    return { ...item, percent, release: known ? end : null };
  }).sort((a,b) => (a.release ?? Infinity) - (b.release ?? Infinity)) : [];
  const requests = (Array.isArray(rows) ? rows : []).filter(row =>
    row?.type === 'PAYOUT' && !row.trial && ['SENT','PENDING'].includes(row.status))
    .map(row => {
      const due = payoutDue(row, now);
      const late = due?.urgency === 'overdue';
      const status = row.status === 'SENT' ? 'Отправлено' : late ? 'Срок истёк' :
        isClaimed(row) ? 'В работе' : 'В очереди';
      return { ...row, due, statusLabel: status, late, net: netPayout(row), referralPart: referralPart(row) };
    }).sort((a,b) => Number(b.late) - Number(a.late) ||
      Number(b.status === 'SENT') - Number(a.status === 'SENT') ||
      Date.parse(a.dueAt) - Date.parse(b.dueAt));
  const paid = (Array.isArray(rows) ? rows : []).filter(row =>
    row?.type === 'PAYOUT' && !row.trial && row.status === 'CONFIRMED')
    .map(row => ({...row, referralPart:referralPart(row)}));
  const gross = paid.reduce((sum, row) => sum + (Number.isSafeInteger(row.amountKopecks) && row.amountKopecks < 0
    ? -row.amountKopecks : NaN), 0);
  const received = paid.reduce((sum, row) => sum + (netPayout(row) ?? NaN), 0);
  const paidNet = cents(wallet?.paidOutKopecks) === gross ? cents(received) : null;
  const split = available !== null && held !== null && available + held > 0
    ? 100 * available / (available + held) : null;
  return { available, held, reserved, split, holds, requests, paid, paidNet,
    next: holds.find(item => item.release > now) ?? null };
};
