import React, { useCallback, useEffect, useMemo, useState } from 'react';
import apiClient from '../../apiClient';
import OperationRows from '../shared/OperationRows/OperationRows';
import Skeleton from '../shared/Skeleton/Skeleton';
import { errorMessage } from '../../shared/auth';
import { OPERATION_STATUS_LABELS, WALLET_TRANSACTION_LABELS } from '../../shared/dictionaries';
import { financeOperationLink } from '../../shared/routes';
import Desk, { Empty, Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import styles from './FinanceOperations.module.css';

const TYPES = Object.keys(WALLET_TRANSACTION_LABELS);
const STATUSES = Object.keys(OPERATION_STATUS_LABELS);

const matches = (row, query) =>
  [row.ownerName, row.subtitle, row.source?.label, row.destination?.label]
    .filter(Boolean)
    .some((value) => value.toLowerCase().includes(query));

const FinanceOperations = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiClient.api.financeOperations();
      setRows(Array.isArray(res.data) ? res.data : []);
      setPageError('');
    } catch (err) {
      setPageError(errorMessage(err, 'Не удалось загрузить операции'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const normalizedQuery = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      rows
        .filter((row) => !type || row.type === type)
        .filter((row) => !status || row.status === status)
        .filter((row) => !normalizedQuery || matches(row, normalizedQuery)),
    [rows, type, status, normalizedQuery]
  );

  return (
    <Desk>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Финансы</span>
          <h1 className={ui.title}>Все операции</h1>
          <p className={ui.subtitle}>
            Найдите перевод по имени, кампании или адресу. Откройте операцию, чтобы сверить сумму и статус.
          </p>
        </div>
      </header>

      <div className={styles.filters}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={`${ui.input} ${styles.search}`}
          placeholder="Имя, кампания, адрес"
          aria-label="Поиск по имени, кампании или адресу"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className={`${ui.input} ${styles.select}`}
          aria-label="Тип операции"
        >
          <option value="">Все типы</option>
          {TYPES.map((item) => (
            <option key={item} value={item}>
              {WALLET_TRANSACTION_LABELS[item]}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={`${ui.input} ${styles.select}`}
          aria-label="Статус операции"
        >
          <option value="">Все статусы</option>
          {STATUSES.map((item) => (
            <option key={item} value={item}>
              {OPERATION_STATUS_LABELS[item]}
            </option>
          ))}
        </select>
        <span role="status" className={styles.count}>
          {pageError ? '—' : loading ? <Skeleton width="6ch" /> : `${visible.length} из ${rows.length}`}
        </span>
      </div>

      <section className={ui.card}>
        {pageError ? (
          <Retry onRetry={load}>{pageError}</Retry>
        ) : !loading && !visible.length ? (
          <Empty
            title={rows.length ? 'Операции не найдены' : 'Операций пока нет'}
            icon={rows.length ? 'search' : 'wallet'}
            reset={type || status || query ? () => { setType(''); setStatus(''); setQuery(''); } : null}
          >
            {rows.length ? 'Измените запрос, тип операции или статус.' : 'Здесь появится движение средств по кошелькам.'}
          </Empty>
        ) : (
          <OperationRows
            rows={visible}
            loading={loading}
            linkFor={financeOperationLink}
          />
        )}
      </section>
    </Desk>
  );
};

export default FinanceOperations;
