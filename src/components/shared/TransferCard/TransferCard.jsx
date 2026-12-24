import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../../apiClient';
import useLiveOperations from '../../../shared/useLiveOperations';
import { partnerOperation } from '../../../shared/partnerOperation.mjs';
import toast from 'react-hot-toast';
import { formatPercent, formatRubles, signedRubles } from '../../../shared/money';
import { ROLE_LABELS, WALLET_TRANSACTION_LABELS, formatDate } from '../../../shared/dictionaries';
import { networkTitle, payoutFee } from '../../../shared/payout.mjs';
import { historicalDeadline, isClaimed, netPayout, payoutAddress, payoutDate } from '../../../shared/payoutQueue.mjs';
import { MoneyFlow, PayoutDeadline, StatusBadge } from '../OperationRows/OperationRows';
import Icon from '../Icon/Icon';
import Skeleton from '../Skeleton/Skeleton';
import styles from './TransferCard.module.css';

const URL_SPLIT_RE = /(https?:\/\/\S+)/g;
const URL_RE = /^https?:\/\/\S+$/;
const PDF_RE = /\.pdf$/i;

const linkify = (text) =>
  text.split(URL_SPLIT_RE).map((part, index) =>
    URL_RE.test(part) ? (
      <a key={index} href={part} target="_blank" rel="noreferrer" className={styles.link}>
        {part}
      </a>
    ) : (
      <React.Fragment key={index}>{part}</React.Fragment>
    )
  );

const copy = async (value, done) => {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(done);
  } catch {
    toast.error('Не удалось скопировать — выделите текст вручную');
  }
};

const SENT_LABEL = {
  TOP_UP: 'Оплачена',
  ADMIN_CREDIT: 'Перевод получен',
  WITHDRAWAL: 'Отправлена',
  PAYOUT: 'Отправлена',
};

const CONFIRMED_LABEL = {
  TOP_UP: 'Зачислена',
  ADMIN_CREDIT: 'Зачислена',
};

const ACTOR_LABEL = {
  PAYOUT: 'Заявку подал',
  TOP_UP: 'Создал',
};

const SETTLED_STATUSES = ['DONE', 'CONFIRMED'];

const CLOSED_LABEL = {
  CANCELLED: 'Отменена',
  EXPIRED: 'Просрочена',
};

const OWNER_LABEL = {
  PAYOUT: 'Креатор',
  TOP_UP: 'Рекламодатель',
  WITHDRAWAL: 'Рекламодатель',
};

const RewardFacts = ({ transaction }) => {
  const request = useCallback(async () => {
    const { data } = await apiClient.api.myPartner();
    return { data: partnerOperation(transaction, data?.rewards) };
  }, [transaction]);
  const { data: reward, load, loading, pageError } = useLiveOperations(
    request, 'Не удалось загрузить расчёт вознаграждения'
  );

  if (loading) {
    return <><dt>Расчёт</dt><dd aria-busy="true"><Skeleton width="12rem" /></dd></>;
  }
  if (pageError || !reward) {
    return (
      <>
        <dt>Расчёт</dt>
        <dd>
          Подробности начисления недоступны.{' '}
          <button type="button" className={styles.copyBtn} onClick={load}>Повторить</button>
        </dd>
      </>
    );
  }
  return (
    <>
      <dt>Приглашённый</dt>
      <dd>{reward.referralName || '—'}{reward.role && ` · ${ROLE_LABELS[reward.role] || reward.role}`}</dd>
      <dt>Источник</dt>
      <dd>
        {reward.sourceTypeDescription || WALLET_TRANSACTION_LABELS[reward.sourceType] || '—'}
        {reward.sourcePublicId && ` № ${reward.sourcePublicId}`}
      </dd>
      <dt>Комиссия Offer для расчёта</dt>
      <dd>
        {formatRubles(reward.commissionKopecks)}
        {reward.sourceType === 'PAYOUT' && (
          <p className={styles.text}>
            Учитываем только комиссию с заработка на роликах. Сетевая плата и вывод партнёрских
            бонусов в расчёт не входят.
          </p>
        )}
      </dd>
      <dt>Ставка при начислении</dt>
      <dd>{reward.ratePercent == null ? 'Не указана' : formatPercent(reward.ratePercent)}</dd>
      <dt>Партнёрская программа</dt>
      <dd><Link className={styles.link} to="/app/referral">Мои приглашения</Link></dd>
    </>
  );
};

const TransferCard = ({ detail, showOwner = false, showPayoutAddress = false, children }) => {
  const transaction = detail?.transaction;
  const transfer = detail?.transfer;
  if (!transaction) return null;

  const isPayout = transaction.type === 'PAYOUT';
  const trial = isPayout && transfer?.trial === true;
  const pending = isPayout && transaction.status === 'PENDING';
  const dueAt = transfer?.dueAt ?? transaction.dueAt;
  const address = isPayout ? payoutAddress(transfer) : transfer?.tronAddress;
  const destination = isPayout
    ? { kind: 'USDT', label: networkTitle(transfer?.network) }
    : transaction.destination;
  const isTopUp = transaction.type === 'TOP_UP';
  const showBalanceAfter = !isTopUp || SETTLED_STATUSES.includes(transaction.status);
  const timeline = [
    { label: isPayout ? 'Заявка подана' : 'Создана', at: transaction.createdAt },
    isPayout && transfer?.claimedAt && { label: 'Взята в работу', at: transfer.claimedAt },
    transfer?.sentAt && { label: SENT_LABEL[transaction.type] || 'Отправлена', at: transfer.sentAt },
    transfer?.confirmedAt && {
      label: CONFIRMED_LABEL[transaction.type] || 'Подтверждена',
      at: transfer.confirmedAt,
    },
    transfer?.closedAt &&
      !transfer?.confirmedAt && {
        label: CLOSED_LABEL[transaction.status] || 'Отклонена',
        at: transfer.closedAt,
      },
  ].filter(Boolean);

  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <div className={styles.headMain}>
          <span className={styles.type}>
            {trial ? 'Тестовая выплата' : WALLET_TRANSACTION_LABELS[transaction.type] ||
              transaction.typeDescription ||
              transaction.type}
          </span>
          <span
            className={`${styles.amount} ${transaction.amountKopecks > 0 ? styles.amountIn : ''}`}
          >
            {isPayout ? payoutFee(netPayout(transfer)) : signedRubles(transaction.amountKopecks)}
          </span>
        </div>
        <StatusBadge
          type={transaction.type}
          status={transaction.status}
          description={transaction.statusDescription}
        />
      </div>

      <dl className={styles.facts}>
        <dt>Откуда и куда</dt>
        <dd>
          <MoneyFlow source={transaction.source} destination={destination} />
        </dd>
        {transaction.type === 'REFERRAL_REWARD' && (
          <>
            <dt>Номер начисления</dt>
            <dd>№ {transaction.publicId}</dd>
            {!showOwner && <RewardFacts key={transaction.publicId} transaction={transaction} />}
          </>
        )}
        {isPayout && transfer && (
          <>
            <dt>Сумма заявки</dt>
            <dd>{formatRubles(transaction.amountKopecks == null ? null : Math.abs(transaction.amountKopecks))}</dd>
            <dt>Комиссия платформы</dt>
            <dd>{formatRubles(transfer.commissionKopecks)}</dd>
            <dt>Комиссия за вывод</dt>
            <dd>{payoutFee(transfer.networkFeeKopecks)}</dd>
            <dt>Сумма перевода</dt>
            <dd>{payoutFee(netPayout(transfer))} · {networkTitle(transfer.network)}</dd>
          </>
        )}
        {(pending || historicalDeadline({ ...transaction, dueAt })) && (
          <>
            <dt>Срок отправки</dt>
            <dd><PayoutDeadline transaction={transaction} dueAt={dueAt} labelled /></dd>
          </>
        )}
        {showOwner && pending && isClaimed(transfer) && (
          <>
            <dt>Ответственный</dt>
            <dd>{transfer.claimedByName || 'Финансист'}</dd>
          </>
        )}
        {!isPayout && (transfer?.commissionKopecks > 0 || (isTopUp && transfer?.commissionKopecks === 0)) && (
          <>
            <dt>Комиссия платформы</dt>
            <dd>{formatRubles(transfer.commissionKopecks)}</dd>
            <dt>Сумма перевода</dt>
            <dd>
              {formatRubles(transfer.transferKopecks)}
              {isTopUp ? (transfer.commissionKopecks ? ' — с комиссией' : ' — без комиссии') : ' — за вычетом комиссии'}
            </dd>
          </>
        )}
        {transaction.ownerName && !(isPayout && showOwner && transfer?.ownerName) && (
          <>
            <dt>Кошелёк</dt>
            <dd>{transaction.ownerName}</dd>
          </>
        )}
        {showOwner && transfer && (
          <>
            <dt>{OWNER_LABEL[transaction.type] || 'Владелец'}</dt>
            <dd>
              {transfer.ownerName}
              {transfer.ownerEmail ? ` · ${transfer.ownerEmail}` : ''}
            </dd>
          </>
        )}
        {transaction.campaignTitle && (
          <>
            <dt>Кампания</dt>
            <dd>{transaction.campaignTitle}</dd>
          </>
        )}
        {!trial && address && (!pending || !showOwner || showPayoutAddress) && (
          <>
            <dt>{isPayout ? 'Адрес получателя' : isTopUp ? 'Адрес из заявки · TRC-20' : 'Кошелёк TRON'}</dt>
            <dd className={styles.addressRow}>
              <code className={styles.address}>{address}</code>
              <button
                type="button"
                className={styles.copyBtn}
                onClick={() => copy(address, 'Адрес скопирован')}
              >
                <Icon name="copy" size={14} />
                Копировать
              </button>
            </dd>
          </>
        )}
        {transfer?.expiresAt && (isTopUp ? transaction.status === 'PENDING' : transaction.status === 'SENT') && (
          <>
            <dt>{isTopUp ? 'Оплатить до' : 'Подтвердить до'}</dt>
            <dd>{isPayout ? payoutDate(transfer.expiresAt) : formatDate(transfer.expiresAt)}</dd>
          </>
        )}
        {!trial && transfer?.txId && (
          <>
            <dt>Номер транзакции</dt>
            <dd className={styles.addressRow}>
              <code className={styles.address}>{transfer.txId}</code>
              <button
                type="button"
                className={styles.copyBtn}
                onClick={() => copy(transfer.txId, 'Номер транзакции скопирован')}
              >
                <Icon name="copy" size={14} />
                Копировать
              </button>
            </dd>
          </>
        )}
        {!isPayout && transaction.comment && (
          <>
            <dt>{transfer ? 'Основание' : 'Комментарий'}</dt>
            <dd>{transaction.comment}</dd>
          </>
        )}
        {transaction.actorName && (
          <>
            <dt>{ACTOR_LABEL[transaction.type] || 'Провёл'}</dt>
            <dd>{transaction.actorName}</dd>
          </>
        )}
        {isTopUp && transfer?.processedByName && (
          <>
            <dt>Проверил</dt>
            <dd>{transfer.processedByName}</dd>
          </>
        )}
        {!trial && showBalanceAfter && (
          <>
            <dt>Остаток после</dt>
            <dd>{formatRubles(transaction.balanceAfterKopecks ?? 0)}</dd>
          </>
        )}
        <dt>История</dt>
        <dd className={styles.timeline}>
          {timeline.map((step) => (
            <span key={step.label} className={styles.step}>
              {step.label} {isPayout ? payoutDate(step.at) : formatDate(step.at)}
            </span>
          ))}
        </dd>
      </dl>

      {transfer?.rejectReason && (
        <div className={styles.reject}>
          <span className={styles.blockTitle}>Причина отказа</span>
          <p className={styles.rejectText}>{transfer.rejectReason}</p>
        </div>
      )}

      {transfer && (transfer.financeComment || transfer.proofs?.length > 0) && (
        <div className={styles.proofBlock}>
          <span className={styles.blockTitle}>
            {isTopUp
              ? 'Подтверждение оплаты'
              : `Документы перевода${transfer.processedByName ? ` · ${transfer.processedByName}` : ''}`}
          </span>
          {transfer.financeComment && (
            <p className={styles.text}>{linkify(transfer.financeComment)}</p>
          )}
          {transfer.proofs?.length > 0 && (
            <div className={styles.proofs}>
              {transfer.proofs.map((proof) => (
                <a
                  key={proof.key}
                  href={proof.url}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.proof}
                >
                  {PDF_RE.test(proof.key) ? (
                    <span className={styles.proofFile}>
                      <Icon name="file" size={28} />
                      PDF
                    </span>
                  ) : (
                    <img src={proof.url} alt="Скриншот перевода" className={styles.proofImage} />
                  )}
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {children}
    </section>
  );
};

const SKELETON_FACTS = ['16rem', '12rem', '20rem', '9rem', '18rem'];

export const TransferCardSkeleton = () => (
  <section className={styles.card} aria-busy="true">
    <div className={styles.head}>
      <div className={styles.headMain}>
        <span className={styles.type}>
          <Skeleton width="9ch" />
        </span>
        <span className={styles.amount}>
          <Skeleton width="7ch" />
        </span>
      </div>
      <Skeleton width="8rem" height={28} radius="999px" />
    </div>
    <dl className={styles.facts}>
      {SKELETON_FACTS.map((width, index) => (
        <React.Fragment key={index}>
          <dt>
            <Skeleton width="7rem" />
          </dt>
          <dd>
            <Skeleton width={width} />
          </dd>
        </React.Fragment>
      ))}
    </dl>
  </section>
);

export default TransferCard;
