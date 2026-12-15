import Icon from '../shared/Icon/Icon';
import React, { useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useRequest } from '../AppHome/useRequest';
import { plural } from '../AppHome/homeStats';
import { errorMessage } from '../../shared/auth';
import { formatRubles } from '../../shared/money';
import { formatShortDate } from '../../shared/dates';
import CreatorSocials from '../shared/CreatorSocials/CreatorSocials';
import Skeleton, { SkeletonTableRows } from '../shared/Skeleton/Skeleton';
import { MEDALS, formatUpdated, initials, loadRatingCreator } from './ratingApi';
import ui from '../../shared/ui.module.css';
import styles from './CreatorRating.module.css';

const SKELETON_COLUMNS = [
  { width: '18ch' },
  { width: '3ch', className: ui.right },
  { width: '7ch', className: ui.right },
  { width: '9ch', className: ui.right },
];

/** Страница креатора в рейтинге: место и сколько он получил по каждому объявлению. */
const RatingCreator = () => {
  const { userId } = useParams();
  const page = useLocation().state?.page;
  const loader = useCallback(() => loadRatingCreator(userId), [userId]);
  const { data, error, loading } = useRequest(true, loader);
  const notFound = error?.response?.status === 404;
  const campaigns = data?.campaigns ?? [];

  return (
    <div className={ui.page}>
      <Link to={Number.isSafeInteger(page) && page > 1 ? '/app/rating?page=' + page : '/app/rating'} className={ui.backLink}>
        <Icon name="arrowLeft" size={16} /> Рейтинг креаторов
      </Link>

      {error || (!loading && !data) ? (
        <div className={ui.empty} role="alert">
          <h1 className={ui.emptyTitle}>{notFound ? 'Креатора нет в рейтинге' : 'Профиль недоступен'}</h1>
          <p className={ui.emptyText}>
            {notFound
              ? 'В рейтинг попадают креаторы, которым уже начислили деньги за просмотры.'
              : errorMessage(error, 'Не удалось загрузить креатора')}
          </p>
        </div>
      ) : (
        <>
          <header className={ui.pageHead}>
            <div className={`${ui.pageHeadMain} ${styles.creatorHead}`}>
              <span className={`${ui.avatar} ${styles.bigAvatar}`} aria-hidden="true">
                {loading ? '' : initials(data.name)}
              </span>
              <div>
                <span className={ui.eyebrow}>
                  {loading ? <Skeleton width="10ch" /> : `${MEDALS[data.place] || ''} ${data.place} место из ${data.totalCreators}`}
                </span>
                <h1 className={ui.title}>{loading ? <Skeleton width="14ch" /> : data.name}</h1>
              </div>
            </div>
          </header>

          <div className={ui.grid3}>
            <div className={ui.stat}>
              <span className={ui.statLabel}>Заработано всего</span>
              <span className={`${ui.statValue} ${ui.success}`}>
                {loading ? <Skeleton width="7ch" /> : formatRubles(data.earnedKopecks)}
              </span>
            </div>
            <div className={ui.stat}>
              <span className={ui.statLabel}>Офферов с начислениями</span>
              <span className={ui.statValue}>
                {loading ? <Skeleton width="2ch" /> : campaigns.length}
              </span>
            </div>
            <div className={ui.stat}>
              <span className={ui.statLabel}>Последнее начисление</span>
              <span className={ui.statValue}>
                {loading ? <Skeleton width="6ch" /> : formatShortDate(data.lastEarningAt) || '—'}
              </span>
            </div>
          </div>

          {!loading && data?.userId != null && (
            <div className={styles.socials}>
              <CreatorSocials userId={data.userId} />
            </div>
          )}

          <div className={ui.sectionHead}>
            <h2 className={ui.sectionTitle}>Начисления по офферам</h2>
          </div>
          {!loading && campaigns.length === 0 ? (
            <div className={ui.empty} role="status">
              <p className={ui.emptyTitle}>Список офферов пуст</p>
              <p className={ui.emptyText}>Детализация начислений пока недоступна.</p>
            </div>
          ) : (
          <section className={ui.card}>
            <div className={ui.tableWrap}>
              <table className={[ui.table, styles.breakdown].join(" ")}>
                <thead>
                  <tr>
                    <th>Оффер</th>
                    <th className={ui.right}>Начислений</th>
                    <th className={ui.right}>Последнее</th>
                    <th className={ui.right}>Получил</th>
                  </tr>
                </thead>
                <tbody aria-busy={loading || undefined}>
                  {loading && <SkeletonTableRows columns={SKELETON_COLUMNS} rows={3} />}
                  {!loading &&
                    campaigns.map((row, index) => (
                      <tr key={row.campaignPublicId || `deleted-${index}`}>
                        <td>
                          {row.campaignPublicId ? (
                            <Link to={`/campaigns/${row.campaignPublicId}`} className={styles.whoName}>
                              {row.campaignTitle}
                            </Link>
                          ) : (
                            <span className={ui.muted}>{row.campaignTitle}</span>
                          )}
                        </td>
                        <td data-label="Начислений" className={ui.right}>
                          {row.accruals}{' '}
                          <span className={ui.muted}>
                            {plural(row.accruals, ['раз', 'раза', 'раз'])}
                          </span>
                        </td>
                        <td data-label="Последнее" className={ui.right}>{formatShortDate(row.lastEarningAt) || '—'}</td>
                        <td data-label="Получил" className={`${ui.right} ${ui.money} ${ui.success}`}>
                          {formatRubles(row.earnedKopecks)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
          )}
          {!loading && data?.updatedAt && (
            <p className={ui.hint}>Данные обновлены {formatUpdated(data.updatedAt)}, пересчёт раз в час.</p>
          )}
        </>
      )}
    </div>
  );
};

export default RatingCreator;
