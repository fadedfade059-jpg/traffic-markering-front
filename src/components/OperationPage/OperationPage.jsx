import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import TransferCard, { TransferCardSkeleton } from '../shared/TransferCard/TransferCard';
import { SkeletonPageHead } from '../shared/Skeleton/Skeleton';
import ProofUploader from '../shared/ProofUploader/ProofUploader';
import Field from '../shared/Field/Field';
import Icon from '../shared/Icon/Icon';
import ManagerLink from '../shared/ManagerLink/ManagerLink';
import UsdtQuote from '../shared/UsdtQuote/UsdtQuote';
import { useSession } from '../../shared/session';
import useLiveOperations from '../../shared/useLiveOperations';
import { networkTitle, payoutFee } from '../../shared/payout.mjs';
import { isClaimed, netPayout } from '../../shared/payoutQueue.mjs';
import { formatRubles } from '../../shared/money';
import useCountdown, { formatCountdown } from '../../shared/useCountdown';
import Desk, { Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import styles from './OperationPage.module.css';

const SCOPES = {
  earnings: {
    load: (id) => apiClient.api.myOperation(id),
    back: '/app/earnings',
    backLabel: 'К заработку',
    creatorActions: true,
  },
  wallet: {
    load: (id) => apiClient.api.myWalletOperation(id),
    back: '/app/wallet',
    backLabel: 'К кошельку',
    customerActions: true,
  },
  finance: {
    load: (id) => apiClient.api.financeOperation(id),
    back: '/app/finance/operations',
    backLabel: 'Ко всем операциям',
    backByType: { TOP_UP: { to: '/app/finance/top-ups', label: 'Ко всем пополнениям' } },
    showOwner: true,
    financeActions: true,
  },
};

const TITLES = {
  PAYOUT: 'Заявка на вывод',
  TOP_UP: 'Заявка на пополнение',
  WITHDRAWAL: 'Вывод',
  REFERRAL_REWARD: 'Партнёрское вознаграждение',
  ADMIN_CREDIT: 'Начисление администратором',
};

const REJECT_PROMPT = {
  TOP_UP: 'Причина отклонения — её увидит рекламодатель. На баланс ничего не зачислится.',
};

const EXPIRY_SYNC_DELAY_MS = 35_000;
const TIMER_WARN_MS = 5 * 60_000;

const OperationDetail = ({ scope, operationId }) => {
  const config = SCOPES[scope] || SCOPES.earnings;
  const [proofs, setProofs] = useState([]);
  const [txId, setTxId] = useState('');
  const request = useCallback(() => config.load(operationId), [operationId, config]);
  const { data: detail, load, loading, pageError, busy, update } = useLiveOperations(
    request, 'Не удалось загрузить операцию'
  );

  const awaitingPayment =
    detail?.transaction?.type === 'TOP_UP' && detail?.transaction?.status === 'PENDING';
  const awaitingConfirmation =
    detail?.transaction?.type === 'WITHDRAWAL' && detail?.transaction?.status === 'SENT';
  const remainingMs = useCountdown(
    awaitingPayment || awaitingConfirmation ? detail?.transfer?.expiresAt : null
  );
  const timeIsUp = remainingMs === 0;

  useEffect(() => {
    if (!timeIsUp) return undefined;
    const timer = setTimeout(load, EXPIRY_SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [timeIsUp, load]);

  const act = async (request, question, done) => {
    if (!window.confirm(question)) return;
    await update(() => request(operationId), done, 'Не удалось выполнить действие');
  };

  const markPaid = async () => {
    if (!proofs.length) {
      toast.error('Приложите скриншот или PDF перевода');
      return;
    }
    if (!window.confirm('Отправить заявку на проверку? После этого отменить её не получится.')) return;
    await update(
      () => apiClient.api.markTopUpPaid(operationId, {
        txId: txId.trim() || undefined,
        proofKeys: proofs.map((proof) => proof.key),
      }),
      'Заявка отправлена на проверку',
      'Не удалось отправить подтверждение оплаты'
    );
  };

  const reject = async () => {
    const reason = window.prompt(
      REJECT_PROMPT[detail?.transaction?.type] ||
        'Причина отклонения — её увидит рекламодатель. Деньги вернутся туда, откуда ушли.'
    );
    if (reason == null) return;
    if (!reason.trim()) {
      toast.error('Без причины отклонить нельзя');
      return;
    }
    await update(
      () => apiClient.api.rejectOperation(operationId, { reason: reason.trim() }),
      'Операция отклонена',
      'Не удалось отклонить операцию'
    );
  };

  const back = config.backByType?.[detail?.transaction?.type] || {
    to: config.back,
    label: config.backLabel,
  };
  const backLink = (
    <Link to={back.to} className={ui.backLink}>
      <Icon name="arrowLeft" size={16} />
      {back.label}
    </Link>
  );

  if (loading) {
    return (
      <Desk className={styles.narrow} aria-busy="true">
        {backLink}
        <SkeletonPageHead eyebrow="Операция" subtitle={false} />
        <TransferCardSkeleton />
      </Desk>
    );
  }

  if (pageError || !detail?.transaction || detail.transaction.publicId !== operationId) {
    return (
      <Desk className={styles.narrow}>
        {backLink}
        <h1 className={ui.title}>Операция</h1>
        <Retry onRetry={load}>{pageError || 'Сведения об операции недоступны.'}</Retry>
      </Desk>
    );
  }

  const transaction = detail.transaction;
  const amount = formatRubles(Math.abs(transaction.amountKopecks ?? 0));
  const isPayout = transaction.type === 'PAYOUT';
  const transferKopecks = isPayout
    ? netPayout(detail.transfer)
    : detail.transfer?.transferKopecks ?? Math.abs(transaction.amountKopecks ?? 0);
  const transferAmount = isPayout ? payoutFee(transferKopecks) : formatRubles(transferKopecks);
  const claimed = isPayout && isClaimed(detail.transfer);
  const isTopUp = transaction.type === 'TOP_UP';
  const isWithdrawal = transaction.type === 'WITHDRAWAL';
  const isOpen = transaction.status === 'PENDING' || transaction.status === 'SENT';
  const isExpired = transaction.status === 'EXPIRED' || timeIsUp;
  const timer = (label) =>
    remainingMs != null && (
      <div
        className={`${styles.timer} ${remainingMs <= TIMER_WARN_MS ? styles.timerWarn : ''}`}
        role="timer"
        aria-live="off"
      >
        <span className={styles.timerLabel}>{label}</span>
        <span className={styles.timerValue}>{formatCountdown(remainingMs)}</span>
      </div>
    );

  return (
    <Desk className={styles.narrow}>
      {backLink}
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Операция</span>
          <h1 className={ui.title}>{TITLES[transaction.type] || 'Операция'}</h1>
        </div>
        {isPayout && (
          <button type="button" className={ui.btnSecondary} onClick={load} disabled={busy}>
            <Icon name="refresh" size={16} /> Обновить
          </button>
        )}
      </header>

      <TransferCard detail={detail} showOwner={config.showOwner}>
        {config.creatorActions && isPayout && transaction.status === 'SENT' && (
          <div className={styles.actions}>
            <p className={styles.actionText}>
              Финансист отправил {transferAmount} в сети {networkTitle(detail.transfer?.network)}.
              Проверьте кошелёк и подтвердите получение.
            </p>
            <button
              type="button"
              className={ui.btnPrimary}
              disabled={busy || transferKopecks == null}
              onClick={() =>
                act(
                  apiClient.api.confirmPayout,
                  `Подтверждаете, что получили ${transferAmount} на свой кошелёк?`,
                  'Получение подтверждено'
                )
              }
            >
              {busy ? 'Подтверждаем…' : 'Подтвердить получение'}
            </button>
          </div>
        )}
        {config.creatorActions && isPayout && transaction.status === 'PENDING' && (
          <div className={styles.actions}>
            <p className={styles.actionText}>
              {claimed
                ? 'Финансист взял заявку в работу. Отмена недоступна.'
                : 'До начала обработки можно отменить заявку. Вся сумма вернётся на баланс.'}
            </p>
            {!claimed && detail.transfer && (
              <button
                type="button"
                className={ui.btnDanger}
                disabled={busy}
                onClick={() =>
                  act(
                    apiClient.api.cancelPayout,
                    `Отменить заявку на ${amount}?`,
                    'Заявка отменена, деньги вернулись'
                  )
                }
              >
                {busy ? 'Отменяем…' : 'Отменить заявку'}
              </button>
            )}
          </div>
        )}
        {config.customerActions && isTopUp && transaction.status === 'PENDING' && !timeIsUp && (
          <div className={styles.payment}>
            {timer('Оплатите и приложите чек за')}
            {detail.transfer?.tronAddress && detail.transfer.transferKopecks > 0 ? <>
              <p className={styles.actionText}>
                Переведите USDT (TRC-20) на сумму {transferAmount} только на адрес из этой заявки,
                даже если для новых пополнений указан другой адрес. Приложите скриншот или PDF перевода.
                После проверки на баланс поступит {amount}.
              </p>
              <UsdtQuote kopecks={transferKopecks} fixedRate={detail.transfer.usdtRate} />
            </> : <p className={ui.errorText} role="alert">
              Реквизиты заявки недоступны. Не переводите деньги. Обновите страницу или напишите <ManagerLink />.
            </p>}
            <ProofUploader proofs={proofs} onChange={setProofs} disabled={busy} />
            <Field label="Номер транзакции">
              <input
                type="text"
                value={txId}
                onChange={(e) => setTxId(e.target.value)}
                className={ui.input}
                maxLength={255}
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
              />
              <span className={ui.hint}>Необязательно, но с ним перевод найдут быстрее.</span>
            </Field>
            <div className={styles.buttons}>
              <button
                type="button"
                className={ui.btnSecondary}
                disabled={busy}
                onClick={() =>
                  act(apiClient.api.cancelTopUp, `Отменить заявку на ${amount}?`, 'Заявка отменена')
                }
              >
                Отменить заявку
              </button>
              <button type="button" className={ui.btnPrimary} disabled={busy} onClick={markPaid}>
                {busy ? 'Отправляем…' : 'Я оплатил'}
              </button>
            </div>
          </div>
        )}
        {config.customerActions && isTopUp && isExpired && (
          <div className={styles.actions}>
            <p className={styles.actionText}>
              Время на оплату вышло — заявка просрочена. Если вы уже перевели деньги, напишите{' '}
              <ManagerLink />. Иначе создайте новую заявку.
            </p>
            <Link to="/app/wallet" className={ui.btnPrimary}>
              Новая заявка
            </Link>
          </div>
        )}
        {config.customerActions && isWithdrawal && isExpired && (
          <div className={styles.actions}>
            <p className={styles.actionText}>
              Время на подтверждение вышло — вывод просрочен. Если деньги не пришли на кошелёк,
              напишите <ManagerLink />: он проверит перевод и при необходимости вернёт сумму на
              баланс.
            </p>
          </div>
        )}
        {config.customerActions && isTopUp && transaction.status === 'SENT' && (
          <div className={styles.actions}>
            <p className={styles.actionText}>
              Заявка на проверке: финансист сверит поступление и зачислит {amount} на баланс.
            </p>
          </div>
        )}
        {config.customerActions && isWithdrawal && transaction.status === 'SENT' && !timeIsUp && (
          <div className={styles.actions}>
            {timer('Подтвердите получение за')}
            <p className={styles.actionText}>
              Финансист отправил {transferAmount} в USDT на ваш кошелёк TRON. Проверьте поступление и
              подтвердите получение.
            </p>
            <button
              type="button"
              className={ui.btnPrimary}
              disabled={busy}
              onClick={() =>
                act(
                  apiClient.api.confirmWalletOperation,
                  `Подтверждаете, что получили ${transferAmount}?`,
                  'Операция подтверждена'
                )
              }
            >
              {busy ? 'Подтверждаем…' : 'Подтвердить'}
            </button>
          </div>
        )}
        {config.financeActions && isTopUp && isOpen && (
          <div className={styles.actions}>
            <p className={styles.actionText}>
              {transaction.status === 'SENT'
                ? 'Рекламодатель отметил оплату. Сверьте сумму и адрес из этой заявки. Если перевод не поступил, укажите причину отклонения.'
                : 'Рекламодатель ещё не отметил оплату. Если перевод уже поступил на адрес из этой заявки, можно зачислить сразу.'}
            </p>
            <UsdtQuote
              kopecks={transferKopecks}
              fixedRate={detail.transfer?.usdtRate}
              label="Ожидаем на адресе из заявки"
            />
            <div className={styles.buttons}>
              <button type="button" className={ui.btnDanger} onClick={reject} disabled={busy}>
                Отклонить
              </button>
              <button
                type="button"
                className={ui.btnPrimary}
                disabled={busy}
                onClick={() =>
                  act(
                    apiClient.api.confirmTopUp,
                    `Подтверждаете поступление ${transferAmount} на адрес из этой заявки? На баланс рекламодателя зачислится ${amount}.`,
                    'Поступление подтверждено, баланс пополнен'
                  )
                }
              >
                {busy ? 'Зачисляем…' : 'Подтвердить поступление'}
              </button>
            </div>
          </div>
        )}
        {config.financeActions && isTopUp && transaction.status === 'EXPIRED' && (
          <div className={styles.actions}>
            <p className={styles.actionText}>
              Срок оплаты истёк. Если перевод всё же пришёл на адрес из этой заявки, его можно зачислить.
            </p>
            <UsdtQuote
              kopecks={transferKopecks}
              fixedRate={detail.transfer?.usdtRate}
              label="Ожидали на адресе из заявки"
            />
            <button
              type="button"
              className={ui.btnPrimary}
              disabled={busy}
              onClick={() =>
                act(
                  apiClient.api.confirmTopUp,
                  `Подтверждаете поступление ${transferAmount} на адрес из этой заявки? На баланс рекламодателя зачислится ${amount}.`,
                  'Поступление подтверждено, баланс пополнен'
                )
              }
            >
              {busy ? 'Зачисляем…' : 'Зачислить всё равно'}
            </button>
          </div>
        )}
        {config.financeActions && isWithdrawal && isExpired && (
          <div className={styles.actions}>
            <p className={styles.actionText}>
              Рекламодатель не подтвердил получение за час, вывод просрочен. Деньги остаются
              списанными. Если перевод не дошёл — отклоните, сумма вернётся на баланс.
            </p>
            <button type="button" className={ui.btnDanger} onClick={reject} disabled={busy}>
              {busy ? 'Отклоняем…' : 'Отклонить'}
            </button>
          </div>
        )}
        {config.financeActions && isWithdrawal && transaction.status === 'SENT' && !timeIsUp && (
          <div className={styles.actions}>
            {timer('Рекламодатель подтверждает получение, осталось')}
            <p className={styles.actionText}>
              Ждём подтверждения рекламодателя. Если перевод не сошёлся — отклоните операцию,
              деньги вернутся туда, откуда ушли.
            </p>
            <button type="button" className={ui.btnDanger} onClick={reject} disabled={busy}>
              {busy ? 'Отклоняем…' : 'Отклонить'}
            </button>
          </div>
        )}
        {config.financeActions && isPayout && (
          <div className={styles.actions}>
            <p className={styles.actionText}>
              На странице заявки доступны подробности выплаты и её текущий статус.
            </p>
            <Link to={`/app/finance/payouts/${transaction.publicId}`} className={ui.btnPrimary}>
              Открыть заявку <Icon name="arrowRight" size={16} />
            </Link>
          </div>
        )}
      </TransferCard>
    </Desk>
  );
};

const OperationPage = ({ scope = 'earnings' }) => {
  const { operationId } = useParams();
  const { user } = useSession();
  return <OperationDetail key={`${user?.id}:${scope}:${operationId}`} operationId={operationId} scope={scope} />;
};

export default OperationPage;
