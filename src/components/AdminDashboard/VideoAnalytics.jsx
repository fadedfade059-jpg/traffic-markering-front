import React, { useEffect, useState } from 'react';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { CAMPAIGN_STATUS_LABELS, PLATFORM_LABELS, formatDate } from '../../shared/dictionaries';
import { formatPercent, formatRubles, formatViews } from '../../shared/money';
import Icon from '../shared/Icon/Icon';
import Skeleton from '../shared/Skeleton/Skeleton';
import SocialIcon from '../shared/SocialIcon/SocialIcon';
import DailyDigest from './DailyDigest';
import { Empty, Retry, metrics } from './Desk';
import TimeChart from './TimeChart';
import { downloadVideoReport } from './videoExport';
import ui from '../../shared/ui.module.css';
import styles from './VideoAnalytics.module.css';

const PAGE_SIZE = 10;
const SORTS = {
  submitted: 'По числу видео',
  views: 'По просмотрам',
  approvedViews: 'По просмотрам одобренных',
  pending: 'По числу на проверке',
  reduced: 'По числу снижений',
  rejected: 'По числу отказов',
  accruedKopecks: 'По начислениям',
};

const Stat = ({ label, value, children }) => (
  <div className={ui.stat}>
    <span className={ui.statLabel}>{label}</span>
    <span className={ui.statValue}>{formatViews(value)}</span>
    <span className={ui.statNote}>{children}</span>
  </div>
);

function Summary({ data }) {
  const { total } = data;
  const reviewed = total.approved + total.rejected;
  return (
    <div className={metrics}>
      <Stat label="Привязано аккаунтов" value={data.activeAccounts}>
        Владельцев · {formatViews(data.activeOwners)}
      </Stat>
      <Stat label="Прислано видео" value={total.submitted}>
        Креаторов · {formatViews(total.creators)}
      </Stat>
      <Stat label="Одобрено видео" value={total.approved}>
        {reviewed ? `${formatPercent(total.approved * 100 / reviewed)} от проверенных` : 'Пока нет решений'}
      </Stat>
      <Stat label="Просмотры всех видео" value={total.views}>
        У одобренных · {formatViews(total.approvedViews)}
      </Stat>
    </div>
  );
}

function Platforms({ platforms, showNew }) {
  return (
    <section>
      <h2 className={ui.sectionTitle}>По площадкам</h2>
      <p className={ui.subtitle}>
        Учтены активные привязки на сегодня.{showNew && ' Новые — привязки, созданные за выбранный период.'}
        {' '}У одного владельца может быть несколько аккаунтов.
      </p>
      <div className={styles.platforms}>
        {platforms.map(({ platform, activeAccounts, activeOwners, newAccounts, metrics: values }) => (
          <article key={platform} className={ui.card}>
            <h3 className={styles.platformTitle}>
              <SocialIcon name={platform} />
              {PLATFORM_LABELS[platform] || platform}
            </h3>
            <div className={styles.platformCount}>
              <span>Привязано</span><strong>{formatViews(activeAccounts)}</strong>
              {showNew && <span className={ui.statUp}>Новые · {formatViews(newAccounts)}</span>}
            </div>
            <dl className={styles.pairs}>
              <dt>Владельцы</dt><dd>{formatViews(activeOwners)}</dd>
              <dt>Прислано видео</dt><dd>{formatViews(values.submitted)}</dd>
              <dt>Одобрено</dt><dd>{formatViews(values.approved)}</dd>
              <dt>Просмотры</dt><dd>{formatViews(values.views)}</dd>
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}

function Campaigns({ campaigns, activeCampaigns }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('submitted');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const search = query.trim().toLowerCase();
  const filtered = campaigns
    .filter((row) => (!status || row.status === status) && (row.title || '').toLowerCase().includes(search))
    .sort((a, b) => b.metrics[sort] - a.metrics[sort] || (a.title || '').localeCompare(b.title || '', 'ru'));

  const update = (set) => (event) => {
    set(event.target.value);
    setLimit(PAGE_SIZE);
  };

  return (
    <section className={ui.card}>
      <div className={ui.sectionHead}>
        <h2 className={ui.sectionTitle}>По офферам</h2>
        <span className={ui.muted} role="status">
          Найдено {formatViews(filtered.length)} из {formatViews(campaigns.length)} · Активно {formatViews(activeCampaigns)}
        </span>
      </div>
      {!campaigns.length ? (
        <Empty title="Пока нет офферов" icon="briefcase">После публикации здесь появится статистика по каждому офферу.</Empty>
      ) : (
        <>
          <div className={styles.controls}>
            <input type="search" className={ui.input} aria-label="Поиск по названию оффера"
              placeholder="Название оффера" value={query} onChange={update(setQuery)} />
            <select className={ui.input} aria-label="Статус оффера" value={status} onChange={update(setStatus)}>
              <option value="">Все статусы</option>
              {Array.from(new Set(campaigns.map((row) => row.status))).map((key) => (
                <option key={key} value={key}>{CAMPAIGN_STATUS_LABELS[key] || key}</option>
              ))}
            </select>
            <select className={ui.input} aria-label="Сортировка офферов" value={sort} onChange={update(setSort)}>
              {Object.entries(SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          {filtered.length === 0 ? (
            <Empty title="Офферы не найдены" reset={() => { setQuery(''); setStatus(''); }}>
              Измените название или статус.
            </Empty>
          ) : (
            <div className={ui.tableWrap}>
              <table className={`${ui.table} ${styles.campaigns}`} aria-label="Видео по офферам">
                <thead>
                  <tr>
                    <th>Оффер</th><th>Прислано видео</th><th>На проверке</th><th>Одобрено</th>
                    <th>Отклонено</th><th>Просмотры</th><th>Начислено</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, limit).map(({ campaignId, title, status: state, metrics: values }) => (
                    <tr key={campaignId}>
                      <td><strong>{title || 'Без названия'}</strong><span>{CAMPAIGN_STATUS_LABELS[state] || state}</span></td>
                      <td data-label="Прислано видео">
                        {formatViews(values.submitted)}<span>Креаторов · {formatViews(values.creators)}</span>
                      </td>
                      <td data-label="На проверке">{formatViews(values.pending)}</td>
                      <td data-label="Одобрено">
                        {formatViews(values.approved)}<span>Со снижением · {formatViews(values.reduced)}</span>
                      </td>
                      <td data-label="Отклонено">{formatViews(values.rejected)}</td>
                      <td data-label="Просмотры">
                        {formatViews(values.views)}<span>У одобренных · {formatViews(values.approvedViews)}</span>
                      </td>
                      <td data-label="Начислено">{formatRubles(values.accruedKopecks)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length > limit && (
                <button className={ui.btnSecondary} type="button" onClick={() => setLimit(limit + PAGE_SIZE)}>
                  Показать ещё {Math.min(PAGE_SIZE, filtered.length - limit)}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

const chartRows = [
  { label: 'прислано', format: (row) => formatViews(row.submitted) },
  { label: 'одобрено', format: (row) => formatViews(row.approved) },
  { label: 'просмотры', format: (row) => formatViews(row.views) },
];

function Submissions({ data }) {
  const { total, points, step } = data;
  return (
    <section className={ui.card}>
      <h2 className={ui.sectionTitle}>Динамика подач</h2>
      <p className={styles.breakdown}>
        <span>На проверке · {formatViews(total.pending)}</span>
        <span>Одобрено · {formatViews(total.approved)}</span>
        <span>Из них со снижением · {formatViews(total.reduced)}</span>
        <span>Отклонено · {formatViews(total.rejected)}</span>
        <span>Начислено · {formatRubles(total.accruedKopecks)}</span>
      </p>
      {total.submitted && points.length ? (
        <TimeChart
          points={points.map(({ from, to, metrics: values }) => ({ start: from, end: to, ...values }))}
          step={step} valueKey="submitted" integer formatTick={formatViews}
          rows={chartRows} label="Присланные видео по дате подачи"
        />
      ) : (
        <p className={ui.message}>За этот период видео не присылали.</p>
      )}
    </section>
  );
}

export default function VideoAnalytics({ days, step, tz }) {
  const [attempt, setAttempt] = useState(0);
  const [report, setReport] = useState(null);
  const key = JSON.stringify({ days: days ?? undefined, tz, step });
  // Во время загрузки другого периода не показываем и не выгружаем старые данные.
  const current = report?.key === key && report.attempt === attempt ? report : null;
  const data = current?.data;

  useEffect(() => {
    let cancelled = false;
    apiClient.api.videoAnalytics(JSON.parse(key))
      .then(({ data: result }) => {
        if (!cancelled) setReport({ key, attempt, data: result });
      })
      .catch((error) => {
        if (!cancelled) setReport({ key, attempt, error });
      });
    return () => { cancelled = true; };
  }, [key, attempt]);

  return (
    <div className={styles.report}>
      <div className={ui.sectionHead}>
        <div>
          <h2 className={ui.sectionTitle}>Видео и аккаунты</h2>
          {data && (
            <p className={ui.subtitle}>
              {data.from ? `${formatDate(data.from)} — ${formatDate(data.to)}` : `Всё время по ${formatDate(data.to)}`}
              {' · '}{data.timeZone}
            </p>
          )}
        </div>
        <div className={ui.pageHeadActions}>
          <DailyDigest />
          <button type="button" className={ui.btnSecondary} disabled={!data} onClick={() => downloadVideoReport(data)}>
            <Icon name="download" size={16} /> Скачать JSON
          </button>
        </div>
      </div>
      {current?.error ? (
        <Retry onRetry={() => setAttempt((n) => n + 1)}>
          {errorMessage(current.error, 'Не удалось загрузить статистику видео')}
        </Retry>
      ) : !data ? (
        <div aria-busy="true"><Skeleton block height={150} radius={12} /></div>
      ) : (
        <>
          <p className={styles.explanation}>
            Учитываем видео по дате подачи. Статусы, просмотры и начисления показаны на момент отчёта.
            В JSON входят итоги по всем офферам за выбранный период без данных об отдельных авторах.
          </p>
          <Summary data={data} />
          <Platforms platforms={data.platforms} showNew={days !== null} />
          <Campaigns campaigns={data.campaigns} activeCampaigns={data.activeCampaigns} />
          <Submissions data={data} />
        </>
      )}
    </div>
  );
}
