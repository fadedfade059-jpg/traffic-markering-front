import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FraudBadge } from '../FraudBadge/FraudBadge';
import Skeleton from '../Skeleton/Skeleton';
import { formatRubles, formatViews } from '../../../shared/money';
import { PLATFORM_LABELS, formatDate } from '../../../shared/dictionaries';
import { isAwaitingVideo, videoReminder } from '../../../shared/workReminder';
import { needsRevision, revisionLabel } from '../../../shared/workRevision.mjs';
import { CREDIT_TIMING } from '../../../shared/payoutTiming.mjs';
import PlacementWork from '../Placement/PlacementWork';
import StatsRevision from './StatsRevision';
import ui from '../../../shared/ui.module.css';
import styles from './WorkCard.module.css';

const STAGES = ['Ролик', 'Одобрено', 'Просмотры', 'Начисления'];

const stageOf = (application) => {
  switch (application.status) {
    case 'APPROVED':
      return (application.views ?? 0) > 0 ? 3 : 2;
    case 'COMPLETED':
      return 4;
    case 'REJECTED':
    case 'IN_PROGRESS':
      return 0;
    default:
      return 1;
  }
};

const STATUS_CHIP = {
  IN_PROGRESS: { className: ui.chipWarning, label: 'Ждёт ролик' },
  PENDING: { className: ui.chipWarning, label: 'На модерации' },
  APPROVED: { className: ui.chipSuccess, label: 'В работе' },
  COMPLETED: { className: ui.chipOutline, label: 'Завершена' },
  REJECTED: { className: ui.chipDanger, label: 'Отклонена' },
};

const hintOf = (application) => {
  if (application.placement) {
    switch (application.status) {
      case 'PENDING':
        return 'Работа подана: просмотры зафиксированы на момент подачи. Ролик и надбавки проверяют.';
      case 'APPROVED':
        return 'Ролик принят. Базу считаем по просмотрам при подаче. Надбавки зависят от срока размещения. ' + CREDIT_TIMING;
      default:
        break;
    }
  }
  switch (application.status) {
    case 'PENDING':
      return 'Ролик на проверке. После одобрения начнётся отсчёт срока зачисления.';
    case 'APPROVED':
      return CREDIT_TIMING;
    case 'COMPLETED':
      return 'Работа завершена. Уже зачисленные деньги остаются в кошельке.';
    case 'REJECTED':
      return application.rejectionReason
        ? `Работу отклонили: ${application.rejectionReason}`
        : 'Работу отклонили. Попробуйте другой оффер.';
    default:
      return '';
  }
};

const WorkCard = ({ application, onWithdraw, onChanged, onRevised, busy = false }) => {
  const [editingRound, setEditingRound] = useState(null);
  const requested = needsRevision(application);
  const revision = revisionLabel(application);
  const editing = requested && editingRound === application.revisionCount;
  const snapshot = Boolean(application.placement);
  const reduced = ['APPROVED', 'COMPLETED'].includes(application.status) && application.payoutReductionPercent > 0;
  const stage = stageOf(application);
  const percent = Math.round((stage / STAGES.length) * 100);
  const chip = STATUS_CHIP[application.status] || {
    className: ui.chipOutline,
    label: application.statusDescription || application.status,
  };
  const platform =
    application.platformDescription || PLATFORM_LABELS[application.platform] || application.platform;
  const fraud = application.fraudStatus === 'SUSPICIOUS' || application.fraudStatus === 'FRAUD';
  const awaitingVideo = isAwaitingVideo(application);
  const reminder = awaitingVideo ? videoReminder(application) : null;
  const kicker = [
    platform,
    application.createdAt
      ? `${awaitingVideo ? 'в работе с' : 'отклик от'} ${formatDate(application.createdAt)}`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className={styles.card}>
      <div className={styles.head}>
        <div className={styles.headMain}>
          <span className={styles.avatar} aria-hidden="true">
            {(application.campaignTitle || '·').trim().charAt(0).toUpperCase()}
          </span>
          <div className={styles.titles}>
            <span className={styles.kicker}>{kicker}</span>
            <h3 className={styles.title}>{application.campaignTitle}</h3>
          </div>
        </div>
        <div className={styles.badges}>
          <FraudBadge status={application.fraudStatus} />
          {revision && <span className={requested ? ui.chipWarning : ui.chipOutline}>{revision}</span>}
          {!requested && <span className={chip.className}>{chip.label}</span>}
        </div>
      </div>

      <ol className={styles.stages} aria-label="Этапы работы">
        {STAGES.map((label, index) => (
          <li
            key={label}
            className={`${styles.stage} ${
              index < stage ? styles.stageDone : index === stage ? styles.stageCurrent : ''
            }`}
          >
            {index === 1 && application.status === 'PENDING' ? (requested ? 'Доработка' : 'Проверка') : label}
          </li>
        ))}
      </ol>
      <div className={ui.track} aria-hidden="true">
        <div className={ui.fill} style={{ width: `${percent}%` }} />
      </div>

      <div className={styles.numbers}>
        <span>
          <span className={ui.muted}>{reduced ? 'Ставка до снижения ' : 'Ставка '}</span>
          <b>
            {formatRubles(
              snapshot
                ? application.placement.selectedRatePerThousandKopecks
                : application.ratePerThousandKopecks
            )}
          </b>
          <span className={ui.muted}> за 1 000 просмотров</span>
          {application.contentTopic && <span className={ui.muted}> · {application.contentTopic}</span>}
        </span>
        {!awaitingVideo && (
          <span>
            <span className={ui.muted}>Просмотров </span>
            <b>{formatViews(application.views ?? 0)}</b>
          </span>
        )}
        {!awaitingVideo && snapshot && application.placement.billingViews != null && (
          <span>
            <span className={ui.muted}>Оплачивается </span>
            <b>{formatViews(application.placement.billingViews)}</b>
          </span>
        )}
        {!awaitingVideo && (
          <span>
            <span className={ui.muted}>Начислено </span>
            <b className={ui.success}>{formatRubles(application.accruedKopecks ?? 0)}</b>
          </span>
        )}
      </div>

      {reduced && (
        <p className={styles.reduction}>
          <strong>Выплата снижена на {application.payoutReductionPercent}%.</strong>
          {application.payoutReductionReason && ` ${application.payoutReductionReason}`}
        </p>
      )}
      {requested ? (
        <StatsRevision
          key={application.revisionCount}
          work={application}
          editing={editing}
          setEditing={(open) => setEditingRound(open ? application.revisionCount : null)}
          busy={busy}
          onChanged={onChanged}
          onRevised={onRevised}
        />
      ) : reminder ? (
        <p className={`${styles.reminder} ${styles[`reminder_${reminder.tone}`] || ''}`}>
          {reminder.text}
        </p>
      ) : (
        <p className={styles.hint}>{hintOf(application)}</p>
      )}
      {snapshot && <PlacementWork application={application} onChanged={onChanged} />}
      {fraud && (
        <p className={styles.warn}>
          {application.fraudStatus === 'FRAUD'
            ? 'Платформа признала просмотры накрученными: начисление обнулено.'
            : 'Просмотры на проверке: платформа заметила признаки накрутки, деньги заморожены до решения.'}
        </p>
      )}

      <div className={styles.footer}>
        {application.videoUrl && (
          <a className={styles.video} href={application.videoUrl} target="_blank" rel="noreferrer">
            {application.videoUrl}
          </a>
        )}
        <div className={styles.actions}>
          {application.campaignPublicId && (
            <Link to={`/campaigns/${application.campaignPublicId}`} className={ui.linkMuted}>
              Открыть оффер
            </Link>
          )}
          {onWithdraw && !editing && (application.status === 'PENDING' || awaitingVideo) && (
            <button
              type="button"
              className={`${ui.btnDanger} ${ui.btnSmall}`}
              onClick={() => onWithdraw(application)}
              disabled={busy}
            >
              {awaitingVideo ? 'Отказаться' : 'Отозвать'}
            </button>
          )}
          {awaitingVideo && reminder.tone !== 'closed' && application.campaignPublicId && (
            <Link
              to={`/campaigns/${application.campaignPublicId}/apply`}
              className={`${ui.btnPrimary} ${ui.btnSmall}`}
            >
              {snapshot ? 'Подать работу' : 'Прикрепить ролик'}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
};

export const WorkCardSkeleton = () => (
  <article className={styles.card} aria-hidden="true">
    <div className={styles.head}>
      <div className={styles.headMain}>
        <Skeleton width={48} height={48} radius={12} />
        <div className={styles.titles}>
          <span className={styles.kicker}>
            <Skeleton width="18ch" />
          </span>
          <h3 className={styles.title}>
            <Skeleton width="14ch" />
          </h3>
        </div>
      </div>
      <Skeleton width="10rem" height={30} radius="999px" />
    </div>
    <ol className={styles.stages}>
      {STAGES.map((label) => (
        <li key={label} className={styles.stage}>
          <Skeleton width="70%" />
        </li>
      ))}
    </ol>
    <Skeleton block height={6} radius={3} />
    <div className={styles.numbers}>
      <Skeleton width="9rem" />
      <Skeleton width="8rem" />
      <Skeleton width="9rem" />
    </div>
    <p className={styles.hint}>
      <Skeleton width="min(28rem, 90%)" />
    </p>
  </article>
);

export default WorkCard;
