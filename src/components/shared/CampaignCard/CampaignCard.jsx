import { campaignOrganization } from '../../../shared/campaignOrganization.mjs';
import React from 'react';
import { Link } from 'react-router-dom';
import CoverImage from '../CoverImage/CoverImage';
import SocialIcon from '../SocialIcon/SocialIcon';
import Skeleton from '../Skeleton/Skeleton';
import Icon from '../Icon/Icon';
import { formatRubles, formatViews } from '../../../shared/money';
import { APPLICATION_STATUS_LABELS, PLATFORM_LABELS } from '../../../shared/dictionaries';
import { formatDay, periodState } from '../../../shared/dates';
import { DEFAULT_VIEW_REGION, isWorldRegion, viewRegionLabel } from '../../../shared/viewRegion';
import styles from './CampaignCard.module.css';
import { campaignRateLabel, hasContentRates } from '../../../shared/contentRates';

export const budgetProgress = (campaign) => {
  // Гостю бэк отдаёт только остаток: общего бюджета и потраченного нет — исчерпанность по остатку
  if (campaign?.budgetKopecks == null && campaign?.remainingKopecks != null) {
    const remaining = Math.max(0, Number(campaign.remainingKopecks) || 0);
    return { known: false, budget: 0, spent: 0, percent: 0, remaining, exhausted: remaining <= 0 };
  }
  const budget = Math.max(0, Number(campaign?.budgetKopecks) || 0);
  const spent = Math.min(budget, Math.max(0, Number(campaign?.spentKopecks) || 0));
  const percent = budget > 0 ? Math.round((spent / budget) * 100) : 0;
  return {
    known: true,
    budget,
    spent,
    percent,
    remaining: Math.max(0, budget - spent),
    exhausted: budget > 0 && spent >= budget,
  };
};

export const campaignAvailability = (campaign) => {
  if (!campaign) return { open: false, label: '' };
  if (campaign.status && campaign.status !== 'ACTIVE') {
    return { open: false, label: 'Приём работ закрыт' };
  }
  const period = periodState(campaign.startsAt, campaign.endsAt);
  if (period === 'upcoming') {
    return { open: false, label: `Приём откроется ${formatDay(campaign.startsAt)}` };
  }
  if (period === 'ended') return { open: false, label: 'Приём работ завершён' };
  if (budgetProgress(campaign).exhausted) return { open: false, label: 'Бюджет исчерпан' };
  return {
    open: true,
    label: campaign.endsAt ? `Приём открыт до ${formatDay(campaign.endsAt)}` : 'Приём работ открыт',
  };
};

const TicketStub = () => <div className={styles.stub} aria-hidden="true" />;

// «Ссылка и промокод»: на доске показываем полную ставку — с обеими надбавками
const bonusOf = (campaign, offered, value) =>
  campaign.paymentModel === 'SNAPSHOT' && offered !== false ? value ?? 0 : 0;

const CampaignCard = ({ campaign, application, to, index, boardSearch }) => {
  if (!campaign) return null;
  const bonusRate =
    bonusOf(campaign, campaign.offersLink, campaign.linkBonusPerThousandKopecks) +
    bonusOf(campaign, campaign.offersPromo, campaign.promoBonusPerThousandKopecks);
  const task = campaign.brandAccounts
    ? 'Выберите профиль бренда и публикуйте готовый контент в отдельном аккаунте.'
    : campaign.description?.split(/\n+/).map((s) => s.trim()).find((s) => s && !/^(?:привет|приглашаем|добро пожаловать)/i.test(s));
  const customer = campaignOrganization(campaign);
  const target = to || `/campaigns/${campaign.publicId}`;
  const platforms = Array.isArray(campaign.platforms) ? campaign.platforms : [];
  const region = campaign.viewRegion || DEFAULT_VIEW_REGION;
  const { known, budget, spent, percent, remaining } = budgetProgress(campaign);
  const availability = campaignAvailability(campaign);

  return (
    <Link to={target} state={boardSearch ? { boardSearch } : undefined} className={styles.card}>
      <div className={styles.body}>
        {campaign.brandAccounts && (
          <span className={styles.ready}>
            <Icon name="play" size={14} strokeWidth={2.5} />
            Готовый контент
          </span>
        )}
        <div className={styles.artRow}>
          {campaign.photoUrl && <div className={styles.photo}><CoverImage src={campaign.photoUrl} /></div>}
          <div className={styles.info}>
            {application && (
              <span className={styles.applied}>
                <Icon name="check" size={12} />
                Вы откликнулись · {APPLICATION_STATUS_LABELS[application.status] || application.status}
              </span>
            )}
            <p className={styles.kicker}>
              {index != null && (
                <span className={styles.num}>Оффер {String(index + 1).padStart(2, '0')}</span>
              )}
              {customer && <span className={styles.customer}>{customer}</span>}
            </p>
            <h3 className={styles.title}>{campaign.title}</h3>
            <p className={styles.task}>{task || (campaign.paymentModel === 'SNAPSHOT' ? 'Опубликуйте ролик и зафиксируйте просмотры при подаче.' : campaign.materialsCount > 0 ? 'Снимите ролик по брифу с материалами бренда.' : 'Опубликуйте ролик по брифу и отправьте ссылку.')}</p>
          </div>
        </div>

        <ul className={styles.chips}>
          {platforms.map((platform) => (
            <li key={platform} className={styles.chip}>
              <SocialIcon name={platform} className={styles.chipIcon} />
              {PLATFORM_LABELS[platform] || platform}
            </li>
          ))}
          {!isWorldRegion(region) && <li className={styles.chip}>{viewRegionLabel(region)}</li>}
        </ul>

        <p className={styles.rate}>
          <span className={styles.rateValue}>
            {hasContentRates(campaign) ? (
              campaignRateLabel(campaign)
            ) : (
              <>
                {bonusRate > 0 ? 'до ' : ''}
                {formatRubles((campaign.ratePerThousandKopecks ?? 0) + bonusRate)}
              </>
            )}
          </span>
          <span className={styles.rateUnit}>
            за 1 000 просмотров
            {hasContentRates(campaign) ? ' · по тематике ролика' : ''}
            {bonusRate > 0 ? ' · со ссылкой и промокодом' : ''}
          </span>
        </p>

        <div className={styles.terms}>
          {campaign.minPaidViews > 0 && <span>Оплата от <b>{formatViews(campaign.minPaidViews)} просм.</b></span>}
          {campaign.minVideoSeconds > 0 && <span>Видео от <b>{campaign.minVideoSeconds} с</b></span>}
        </div>
        {known ? (
          <>
            <div className={styles.budget}>
              <span className={styles.budgetText}>
                {formatRubles(spent)} из {formatRubles(budget)} выплачено
              </span>
              <span className={styles.budgetPercent}>{percent}%</span>
            </div>
            <div className={styles.track} aria-hidden="true">
              <div className={styles.fill} style={{ width: `${percent}%` }} />
            </div>
          </>
        ) : (
          <div className={styles.budget}>
            <span className={styles.budgetText}>Осталось в бюджете {formatRubles(remaining)}</span>
          </div>
        )}

        <p className={styles.footer}>
          <span className={availability.open ? styles.open : styles.closed}>
            {availability.label}
          </span>
          <span className={styles.more}>Открыть <Icon name="arrowRight" size={16} /></span>
        </p>
      </div>

      <TicketStub />
    </Link>
  );
};

export const CampaignCardSkeleton = ({ index }) => (
  <div className={styles.card} aria-hidden="true">
    <div className={styles.body}>
      <p className={styles.kicker}>
        <Skeleton width="16ch" />
      </p>
      <h2 className={styles.title}>
        <Skeleton width="80%" />
      </h2>
      <div className={styles.chips}>
        <Skeleton width="6.5rem" height={28} radius="999px" />
        <Skeleton width="5.5rem" height={28} radius="999px" />
      </div>
      <p className={styles.rate}>
        <span className={styles.rateValue}>
          <Skeleton width="5ch" />
        </span>
        <Skeleton width="9rem" />
      </p>
      <div className={styles.budget}>
        <Skeleton width="14rem" />
        <Skeleton width="3ch" />
      </div>
      <Skeleton block height={5} radius={3} />
      <p className={styles.footer}>
        <Skeleton width="12rem" />
      </p>
    </div>
    <TicketStub />
  </div>
);

export default CampaignCard;
