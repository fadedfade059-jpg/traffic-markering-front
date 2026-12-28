// Порог сравниваем с оплачиваемыми просмотрами из расчёта, а не с сырым счётчиком площадки.
export function belowMinimum(quote) {
  return Boolean(quote?.belowMinPaidViews || (
    Number.isSafeInteger(quote?.billableViews) &&
    Number.isSafeInteger(quote?.minPaidViews) &&
    quote.billableViews < quote.minPaidViews
  ));
}

export function canSubmitQuote(quote) {
  return Boolean(quote?.snapshotId) && !belowMinimum(quote);
}
