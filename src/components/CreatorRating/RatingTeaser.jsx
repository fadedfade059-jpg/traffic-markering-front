import React from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../AppHome/useRequest';
import { plural } from '../AppHome/homeStats';
import { errorMessage } from '../../shared/auth';
import { formatRubles } from '../../shared/money';
import Skeleton from '../shared/Skeleton/Skeleton';
import { MEDALS, RATING_TOP_SIZE, loadRatingTop } from './ratingApi';
import ui from '../../shared/ui.module.css';
import styles from './CreatorRating.module.css';

/** Плашка на главной: три лучших креатора, клик ведёт на полный рейтинг. */
const RatingTeaser = () => {
  const { data, error, loading } = useRequest(true, loadRatingTop);
  const creators = data?.creators ?? [];
  const total = data?.totalCreators ?? 0;

  return (
    <Link to="/app/rating" className={styles.teaser} aria-busy={loading || undefined}>
      <span className={styles.teaserHead}>
        <span className={styles.teaserTitle}>Рейтинг креаторов</span>
        <span className={styles.teaserMore}>
          {loading ? (
            <Skeleton width="8ch" />
          ) : total > 0 ? (
            `${total} ${plural(total, ['креатор', 'креатора', 'креаторов'])}`
          ) : (
            'Открыть'
          )}
        </span>
      </span>
      {error ? (
        <p className={ui.errorText}>{errorMessage(error, 'Не удалось загрузить рейтинг')}</p>
      ) : !loading && creators.length === 0 ? (
        <p className={styles.teaserEmpty}>
          Пока никто не получил начислений. Первые заработавшие креаторы появятся здесь.
        </p>
      ) : (
        <ol className={styles.podium}>
          {(loading ? Array.from({ length: RATING_TOP_SIZE }, () => null) : creators).map(
            (row, index) => (
              <li key={row?.userId ?? index} className={styles.podiumPlace}>
                <span className={styles.medal} aria-hidden="true">
                  {MEDALS[row?.place ?? index + 1]}
                </span>
                <span className={styles.podiumName}>
                  {row ? row.name : <Skeleton width="10ch" />}
                </span>
                <span className={styles.podiumAmount}>
                  {row ? formatRubles(row.earnedKopecks) : <Skeleton width="7ch" />}
                </span>
              </li>
            )
          )}
        </ol>
      )}
    </Link>
  );
};

export default RatingTeaser;
