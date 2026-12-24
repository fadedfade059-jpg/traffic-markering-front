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
import CommissionSummary from '../shared/CommissionSummary/CommissionSummary';
import WalletPromo from '../shared/WalletPromo/WalletPromo';
import useWalletPromo from '../shared/WalletPromo/useWalletPromo';
import { topUpQuote } from '../../shared/promo.mjs';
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
  const submitting = useRef(false);
  const offer = useWalletPromo('CUSTOMER');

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
    if (submitting.current || topUpDisabled) return;
    if (!quote) {
      setAmountError('Сумма в долларах, больше нуля');
      amountRef.current?.focus();
      return;
    }
    submitting.current = true;
    setCreating(true);
    setAmountError('');
    try {
      const res = await apiClient.api.requestTopUp({
        amountKopecks: topUpKopecks,
        expectedCommissionKopecks: quote.commissionKopecks,
        expectedTronAddress: wallet.topUpTronAddress,
      });
      if (!res.data?.transaction?.publicId) throw new Error();
      toast.success('Заявка создана. Для перевода используйте только адрес из этой заявки.');
      navigate(`/app/wallet/${res.data.transaction.publicId}`);
    } catch (err) {
      if (err.response?.status === 409) {
        setAmountError(errorMessage(err, 'Условия изменились.') + ' Проверьте сумму и подтвердите заново.');
        await Promise.all([loadWallet(), loadTransactions(), offer.reload()]);
      } else if (!err.response || err.response.status >= 500) {
        setAmountError('Не удалось получить подтверждение. Перед повторной подачей проверьте историю операций.');
        await Promise.all([loadTransactions(), offer.reload()]);
      } else {
        setAmountError(errorMessage(err, 'Не удалось создать заявку'));
      }
      submitting.current = false;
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
  const quote = topUpQuote(topUpKopecks, commissionPercent, offer.promo);
  const topUpDisabled = loading || creating || offer.loading || !topUpAvailable || Boolean(pageError);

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
        <div className={styles.topUpMain}>
          <h2 className={ui.cardTitle}>Пополнить баланс</h2>
          <ol className={styles.steps}>
            <li>
              Укажите, сколько должно прийти на баланс
              {commissionPercent > 0
                ? `. Комиссия платформы до скидки — ${formatPercent(commissionPercent)}. Перед созданием заявки проверьте итог к оплате.`
                : ' — заведём заявку на пополнение с адресом для оплаты.'}
            </li>
            <li>Переведите USDT (TRC-20) только на адрес из этой заявки. Приложите скриншот или PDF перевода.</li>
            <li>Финансист сверит поступление и зачислит деньги на баланс.</li>
          </ol>
          <form id="top-up" className={styles.topUpForm} onSubmit={createTopUp} noValidate>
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
          </form>
          {/* Отдельная форма: Enter в поле промокода не создаёт заявку на пополнение. */}
          <WalletPromo offer={offer} disabled={loading || creating} />
          {topUpAvailable && quote && !offer.loading && (
            <>
              <CommissionSummary kopecks={topUpKopecks} percent={commissionPercent} discountKopecks={quote.discountKopecks} />
              <UsdtQuote
                kopecks={quote.transferKopecks}
                className={styles.quote}
              />
            </>
          )}
          <button type="submit" form="top-up" className={`${ui.btnPrimary} ${styles.create}`} disabled={topUpDisabled}>
            {creating ? 'Создаём…' : 'Создать заявку'}
          </button>
          {!loading && !topUpAvailable && (
            <p className={ui.hintWarn}>
              Адрес для пополнения ещё не настроен — напишите <ManagerLink />.
            </p>
          )}
        </div>
        <p className={styles.topUpAside}>
          Деньги появятся на балансе после проверки перевода. Пока заявка не оплачена, её можно
          отменить. При уменьшении бюджета кампании разница вернётся в кошелёк.
          У переданной кампании можно вернуть только свободные средства сверх закреплённого лимита.
          {commissionPercent > 0 &&
            ' Комиссия за пополнение добавляется к сумме с учётом скидки, за вывод — удерживается из суммы.'}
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
