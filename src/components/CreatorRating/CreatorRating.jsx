import Icon from '../shared/Icon/Icon';
import React, { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useRequest } from '../AppHome/useRequest';
import { plural } from '../AppHome/homeStats';
import { errorMessage } from '../../shared/auth';
import { formatRubles } from '../../shared/money';
import Skeleton, { SkeletonTableRows } from '../shared/Skeleton/Skeleton';
import { MEDALS, RATING_PAGE_SIZE, formatUpdated, initials, loadRatingPage } from './ratingApi';
import ui from '../../shared/ui.module.css';
import styles from './CreatorRating.module.css';

const SKELETON_COLUMNS = [
  { width: '3ch' },
  { width: '16ch' },
  { width: '3ch', className: ui.right },
  { width: '9ch', className: ui.right },
];

// В адресе страница с единицы (?page=2), в API — с нуля
const pageFromSearch = (searchParams) => {
  const value = Number.parseInt(searchParams.get('page') || '1', 10);
  return Number.isFinite(value) && value > 0 ? value : 1;
};

const CreatorRating = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = pageFromSearch(searchParams);
  const [attempt, setAttempt] = useState(0);
  const loader = useCallback(() => loadRatingPage(page - 1), [page, attempt]);
  const { data, error, loading } = useRequest(true, loader);

  const rows = data?.items ?? [];
  const total = data?.totalItems ?? 0;
  const totalPages = data?.totalPages ?? 0;

  const goTo = (next) => {
    setSearchParams(next > 1 ? { page: String(next) } : {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className={ui.page}>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Просмотры и начисления</span>
          <h1 className={ui.title}>Рейтинг креаторов</h1>
          <p className={ui.subtitle}>
            Откройте имя автора, чтобы увидеть начисления по каждому офферу.
          </p>
        </div>
      </header>

      {error ? (
        <div className={ui.empty} role="alert">
          <h2 className={ui.emptyTitle}>Рейтинг недоступен</h2>
          <p className={ui.emptyText}>{errorMessage(error, 'Не удалось загрузить список авторов.')}</p>
          <button type="button" className={ui.btnSecondary} onClick={() => setAttempt((n) => n + 1)}>
            Повторить
          </button>
        </div>
      ) : !loading && rows.length === 0 ? (
        <section className={ui.empty} role="status">
          <h2 className={ui.emptyTitle}>{page > 1 ? 'Страница пуста' : 'Пока нет начислений'}</h2>
          <p className={ui.emptyText}>
            {page > 1 ? 'Посмотрите первые места в рейтинге.' : 'Авторы появятся здесь после первых начислений за просмотры.'}
          </p>
          {page > 1 ? (
            <button type="button" className={ui.btnSecondary} onClick={() => goTo(1)}>В начало рейтинга</button>
          ) : (
            <Link to="/app/board" className={ui.btnPrimary}>Посмотреть офферы</Link>
          )}
        </section>
      ) : (
        <section className={ui.card}>
          <div className={ui.tableWrap}>
            <table className={[ui.table, styles.ranking].join(" ")}>
              <thead>
                <tr>
                  <th className={styles.placeCol}>Место</th>
                  <th>Креатор</th>
                  <th className={ui.right}>Офферов</th>
                  <th className={ui.right}>Заработано</th>
                </tr>
              </thead>
              <tbody aria-busy={loading || undefined}>
                {loading && <SkeletonTableRows columns={SKELETON_COLUMNS} rows={6} />}
                {!loading &&
                  rows.map((row) => (
                    <tr key={row.userId}>
                      <td className={styles.placeCol}>
                        <span className={styles.place}>{MEDALS[row.place] || row.place}</span>
                      </td>
                      <td>
                        <Link state={{ page }} to={`/app/rating/${row.userId}`} className={styles.who}>
                          <span className={ui.avatar} aria-hidden="true">
                            {initials(row.name)}
                          </span>
                          <span className={styles.whoName}>{row.name}</span>
                        </Link>
                      </td>
                      <td data-label="Офферов" className={ui.right}>{row.campaignsCount}</td>
                      <td data-label="Заработано" className={`${ui.right} ${ui.money} ${ui.success}`}>
                        {formatRubles(row.earnedKopecks)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className={styles.pager}>
        <span className={ui.muted}>
          {loading ? (
            <Skeleton width="16rem" />
          ) : total > 0 ? (
            `${total} ${plural(total, ['креатор', 'креатора', 'креаторов'])}` + (data.updatedAt ? ' · обновлено ' + formatUpdated(data.updatedAt) : '')
          ) : null}
        </span>
        {totalPages > 1 && (
          <nav className={styles.pagerButtons} aria-label="Страницы рейтинга">
            <button
              type="button"
              className={ui.btnSecondary}
              disabled={loading || page <= 1}
              onClick={() => goTo(page - 1)}
            >
              <Icon name="arrowLeft" size={16} /> Назад
            </button>
            <span className={styles.pagerLabel}>
              {page} из {totalPages}
            </span>
            <button
              type="button"
              className={ui.btnSecondary}
              disabled={loading || page >= totalPages}
              onClick={() => goTo(page + 1)}
            >
              Дальше <Icon name="arrowRight" size={16} />
            </button>
          </nav>
        )}
      </div>
      <p className={ui.hint}>
        Рейтинг пересчитывается раз в час. На странице по {RATING_PAGE_SIZE} креаторов.
      </p>
    </div>
  );
};

export default CreatorRating;
