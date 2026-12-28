import { canReviewEarning } from './earningReviewAccess.mjs';

export const termLabels = {
  SUBMISSION: 'Условия при подаче ролика',
  LEGACY: 'Условия на дату обновления системы',
  REVIEWED: 'Условия после ручной сверки',
};

// Значение из расчёта сервера можно подставить только если оно совпадает с полной
// суммой по ставке. Недостаток бюджета не должен выглядеть подтверждением меньшей суммы.
export function fullRateTotal(quote) {
  if (quote?.termsSource !== 'LEGACY' || quote.canRestore !== true) return null;
  const { previousViews, ratePerThousandKopecks, restorationLimitKopecks, previousKopecks } = quote;
  if (![previousViews, ratePerThousandKopecks, restorationLimitKopecks, previousKopecks]
    .every(value => Number.isSafeInteger(value) && value >= 0)) return null;
  const gross = BigInt(previousViews) * BigInt(ratePerThousandKopecks) / 1000n;
  if (gross !== BigInt(restorationLimitKopecks) || restorationLimitKopecks <= previousKopecks) return null;
  return restorationLimitKopecks;
}

export function reviewTarget(params) {
  const filter = params.get('filter') === 'legacy' ? 'legacy' : 'attention';
  const work = params.get('work') ?? '';
  return { filter, search: filter === 'legacy' && /^[a-z0-9]{6,16}$/i.test(work) ? work : '' };
}

// Все движения средств считает сервер.
export function breakdown(quote) {
  const { previousKopecks, totalKopecks, creditedKopecks, creditNowKopecks } = quote ?? {};
  if (![previousKopecks, totalKopecks, creditedKopecks, creditNowKopecks]
    .every(value => Number.isSafeInteger(value) && value >= 0)) return null;
  const delta = totalKopecks - previousKopecks;
  const pending = totalKopecks - creditedKopecks - creditNowKopecks;
  if (previousKopecks < creditedKopecks || delta < 0 || pending < 0) return null;
  return { delta, pending, canApply: delta > 0 || creditNowKopecks > 0 };
}

export function matchesWork(application, quote) {
  return Boolean(application?.id && application.campaignId
    && application.id === quote?.applicationId && application.campaignId === quote?.campaignId);
}

export function canRestoreEarning(user, application, quote) {
  return user?.role === 'SUPER_ADMIN' && canReviewEarning(user, application)
    && matchesWork(application, quote) && quote.termsSource === 'LEGACY'
    && quote.canRestore === true && Number.isSafeInteger(quote.restorationLimitKopecks)
    && quote.restorationLimitKopecks > quote.previousKopecks && Boolean(breakdown(quote));
}

// Не округляем, не обрезаем лишние цифры и не превращаем отрицательную сумму в положительную.
export function parseTotal(value) {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function restoreInput(amount, evidence, quote) {
  const cents = parseTotal(amount);
  if (cents === null || cents <= quote.previousKopecks || cents > quote.restorationLimitKopecks) return null;
  const source = evidence.trim();
  if (source.length < 10 || source.length > 500) return null;
  return { verifiedTotalKopecks: cents, evidence: source, confirmation: null };
}

export function matchesPreview(original, request, preview) {
  return Boolean(breakdown(preview)
    && preview.applicationId === original.applicationId && preview.campaignId === original.campaignId
    && preview.applicationVersion === original.applicationVersion
    && preview.previousKopecks === original.previousKopecks && preview.creditedKopecks === original.creditedKopecks
    && preview.totalKopecks === request.verifiedTotalKopecks
    && preview.totalKopecks > preview.previousKopecks);
}
