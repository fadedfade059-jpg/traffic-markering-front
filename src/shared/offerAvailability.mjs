import { formatDay, periodState } from './dates.js';

export const BUDGET_NOTICE = 'Бюджет исчерпан. Приём заявок возобновится после пополнения.';

// Если остался хотя бы цент, округление не должно показывать 100% расхода.
export const budgetUsagePercent = (spent, budget, decimals = 0) => {
  if (!Number.isFinite(spent) || !Number.isFinite(budget) || budget <= 0) return null;
  if (spent >= budget) return 100;
  if (spent <= 0) return 0;
  const scale = 10 ** decimals;
  return Math.min(Math.round(spent * 100 * scale / budget), 100 * scale - 1) / scale;
};

// Доска старого сервера не передаёт статус, а гостю доступен только остаток.
// Нулевой остаток не позволяет определить причину паузы и не меняет статус кампании.
export const exhaustedBudget = (campaign) => {
  if (!campaign || (campaign.status != null && campaign.status !== 'ACTIVE')) return false;
  if (campaign.budgetExhausted === true) return true;
  const { remainingKopecks, budgetKopecks, spentKopecks } = campaign;
  if (Number.isFinite(remainingKopecks)) return remainingKopecks <= 0;
  return Number.isFinite(budgetKopecks) && Number.isFinite(spentKopecks) && spentKopecks >= budgetKopecks;
};

export const campaignAvailability = (campaign, now = new Date()) => {
  if (!campaign) return { open: false, label: '' };
  if (campaign.status != null && campaign.status !== 'ACTIVE') {
    return { open: false, label: 'Приём работ закрыт' };
  }
  const period = periodState(campaign.startsAt, campaign.endsAt, now);
  if (period === 'upcoming') {
    return { open: false, label: 'Приём откроется ' + formatDay(campaign.startsAt) };
  }
  if (period === 'ended') return { open: false, label: 'Приём работ завершён' };
  if (exhaustedBudget(campaign)) {
    return { open: false, label: 'Бюджет исчерпан', notice: BUDGET_NOTICE };
  }
  if (campaign.acceptingApplications === false) return { open: false, label: 'Приём работ закрыт' };
  return {
    open: true,
    label: campaign.endsAt ? 'Приём открыт до ' + formatDay(campaign.endsAt) : 'Приём работ открыт',
  };
};

// Не отбираем по остатку. В выдаче доски могут быть только опубликованные карточки.
export const boardOffers = (rows) => Array.isArray(rows)
  ? rows.filter((row) => row?.publicId && (row.status == null || row.status === 'ACTIVE'))
  : [];

// Запрос на доработку уже поданного ролика не является новой подачей.
export const awaitingBudget = (application) =>
  application?.status === 'IN_PROGRESS' && application.campaignBudgetExhausted === true;
