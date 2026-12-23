import { formatRubles } from '../../shared/money.js';

// Уже выделенный лимит целиком доступен для сохранения. Кошелёк покрывает только увеличение.
export function campaignBudget({ campaign, wallet, ownsWallet, minBudgetKopecks = 0 }) {
  const savedBudgetKopecks = campaign.budgetKopecks ?? 0;
  const spentKopecks = campaign.spentKopecks ?? 0;
  const protectedKopecks = campaign.transferredBudgetKopecks ?? 0;
  const availableKopecks = wallet ? (wallet.balanceKopecks ?? 0) + savedBudgetKopecks : null;

  const budgetError = (budgetKopecks) => {
    if (budgetKopecks < protectedKopecks) {
      return `Нельзя опустить бюджет ниже переданного лимита ${formatRubles(protectedKopecks)}`;
    }
    // У обычной кампании без начислений нулевой бюджет означает паузу.
    if (budgetKopecks === 0 && spentKopecks === 0) return '';
    if (budgetKopecks < minBudgetKopecks) {
      return `Минимальный бюджет — ${formatRubles(minBudgetKopecks)}`;
    }
    if (budgetKopecks < spentKopecks) {
      return `Нельзя опустить ниже уже начисленного: ${formatRubles(spentKopecks)}`;
    }
    if (ownsWallet && availableKopecks != null && budgetKopecks > availableKopecks) {
      return `Не хватает средств в кошельке: доступно ${formatRubles(availableKopecks)}`;
    }
    return '';
  };
  return { savedBudgetKopecks, availableKopecks, budgetError };
}
