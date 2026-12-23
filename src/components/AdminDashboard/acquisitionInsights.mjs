import { percent } from './sourceReport.mjs';

const count = (value) => Number.isSafeInteger(value) && value >= 0;

// Доли считаем только для вложенных групп. Нулевая база и пропуски не дают 0%.
export const share = (part, base) =>
  count(part) && count(base) && part <= base ? percent(part, base) : null;

function step(label, reached, base, gapLabel) {
  const conversion = share(reached, base);
  return conversion == null ? null : { label, reached, base, conversion, gap: base - reached, gapLabel };
}

// Выборка определяется датой клика. Состояние аккаунтов и офферов актуально на дату отчёта.
// Привязка соцсети не является обязательным этапом перед взятием оффера.
export function sourceSteps(f) {
  if (!f) return [];
  return [
    {
      title: 'Креаторы',
      steps: [
        step('Из зарегистрированных взяли оффер', f.creatorsWithApplications, f.creatorRegistrations,
          'Без откликов'),
        step('Из взявших оффер прислали видео', f.creatorsWithVideos, f.creatorsWithApplications,
          'Взяли оффер, но пока без видео'),
        step('Из приславших получили одобрение', f.creatorsWithApprovedVideos, f.creatorsWithVideos,
          'Прислали видео, но пока без одобрения'),
      ].filter(Boolean),
      invited: step('С первым оплачиваемым роликом среди приглашённых', f.activatedCreators, f.invitedCreators),
    },
    {
      title: 'Рекламодатели',
      steps: [
        step('Из зарегистрированных владеют оффером', f.advertisersWithCampaigns, f.advertiserRegistrations,
          'Без офферов'),
        step('Из владельцев имеют активный оффер', f.advertisersWithActiveCampaigns, f.advertisersWithCampaigns,
          'Есть офферы, но нет активных'),
      ].filter(Boolean),
      invited: step('С первым пополнением среди приглашённых', f.activatedAdvertisers, f.invitedAdvertisers),
    },
  ].filter((group) => group.steps.length || group.invited);
}

// В отчёте по приглашениям каждый вид события ограничен собственной датой.
// Вознаграждения и уникальные люди с ними относятся к одному набору проводок.
export function referralInsights({ total, sources }) {
  const { rewards, rewardedPeople, money } = total;
  const repeatable = count(rewards) && count(rewardedPeople) && rewardedPeople > 0 && rewardedPeople <= rewards;
  const completeSources = Array.isArray(sources) &&
    sources.every((row) => count(row.counts?.rewards)) &&
    sources.reduce((sum, row) => sum + row.counts.rewards, 0) === rewards;
  const unattributed = completeSources
    ? sources.reduce((sum, row) => sum + (row.source == null ? row.counts.rewards : 0), 0)
    : null;
  return {
    perPerson: repeatable ? rewards / rewardedPeople : null,
    repeatRewards: repeatable ? rewards - rewardedPeople : null,
    unattributed,
    unattributedPercent: share(unattributed, rewards),
    ...(money ? { partnerPercent: share(money.rewardKopecks, money.commissionKopecks) } : {}),
  };
}
