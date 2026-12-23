import React, { useMemo, useState } from 'react';
import apiClient from '../../apiClient';
import OperationRows from '../shared/OperationRows/OperationRows';
import Skeleton from '../shared/Skeleton/Skeleton';
import Icon from '../shared/Icon/Icon';
import useLiveOperations from '../../shared/useLiveOperations';
import { payoutFee } from '../../shared/payout.mjs';
import { PAYOUT_TIMING } from '../../shared/payoutTiming.mjs';
import { pendingFirst, splitPayoutQueue, totalPayout } from '../../shared/payoutQueue.mjs';
import PayoutBot from './PayoutBot';
import Desk, { Empty, Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import styles from './FinancePayouts.module.css';

const FILTERS = [
  { key: 'OPEN', label: 'В работе', match: (row) => row.status === 'PENDING' || row.status === 'SENT' },
  { key: 'PENDING', label: 'Ждут отправки', match: (row) => row.status === 'PENDING' },
  { key: 'SENT', label: 'Ждут подтверждения', match: (row) => row.status === 'SENT' },
  { key: 'ALL', label: 'Все', match: () => true },
];

const TRIALS = { key: 'TRIALS', label: 'Тестовые' };

const request = async () => {
  const res = await apiClient.api.financePayouts();
  if (!Array.isArray(res.data)) throw new Error('Не удалось получить список выплат');
  return res;
};

const FinancePayouts = () => {
  const [filter, setFilter] = useState('OPEN');
  const { data, load, pageError, loading } = useLiveOperations(
    request, 'Не удалось загрузить заявки', () => true
  );
  const { rows, trials, activeTrial } = useMemo(() => splitPayoutQueue(data), [data]);
  const filters = trials.length ? [...FILTERS, TRIALS] : FILTERS;
  const current = filters.find((item) => item.key === filter) || FILTERS[0];
  const visible = useMemo(() => {
    if (current === TRIALS) return trials;
    const filtered = rows.filter(current.match);
    return current.key === 'ALL' ? filtered : filtered.sort(pendingFirst);
  }, [rows, trials, current]);
  const pendingTotal = totalPayout(rows, 'PENDING');
  const pendingCount = rows.filter((row) => row.status === 'PENDING').length;

  return (
    <Desk>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Финансы</span>
          <h1 className={ui.title}>Выплаты креаторам</h1>
          <p className={ui.subtitle}>
            {pageError ? 'Не удалось обновить список заявок.' : loading ? (
              <Skeleton width="min(20rem, 80%)" />
            ) : pendingCount ? (
              `Ждут отправки — ${pendingCount}. К переводу — ${payoutFee(pendingTotal)}.`
            ) : (
              'Нет заявок, которые ждут отправки.'
            )}
          </p>
          <p className={ui.hint}>{PAYOUT_TIMING}</p>
        </div>
        <button type="button" className={ui.btnSecondary} onClick={load} disabled={loading}>
          <Icon name="refresh" size={16} /> Обновить
        </button>
      </header>

      <PayoutBot activeTrial={activeTrial} disabled={loading || Boolean(pageError)} />

      <div className={`${ui.chips} ${styles.filters}`} role="group" aria-label="Фильтр заявок">
        {filters.map((item) => {
          const count = item === TRIALS ? trials.length : rows.filter(item.match).length;
          return (
            <button
              key={item.key}
              type="button"
              className={current === item ? ui.chipActive : ui.chip}
              onClick={() => setFilter(item.key)}
              aria-pressed={current === item}
            >
              {item.label}
              <span className={styles.count}>{pageError ? '—' : loading ? <Skeleton width="1ch" /> : count}</span>
            </button>
          );
        })}
      </div>

      <section className={ui.card}>
        {pageError ? (
          <Retry onRetry={load}>{pageError}</Retry>
        ) : !loading && !visible.length ? (
          <Empty
            title={rows.length ? 'В этой группе нет заявок' : 'Заявок от креаторов пока нет'}
            icon="wallet"
            reset={rows.length ? () => setFilter('ALL') : null}
            label="Все заявки"
          >
            Здесь появятся заявки на выплату. Откройте заявку, чтобы проверить её статус.
          </Empty>
        ) : (
          <OperationRows
            payoutQueue
            rows={visible}
            loading={loading}
            linkFor={(row) => `/app/finance/payouts/${row.publicId}`}
          />
        )}
      </section>
    </Desk>
  );
};

export default FinancePayouts;
