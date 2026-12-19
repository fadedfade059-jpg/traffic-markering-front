export const ORGANIZATION_NAME_LIMIT = 100;

// Пустая строка сбрасывает подпись. Если поле пропущено, API сохраняет прежнее значение.
export const organizationValue = (value) => value?.trim() || '';

// Данные профиля нужны для старых офферов. Гостям API не возвращает ник владельца.
export const campaignOrganization = (campaign) =>
  organizationValue(campaign?.organizationName) ||
  organizationValue(campaign?.customerCompany) ||
  organizationValue(campaign?.customerName);
