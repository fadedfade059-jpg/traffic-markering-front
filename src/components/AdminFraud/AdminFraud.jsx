import Icon from '../shared/Icon/Icon';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { useSession } from '../../shared/session';
import EarningReview, { EarningReviewButton } from './EarningReview.jsx';
import { canReviewEarning } from './earningReviewAccess.mjs';
import { canRestoreEarning, matchesWork, reviewTarget } from './earningReview.mjs';
import { FraudBadge, FraudFlags, TrustBadge } from '../shared/FraudBadge/FraudBadge';
import { errorMessage } from '../../shared/auth';
import AdminListSkeleton from './AdminListSkeleton';
import { formatRubles, formatViews } from '../../shared/money';
import { APPLICATION_STATUS_LABELS, PLATFORM_LABELS, formatDate } from '../../shared/dictionaries';
import { revisionLabel } from '../../shared/workRevision.mjs';
import Desk, { Empty, Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import styles from './AdminFraud.module.css';

const FRAUD_URL = '/api/admin/fraud';

const FILTERS = [
  { value: 'attention', label: 'Требуют внимания' },
  { value: 'FRAUD', label: 'Накрутка' },
  { value: 'SUSPICIOUS', label: 'На проверке' },
  { value: 'VERIFIED', label: 'Проверенные' },
  { value: 'CLEAN', label: 'Чистые' },
  { value: 'legacy', label: 'Сверка начислений' },
  { value: 'all', label: 'Все' },
];

const DECISIONS = {
  VERIFIED: { label: 'Честно', confirm: 'Подтвердить, что просмотры честные? Остальные условия оплаты сохранятся.' },
  FRAUD: {
    label: 'Накрутка',
    confirm: 'Подтвердить накрутку? Незачисленная часть начисления будет отменена, креатор получит страйк.',
  },
  AUTO: { label: 'Вернуть автоматике', confirm: 'Снять ручное решение и вернуть работу скорингу?' },
};

const metricsLine = (snapshot) => {
  if (!snapshot) return null;
  const parts = [];
  if (snapshot.likes != null) parts.push(`лайков ${formatViews(snapshot.likes)}`);
  if (snapshot.comments != null) parts.push(`комментариев ${formatViews(snapshot.comments)}`);
  if (snapshot.shares != null) parts.push(`репостов ${formatViews(snapshot.shares)}`);
  if (snapshot.reach != null) parts.push(`охват ${formatViews(snapshot.reach)}`);
  if (snapshot.engagedViews != null) parts.push(`досмотров ${formatViews(snapshot.engagedViews)}`);
  if (snapshot.avgViewPercentage != null)
    parts.push(`досмотр ${Number(snapshot.avgViewPercentage).toFixed(1)} %`);
  if (snapshot.avgWatchSeconds != null)
    parts.push(`смотрят ${Number(snapshot.avgWatchSeconds).toFixed(1)} с`);
  return parts.length ? parts.join(' · ') : null;
};

const AdminFraud = () => {
  const { user } = useSession();
  const [params] = useSearchParams();
  const [search, setSearch] = useState(() => reviewTarget(params).search);
  const [reviewQuote, setReviewQuote] = useState(null);
  const [filter, setFilter] = useState(() => reviewTarget(params).filter);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [rechecking, setRechecking] = useState(false);

  const requestId = useRef(0);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    try {
      const res = await apiClient.instance.get(`${FRAUD_URL}/applications`, { params: { filter } });
      if (current !== requestId.current) return;
      setItems(Array.isArray(res.data) ? res.data : []);
      setPageError('');
    } catch (err) {
      if (current === requestId.current) setPageError(errorMessage(err, 'Не удалось загрузить очередь антифрода'));
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const review = async (item, decision) => {
    const { label, confirm } = DECISIONS[decision];
    if (!window.confirm(confirm)) return;
    const comment = window.prompt('Комментарий к решению (необязательно)', '') ?? '';
    setBusyId(item.application.id);
    try {
      await apiClient.instance.patch(`${FRAUD_URL}/applications/${item.application.id}/review`, {
        decision,
        comment: comment.trim() || undefined,
      });
      toast.success(`${item.application.publicId}: ${label.toLowerCase()}`);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось сохранить решение'));
    } finally {
      setBusyId(null);
    }
  };

  const recheck = async (item) => {
    setBusyId(item.application.id);
    try {
      await apiClient.instance.post(`${FRAUD_URL}/applications/${item.application.id}/recheck`);
      toast.success(`${item.application.publicId}: перепроверен`);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось перепроверить'));
    } finally {
      setBusyId(null);
    }
  };

  const reviewEarning = async (application, expected, restore) => {
    if (busyId !== null || rechecking) return;
    const { id, campaignId } = application;
    const url = `${FRAUD_URL}/applications/${id}/earnings`;
    const config = { params: { campaignId } };
    setBusyId(id);
    try {
      if (!expected && !restore) {
        const { data } = await apiClient.instance.get(url, config);
        if (!matchesWork(application, data)) throw new Error('Получен расчёт другой заявки. Обновите список.');
        setReviewQuote({ application, quote: data });
        return;
      }
      if (restore && !canRestoreEarning(user, application, reviewQuote?.quote)) {
        throw new Error('Проверьте доступ к восстановлению суммы и обновите расчёт.');
      }
      const { data } = restore
        ? await apiClient.instance.post(`${url}/restore`, restore, config)
        : await apiClient.instance.post(url, expected, config);
      if (restore && !restore.confirmation) return data;
      setReviewQuote(null);
      toast.success(data.creditNowKopecks
        ? `В кошелёк зачислено ${formatRubles(data.creditNowKopecks)}`
        : 'Начисление обновлено. Для зачисления нужны 120 часов с одобрения ролика, проверка и выполнение условий оффера.');
      await load();
    } catch (err) {
      if (restore && !restore.confirmation && err?.response?.status === 400) throw err;
      setReviewQuote(null);
      toast.error(errorMessage(err, 'Проверьте начисление и повторите расчёт'));
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const query = search.trim().toLowerCase();
  const results = !query ? items : items.filter(({ application: work, creatorEmail }) =>
    [work.publicId, work.creatorName, creatorEmail, work.campaignTitle].some((value) => value?.toLowerCase().includes(query)));

  const recheckAll = async () => {
    setRechecking(true);
    try {
      const res = await apiClient.instance.post(`${FRAUD_URL}/recheck`);
      toast.success(`Перепроверено роликов: ${res.data?.checked ?? 0}`);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось перепроверить'));
    } finally {
      setRechecking(false);
    }
  };

  return (
    <Desk>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Антифрод</span>
          <h1 className={ui.title}>Подозрительные ролики</h1>
          <p className={ui.subtitle}>
            Оценка обновляется после каждого замера. На проверке выплата приостановлена,
            при подтверждённой накрутке отменяется незачисленная часть. Решение администратора сохраняется.{' '}
            <Link to="/app/admin/fraud/creators" className={ui.linkAccent}>
              Репутация креаторов <Icon name="arrowRight" size={16} />
            </Link>
          </p>
        </div>
        <div className={ui.pageHeadActions}>
          <button
            type="button"
            className={ui.btnSecondary}
            onClick={recheckAll}
            disabled={rechecking || busyId !== null}
          >
            {rechecking ? 'Проверяем…' : 'Перепроверить все'}
          </button>
        </div>
      </header>

      <div className={`${ui.chips} ${styles.filters}`} role="group" aria-label="Фильтр по вердикту">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={filter === option.value ? ui.chipActive : ui.chip}
            disabled={busyId !== null || rechecking}
            onClick={() => setFilter(option.value)}
            aria-pressed={filter === option.value}
          >
            {option.label}
          </button>
        ))}
      </div>

      {filter === 'legacy' && (
        <p className={styles.review} role="note">
          Здесь собраны старые работы для сверки. Нулевая сумма сама по себе не доказывает потерю начисления.
          Сверьте номер ролика и итог при одобрении. Для восстановления нужен супер-администратор.
        </p>
      )}
      {reviewQuote && canReviewEarning(user, reviewQuote.application) && (
        <EarningReview {...reviewQuote} busy={busyId !== null}
          onCancel={() => setReviewQuote(null)}
          onRestore={canRestoreEarning(user, reviewQuote.application, reviewQuote.quote)
            ? (request) => reviewEarning(reviewQuote.application, null, request)
            : null}
          onConfirm={() => reviewEarning(reviewQuote.application, reviewQuote.quote)} />
      )}
      <section className={ui.card}>
        <input type="search" className={ui.input} value={search}
          aria-label="Поиск по номеру ролика, креатору, почте или офферу"
          placeholder="Номер ролика, креатор, почта или оффер"
          onChange={(event) => setSearch(event.target.value)} />
        {pageError ? (
          <Retry onRetry={load}>{pageError}</Retry>
        ) : loading ? (
          <AdminListSkeleton />
        ) : results.length === 0 ? (
          <Empty
            title={query ? 'Совпадений в этой группе нет' : 'Роликов в этой группе нет'}
            icon="shield"
            reset={filter !== 'all' ? () => setFilter('all') : null}
            label="Все ролики"
          >
            Здесь появятся работы с выбранным статусом проверки.
          </Empty>
        ) : (
          <ul className={styles.list}>
            {results.map((item) => {
              const application = item.application;
              const metrics = metricsLine(item.latestSnapshot);
              return (
                <li key={application.id} className={styles.item}>
                  <div className={styles.itemHead}>
                    <div className={styles.who}>
                      <span className={styles.name}>{application.creatorName}</span>
                      <span className={styles.email}>{item.creatorEmail}</span>
                      <TrustBadge level={application.creatorTrustLevel} />
                    </div>
                    <div className={styles.badges}>
                      <FraudBadge status={application.fraudStatus} score={application.fraudScore} showClean />
                      <span className={ui.chipOutline}>
                        {revisionLabel(application) || APPLICATION_STATUS_LABELS[application.status] || application.status}
                      </span>
                    </div>
                  </div>

                  <p className={styles.meta}>
                    <strong>{application.publicId}</strong> · {application.campaignTitle}
                    {' · '}
                    {PLATFORM_LABELS[application.platform] || application.platform}
                    {' · работа от '}
                    {formatDate(application.createdAt)}
                    {application.videoPublishedAt
                      ? ` · ролик опубликован ${formatDate(application.videoPublishedAt)}`
                      : ''}
                    {item.creatorFollowers != null
                      ? ` · подписчиков ${formatViews(item.creatorFollowers)}`
                      : ''}
                  </p>

                  <a className={styles.videoLink} href={application.videoUrl} target="_blank" rel="noreferrer">
                    {application.videoUrl}
                  </a>

                  <p className={styles.numbers}>
                    <span>
                      Просмотров: <b>{formatViews(application.views ?? 0)}</b>
                    </span>
                    <span>
                      Начислено: <b>{formatRubles(application.accruedKopecks ?? 0)}</b>
                    </span>
                    <span>
                      Зачислено: <b>{formatRubles(application.creditedKopecks ?? 0)}</b>
                    </span>
                    {item.uncreditedKopecks > 0 && (
                      <span className={styles.frozen}>
                        Ждёт: {formatRubles(item.uncreditedKopecks)}
                      </span>
                    )}
                  </p>
                  {metrics && <p className={styles.metrics}>{metrics}</p>}

                  <FraudFlags flags={application.fraudFlags} />

                  {application.moderatedByName && (
                    <p className={styles.review}>
                      Ролик проверил {application.moderatedByName}
                      {application.moderatedAt ? `, ${formatDate(application.moderatedAt)}` : ''}
                    </p>
                  )}

                  {item.fraudReviewedAt && (
                    <p className={styles.review}>
                      Решение {item.fraudReviewedBy ? `${item.fraudReviewedBy}, ` : ''}
                      {formatDate(item.fraudReviewedAt)}
                      {item.fraudReviewComment ? `: ${item.fraudReviewComment}` : ''}
                    </p>
                  )}

                  {filter === 'legacy' && !canReviewEarning(user, application) && (
                    <p className={styles.note}>
                      Перерасчёт недоступен. Проверьте статус работы, снижение, ограничения и автора заявки.
                    </p>
                  )}
                  <div className={styles.actions}>
                    <EarningReviewButton user={user} application={application}
                      onClick={() => reviewEarning(application)} disabled={busyId !== null || rechecking} />
                    {application.fraudStatus !== 'VERIFIED' && (
                      <button
                        type="button"
                        className={`${ui.btnPrimary} ${ui.btnSmall}`}
                        onClick={() => review(item, 'VERIFIED')}
                        disabled={busyId !== null || rechecking}
                      >
                        {DECISIONS.VERIFIED.label}
                      </button>
                    )}
                    {!(application.fraudStatus === 'FRAUD' && item.fraudReviewedAt) && (
                      <button
                        type="button"
                        className={`${ui.btnDanger} ${ui.btnSmall}`}
                        onClick={() => review(item, 'FRAUD')}
                        disabled={busyId !== null || rechecking}
                      >
                        {DECISIONS.FRAUD.label}
                      </button>
                    )}
                    {item.fraudReviewedAt && (
                      <button
                        type="button"
                        className={`${ui.btnGhost} ${ui.btnSmall}`}
                        onClick={() => review(item, 'AUTO')}
                        disabled={busyId !== null || rechecking}
                      >
                        {DECISIONS.AUTO.label}
                      </button>
                    )}
                    <button
                      type="button"
                      className={`${ui.btnGhost} ${ui.btnSmall}`}
                      onClick={() => recheck(item)}
                      disabled={busyId !== null || rechecking}
                    >
                      Перепроверить
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Desk>
  );
};

export default AdminFraud;
