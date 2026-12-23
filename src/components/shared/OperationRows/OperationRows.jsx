import Icon from '../Icon/Icon';
import React from 'react';
import { Link } from 'react-router-dom';
import Skeleton from '../Skeleton/Skeleton';
import { signedRubles } from '../../../shared/money';
import { networkTitle, payoutFee } from '../../../shared/payout.mjs';
import { historicalDeadline, isClaimed, netPayout, payoutDate, payoutDue } from '../../../shared/payoutQueue.mjs';
import {
  WALLET_TRANSACTION_LABELS,
  formatDate,
  operationStatusLabel,
} from '../../../shared/dictionaries';
import styles from './OperationRows.module.css';

const STATUS_CLASS = {
  DONE: styles.statusDone,
  PENDING: styles.statusPending,
  SENT: styles.statusSent,
  CONFIRMED: styles.statusConfirmed,
  REJECTED: styles.statusRejected,
  CANCELLED: styles.statusCancelled,
  EXPIRED: styles.statusCancelled,
};

const POINT_CLASS = {
  EXTERNAL: styles.pointExternal,
  CUSTOMER_WALLET: styles.pointCustomer,
  CAMPAIGN: styles.pointCampaign,
  CREATOR_WALLET: styles.pointCreator,
  TRON: styles.pointTron,
  PARTNER_PROGRAM: styles.pointPartner,
  ADMIN: styles.pointPartner,
};

export const StatusBadge = ({ type, status, description }) => (
  <span className={`${styles.status} ${STATUS_CLASS[status] || ''}`}>
    {operationStatusLabel(type, status) || description || status}
  </span>
);

export const FlowPoint = ({ point }) =>
  point ? (
    <span className={`${styles.point} ${POINT_CLASS[point.kind] || ''}`} title={point.label}>
      {point.label}
    </span>
  ) : (
    <span className={styles.point}>—</span>
  );

export const MoneyFlow = ({ source, destination }) => (
  <span className={styles.flow}>
    <FlowPoint point={source} />
    <span className={styles.arrow} aria-hidden="true">
      <Icon name="arrowRight" size={16} />
    </span>
    <FlowPoint point={destination} />
  </span>
);

export const PayoutDeadline = ({ transaction, dueAt, labelled = false }) => {
  const row = { ...transaction, dueAt: dueAt ?? transaction.dueAt };
  const historical = historicalDeadline(row);
  if (historical) {
    return <span className={styles.deadline}>{!labelled && 'Срок отправки '}{payoutDate(historical)}</span>;
  }
  const due = payoutDue(row);
  if (!due) {
    return transaction.type === 'PAYOUT' && transaction.status === 'PENDING'
      ? <span className={styles.deadline}>{labelled ? '—' : 'Срок отправки —'}</span>
      : null;
  }
  return (
    <span className={`${styles.deadline} ${styles[due.urgency] || ''}`}>
      {due.urgency === 'overdue' ? 'Срок истёк ' : 'Отправить до '}
      {payoutDate(due.dueAt)}
      {due.urgency === 'soon' && ' · Осталось не больше суток'}
    </span>
  );
};

const SKELETON_ROWS = 4;

const HeaderRow = ({ payoutQueue }) => (
  <div className={`${styles.row} ${styles.header}`} role="row">
    <span role="columnheader">{payoutQueue ? 'Подана' : 'Дата'}</span>
    <span role="columnheader">Операция</span>
    <span role="columnheader">Откуда и куда</span>
    <span role="columnheader" className={styles.right}>
      {payoutQueue ? 'К переводу' : 'Сумма'}
    </span>
    <span role="columnheader" className={styles.right}>
      Статус
    </span>
  </div>
);

const SkeletonRow = () => (
  <div className={styles.row} aria-hidden="true">
    <span className={styles.date}>
      <Skeleton width="9ch" />
    </span>
    <span className={styles.what}>
      <span className={styles.title}>
        <Skeleton width="11ch" />
      </span>
      <span className={styles.subtitle}>
        <Skeleton width="16ch" />
      </span>
    </span>
    <span className={styles.flowCell}>
      <span className={styles.flow}>
        <Skeleton width="10ch" height="1.9em" radius="999px" />
        <Skeleton width="10ch" height="1.9em" radius="999px" />
      </span>
    </span>
    <span className={styles.amount}>
      <Skeleton width="8ch" />
    </span>
    <span className={styles.statusCell}>
      <Skeleton width="11ch" height="2.2em" radius="999px" />
    </span>
  </div>
);

const OperationRows = ({ rows, loading, error, linkFor, emptyText, payoutQueue = false }) => {
  if (error) return <p className={styles.banner}>{error}</p>;
  if (loading) {
    return (
      <div className={styles.table} role="table" aria-busy="true">
        <HeaderRow payoutQueue={payoutQueue} />
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <SkeletonRow key={index} />
        ))}
      </div>
    );
  }
  if (!rows.length) return <p className={styles.message}>{emptyText || 'Операций пока нет.'}</p>;

  return (
    <div className={styles.table} role="table">
      <HeaderRow payoutQueue={payoutQueue} />
      {rows.map((row) => {
        const isPayout = row.type === 'PAYOUT';
        const destination = isPayout ? { kind: 'USDT', label: networkTitle(row.network) } : row.destination;
        const closed = ['REJECTED', 'CANCELLED', 'EXPIRED'].includes(row.status);
        return (
          <Link key={row.publicId} to={linkFor(row)} className={styles.row} role="row">
            <span className={styles.date} role="cell">
              {payoutQueue && <span className={styles.mobileLabel}>Подана </span>}
              {isPayout ? payoutDate(row.createdAt) : formatDate(row.createdAt)}
            </span>
            <span className={styles.what} role="cell">
              <span className={styles.title}>
                {isPayout && row.trial ? 'Тестовая выплата' : WALLET_TRANSACTION_LABELS[row.type] || row.title || row.type}
              </span>
              {isPayout && <span className={styles.subtitle}>№ {row.publicId}</span>}
              {isPayout && row.status === 'PENDING' && isClaimed(row) && (
                <span className={styles.subtitle}>
                  {payoutQueue && row.claimedByName ? `В работе · ${row.claimedByName}` : 'В работе'}
                </span>
              )}
              {row.subtitle && <span className={styles.subtitle}>{row.subtitle}</span>}
            </span>
            <span role="cell" className={styles.flowCell}>
              <MoneyFlow source={row.source} destination={destination} />
              {isPayout && <PayoutDeadline transaction={row} />}
            </span>
            <span
              role="cell"
              className={`${styles.amount} ${
                closed ? styles.amountClosed : row.amountKopecks > 0 ? styles.amountIn : ''
              }`}
            >
              {!payoutQueue && signedRubles(row.amountKopecks)}
              {isPayout && (
                <span className={payoutQueue ? styles.net : styles.netSecondary}>
                  {payoutFee(netPayout(row))}
                </span>
              )}
            </span>
            <span role="cell" className={styles.statusCell}>
              <StatusBadge type={row.type} status={row.status} description={row.statusDescription} />
            </span>
          </Link>
        );
      })}
    </div>
  );
};

export default OperationRows;
