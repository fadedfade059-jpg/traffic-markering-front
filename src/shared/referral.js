import { REGISTER_CUSTOMER } from './routes';
import { invitationPath } from './referralInvite.mjs';

export * from './referralInvite.mjs';

export const inviteLink = (code) => `${window.location.origin}${invitationPath(code)}`;

// Старые ссылки /adv?ref=... тоже предлагают выбрать любую из двух ролей.
export const registerWithReferral = (code) => code ? invitationPath(code) : REGISTER_CUSTOMER;

export const partnerEffectivePercent = (partner) =>
  ((Number(partner?.commissionPercent) || 0) * (Number(partner?.partnerSharePercent) || 0)) / 100;
