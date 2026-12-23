// VideoMetrics приходит отдельно для отчёта, площадки и оффера.
// Все доли считаем по числам своего среза, а не средним по строкам.
const known = (value) => Number.isSafeInteger(value) && value >= 0;
const ratio = (value, base, scale = 1) =>
  known(value) && known(base) && base > 0 ? value * scale / base : null;
const percent = (part, whole) => part <= whole ? ratio(part, whole, 100) : null;

export function videoInsights(metrics) {
  const { submitted, approved, rejected, pending, reduced, approvedViews, accruedKopecks } = metrics ?? {};
  // Одобренные включают завершённые и ролики со снижением. Ожидающие решения сюда не входят.
  const reviewed = known(approved) && known(rejected) ? approved + rejected : null;
  return {
    reviewed,
    reviewedShare: percent(reviewed, submitted),
    approvedShare: percent(approved, submitted),
    rejectedShare: percent(rejected, submitted),
    pendingShare: percent(pending, submitted),
    approvalRate: percent(approved, reviewed),
    rejectionRate: percent(rejected, reviewed),
    reducedShare: percent(reduced, approved),
    completeBreakdown: known(reviewed) && known(pending) && submitted > 0 && reviewed + pending === submitted,
    viewsPerApproved: ratio(approvedViews, approved),
    // В API начисления и просмотры относятся к одной группе APPROVED + COMPLETED.
    // Сохраняем доли цента до отображения, в том числе для сортировки.
    centsPerThousand: ratio(accruedKopecks, approvedViews, 1000),
  };
}

export function sortVideoCampaigns(rows, key) {
  const campaigns = rows.map((row) => ({ ...row, metrics: row.metrics ?? {}, insights: videoInsights(row.metrics) }));
  return campaigns.sort((a, b) => {
    const left = a.insights[key] ?? a.metrics[key];
    const right = b.insights[key] ?? b.metrics[key];
    // Неизвестные значения всегда в конце, включая сортировку от меньшей цены.
    if (Number.isFinite(left) !== Number.isFinite(right)) return Number.isFinite(left) ? -1 : 1;
    if (Number.isFinite(left) && left !== right) return key === 'centsPerThousand' ? left - right : right - left;
    return (a.title || '').localeCompare(b.title || '', 'ru');
  });
}
