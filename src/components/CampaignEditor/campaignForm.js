import { ORGANIZATION_NAME_LIMIT, organizationValue } from '../../shared/campaignOrganization.mjs';
import { cleanRules, ruleError, sameRules } from '../../shared/creatorRules.mjs';
import { DEFAULT_VIEW_REGION, VIEW_REGIONS } from '../../shared/viewRegion';
import {
  formatIntInput,
  formatRubInput,
  formatViews,
  kopecksToRub,
  parseIntInput,
  rubToKopecks,
} from '../../shared/money';
import { dateInputValue, endOfDayIso, startOfDayIso } from '../../shared/dates';

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const MATERIAL_MAX_BYTES = 100 * 1024 * 1024;
export const MATERIALS_MAX = 10;

export const emptyForm = {
  brandAccounts: false,
  title: '',
  organizationName: '',
  description: '',
  creatorRules: [],
  photoKey: '',
  topic: '',
  rateRub: '',
  contentRates: [],
  budgetRub: '',
  platforms: [],
  viewRegion: DEFAULT_VIEW_REGION,
  minVideoSeconds: '',
  minPaidViews: '',
  maxPaidViews: '',
  // Лимит роликов из формы убран, но у старых объявлений он есть: передаём как было, чтобы сохранение его не сбрасывало
  maxVideosPerCreator: null,
  startsOn: '',
  endsOn: '',
  materials: [],
  paymentModel: 'CONTINUOUS',
  promoUrl: '',
  promoCode: '',
  promoBenefit: '',
  linkBonusRub: '',
  promoBonusRub: '',
  retentionDays: '',
  maxRewardRub: '',
};

export const SNAPSHOT_FIELDS = [
  'promoUrl',
  'promoCode',
  'promoBenefit',
  'linkBonusRub',
  'promoBonusRub',
  'retentionDays',
  'maxRewardRub',
];

export const isSnapshotForm = (form) => form.paymentModel === 'SNAPSHOT';
export const DEFAULT_RETENTION_DAYS = 7;
const PROMO_CODE_PATTERN = /^[\p{L}\p{N}_-]{2,64}$/u;

export const FORM_FIELDS = Object.keys(emptyForm);

export const MEDIAN_TOLERANCE_PERCENT = 5;
export const SUGGESTED_RATE_MARKUP = 1.05;

export const CAMPAIGN_STEPS = [
  {
    id: 'brief',
    title: 'Бриф',
    heading: 'Расскажите о задаче',
    fields: ['brandAccounts', 'title', 'organizationName', 'topic', 'contentRates', 'description', 'creatorRules', 'photoKey', 'materials'],
  },
  {
    id: 'terms',
    title: 'Площадки и условия',
    heading: 'Где и как снимать',
    fields: ['platforms', 'viewRegion', 'startsOn', 'endsOn', 'minVideoSeconds'],
  },
  {
    id: 'budget',
    title: 'Бюджет',
    heading: 'Сколько платите',
    fields: ['rateRub', 'budgetRub', 'minPaidViews', 'maxPaidViews', 'paymentModel', ...SNAPSHOT_FIELDS],
  },
  {
    id: 'launch',
    title: 'Проверка и запуск',
    heading: 'Проверьте кампанию',
    fields: [],
  },
];

export const FORM_STEPS = CAMPAIGN_STEPS.filter((step) => step.fields.length > 0);

const BRAND_STEPS = [
  { ...CAMPAIGN_STEPS[0], heading: 'О бренде и задаче', fields: CAMPAIGN_STEPS[0].fields.filter(key => key !== 'materials') },
  { id: 'content', title: 'Профили и контент', heading: 'Профили и контент', fields: ['materials'] },
  { ...CAMPAIGN_STEPS[1], title: 'Площадки', heading: 'Где публиковать контент' },
  { ...CAMPAIGN_STEPS[2], title: 'Оплата', heading: 'Ставка и бюджет' },
  { ...CAMPAIGN_STEPS[3], title: 'Запуск', heading: 'Проверьте бренд-аккаунты' },
];

export const getCampaignSteps = (form) => form.brandAccounts ? BRAND_STEPS : CAMPAIGN_STEPS;

const moneyFilled = (value) => rubToKopecks(value) != null;

const REQUIRED = {
  title: {
    label: 'название',
    message: 'Укажите название',
    filled: (form) => Boolean(form.title.trim()),
  },
  topic: {
    label: 'тематика',
    message: 'Выберите тематику',
    filled: (form) => Boolean(form.topic),
  },
  description: {
    label: 'описание',
    message: 'Опишите задачу для креатора',
    filled: (form) => Boolean(form.description.trim()),
  },
  photoKey: {
    label: 'обложка',
    message: 'Загрузите обложку',
    filled: (form) => Boolean(form.photoKey),
  },
  platforms: {
    label: 'площадки',
    message: 'Выберите хотя бы одну площадку',
    filled: (form) => form.platforms.length > 0,
  },
  viewRegion: {
    label: 'регион просмотров',
    message: 'Выберите регион просмотров',
    filled: (form) => VIEW_REGIONS.includes(form.viewRegion),
  },
  rateRub: {
    label: 'ставка',
    message: 'Укажите ставку за 1 000 просмотров',
    filled: (form) => moneyFilled(form.rateRub),
  },
  budgetRub: {
    label: 'бюджет',
    message: 'Укажите бюджет',
    filled: (form) => moneyFilled(form.budgetRub),
  },
  // «Ссылка и промокод»: ссылка и код обязательны, только если за них есть надбавка
  promoUrl: {
    label: 'рекламная ссылка',
    message: 'Укажите рекламную ссылку — за неё платится надбавка',
    filled: (form) => !isSnapshotForm(form) || !(rubToKopecks(form.linkBonusRub) > 0) || Boolean(form.promoUrl.trim()),
  },
  promoCode: {
    label: 'промокод',
    message: 'Укажите промокод — за него платится надбавка',
    filled: (form) => !isSnapshotForm(form) || !(rubToKopecks(form.promoBonusRub) > 0) || Boolean(form.promoCode.trim()),
  },
};

const CONDITIONAL = new Set(['promoUrl', 'promoCode']);

const OPTIONAL_LABELS = {
  brandAccounts: 'формат оффера',
  organizationName: 'название организации',
  creatorRules: 'правила для креаторов',
  materials: 'материалы',
  startsOn: 'начало приёма',
  endsOn: 'окончание приёма',
  minVideoSeconds: 'длина ролика',
  minPaidViews: 'порог оплаты',
  maxPaidViews: 'потолок просмотров',
  paymentModel: 'способ оплаты',
  contentRates: 'ставки по тематикам',
  promoBenefit: 'выгода промокода',
  linkBonusRub: 'надбавка за ссылку',
  promoBonusRub: 'надбавка за промокод',
  retentionDays: 'срок размещения',
  maxRewardRub: 'потолок за ролик',
};

export const fieldLabel = (field) => REQUIRED[field]?.label ?? OPTIONAL_LABELS[field];

export const isRequired = (field) => Boolean(REQUIRED[field]) && !CONDITIONAL.has(field);

export const missingFields = (form, fields = FORM_FIELDS) =>
  fields.filter((field) => REQUIRED[field] && !REQUIRED[field].filled(form));

export const missingLabels = (form, fields = FORM_FIELDS) =>
  missingFields(form, fields).map((field) => REQUIRED[field].label);

export const firstIncompleteStep = (form) => {
  const steps = getCampaignSteps(form);
  const index = steps.findIndex((step) => missingFields(form, step.fields).length > 0);
  return index === -1 ? steps.length - 1 : index;
};

const positiveOrEmpty = (value, message) => (value != null && value <= 0 ? message : '');

const formatError = (form, field, { budgetError }) => {
  switch (field) {
    case 'organizationName':
      return organizationValue(form.organizationName).length > ORGANIZATION_NAME_LIMIT
        ? `Сократите название организации до ${ORGANIZATION_NAME_LIMIT} символов`
        : null;
    case 'creatorRules':
      return ruleError(form.creatorRules);
    case 'rateRub':
      return positiveOrEmpty(rubToKopecks(form.rateRub), 'Ставка должна быть больше нуля');
    case 'contentRates':
      return contentRatesError(form.contentRates);
    case 'budgetRub': {
      const budget = rubToKopecks(form.budgetRub);
      return budget == null ? '' : budgetError(budget);
    }
    case 'minVideoSeconds':
      return positiveOrEmpty(parseIntInput(form.minVideoSeconds), 'Длина ролика — целое число секунд');
    case 'minPaidViews':
      return positiveOrEmpty(parseIntInput(form.minPaidViews), 'Порог оплаты должен быть больше нуля');
    case 'maxPaidViews': {
      const max = parseIntInput(form.maxPaidViews);
      const min = parseIntInput(form.minPaidViews);
      if (max == null) return '';
      if (max <= 0) return 'Потолок должен быть больше нуля';
      return min != null && max < min ? 'Потолок меньше порога оплаты' : '';
    }
    case 'promoUrl': {
      const url = form.promoUrl.trim();
      if (!isSnapshotForm(form) || !url) return '';
      if (!/^https:\/\//i.test(url)) return 'Ссылка должна начинаться с https://';
      try {
        return new URL(url).hostname.includes('.') ? '' : 'В ссылке нет адреса сайта';
      } catch {
        return 'Ссылка не похожа на адрес страницы';
      }
    }
    case 'promoCode': {
      const code = form.promoCode.trim();
      if (!isSnapshotForm(form) || !code) return '';
      return PROMO_CODE_PATTERN.test(code)
        ? ''
        : 'От 2 до 64 букв и цифр, можно дефис и подчёркивание, без пробелов';
    }
    case 'linkBonusRub':
    case 'promoBonusRub': {
      const bonus = rubToKopecks(form[field]);
      return isSnapshotForm(form) && bonus != null && bonus < 0 ? 'Надбавка не может быть отрицательной' : '';
    }
    case 'retentionDays': {
      const days = parseIntInput(form.retentionDays);
      return isSnapshotForm(form) && days != null && (days < 1 || days > 90) ? 'От 1 до 90 дней' : '';
    }
    case 'maxRewardRub':
      return isSnapshotForm(form)
        ? positiveOrEmpty(rubToKopecks(form.maxRewardRub), 'Потолок должен быть больше нуля')
        : '';
    case 'endsOn': {
      const startsAt = startOfDayIso(form.startsOn);
      const endsAt = endOfDayIso(form.endsOn);
      return startsAt && endsAt && endsAt < startsAt ? 'Окончание приёма раньше его начала' : '';
    }
    default:
      return '';
  }
};

export const validateCampaign = (form, fields, { requireFilled, ...checks }) =>
  Object.fromEntries(
    fields.map((field) => {
      const rule = REQUIRED[field];
      if (requireFilled && rule && !rule.filled(form)) return [field, rule.message];
      return [field, formatError(form, field, checks)];
    })
  );

const kopecksToInput = (kopecks) =>
  kopecks == null ? '' : formatRubInput(String(kopecksToRub(kopecks)));

export const CONTENT_RATES_MAX = 20;

export const hasContentRates = (form) => form.contentRates.length > 0;

const contentRatesError = (rates) => {
  const seen = new Set();
  for (const rate of rates) {
    const name = rate.name.trim();
    if (!name) return 'Назовите каждую тематику';
    const key = normalizeTopicName(name);
    if (seen.has(key)) return `Тематика «${name}» указана дважды`;
    seen.add(key);
    const kopecks = rubToKopecks(rate.rateRub);
    if (!(kopecks > 0)) return `Укажите ставку для «${name}»`;
  }
  return '';
};

// Общая ставка при тематиках — наибольшая из них: её видно на доске как «до», от неё считаются охват и порог
export const withContentRates = (form, contentRates) => {
  const rates = contentRates.map((rate) => rubToKopecks(rate.rateRub)).filter((kopecks) => kopecks > 0);
  return {
    ...form,
    contentRates,
    rateRub: contentRates.length > 0 ? (rates.length ? kopecksToInput(Math.max(...rates)) : '') : form.rateRub,
  };
};

// Новая тематика сразу получает рекомендованную ставку — средняя + 5%; заказчик может её поменять
const topicRateRow = (topic, rateRub = recommendedRateInput(topic)) => ({
  name: topic.description,
  rateRub,
  topicCode: topic.code || '',
});

// У прежних ставок с названием от руки кода тематики нет — их узнаём по названию
const isRateOfTopic = (rate, topic) =>
  rate.topicCode
    ? rate.topicCode === topic.code
    : normalizeTopicName(rate.name) === normalizeTopicName(topic.description);

export const isTopicSelected = (form, topic) =>
  form.contentRates.length > 0
    ? form.contentRates.some((rate) => isRateOfTopic(rate, topic))
    : Boolean(form.topic) && form.topic === topic.code;

// Одна тематика — общая ставка без строк; с двух у каждой своя ставка, основная тематика — первая
const withTopicRates = (form, rates) => {
  if (rates.length === 0) return { ...form, contentRates: [], topic: '' };
  if (rates.length === 1) {
    const [last] = rates;
    return { ...form, contentRates: [], topic: last.topicCode || form.topic, rateRub: last.rateRub };
  }
  const primary = rates.find((rate) => rate.topicCode)?.topicCode || form.topic;
  return withContentRates({ ...form, topic: primary }, rates);
};

export const removeTopicRate = (form, index) =>
  withTopicRates(
    form,
    form.contentRates.filter((_, position) => position !== index)
  );

// current — уже выбранная единственная тематика: при выборе второй её общая ставка становится её собственной
export const toggleTopic = (form, topic, current) => {
  if (form.brandAccounts) return { ...form, topic: form.topic === topic.code ? '' : topic.code };
  if (form.contentRates.length > 0) {
    const index = form.contentRates.findIndex((rate) => isRateOfTopic(rate, topic));
    if (index !== -1) return removeTopicRate(form, index);
    if (form.contentRates.length >= CONTENT_RATES_MAX) return form;
    return withTopicRates(form, [...form.contentRates, topicRateRow(topic)]);
  }
  if (form.topic === topic.code) return { ...form, topic: '' };
  if (!form.topic || !current) return { ...form, topic: topic.code };
  return withTopicRates(form, [topicRateRow(current, form.rateRub), topicRateRow(topic)]);
};

const intToInput = (value) => (value == null ? '' : formatIntInput(String(value)));

const materialFromDto = (material) => ({
  kind: material.kind,
  characterId: material.characterId || null,
  characterName: material.characterName || '',
  title: material.title || '',
  url: material.url || '',
  fileKey: material.fileKey || '',
  contentType: material.contentType || '',
  sizeBytes: material.sizeBytes ?? null,
  opensInBrowser: Boolean(material.opensInBrowser),
});

const materialToRequest = (material) =>
  material.kind === 'FILE'
    ? {
        kind: 'FILE',
        title: material.title,
        fileKey: material.fileKey,
        contentType: material.contentType || null,
        sizeBytes: material.sizeBytes,
      }
    : { kind: 'LINK', title: material.title, url: material.url };

export const formFromCampaign = (campaign) => ({
  brandAccounts: campaign.brandAccounts === true,
  title: campaign.title || '',
  organizationName: campaign.organizationName || '',
  description: campaign.description || '',
  creatorRules: cleanRules(campaign.creatorRules),
  photoKey: campaign.photoKey || '',
  topic: campaign.topic || '',
  rateRub: kopecksToInput(campaign.ratePerThousandKopecks),
  contentRates: Array.isArray(campaign.contentRates)
    ? campaign.contentRates.map((rate) => ({
        name: rate.name || '',
        rateRub: kopecksToInput(rate.ratePerThousandKopecks),
        topicCode: rate.topicCode || '',
      }))
    : [],
  budgetRub: kopecksToInput(campaign.budgetKopecks),
  platforms: Array.isArray(campaign.platforms) ? campaign.platforms : [],
  viewRegion: campaign.viewRegion || DEFAULT_VIEW_REGION,
  minVideoSeconds: intToInput(campaign.minVideoSeconds),
  minPaidViews: intToInput(campaign.minPaidViews),
  maxPaidViews: intToInput(campaign.maxPaidViews),
  maxVideosPerCreator: campaign.maxVideosPerCreator ?? null,
  startsOn: dateInputValue(campaign.startsAt),
  endsOn: dateInputValue(campaign.endsAt),
  materials: Array.isArray(campaign.materials) ? campaign.materials.map(materialFromDto) : [],
  paymentModel: campaign.paymentModel || 'CONTINUOUS',
  promoUrl: campaign.promoUrl || '',
  promoCode: campaign.promoCode || '',
  promoBenefit: campaign.promoBenefit || '',
  linkBonusRub: kopecksToInput(campaign.linkBonusPerThousandKopecks),
  promoBonusRub: kopecksToInput(campaign.promoBonusPerThousandKopecks),
  retentionDays:
    campaign.paymentModel === 'SNAPSHOT' ? intToInput(campaign.placementRetentionDays) : '',
  maxRewardRub: kopecksToInput(campaign.maxRewardPerVideoKopecks),
});

export const formToRequest = (form) => ({
  brandAccounts: Boolean(form.brandAccounts),
  title: form.title.trim() || null,
  organizationName: organizationValue(form.organizationName),
  description: form.description.trim() || null,
  creatorRules: cleanRules(form.creatorRules),
  photoKey: form.photoKey || null,
  topic: form.topic || null,
  ratePerThousandKopecks: rubToKopecks(form.rateRub),
  contentRates: form.contentRates.map((rate) => ({
    name: rate.name.trim(),
    ratePerThousandKopecks: rubToKopecks(rate.rateRub),
    topicCode: rate.topicCode || null,
  })),
  budgetKopecks: rubToKopecks(form.budgetRub),
  platforms: form.platforms,
  viewRegion: form.viewRegion,
  minVideoSeconds: parseIntInput(form.minVideoSeconds),
  minPaidViews: parseIntInput(form.minPaidViews),
  maxPaidViews: parseIntInput(form.maxPaidViews),
  maxVideosPerCreator: form.maxVideosPerCreator ?? null,
  startsAt: startOfDayIso(form.startsOn),
  endsAt: endOfDayIso(form.endsOn),
  materials: form.materials.map(material => form.brandAccounts
    ? { ...materialToRequest(material), characterId: material.characterId || null }
    : materialToRequest(material)),
  paymentModel: form.paymentModel,
  ...(isSnapshotForm(form)
    ? {
        promoUrl: form.promoUrl.trim() || null,
        promoCode: form.promoCode.trim() || null,
        promoBenefit: form.promoBenefit.trim() || null,
        linkBonusPerThousandKopecks: rubToKopecks(form.linkBonusRub),
        promoBonusPerThousandKopecks: rubToKopecks(form.promoBonusRub),
        placementRetentionDays: parseIntInput(form.retentionDays),
        maxRewardPerVideoKopecks: rubToKopecks(form.maxRewardRub),
      }
    : {}),
});

export const isUnfinishedDraft = (campaign) =>
  campaign.status === 'DRAFT' && !(campaign.applicationsCount > 0);

const CONTENT_FIELDS = FORM_FIELDS.filter(
  (field) => field !== 'platforms' && field !== 'viewRegion' && field !== 'paymentModel'
);

export const isBlankDraft = (campaign) => {
  const form = formFromCampaign(campaign);
  return CONTENT_FIELDS.every((field) => sameValue(form[field], emptyForm[field], field));
};

export const sameValue = (a, b, field) => {
  if (field === 'creatorRules') return sameRules(a, b);
  if (!Array.isArray(a) || !Array.isArray(b)) return a === b;
  if (a.length !== b.length) return false;
  return a.every((item, index) =>
    item && typeof item === 'object'
      ? JSON.stringify(item) === JSON.stringify(b[index])
      : b.includes(item)
  );
};

export const normalizeLink = (value) => {
  const raw = value.trim();
  if (!raw) return '';
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    return url.hostname.includes('.') ? url.toString() : '';
  } catch {
    return '';
  }
};

// Округляем до цента: ставка за 1 000 просмотров в долларах обычно меньше доллара
export const suggestedRateInput = (medianKopecks) =>
  kopecksToInput(Math.round(medianKopecks * SUGGESTED_RATE_MARKUP));

// Бэк считает рекомендованную сам; у тематики, собранной из объявления, её нет — считаем от средней
export const recommendedRateKopecks = (topic) => {
  if (topic?.recommendedRatePerThousandKopecks > 0) return topic.recommendedRatePerThousandKopecks;
  const average = topic?.averageRatePerThousandKopecks;
  return average > 0 ? Math.round(average * SUGGESTED_RATE_MARKUP) : null;
};

export const recommendedRateInput = (topic) => {
  const kopecks = recommendedRateKopecks(topic);
  return kopecks ? kopecksToInput(kopecks) : '';
};

// На сколько процентов ставка заказчика дешевле (−) или дороже (+) средней по тематике
export const diffFromAverage = (kopecks, averageKopecks) => {
  if (!(kopecks > 0) || !(averageKopecks > 0)) return null;
  return Math.round(((kopecks - averageKopecks) * 100) / averageKopecks);
};

export const findTopic = (topics, code) =>
  (Array.isArray(topics) ? topics : []).find((topic) => topic?.code === code) || null;

export const TOPIC_NAME_MIN = 2;
export const TOPIC_NAME_MAX = 48;

// Как на бэке: регистр, «ё» и лишние пробелы не различаем
export const normalizeTopicName = (name) =>
  (name || '').trim().replace(/\s+/g, ' ').toLowerCase().replace(/ё/g, 'е');

// Тематика объявления может не попасть в топ — собираем её из самого объявления
export const topicFromCampaign = (campaign) =>
  campaign?.topic
    ? {
        code: campaign.topic,
        description: campaign.topicDescription || campaign.topic,
        averageRatePerThousandKopecks: campaign.topicAverageRatePerThousandKopecks ?? null,
      }
    : null;

export const compareToTopicAverage = (kopecks, averageKopecks) => {
  if (!(kopecks > 0) || !(averageKopecks > 0)) return null;
  return kopecks < averageKopecks ? 'below' : 'ok';
};

export const compareToMedian = (kopecks, medianKopecks) => {
  if (!(kopecks > 0) || !(medianKopecks > 0)) return null;
  const percent = Math.round((kopecks / medianKopecks - 1) * 100);
  if (percent > MEDIAN_TOLERANCE_PERCENT) return { percent, tone: 'above' };
  if (percent < -MEDIAN_TOLERANCE_PERCENT) return { percent, tone: 'below' };
  return { percent, tone: 'even' };
};

export const formatCompactViews = (views) => {
  const n = Number(views) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace('.', ',')} млн`;
  if (n >= 10_000) return `${Math.round(n / 1000)} тыс.`;
  return formatViews(n);
};
