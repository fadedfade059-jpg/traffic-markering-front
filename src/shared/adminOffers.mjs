export const OFFERS_TAB = {
  key: 'ADMIN_OFFERS', label: 'Все офферы', shortLabel: 'Офферы',
  path: '/app/admin/offers', icon: 'eye', exact: false,
};

// Роль берём из ответа /me. На время обновления сервера у супер-админа
// может прийти прежний набор вкладок. Сам API проверяет роль независимо.
export const offerTabs = (role, tabs) => {
  const list = Array.isArray(tabs) ? tabs : [];
  if (role !== 'SUPER_ADMIN') {
    return list.filter((tab) => tab.key !== OFFERS_TAB.key && tab.path !== OFFERS_TAB.path);
  }
  if (list.some((tab) => tab.key === OFFERS_TAB.key)) return list;
  return [...list.slice(0, 1), OFFERS_TAB, ...list.slice(1)];
};

export const previewModes = [
  { key: 'creator', label: 'Как креатор' },
  { key: 'advertiser', label: 'Как рекламодатель' },
];

export const previewLink = (id, mode) =>
  OFFERS_TAB.path + '?' + new URLSearchParams({ id, as: mode });

export const previewTarget = (params) => {
  const id = params.get('id');
  const mode = params.get('as');
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id) || !previewModes.some((option) => option.key === mode)) return null;
  return { id, mode };
};

export const matchesOffer = (row, filter, search) => {
  if (filter !== 'ALL' && row.status !== filter) return false;
  const q = search.trim().toLocaleLowerCase('ru');
  return !q || [row.title, row.publicId, row.customerName, row.organizationName]
    .some((value) => value?.toLocaleLowerCase('ru').includes(q));
};

// Ответ SUPER_ADMIN шире, чем у заказчика. Берём только поля его экрана.
// В частности, не передаём имя модератора и причину доработки.
const select = (row, keys) => Object.fromEntries(keys.filter((key) => key in row).map((key) => [key, row[key]]));
const offerFields = [
  'id', 'creatorId', 'creatorName', 'creatorTelegram', 'creatorTrustLevel', 'createdAt',
  'platform', 'platformDescription', 'contentTopic', 'videoUrl', 'comment',
  'status', 'statusDescription', 'views', 'accruedKopecks', 'fraudStatus',
  'rejectionReason', 'revisionRequestedAt', 'revisionCount',
];
const placementFields = ['billingViews', 'billingCapturedAt', 'billingSource', 'selectedRatePerThousandKopecks', 'retainUntil'];
const partFields = [
  'kind', 'kindDescription', 'state', 'stateDescription', 'checkStateDescription', 'checkDetail',
  'checkedAt', 'proofFileUrl', 'proofUrl', 'note',
];

export const advertiserApplication = (row) => {
  const result = select(row, offerFields);
  if (Array.isArray(row.fraudFlags)) {
    result.fraudFlags = row.fraudFlags.map((flag) => select(flag, ['code', 'title', 'points', 'detail']));
  }
  if (row.placement) {
    result.placement = select(row.placement, placementFields);
    for (const part of ['link', 'promo']) {
      if (row.placement[part]) result.placement[part] = select(row.placement[part], partFields);
    }
  }
  return result;
};
