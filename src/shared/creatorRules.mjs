export const MAX_RULES = 20;
export const MAX_RULE_LENGTH = 300;

// An empty editor row is a draft placeholder, never a numbered item in the published offer.
export function cleanRules(value) {
  return Array.isArray(value)
    ? value.filter((s) => typeof s === 'string').map((s) => s.trim()).filter(Boolean)
    : [];
}

export function ruleError(rules) {
  const values = cleanRules(rules);
  if (values.length > MAX_RULES) return 'Можно добавить до ' + MAX_RULES + ' правил';
  const index = Array.isArray(rules)
    ? rules.findIndex((s) => typeof s === 'string' && s.trim().length > MAX_RULE_LENGTH)
    : -1;
  return index < 0 ? '' : 'Сократите пункт ' + (index + 1) + ' до ' + MAX_RULE_LENGTH + ' символов';
}

// Only paired ** tokens are formatting. Links, HTML and unmatched stars remain text.
export const ruleParts = (text) => text.split(/\*\*([^*\n]+)\*\*/g);

export function minimumConflict(form) {
  const minimum = Number(String(form.minPaidViews || 1).replace(/\s/g, '')) || 1;
  return [form.description || '', ...cleanRules(form.creatorRules)].some((text) => {
    const matches = text.replaceAll('**', '').matchAll(
      /(?:минимальное количество просмотров|минимум просмотров|от(?=\s+\d[\d \u00a0\u202f]*просмотр))\s*[—:-]?\s*(\d[\d \u00a0\u202f]*)/gi
    );
    return Array.from(matches).some((m) => Number(m[1].replace(/\s/g, '')) !== minimum);
  });
}

export function sameRules(a, b) {
  const left = cleanRules(a);
  const right = cleanRules(b);
  return left.length === right.length && left.every((value, i) => value === right[i]);
}
