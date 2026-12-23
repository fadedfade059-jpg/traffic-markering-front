import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import OperationRows from '../shared/OperationRows/OperationRows';
import Field from '../shared/Field/Field';
import FieldError from '../shared/FieldError/FieldError';
import Icon from '../shared/Icon/Icon';
import ManagerLink from '../shared/ManagerLink/ManagerLink';
import { errorMessage } from '../../shared/auth';
import { formatPercent, formatRubInput, formatRubles, rubToKopecks } from '../../shared/money';
import { formatDate } from '../../shared/dictionaries';
import FitRubles from '../shared/FitRubles/FitRubles';
import UsdtQuote from '../shared/UsdtQuote/UsdtQuote';
import CommissionSummary, { totalWithCommission } from '../shared/CommissionSummary/CommissionSummary';
import Skeleton from '../shared/Skeleton/Skeleton';
import ui from '../../shared/ui.module.css';
import styles from './CustomerWallet.module.css';

const CustomerWallet = () => {
  const navigate = useNavigate();
  const amountRef = useRef(null);
  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [transactionsError, setTransactionsError] = useState('');
  const [amountRub, setAmountRub] = useState('');
  const [amountError, setAmountError] = useState('');
  const [creating, setCreating] = useState(false);

  const loadWallet = useCallback(async () => {
    try {
      const res = await apiClient.api.myWallet();
      setWallet(res.data);
      setPageError('');
    } catch (err) {
      setPageError(errorMessage(err, 'Не удалось загрузить кошелёк'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    try {
      const res = await apiClient.api.myWalletOperations();
      setTransactions(Array.isArray(res.data) ? res.data : []);
      setTransactionsError('');
    } catch (err) {
      setTransactionsError(errorMessage(err, 'Не удалось загрузить операции'));
    } finally {
      setTransactionsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallet();
    loadTransactions();
  }, [loadWallet, loadTransactions]);

  const startTopUp = () => {
    amountRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    amountRef.current?.focus({ preventScroll: true });
  };

  const createTopUp = async (e) => {
    e.preventDefault();
    const amountKopecks = rubToKopecks(amountRub);
    if (amountKopecks == null || amountKopecks <= 0) {
      setAmountError('Сумма в долларах, больше нуля');
      amountRef.current?.focus();
      return;
    }
    setCreating(true);
    setAmountError('');
    try {
      const res = await apiClient.api.requestTopUp({ amountKopecks });
      toast.success('Заявка создана — переведите USDT на адрес из заявки');
      navigate(`/app/wallet/${res.data.transaction.publicId}`);
    } catch (err) {
      setAmountError(errorMessage(err, 'Не удалось создать заявку'));
      setCreating(false);
    }
  };

  const unpaidTopUps = transactions.filter(
    (row) => row.type === 'TOP_UP' && row.status === 'PENDING'
  ).length;
  const awaitingWithdrawals = transactions.filter(
    (row) => row.type === 'WITHDRAWAL' && row.status === 'SENT'
  ).length;
  const onReviewKopecks = transactions
    .filter((row) => row.type === 'TOP_UP' && row.status === 'SENT')
    .reduce((sum, row) => sum + (row.amountKopecks || 0), 0);
  const topUpAvailable = Boolean(wallet?.topUpTronAddress);
  const commissionPercent = Number(wallet?.commissionPercent) || 0;
  const topUpKopecks = rubToKopecks(amountRub);

  const amount = (kopecks, className) =>
    loading ? (
      <span className={className}>
        <Skeleton width="7ch" />
      </span>
    ) : (
      <FitRubles className={className} kopecks={kopecks ?? 0} />
    );

  if (pageError && !wallet) {
    return (
      <div className={ui.page}>
        <p className={ui.errorBanner}>{pageError}</p>
      </div>
    );
  }

  return (
    <div className={ui.page}>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Рекламодатель</span>
          <h1 className={ui.title}>Кошелёк</h1>
          <p className={ui.subtitle}>
            Баланс, резерв под кампании и операции
            {wallet?.updatedAt ? ` · обновлено ${formatDate(wallet.updatedAt)}` : ''}
          </p>
        </div>
        <div className={`${ui.pageHeadActions} ${styles.headActions}`}>
          <button type="button" className={ui.btnPrimary} onClick={startTopUp}>
            <Icon name="plus" size={16} />
            Пополнить баланс
          </button>
        </div>
      </header>

      {pageError && <p className={ui.errorBanner}>{pageError}</p>}

      <div className={styles.top} aria-busy={loading || undefined}>
        <section className={styles.balance}>
          <span className={styles.balanceLabel}>Свободно в кошельке</span>
          {amount(wallet?.balanceKopecks, styles.balanceValue)}
          <span className={styles.balanceNote}>
            {transactionsLoading ? (
              <Skeleton width="min(24rem, 90%)" />
            ) : onReviewKopecks > 0 ? (
              `Ещё ${formatRubles(onReviewKopecks)} на проверке — зачислим, как только увидим перевод`
            ) : (
              'Бюджет кампании резервируется из кошелька при создании'
            )}
          </span>
        </section>

        <div className={styles.stats}>
          <div className={ui.stat}>
            <span className={ui.statLabel}>В кампаниях</span>
            {amount(wallet?.allocatedKopecks, ui.statValue)}
            <span className={ui.statNote}>зарезервировано под бюджеты</span>
          </div>
          <div className={ui.stat}>
            <span className={ui.statLabel}>Начислено креаторам</span>
            {amount(wallet?.spentKopecks, ui.statValue)}
            <span className={ui.statNote}>за подтверждённые просмотры</span>
          </div>
        </div>
      </div>

      <section className={`${ui.card} ${styles.topUp}`}>
        <form className={styles.topUpMain} onSubmit={createTopUp} noValidate>
          <h2 className={ui.cardTitle}>Пополнить баланс</h2>
          <ol className={styles.steps}>
            <li>
              Укажите, сколько должно прийти на баланс
              {commissionPercent > 0
                ? ` — к сумме добавится комиссия платформы ${formatPercent(commissionPercent)}, и заявка выставится на итог с адресом для оплаты.`
                : ' — заведём заявку на пополнение с адресом для оплаты.'}
            </li>
            <li>Переведите USDT (TRC-20) на этот адрес и приложите к заявке скриншот или PDF перевода.</li>
            <li>Финансист сверит поступление и зачислит деньги на баланс.</li>
          </ol>
          <div className={styles.topUpForm}>
            <Field label="Сумма, $" className={styles.amount}>
              <input
                ref={amountRef}
                type="text"
                inputMode="decimal"
                value={amountRub}
                onChange={(e) => {
                  setAmountRub(formatRubInput(e.target.value));
                  setAmountError('');
                }}
                className={ui.input}
                aria-invalid={amountError ? 'true' : undefined}
                autoComplete="off"
                disabled={loading || creating || !topUpAvailable}
              />
              <FieldError>{amountError}</FieldError>
            </Field>
            <button
              type="submit"
              className={ui.btnPrimary}
              disabled={loading || creating || !topUpAvailable}
            >
              {creating ? 'Создаём…' : 'Создать заявку'}
            </button>
          </div>
          {topUpAvailable && topUpKopecks > 0 && (
            <>
              <CommissionSummary kopecks={topUpKopecks} percent={commissionPercent} />
              <UsdtQuote
                kopecks={totalWithCommission(topUpKopecks, commissionPercent, 'onTop')}
                className={styles.quote}
              />
            </>
          )}
          {!loading && !topUpAvailable && (
            <p className={ui.hintWarn}>
              Адрес для пополнения ещё не настроен — напишите <ManagerLink />.
            </p>
          )}
        </form>
        <p className={styles.topUpAside}>
          Деньги появятся на балансе после проверки перевода. Пока заявка не оплачена, её можно
          отменить. При уменьшении бюджета кампании разница вернётся в кошелёк.
          У переданной кампании можно вернуть только свободные средства сверх закреплённого лимита.
          {commissionPercent > 0 &&
            ` Комиссия платформы ${formatPercent(commissionPercent)} берётся с пополнений сверху, а с выводов — из суммы.`}
        </p>
      </section>

      <div className={ui.sectionHead}>
        <h2 className={ui.sectionTitle}>История операций</h2>
      </div>
      <section className={ui.card}>
        {unpaidTopUps > 0 && (
          <p className={styles.awaiting}>
            Ждут оплаты: {unpaidTopUps}. Откройте заявку, переведите USDT и приложите скриншот или
            PDF перевода.
          </p>
        )}
        {awaitingWithdrawals > 0 && (
          <p className={styles.awaiting}>
            Ждут вашего подтверждения: {awaitingWithdrawals}. Откройте вывод, проверьте поступление
            и подтвердите.
          </p>
        )}
        <OperationRows
          rows={transactions}
          loading={transactionsLoading}
          error={transactionsError}
          linkFor={(row) => `/app/wallet/${row.publicId}`}
          emptyText="Операций по кошельку пока не было."
        />
      </section>
    </div>
  );
};

export default CustomerWallet;
