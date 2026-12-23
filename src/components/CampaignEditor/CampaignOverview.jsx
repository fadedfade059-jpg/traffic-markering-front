import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import BudgetBar from '../shared/BudgetBar/BudgetBar';
import CreatorSocials from '../shared/CreatorSocials/CreatorSocials';
import Icon from '../shared/Icon/Icon';
import RejectDialog from '../shared/RejectDialog/RejectDialog';
import PlacementReview from '../shared/Placement/PlacementReview';
import SegmentComparison from '../shared/SegmentComparison/SegmentComparison';
import { FraudBadge, FraudFlags, TrustBadge } from '../shared/FraudBadge/FraudBadge';
import { errorMessage } from '../../shared/auth';
import { advertiserApplication } from '../../shared/adminOffers.mjs';
import { budgetUsagePercent, campaignAvailability } from '../../shared/offerAvailability.mjs';
import { needsRevision, revisionLabel, statusDecision } from '../../shared/workRevision.mjs';
import { DEFAULT_VIEW_REGION, viewRegionLabel } from '../../shared/viewRegion';
import { formatRubles, formatViews } from '../../shared/money';
import { formatDay } from '../../shared/dates';
import { pluralize } from '../../shared/requirements';
import {
  APPLICATION_STATUS_LABELS,
  CAMPAIGN_STATUS_LABELS,
  PLATFORM_LABELS,
  formatDate,
} from '../../shared/dictionaries';
import { formatCompactViews } from './campaignForm';
import CampaignTransfer, { canTransferCampaigns } from './CampaignTransfer';
import CampaignMemo from '../AdminModeration/CampaignMemo';
import { waitsForBudget } from '../AppHome/homeStats';
import { campaignRates, isSnapshot, rateRange } from '../../shared/placement';
import FitRubles from '../shared/FitRubles/FitRubles';
import Skeleton from '../shared/Skeleton/Skeleton';
import ui from '../../shared/ui.module.css';
import styles from './CampaignEditor.module.css';
import layout from './CampaignOverview.module.css';
import { campaignRateLabel, hasContentRates } from '../../shared/contentRates';

const APPLICATION_ACTIONS = [
  { status: 'APPROVED', label: 'Одобрить' },
  { status: 'REJECTED', label: 'Отклонить' },
  { status: 'COMPLETED', label: 'Завершить' },
];

const APPLICATION_CHIP = {
  PENDING: ui.chipWarning,
  APPROVED: ui.chipSuccess,
  REJECTED: ui.chipDanger,
  COMPLETED: ui.chipOutline,
};

export const CAMPAIGN_CHIP = {
  ACTIVE: ui.chipSuccess,
  PAUSED: ui.chipWarning,
  DRAFT: ui.chipOutline,
  COMPLETED: ui.chipOutline,
};

export const campaignStatusLabel = (campaign) =>
  campaign.statusDescription || CAMPAIGN_STATUS_LABELS[campaign.status] || campaign.status || 'Статус неизвестен';

const SKELETON_APPLICATIONS = 3;
const timestamp = (value) => (formatDay(value) ? formatDate(value) : '');

const campaignRate = (campaign) => {
  if (campaign.ratePerThousandKopecks == null) return null;
  if (hasContentRates(campaign)) {
    if (campaign.contentRates.some((row) => row?.ratePerThousandKopecks == null)) return null;
    return campaignRateLabel(campaign);
  }
  return isSnapshot(campaign) ? rateRange(campaignRates(campaign)) : formatRubles(campaign.ratePerThousandKopecks);
};

const applicationMeta = (row) =>
  [row.platformDescription || PLATFORM_LABELS[row.platform] || row.platform, row.contentTopic, timestamp(row.createdAt)]
    .filter(Boolean)
    .join(' · ');


const ApplicationRowSkeleton = () => (
  <li className={styles.appItem} aria-hidden="true">
    <div className={styles.appRow}>
      <span className={styles.appCreator}>
        <Skeleton width={36} height={36} radius="50%" />
        <span className={styles.appCreatorText}>
          <span className={styles.appName}>
            <Skeleton width="9rem" />
          </span>
          <span className={styles.appMeta}>
            <Skeleton width="11rem" />
          </span>
        </span>
      </span>
      <span className={styles.appCell}>
        <span className={styles.appCellLabel}>Просмотры</span>
        <span className={styles.appCellValue}>
          <Skeleton width="5ch" />
        </span>
      </span>
      <span className={styles.appCell}>
        <span className={styles.appCellLabel}>Начислено</span>
        <span className={styles.appCellValue}>
          <Skeleton width="6ch" />
        </span>
      </span>
      <span className={styles.appStatus}>
        <Skeleton width="7rem" height={30} radius="999px" />
      </span>
    </div>
  </li>
);

const placementPending = (application) =>
  application.placement &&
  application.status !== 'REJECTED' &&
  [application.placement.link, application.placement.promo].some((part) => part?.state === 'PENDING');

const isPublished = (application) =>
  application.status === 'APPROVED' || application.status === 'COMPLETED';

const actionClass = (status) =>
  status === 'REJECTED' ? ui.btnDanger : status === 'APPROVED' ? ui.btnPrimary : ui.btnSecondary;

const CampaignOverview = ({ campaign, onReload, onTransferred, preview = false }) => {
  const navigate = useNavigate();
  const [applications, setApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationsError, setApplicationsError] = useState('');
  const [busyApplicationId, setBusyApplicationId] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const latestRequest = useRef(0);

  const loadApplications = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const res = await apiClient.api.campaignApplications(campaign.id);
      if (request !== latestRequest.current) return;
      if (!Array.isArray(res.data)) {
        setApplicationsError('Не удалось получить список откликов. Обновите данные.');
        return;
      }
      setApplications(preview ? res.data.map(advertiserApplication) : res.data);
      setApplicationsError('');
    } catch (err) {
      if (request === latestRequest.current) setApplicationsError(errorMessage(err, 'Не удалось загрузить отклики'));
    } finally {
      if (request === latestRequest.current) setApplicationsLoading(false);
    }
  }, [campaign.id, preview]);

  useEffect(() => {
    loadApplications();
    return () => { latestRequest.current += 1; };
  }, [loadApplications]);

  const handleDelete = async () => {
    if (preview) return;
    if (!window.confirm(`Удалить кампанию «${campaign.title || 'Без названия'}»?`)) return;
    setDeleting(true);
    try {
      await apiClient.api.deleteCampaign(campaign.id);
      toast.success('Кампания удалена');
      navigate('/app/campaigns', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось удалить кампанию'));
      setDeleting(false);
    }
  };

  const handleApplicationStatus = async (application, status, reason) => {
    if (preview) return;
    const request = statusDecision(application, status, reason);
    if (!request) {
      setRejecting(null);
      toast.error('Проверьте актуальную карточку перед решением.');
      await loadApplications();
      return;
    }
    if (status === 'REJECTED' && reason === undefined) {
      setRejecting(application);
      return;
    }
    setBusyApplicationId(application.id);
    try {
      await apiClient.api.updateApplicationStatus(application.id, request);
      setRejecting(null);
      toast.success(`Отклик: ${APPLICATION_STATUS_LABELS[status] || status}`);
      await Promise.all([loadApplications(), onReload()]);
    } catch (err) {
      if (err.response?.status === 409) {
        setRejecting(null);
        setApplicationsLoading(true);
        toast.error('Решение не сохранено. Заявка изменилась, проверьте её заново.');
        await loadApplications();
      } else {
        toast.error(errorMessage(err, 'Не удалось сменить статус отклика'));
      }
    } finally {
      setBusyApplicationId(null);
    }
  };

  const { budgetKopecks, spentKopecks, remainingKopecks, totalViews } = campaign;
  const { notice } = campaignAvailability(campaign);
  const hasBudgetStats = budgetKopecks != null && spentKopecks != null;
  const rate = campaignRate(campaign);
  const created = timestamp(campaign.createdAt);
  const end = formatDay(campaign.endsAt);
  const published = applications.filter(isPublished);
  const creators = published.every((row) => row.creatorId != null)
    ? new Set(published.map((row) => row.creatorId)).size
    : null;
  const cpv = totalViews > 0 && spentKopecks != null ? spentKopecks / totalViews : null;
  const budgetPercent = budgetUsagePercent(spentKopecks, budgetKopecks);
  const funnel = [
    { label: 'Отклики', value: applications.length },
    { label: 'Одобрено', value: published.length },
    {
      label: 'Набрали просмотры',
      value: published.every((row) => row.views != null) ? published.filter((row) => row.views > 0).length : null,
    },
    { label: 'Завершено', value: applications.filter((row) => row.status === 'COMPLETED').length },
  ];

  return (
    <div className={`${ui.page} ${layout.overview}`}>
      {!preview && (
        <Link to="/app/campaigns" className={ui.backLink}>
          <Icon name="arrowLeft" size={16} /> Мои кампании
        </Link>
      )}

      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Рекламодатель</span>
          <h1 className={ui.title}>{campaign.title || 'Без названия'}</h1>
          <p className={styles.crumbs}>
            <span className={CAMPAIGN_CHIP[campaign.status] || ui.chipOutline}>
              {campaignStatusLabel(campaign)}
            </span>
            {created && <span>создана {created}</span>}
            {!preview && canTransferCampaigns() && campaign.customerName && <span>владелец {campaign.customerName}</span>}
            {!preview && campaign.publicId && campaign.status === 'ACTIVE' && (
              <Link to={`/campaigns/${campaign.publicId}`} className={ui.linkAccent}>
                Как видят креаторы <Icon name="arrowRight" size={16} />
              </Link>
            )}
          </p>
        </div>
        {!preview && <div className={ui.pageHeadActions}>
          <CampaignMemo campaignId={campaign.id} title={campaign.title} disabled={deleting} />
          <CampaignTransfer
            campaign={campaign}
            onTransferred={onTransferred}
            disabled={deleting || busyApplicationId != null}
          />
          {!campaign.handedOff && !(campaign.transferredBudgetKopecks > 0) && !campaign.applicationsCount && (
            <button type="button" className={ui.btnDanger} onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Удаление…' : 'Удалить'}
            </button>
          )}
          <Link to={`/app/campaigns/${campaign.id}/edit`} className={ui.btnPrimary}>
            Изменить объявление
          </Link>
        </div>}
      </header>

      {notice && <p className={styles.waitingBudgetBanner} role="status">{notice}</p>}
      {budgetKopecks != null && waitsForBudget(campaign) && (
        <p className={styles.waitingBudgetBanner}>
          Бюджет равен нулю. Кампания на паузе и скрыта от авторов. Пополните кошелёк и
          укажите бюджет для автоматического запуска.{' '}
          {!preview && <Link to={`/app/campaigns/${campaign.id}/edit`} className={ui.linkAccent}>
            Указать бюджет <Icon name="arrowRight" size={16} />
          </Link>}
        </p>
      )}

      <div className={ui.grid4}>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Подтверждённые просмотры</span>
          <span className={`${ui.statValue} ${layout.figure}`}>{totalViews == null ? '—' : formatCompactViews(totalViews)}</span>
          <span className={ui.statNote}>{totalViews == null ? 'Статистика недоступна' : `Всего ${formatViews(totalViews)}`}</span>
        </div>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Потрачено</span>
          <FitRubles className={ui.statValue} kopecks={spentKopecks} />
          <span className={ui.statNote}>{budgetPercent == null ? 'Доля бюджета недоступна' : `${budgetPercent}% бюджета`}</span>
        </div>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Одобрено роликов</span>
          <span className={`${ui.statValue} ${layout.figure}`}>
            {applicationsLoading ? <Skeleton width="2ch" /> : applicationsError ? '—' : published.length}
          </span>
          <span className={`${ui.statNote} ${creators ? ui.statUp : ''}`}>
            {applicationsLoading ? (
              <Skeleton width="60%" />
            ) : applicationsError || creators == null ? (
              'Нет данных об авторах'
            ) : (
              `${creators} ${pluralize(creators, ['креатор', 'креатора', 'креаторов'])}`
            )}
          </span>
        </div>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Средняя цена просмотра</span>
          <span className={`${ui.statValue} ${layout.figure}`}>
            {cpv == null ? '—' : cpv > 0 && cpv < 1 ? `< ${formatRubles(1)}` : formatRubles(Math.round(cpv))}
          </span>
          <span className={ui.statNote}>
            {rate ? `Ставка ${rate} за 1 000 просмотров` : 'Ставка недоступна'}
          </span>
        </div>
      </div>

      <div className={styles.analytics}>
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>Бюджет кампании</h2>
          <p className={styles.bigMoney}>{formatRubles(remainingKopecks ?? budgetKopecks)}</p>
          <p className={styles.bigMoneyNote}>
            {remainingKopecks != null ? 'Осталось на просмотры' : budgetKopecks != null ? 'Выделено на кампанию' : 'Бюджет недоступен'}
          </p>
          {hasBudgetStats && <BudgetBar budgetKopecks={budgetKopecks} spentKopecks={spentKopecks} />}
          <p className={layout.region}>
            Регион просмотров: {viewRegionLabel(campaign.viewRegion || DEFAULT_VIEW_REGION)}
            {end ? ` · приём до ${end}` : ''}
          </p>
        </section>
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>Воронка кампании</h2>
          {applicationsError && !applicationsLoading ? (
            <p className={ui.emptyText}>Данные воронки недоступны. Обновите список откликов.</p>
          ) : (
            <ul className={styles.funnel}>
              {funnel.map((row) => {
                const percent = applications.length && row.value != null
                  ? (row.value / applications.length) * 100
                  : null;
                return (
                  <li key={row.label} className={styles.funnelRow}>
                    <div className={styles.funnelHead}>
                      <span className={styles.funnelLabel}>{row.label}</span>
                      <span className={styles.funnelValue}>
                        {applicationsLoading ? <Skeleton width="2ch" /> : formatViews(row.value)}
                      </span>
                      <span className={styles.funnelPercent}>
                        {applicationsLoading ? <Skeleton width="3ch" /> : percent == null ? '—' : `${Math.round(percent)}%`}
                      </span>
                    </div>
                    {applicationsLoading ? (
                      <Skeleton block height={6} radius={3} />
                    ) : (
                      <div className={ui.track} aria-hidden="true">
                        {percent != null && <div className={ui.fill} style={{ width: `${percent}%` }} />}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {campaign.publicId && (!preview || campaign.status === 'ACTIVE') && (
        <SegmentComparison publicId={campaign.publicId} owner className={styles.segment} />
      )}

      <div className={ui.sectionHead}>
        <h2 className={ui.sectionTitle}>Отклики креаторов</h2>
        <button
          type="button"
          className={`${ui.btnSecondary} ${ui.btnSmall}`}
          onClick={() => {
            setApplicationsLoading(true);
            loadApplications();
          }}
          disabled={applicationsLoading}
        >
          <Icon name="refresh" size={16} /> Обновить
        </button>
      </div>
      <section className={`${ui.card} ${styles.applications}`}>
        {applicationsLoading ? (
          <ul className={styles.appList} aria-busy="true">
            {Array.from({ length: SKELETON_APPLICATIONS }, (_, index) => (
              <ApplicationRowSkeleton key={index} />
            ))}
          </ul>
        ) : applicationsError ? (
          <p role="alert" className={ui.errorBanner}>{applicationsError}</p>
        ) : applications.length === 0 ? (
          <div className={styles.noApplications} role="status">
            <h3 className={ui.emptyTitle}>Пока нет откликов</h3>
            <p className={ui.emptyText}>Когда авторы откликнутся, здесь появятся их работы и статусы проверки.</p>
            {!preview && campaign.publicId && campaign.status === 'ACTIVE' && (
              <Link to={`/campaigns/${campaign.publicId}`} className={ui.btnSecondary}>Открыть оффер</Link>
            )}
          </div>
        ) : (
          <ul className={styles.appList}>
            {applications.map((application) => {
              const open = expandedId === application.id;
              const requested = needsRevision(application);
              const revision = revisionLabel(application);
              return (
                <li key={application.id} className={styles.appItem}>
                  <button
                    type="button"
                    className={`${styles.appRow} ${open ? styles.appRowOpen : ''}`}
                    onClick={() => setExpandedId(open ? null : application.id)}
                    aria-expanded={open}
                  >
                    <span className={styles.appCreator}>
                      <span className={ui.avatar} aria-hidden="true">
                        {(application.creatorName || '·').trim().charAt(0)}
                      </span>
                      <span className={styles.appCreatorText}>
                        <span className={styles.appName}>
                          {application.creatorName || 'Автор'} <TrustBadge level={application.creatorTrustLevel} />
                        </span>
                        <span className={styles.appMeta}>
                          {applicationMeta(application) || '—'}
                        </span>
                      </span>
                    </span>
                    <span className={styles.appCell}>
                      <span className={styles.appCellLabel}>Просмотры</span>
                      <span className={`${styles.appCellValue} ${layout.figure}`}>{formatViews(application.views)}</span>
                    </span>
                    <span className={styles.appCell}>
                      <span className={styles.appCellLabel}>Начислено</span>
                      <span className={`${styles.appCellValue} ${ui.money} ${layout.figure}`}>
                        {formatRubles(application.accruedKopecks)}
                      </span>
                    </span>
                    <span className={styles.appStatus}>
                      {placementPending(application) && (
                        <span className={ui.chipWarning}>Надбавка ждёт проверки</span>
                      )}
                      <FraudBadge status={application.fraudStatus} />
                      <span className={APPLICATION_CHIP[application.status] || ui.chipOutline}>
                        {revision || application.statusDescription ||
                          APPLICATION_STATUS_LABELS[application.status] ||
                          application.status || 'Статус неизвестен'}
                      </span>
                    </span>
                  </button>

                  {open && (
                    <div className={styles.appDetails}>
                      {application.videoUrl ? (
                        <a className={styles.videoLink} href={application.videoUrl} target="_blank" rel="noreferrer">
                          <Icon name="external" size={16} /> {application.videoUrl}
                        </a>
                      ) : (
                        <p className={styles.appMeta}>Нет ссылки на ролик</p>
                      )}
                      {application.creatorTelegram && (
                        <p className={styles.appMeta}>Telegram: {application.creatorTelegram}</p>
                      )}
                      {application.comment && <p className={styles.comment}>{application.comment}</p>}
                      {application.status === 'REJECTED' && application.rejectionReason && (
                        <p className={styles.appMeta}>Причина отказа: {application.rejectionReason}</p>
                      )}
                      {application.moderatedByName && (
                        <p className={styles.appMeta}>
                          Проверил: {application.moderatedByName}
                          {timestamp(application.moderatedAt) ? `, ${formatDate(application.moderatedAt)}` : ''}
                        </p>
                      )}
                      {application.placement && (
                        <PlacementReview
                          application={application}
                          readOnly={preview}
                          onChanged={preview ? undefined : () => Promise.all([loadApplications(), onReload()])}
                        />
                      )}
                      {application.creatorId != null && <CreatorSocials userId={application.creatorId} />}
                      {!requested && application.fraudStatus === 'SUSPICIOUS' && (
                        <p className={ui.hintWarn}>
                          Антифрод заметил признаки накрутки: деньги креатору заморожены до решения
                          платформы.{!preview && ' Вы можете отклонить отклик сами.'}
                        </p>
                      )}
                      {application.fraudStatus === 'FRAUD' && (
                        <p className={ui.hintWarn}>
                          Накрутка: начисление по ролику обнулено, бюджет не тратится.
                        </p>
                      )}
                      <FraudFlags flags={application.fraudFlags} />
                      {requested ? (
                        <p className={styles.appMeta}>
                          Ждём новую запись статистики. Решение по ролику можно принять после исправления.
                        </p>
                      ) : !preview && (
                        <div className={styles.appActions}>
                          {APPLICATION_ACTIONS.filter((action) => action.status !== application.status).map(
                            (action) => (
                              <button
                                key={action.status}
                                type="button"
                                className={`${actionClass(action.status)} ${ui.btnSmall}`}
                                onClick={() => handleApplicationStatus(application, action.status)}
                                disabled={busyApplicationId === application.id}
                              >
                                {action.label}
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {!preview && <RejectDialog
        subject={rejecting && [rejecting.creatorName || 'Автор', rejecting.publicId].filter(Boolean).join(' · ')}
        busy={rejecting != null && busyApplicationId === rejecting.id}
        onCancel={() => setRejecting(null)}
        onConfirm={(reason) => handleApplicationStatus(rejecting, 'REJECTED', reason)}
      />}
    </div>
  );
};

export default CampaignOverview;
