// Явный состав выгрузки сохраняет только агрегаты, даже если API расширится.
const metrics = ({ submitted, creators, pending, approved, reduced, rejected, views, approvedViews, accruedKopecks }) => ({
  submitted, creators, pending, approved, reduced, rejected, views, approvedViews, accruedUsdCents: accruedKopecks,
});

const accounts = ({ activeAccounts, activeOwners, newAccounts }) => ({
  activeAccounts, activeOwners, newAccounts,
});

export const videoReport = (data) => ({
  version: 1,
  period: { from: data.from ?? null, to: data.to, timeZone: data.timeZone, step: data.step },
  definitions: {
    period: 'Ролики по дате подачи. Конец периода не включён. Статусы и просмотры на момент отчёта.',
    activeAccounts: 'Активные привязки на момент отчёта.',
    newAccounts: 'Активные привязки, созданные за выбранный период.',
    activeOwners: 'Уникальные владельцы активных аккаунтов. По площадкам возможны пересечения.',
    creators: 'Уникальные авторы присланных роликов. Числа по группам нельзя складывать.',
    approved: 'Одобренные и завершённые ролики, включая одобренные со снижением (reduced).',
    views: 'Просмотры всех присланных роликов. В approvedViews учтены только одобренные.',
    accruedUsdCents: 'Начисления за присланные ролики в центах США.',
  },
  activeCampaigns: data.activeCampaigns,
  ...accounts(data),
  total: metrics(data.total),
  platforms: data.platforms.map((row) => ({
    platform: row.platform, ...accounts(row), metrics: metrics(row.metrics),
  })),
  campaigns: data.campaigns.map(({ campaignId, title, status, metrics: values }) => ({
    campaignId, title, status, metrics: metrics(values),
  })),
  points: data.points.map(({ from, to, metrics: values }) => ({ from, to, metrics: metrics(values) })),
});

export function downloadVideoReport(data) {
  downloadReport(videoReport(data), `offer-videos-${String(data.to).slice(0, 10)}.json`);
}

export function downloadSourceReport(rows, days, asOf) {
  downloadReport({
    version: 1,
    asOf,
    days,
    definition: 'Счётчик открытий за последние дни и за всё время. Повторные визиты учитываются. Пустое days означает весь период.',
    sources: rows.map(({ name, enabled, createdAt, totalVisits, periodVisits }) =>
      ({ name, enabled, createdAt, totalVisits, periodVisits })),
  }, `offer-sources-${asOf.slice(0, 10)}.json`);
}

function downloadReport(report, filename) {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
