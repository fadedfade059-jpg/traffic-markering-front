import { VIEW_REGION_LABELS } from './dictionaries';

// Регион — на каких зрителей рассчитан оффер. Ориентир для креатора: географию просмотров
// платформа автоматически не проверяет, при подаче и в расчёте идут все просмотры ролика.
export const VIEW_REGIONS = ['CIS', 'WORLD'];

export const DEFAULT_VIEW_REGION = 'WORLD';

const REGION_AUDIENCE = {
  CIS: 'зрителей из России и стран СНГ',
  WORLD: 'зрителей из любых стран',
};

export const viewRegionLabel = (region) => VIEW_REGION_LABELS[region] || region || '';

export const isWorldRegion = (region) => !region || region === 'WORLD';

export const viewRegionHint = (region) =>
  `Оффер рассчитан на ${REGION_AUDIENCE[region] || REGION_AUDIENCE[DEFAULT_VIEW_REGION]}.`;
