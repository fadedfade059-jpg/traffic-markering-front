// У операции и её источника разные номера. Ставка относится к моменту начисления.
export function partnerOperation(transaction, rewards) {
  if (transaction?.type !== 'REFERRAL_REWARD' || !transaction.publicId || !Array.isArray(rewards)) {
    return null;
  }
  const reward = rewards.find((item) => item?.publicId === transaction.publicId);
  if (!reward || reward.rewardKopecks !== transaction.amountKopecks) return null;
  return {
    referralName: reward.referralName,
    role: reward.role,
    sourceType: reward.sourceType,
    sourceTypeDescription: reward.sourceTypeDescription,
    sourcePublicId: reward.sourcePublicId,
    commissionKopecks: reward.commissionKopecks,
    ratePercent: Number.isInteger(reward.rateBps) ? reward.rateBps / 100 : null,
  };
}
