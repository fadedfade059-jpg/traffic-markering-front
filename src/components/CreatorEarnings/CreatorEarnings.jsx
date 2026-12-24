import React, { useEffect, useRef, useState } from 'react';
import apiClient from '../../apiClient';
import ManagerLink from '../shared/ManagerLink/ManagerLink';
import OperationRows from '../shared/OperationRows/OperationRows';
import { formatPercent, formatRubles } from '../../shared/money';
import { networkTitle, payoutFee, payoutOptions } from '../../shared/payout.mjs';
import useLiveOperations from '../../shared/useLiveOperations';
import PayoutForm from './PayoutForm';
import { CREDIT_TIMING, PAYOUT_TIMING } from '../../shared/payoutTiming.mjs';

import CreatorWallet from './CreatorWallet';
import WalletPromo from '../shared/WalletPromo/WalletPromo';
import useWalletPromo from '../shared/WalletPromo/useWalletPromo';

import ui from '../../shared/ui.module.css';
import styles from './CreatorEarnings.module.css';

/** Минимум вывода из кошелька приходит с бэка (EARNINGS_MIN_PAYOUT_USD); 10 $ — пока кошелёк не загрузился */
const DEFAULT_MIN_PAYOUT_KOPECKS = 10_00;
const minPayoutOf = (wallet) => wallet?.minPayoutKopecks ?? DEFAULT_MIN_PAYOUT_KOPECKS;

const getWallet = () => apiClient.api.myEarnings();
const getOperations = async () => {
  const result = await apiClient.api.myOperations();
  if (!Array.isArray(result?.data)) throw new Error();
  return result;
};

const FILTERS = [
  { value: 'all', label: 'Все' },
  { value: 'earnings', label: 'За ролики', match: (row) => row.type === 'EARNING' },
  { value: 'rewards', label: 'За приглашения', match: (row) => row.type === 'REFERRAL_REWARD' },
  { value: 'payouts', label: 'Выводы', match: (row) => row.type === 'PAYOUT' },
];

const CreatorEarnings = () => {
  // Фиксируем показанные тарифы до отправки. Сервер сверит сумму к получению.
  const [formWallet, setFormWallet] = useState(null);
  const offer = useWalletPromo('CREATOR');
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const { data: wallet, loading, pageError, load: loadWallet } = useLiveOperations(
    getWallet,
    'Не удалось загрузить заработок',
    (data) => !formWallet && (data?.reservedKopecks > 0 || data?.pendingKopecks > 0)
  );
  const { data: operations, loading: rowsLoading, pageError: rowsError, load: loadRows } = useLiveOperations(
    getOperations,
    'Не удалось загрузить операции',
    (data) => wallet?.pendingKopecks > 0 || wallet?.reservedKopecks > 0 || (Array.isArray(data) && data.some((row) =>
      row.type === 'PAYOUT' && ['PENDING', 'SENT'].includes(row.status)))
  );
  // При последнем зачислении оба таймера могут остановиться, пока в истории ещё старый ответ.
  const watched = useRef(false);
  useEffect(() => {
    if (!wallet) return;
    const active = wallet.pendingKopecks > 0 || wallet.reservedKopecks > 0;
    if (watched.current && !active) loadRows();
    watched.current = active;
  }, [wallet, loadRows]);
  // Пока страница открыта, последнее зачисление может запустить срок промокода.
  const previousBalance = useRef(null);
  useEffect(() => {
    if (!wallet) return;
    if (offer.promo?.state === 'WAITING' && previousBalance.current !== null &&
      previousBalance.current !== wallet.balanceKopecks && wallet.balanceKopecks >= minPayoutOf(wallet)) {
      offer.reload();
    }
    previousBalance.current = wallet.balanceKopecks;
  }, [wallet, offer.promo?.state, offer.reload]);
  const rows = Array.isArray(operations) ? operations : [];

  const openForm = () => setFormWallet({ wallet, promo: offer.promo });
  const closeForm = async () => {
    setFormWallet(null);
    setRefreshing(true);
    await Promise.all([loadWallet(), loadRows(), offer.reload()]);
    setRefreshing(false);
  };

  if (pageError && !wallet) {
    return (
      <div className={ui.page}>
        <p className={ui.errorBanner}>{pageError}</p>
      </div>
    );
  }

  const balance = wallet?.balanceKopecks ?? 0;
  const commissionPercent = Number(wallet?.commissionPercent) || 0;
  const options = payoutOptions(wallet);
  const minPayoutKopecks = minPayoutOf(wallet);
  const canPayout = !pageError && wallet?.payoutAvailable && balance >= minPayoutKopecks &&
    Number.isFinite(wallet.commissionPercent) && options.length > 0;
  const activeFilter = FILTERS.find((item) => item.value === filter) || FILTERS[0];
  const visibleRows = activeFilter.match ? rows.filter(activeFilter.match) : rows;
  return (
    <div className={ui.page}>
      <header className={`${ui.pageHead} ${styles.centered}`}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Креатор</span>
          <h1 className={ui.title}>Мой заработок</h1>
        </div>
      </header>
      {pageError && <p className={ui.errorBanner}>{pageError}</p>}
      <CreatorWallet wallet={wallet} rows={rows} loading={loading} rowsLoading={rowsLoading}
        rowsError={rowsError} canPayout={canPayout} minimum={minPayoutKopecks} onOpen={openForm}
        promo={offer.enabled && <WalletPromo offer={offer} disabled={Boolean(formWallet) || refreshing} creator />}
        busy={Boolean(formWallet) || refreshing || offer.loading}/>

      {formWallet && <PayoutForm wallet={formWallet.wallet} promo={formWallet.promo}
        onConflict={offer.reload} onClose={closeForm} />}

      <details className={ui.card} style={{marginBottom:20}}>
        <summary className={styles.infoTitle} style={{cursor:"pointer"}}>Когда можно вывести деньги</summary>
        <ol style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 212px),1fr))",gap:18,padding:0,margin:"18px 0 0",listStyle:"none"}}>
          {[
            ['Подача', 'Отправьте ссылку на ролик. Число просмотров для расчёта фиксируем один раз при подаче.'],
            ['Проверка', 'Модератор проверяет ролик по брифу. С одобрения начинается отсчёт срока зачисления.'],
            ['Зачисление', CREDIT_TIMING + ' Готовность к зачислению проверяем каждую минуту.'],
            ['Вывод', `Партнёрские вознаграждения сразу доступны на общем балансе. Подать заявку можно в любое время, когда доступно от ${formatRubles(minPayoutKopecks)}.`],
          ].map(([title, detail], i) => (
            <li key={title} style={{fontSize:15,lineHeight:1.55}}>
              <strong style={{display:"flex",alignItems:"center",gap:9,marginBottom:7,fontSize:17}}>
                <span aria-hidden="true" style={{background:"var(--color-accent-soft)",fontSize:14,borderRadius:10,padding:"4px 10px"}}>{i+1}</span>
                {title}
              </strong>
              {detail}
            </li>
          ))}
        </ol>
      </details>
      <div className={ui.sectionHead}>
        <h2 className={ui.sectionTitle}>История операций</h2>
      </div>
      <div className={styles.filters}>
        <div className={ui.chips} role="group" aria-label="Тип операции">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={filter === item.value ? ui.chipActive : ui.chip}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <section className={ui.card}>
        <OperationRows
          rows={visibleRows}
          loading={rowsLoading}
          error={rowsError}
          linkFor={(row) => `/app/earnings/${row.publicId}`}
          emptyText={
            filter === 'all'
              ? 'Пока нет операций. Здесь появятся начисления за ролики, вознаграждения за приглашения и заявки на вывод.'
              : 'Операций такого типа пока нет.'
          }
        />
      </section>

      <div style={{marginTop:20}}>

        <section className={ui.card}>
          <p className={styles.infoTitle}>Вывод средств</p>
          <p className={styles.infoText}>
            {PAYOUT_TIMING} Проверьте поступление на кошелёк и подтвердите получение в истории операций.
            Если деньги не пришли, напишите <ManagerLink>менеджеру финансов</ManagerLink>.
            {options.length > 0 && (
              <>
                {' '}Из суммы заявки удерживаем{' '}
                {commissionPercent > 0 && `${formatPercent(commissionPercent)} за услуги платформы до скидки и `}
                фиксированную комиссию за вывод.{' '}
                {options.map((item) => `${networkTitle(item.network)} — ${payoutFee(item.networkFeeKopecks)}`).join(', ')}.
              </>
            )}
          </p>
        </section>
      </div>
    </div>
  );
};

export default CreatorEarnings;
