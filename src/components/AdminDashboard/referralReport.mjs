// Перечисляем поля отчёта, чтобы в JSON не попали пользовательские данные при расширении API.
const money = (values) => values ? {
  commissionUsdCents: values.commissionKopecks,
  rewardUsdCents: values.rewardKopecks,
  netUsdCents: values.netKopecks,
} : {};

const events = (values) => ({
  registered: values.registered,
  activated: values.activated,
  rewardedPeople: values.rewardedPeople,
  rewards: values.rewards,
  ...money(values.money),
});

export function referralReport(data) {
  const { from, to, total, roles, sources, rates, offers } = data;
  return {
    version: 1,
    period: { from: from ?? null, to },
    definitions: {
      period: 'События с начала периода включительно до его конца исключительно. Даты в UTC.',
      registered: 'Подтверждённые регистрации по приглашению за период.',
      activated: 'Первое целевое действие за период независимо от даты регистрации. Креаторы — одобренное видео с положительным начислением, рекламодатели — подтверждённое пополнение.',
      rewardedPeople: 'Уникальные приглашённые, принёсшие партнёрам доход за период.',
      rewards: 'Начисления партнёрам за период по дате проводки.',
      sources: 'Источник приглашённого при наличии согласия. Период ограничивает события, а в отчёте по переходам — дату клика.',
      ...(total.money ? {
        commissionUsdCents: 'Комиссия с части операции, участвующей в расчёте награды. Без сетевой платы.',
        netUsdCents: 'Комиссия по этим начислениям за вычетом rewardUsdCents. Все суммы в центах США.',
        rateBps: 'Ставка на момент начисления в сотых долях процента.',
        offers: 'Только выплаты за видео. Суммы разделены между офферами по составу выплаты. Разрезы отчёта нельзя складывать.',
      } : {}),
    },
    total: events(total),
    roles: roles.map(({ ownerRole, referralRole, counts }) => ({ ownerRole, referralRole, ...events(counts) })),
    sources: sources.map(({ source, counts }) => ({ source: source ?? null, ...events(counts) })),
    ...(total.money ? {
      rates: rates.map(({ operation, rateBps, rewards, money: values }) => ({
        operation, rateBps: rateBps ?? null, rewards, ...money(values),
      })),
      offers: offers.map(({ publicId, title, money: values }) => ({
        publicId: publicId ?? null, title: title ?? null, ...money(values),
      })),
    } : {}),
  };
}
