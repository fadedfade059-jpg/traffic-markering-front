// The session and the work must both have an owner ID before offering a financial action.
export function canReviewEarning(user, application) {
  return ['ADMIN', 'SUPER_ADMIN'].includes(user?.role)
    && user.id != null && application?.creatorId != null
    && String(user.id) !== String(application.creatorId)
    && ['APPROVED', 'COMPLETED'].includes(application.status)
    && !['RESTRICTED', 'BLOCKED'].includes(application.creatorTrustLevel)
    && !application.payoutReductionPercent
    && ['CLEAN', 'VERIFIED'].includes(application.fraudStatus);
}
