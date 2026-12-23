const nonNegative = (n) => Number.isSafeInteger(n) && n >= 0;
const positive = (n) => Number.isSafeInteger(n) && n > 0;

export const isTransferAdmin = (role) => role === 'SUPER_ADMIN';

// Смена владельца и перевыделение бюджета — разные операции, без автоматического
// перехода между ними. Старый вариант доступен только до первого отклика.
export const transferOptions = (campaign) => {
  const { status, budgetKopecks, applicationsCount, spentKopecks, transferredBudgetKopecks } = campaign;
  const legacy = applicationsCount === 0 && spentKopecks === 0 && !transferredBudgetKopecks;
  return {
    preserve: ['ACTIVE', 'PAUSED', 'COMPLETED'].includes(status) && (!legacy || budgetKopecks > 0),
    legacy,
    canFund: legacy && status !== 'DRAFT' && status !== 'COMPLETED',
  };
};

export const canReceiveCampaign = (user, ownerId, preserve) =>
  positive(user?.id) && user.id !== ownerId &&
  (user.role === 'CUSTOMER' || (!preserve && ['ADMIN', 'SUPER_ADMIN'].includes(user.role)));

// Показываем суммы в точности по карточке сервера. Неизвестный расход не равен нулю.
export const validTransferSummary = (campaign) =>
  positive(campaign.customerId) && nonNegative(campaign.version) && nonNegative(campaign.transferredBudgetKopecks) &&
  campaign.transferredBudgetKopecks <= campaign.budgetKopecks &&
  nonNegative(campaign.applicationsCount) && nonNegative(campaign.budgetKopecks) &&
  nonNegative(campaign.spentKopecks) && nonNegative(campaign.remainingKopecks) &&
  campaign.budgetKopecks === campaign.spentKopecks + campaign.remainingKopecks;

export function transferRequest(campaign, recipient, preserve, newBudgetKopecks) {
  const options = transferOptions(campaign);
  if (!canReceiveCampaign(recipient, campaign.customerId, preserve)) return null;
  const url = `/api/superadmin/campaigns/${campaign.id}/transfer`;
  const userId = recipient.id;
  if (preserve) {
    if (!options.preserve || !validTransferSummary(campaign)) return null;
    return {
      url: `${url}-with-history`,
      body: {
        userId,
        expectedOwnerId: campaign.customerId,
        expectedVersion: campaign.version,
        expectedBudgetKopecks: campaign.budgetKopecks,
        expectedSpentKopecks: campaign.spentKopecks,
        expectedApplicationsCount: campaign.applicationsCount,
      },
    };
  }
  if (!options.legacy) return null;
  const body = { userId };
  if (options.canFund && newBudgetKopecks > 0) body.budgetKopecks = newBudgetKopecks;
  return { url, body };
}
