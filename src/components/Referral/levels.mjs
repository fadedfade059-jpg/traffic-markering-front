export const roles = {
  CREATOR: {
    title: 'Креаторы', name: 'Креатор', noun: ['креатор', 'креатора', 'креаторов'],
    action: 'Первый одобренный ролик с начислением', waiting: 'Ждём ролик', done: 'Ролик с доходом',
    rule: 'Засчитаем первый одобренный ролик с начислением.',
    earnings: 'Вы получаете долю комиссии, когда креатор подтверждает получение выплаты за видео. Сетевая плата и вывод партнёрских бонусов в расчёт не входят.',
    invitation: 'Хочешь зарабатывать на коротких роликах? На Offer можно выбрать оффер и получать оплату за просмотры. При регистрации выбери роль креатора.',
    tip: 'Привяжи свою соцсеть в профиле. Выбери оффер, проверь правила и опубликуй ролик. Отправь его на проверку вместе с записью статистики. После одобрения проверь начисление в «Финансах».',
  },
  CUSTOMER: {
    title: 'Рекламодатели', name: 'Рекламодатель', noun: ['рекламодатель', 'рекламодателя', 'рекламодателей'],
    action: 'Первое подтверждённое пополнение', waiting: 'Ждём взнос', done: 'Первый взнос',
    rule: 'Засчитаем первое подтверждённое пополнение.',
    earnings: 'Вы получаете долю комиссии с подтверждённых пополнений и выводов рекламодателя. При первом взносе действует текущая ставка. Если он открывает уровень, повышенная ставка применяется со следующей операции.',
    invitation: 'Ищешь авторов коротких видео? В Offer можно запустить кампанию, настроить ставку и оплатить просмотры. При регистрации выбери роль рекламодателя.',
    tip: 'Открой «Финансы», выбери «Пополнить баланс». Проверь сумму с комиссией, адрес и сеть. Подтверди отправку и дождись зачисления. После этого можно выделить бюджет на оффер.',
  },
};

export function destination(role, hasTab) {
  return role === 'CREATOR'
    ? { account: 'Баланс креатора', url: hasTab?.('EARNINGS') ? '/app/earnings' : null }
    : { account: 'Кошелёк заказчика', url: hasTab?.('WALLET') ? '/app/wallet' : null };
}

export const percent = bps => (bps / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + '%';

export function plural(n, forms) {
  const d = n % 10;
  if (n % 100 >= 11 && n % 100 <= 14) return forms[2];
  return forms[d === 1 ? 0 : d >= 2 && d <= 4 ? 1 : 2];
}

export const activeWord = n => plural(n, ['активный', 'активных', 'активных']);

// The backend owns both the thresholds and current rate, including grandfathered rates.
export function progress(group) {
  const current = group.levels.findIndex(level => level.rateBps === group.rateBps);
  const next = group.legacy || current < 0 ? null : group.levels[current + 1];
  const gap = next ? Math.max(0, next.threshold - group.activeCount) : 0;
  return { ...group, current, next, gap, labels: roles[group.role] };
}

export function nearest(groups) {
  return groups.filter(g => g.next && g.gap > 0).sort((a, b) =>
    a.gap - b.gap || b.activeCount / b.next.threshold - a.activeCount / a.next.threshold
  )[0];
}

export function filled(group, index) {
  if (index < group.current) return 100;
  if (index !== group.current || !group.next) return 0;
  const start = group.levels[index].threshold;
  return Math.max(0, Math.min(100, 100 * (group.activeCount - start) / (group.next.threshold - start)));
}

// Examples only. Never recalculate existing credits using today's tier.
export function exampleShare(commission, bps) {
  return Number(BigInt(commission) * BigInt(bps) / 10000n);
}

export function preview(amount, commissionPercent, bps) {
  const valid = /^(\d{1,10})(?:[,.](\d{1,2}))?$/.exec(amount.trim().replace(/\s/g, ''));
  if (!valid || commissionPercent == null || bps == null) return null;
  const cents = BigInt(valid[1]) * 100n + BigInt((valid[2] || '').padEnd(2, '0'));
  if (!cents) return null;
  const [whole, decimal = ''] = String(commissionPercent).split('.');
  const divider = 100n * 10n ** BigInt(decimal.length);
  const commission = Number((cents * BigInt(whole + decimal) + divider / 2n) / divider);
  return { commission, reward: exampleShare(commission, bps) };
}

export function rowsFor(partner, tab, role, filter) {
  const items = tab === 'people' ? partner.referrals : partner.rewards;
  return items.filter(row => {
    if (role !== 'ALL' && role !== row.role) return false;
    if (tab !== 'people') return true;
    if (filter === 'active') return !!row.activeAt;
    if (filter === 'paid') return row.rewardsCount > 0;
    if (filter === 'waiting') return !row.activeAt;
    return true;
  });
}
