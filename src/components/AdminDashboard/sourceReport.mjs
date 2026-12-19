// Только агрегаты. Идентификаторы переходов и коды самих ссылок в отчёт не попадают.
const counts = [
  'creatorRegistrations', 'advertiserRegistrations', 'telegramCreators', 'telegramAdvertisers',
  'returnedCreators', 'returnedAdvertisers',
  'invitedCreators', 'activatedCreators', 'invitedAdvertisers', 'activatedAdvertisers',
  'creatorsWithAccounts', 'creatorsWithApplications', 'creatorsWithVideos', 'creatorsWithApprovedVideos',
  'submittedVideos', 'approvedVideos', 'videoViews',
  'advertisersWithCampaigns', 'advertisersWithActiveCampaigns',
  'campaigns', 'activeCampaigns', 'campaignVideos', 'campaignViews',
];

export const percent = (part, total) => total > 0 ? part * 100 / total : null;

export function registrationStats({ funnel, periodVisits }) {
  if (!funnel) return null;
  const { creatorRegistrations: creators, advertiserRegistrations: advertisers } = funnel;
  if (creators == null || advertisers == null) return null;
  const registrations = creators + advertisers;
  return {
    registrations,
    conversionPercent: percent(registrations, periodVisits),
    creatorConversionPercent: percent(creators, periodVisits),
    advertiserConversionPercent: percent(advertisers, periodVisits),
    creatorSharePercent: percent(creators, registrations),
    advertiserSharePercent: percent(advertisers, registrations),
  };
}

// Конверсию считаем от всех кликов вместе. Среднее процентов переоценит небольшие источники.
export function sourceTotals(rows) {
  const sum = (get) => rows.reduce((total, row) => total + get(row), 0);
  return {
    periodVisits: sum((row) => row.periodVisits),
    totalVisits: sum((row) => row.totalVisits),
    funnel: rows.every((row) => row.funnel)
      ? Object.fromEntries(counts.map((key) => [
          key, rows.every((row) => row.funnel[key] != null) ? sum((row) => row.funnel[key]) : null,
        ]))
      : null,
  };
}

function reportMetrics(row) {
  const { totalVisits, periodVisits, funnel } = row;
  return {
    totalVisits, periodVisits,
    funnel: funnel ? {
      ...Object.fromEntries(counts.map((key) => [key, funnel[key] ?? null])),
      ...registrationStats(row),
    } : null,
  };
}

export const sourceReport = (rows, days, asOf) => ({
  version: 2,
  asOf,
  days,
  definitions: {
    periodVisits: 'Клики за последние days дней, включая повторные. В Telegram учитываем нажатие «Старт». Обе ссылки входят в общую статистику источника. При days = null учитываем всё время.',
    totalVisits: 'Клики за всё время.',
    registrations: 'Выбранный период ограничивает дату клика. Учитываем подтверждённые регистрации с согласием на аналитику в течение 30 дней после клика. На сайте берём последний переход в том же браузере. Привязка хранится до 12 месяцев со дня клика или до отзыва согласия. До запуска учёта регистраций известны только клики.',
    conversionPercent: 'Доля регистраций от всех кликов за период, включая анонимные. Проценты от 0 до 100, всего и по ролям. Если знаменатель равен нулю, значение равно null.',
    sharePercent: 'Доля каждой роли среди подтверждённых регистраций в процентах.',
    funnel: 'Дальнейшая активность привлечённых пользователей на дату отчёта. Значение null означает, что данные недоступны.',
    telegramCreators: 'Как и telegramAdvertisers, число регистраций через бота или мини-приложение Telegram. Остальные регистрации прошли по почте.',
    returnedCreators: 'Как и returnedAdvertisers, число пользователей этой роли, снова открывших сайт с авторизацией через 24 часа или позже после регистрации.',
    invitedCreators: 'Регистрации по приглашению партнёра среди пользователей этого источника. Аналогично для invitedAdvertisers.',
    activatedCreators: 'Из приглашённых креаторов с первым одобренным роликом с положительным начислением. Для activatedAdvertisers нужно первое подтверждённое пополнение.',
    creatorsWithAccounts: 'Креаторы с активными привязками соцсетей.',
    creatorsWithApplications: 'Креаторы, взявшие хотя бы один оффер.',
    submittedVideos: 'Видео от привлечённых креаторов. В approvedVideos входят одобренные и завершённые. В videoViews входят просмотры всех поданных видео.',
    campaigns: 'Офферы текущих владельцев, включая переданные офферы и черновики. activeCampaigns включает только активные на момент отчёта.',
    campaignVideos: 'Видео, поданные на офферы привлечённых рекламодателей. В campaignViews входят их просмотры. Возможны пересечения с видео привлечённых креаторов.',
  },
  total: reportMetrics(sourceTotals(rows)),
  sources: rows.map((row) => ({
    name: row.name, enabled: row.enabled, createdAt: row.createdAt, ...reportMetrics(row),
  })),
});
