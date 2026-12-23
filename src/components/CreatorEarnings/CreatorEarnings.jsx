import React, { useState } from 'react';
import apiClient from '../../apiClient';
import ManagerLink from '../shared/ManagerLink/ManagerLink';
import OperationRows from '../shared/OperationRows/OperationRows';
import { formatPercent, formatRubles } from '../../shared/money';
import { networkTitle, payoutFee, payoutOptions } from '../../shared/payout.mjs';
import useLiveOperations from '../../shared/useLiveOperations';
import PayoutForm from './PayoutForm';
import { CREDIT_TIMING, CREDIT_WAIT, PAYOUT_TIMING } from '../../shared/payoutTiming.mjs';
import { pluralize } from '../../shared/requirements';
import FitRubles from '../shared/FitRubles/FitRubles';
import Skeleton from '../shared/Skeleton/Skeleton';
import ui from '../../shared/ui.module.css';
import styles from './CreatorEarnings.module.css';

/** Минимум вывода из кошелька приходит с бэка (EARNINGS_MIN_PAYOUT_USD); 10 $ — пока кошелёк не загрузился */
const DEFAULT_MIN_PAYOUT_KOPECKS = 10_00;
const minPayoutOf = (wallet) => wallet?.minPayoutKopecks ?? DEFAULT_MIN_PAYOUT_KOPECKS;

const getWallet = () => apiClient.api.myEarnings();
const getOperations = () => apiClient.api.myOperations();

const FILTERS = [
  { value: 'all', label: 'Все' },
  { value: 'earnings', label: 'За ролики', match: (row) => row.type === 'EARNING' },
  { value: 'rewards', label: 'За приглашения', match: (row) => row.type === 'REFERRAL_REWARD' },
  { value: 'payouts', label: 'Выводы', match: (row) => row.type === 'PAYOUT' },
];

const CreatorEarnings = () => {
  // Фиксируем показанные тарифы до отправки. Сервер сверит сумму к получению.
  const [formWallet, setFormWallet] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const { data: wallet, loading, pageError, load: loadWallet } = useLiveOperations(
    getWallet,
    'Не удалось загрузить заработок',
    (data) => !formWallet && data?.reservedKopecks > 0
  );
  const { data: operations, loading: rowsLoading, pageError: rowsError, load: loadRows } = useLiveOperations(
    getOperations,
    'Не удалось загрузить операции',
    (data) => Array.isArray(data) && data.some((row) =>
      row.type === 'PAYOUT' && ['PENDING', 'SENT'].includes(row.status))
  );
  const rows = Array.isArray(operations) ? operations : [];

  const openForm = () => setFormWallet(wallet);
  const closeForm = async () => {
    setFormWallet(null);
    setRefreshing(true);
    await Promise.all([loadWallet(), loadRows()]);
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
  const confirmedPayouts = rows.filter(
    (row) => row.type === 'PAYOUT' && row.status === 'CONFIRMED'
  ).length;

  const amount = (kopecks, className) =>
    loading ? (
      <span className={className}>
        <Skeleton width="7ch" />
      </span>
    ) : (
      <FitRubles className={className} kopecks={kopecks ?? 0} />
    );

  return (
    <div className={ui.page}>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Креатор</span>
          <h1 className={ui.title}>Мой заработок</h1>
          <p className={ui.subtitle}>Заработок за ролики и вознаграждения за приглашения пополняют общий баланс.</p>
        </div>
        <div className={ui.pageHeadActions}>
          <button
            type="button"
            className={ui.btnPrimary}
            onClick={openForm}
            disabled={!canPayout || Boolean(formWallet) || refreshing}
          >
            Вывести средства
          </button>
        </div>
      </header>

      {pageError && <p className={ui.errorBanner}>{pageError}</p>}
      <div className={styles.top} aria-busy={loading || refreshing || undefined}>
        <section className={styles.balance}>
          <span className={styles.balanceLabel}>Доступно к выводу</span>
          {amount(balance, styles.balanceValue)}
          <div className={styles.balanceRow}>
            <span className={styles.balanceNote}>
              {loading ? (
                <Skeleton width="min(22rem, 90%)" />
              ) : canPayout ? (
                PAYOUT_TIMING
              ) : (
                balance < minPayoutKopecks
                  ? `До вывода осталось ${formatRubles(minPayoutKopecks - balance)}. Минимум для вывода — ${formatRubles(minPayoutKopecks)}.`
                  : 'Вывод временно недоступен, напишите в поддержку'
              )}
            </span>
            {canPayout && (
              <button type="button" className={ui.btnOnAccent} onClick={openForm} disabled={Boolean(formWallet) || refreshing}>
                Вывести
              </button>
            )}
          </div>
        </section>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Ждёт зачисления</span>
          {amount(wallet?.pendingKopecks, ui.statValue)}
          <span className={ui.statNote}>До зачисления должно пройти {CREDIT_WAIT}. Суммы на проверке антифрода здесь не показаны.</span>
        </div>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Списано на выплаты</span>
          {amount(wallet?.paidOutKopecks, ui.statValue)}
          <span className={`${ui.statNote} ${confirmedPayouts ? ui.statUp : ''}`}>
            {loading || rowsLoading ? (
              <Skeleton width="70%" />
            ) : confirmedPayouts ? (
              `${confirmedPayouts} ${pluralize(confirmedPayouts, ['успешная выплата', 'успешные выплаты', 'успешных выплат'])} с учётом комиссий`
            ) : (
              `в заявках ${formatRubles(wallet?.reservedKopecks ?? 0)}`
            )}
          </span>
        </div>
      </div>

      {formWallet && <PayoutForm wallet={formWallet} onClose={closeForm} />}

      <section className={ui.card} aria-labelledby="path-title" style={{marginBottom:20}}>
        <h2 className={styles.infoTitle} id="path-title">Когда можно вывести деньги</h2>
        <ol style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 212px),1fr))",gap:18,padding:0,margin:"18px 0 0",listStyle:"none"}}>
          {[
            ['Подача', 'Отправьте ссылку на ролик. Просмотры фиксируем один раз по API площадки в момент подачи.'],
            ['Проверка', 'Модератор проверяет ролик по брифу. С одобрения начинается отсчёт срока зачисления.'],
            ['Зачисление', CREDIT_TIMING + ' Готовность к зачислению проверяем каждую минуту.'],
            ['Вывод', 'Партнёрские вознаграждения сразу доступны на общем балансе. Когда накопится ' + formatRubles(minPayoutKopecks) + ', подайте заявку на вывод в любое время.'],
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
      </section>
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
                {commissionPercent > 0 && `${formatPercent(commissionPercent)} за услуги платформы и `}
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
