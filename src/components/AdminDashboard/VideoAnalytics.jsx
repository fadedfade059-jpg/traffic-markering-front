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
import { sortVideoCampaigns, videoInsights } from './videoInsights.mjs';
import ui from '../../shared/ui.module.css';
import styles from './VideoAnalytics.module.css';

const PAGE_SIZE = 10;
const SORTS = {
  submitted: 'По числу видео',
  views: 'По просмотрам',
  approvedViews: 'По просмотрам одобренных',
  viewsPerApproved: 'Больше просмотров на ролик',
  centsPerThousand: 'Дешевле за 1 000 просмотров',
  approvalRate: 'Выше доля одобрений',
  pending: 'По числу на проверке',
  reduced: 'По числу снижений',
  rejected: 'По числу отказов',
  accruedKopecks: 'По начислениям',
};

const share = (value) => {
  if (value == null) return '—';
  if (value < 100 && value > 99.99) return '> 99,99%';
  return value > 0 && value < 0.01 ? '< 0,01%' : formatPercent(value);
};
const price = (cents) => cents > 0 && cents < 1 ? `< ${formatRubles(1)}` : formatRubles(cents);
const meanViews = (mean) => {
  if (mean == null) return '—';
  return mean > 0 && mean < 0.1 ? '< 0,1' : formatViews(Math.round(mean * 10) / 10);
};

const Stat = ({ label, value, children }) => (
  <div className={ui.stat}>
    <span className={ui.statLabel}>{label}</span>
    <span className={ui.statValue}>{value}</span>
    <span className={ui.statNote}>{children}</span>
  </div>
);

function Summary({ data, total, insights }) {
  return (
    <div className={metrics}>
      <Stat label="Привязано аккаунтов" value={formatViews(data.activeAccounts)}>
        Владельцев · {formatViews(data.activeOwners)}
      </Stat>
      <Stat label="Прислано видео" value={formatViews(total.submitted)}>
        Креаторов · {formatViews(total.creators)}
      </Stat>
      <Stat label="Просмотры всех видео" value={formatViews(total.views)}>
        У одобренных · {formatViews(total.approvedViews)}
      </Stat>
      <Stat label="Начислено креаторам" value={formatRubles(total.accruedKopecks)}>
        За 1 000 просмотров · {price(insights.centsPerThousand)}
      </Stat>
    </div>
  );
}

function Moderation({ total, insights }) {
  const decisions = [
    { key: 'approved', label: 'Одобрено', fraction: insights.approvedShare, rate: insights.approvalRate },
    { key: 'rejected', label: 'Отклонено', fraction: insights.rejectedShare, rate: insights.rejectionRate },
    { key: 'pending', label: 'На проверке', fraction: insights.pendingShare },
  ];
  return (
    <section className={ui.card}>
      <div className={ui.sectionHead}>
        <h2 className={ui.sectionTitle}>Модерация видео</h2>
        <span className={ui.muted}>
          Проверено <strong>{formatViews(insights.reviewed)}</strong> из {formatViews(total.submitted)}
          {' · '}{share(insights.reviewedShare)}
        </span>
      </div>
      {insights.completeBreakdown && (
        <div className={styles.bar} aria-hidden="true">
          {decisions.map(({ key, fraction }) => (
            <span key={key} className={styles[key]} style={{ width: `${fraction}%` }} />
          ))}
        </div>
      )}
      <dl className={styles.decisions}>
        {decisions.map(({ key, label, fraction, rate }) => (
          <div key={key}>
            <dt><span className={styles[key]} aria-hidden="true" />{label}</dt>
            <dd>
              <strong>{formatViews(total[key])}</strong>
              <span>{share(fraction)} от всех</span>
              {key !== 'pending' && <span>{share(rate)} от проверенных</span>}
            </dd>
          </div>
        ))}
      </dl>
      <p className={styles.reduced}>
        Со снижением выплаты одобрено <strong>{formatViews(total.reduced)}</strong>
        {' · '}{share(insights.reducedShare)} от одобренных
      </p>
    </section>
  );
}

function Platform({ row, showNew }) {
  const { platform, activeAccounts, activeOwners, newAccounts } = row;
  const values = row.metrics ?? {};
  const insights = videoInsights(values);
  return (
    <article className={ui.card}>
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
        <dt>Одобрено из проверенных</dt><dd>{formatViews(values.approved)} из {formatViews(insights.reviewed)}</dd>
        <dt>Доля одобрений</dt><dd>{share(insights.approvalRate)}</dd>
        <dt>Все просмотры</dt><dd>{formatViews(values.views)}</dd>
        <dt>У одобренных</dt><dd>{formatViews(values.approvedViews)}</dd>
        <dt>На ролик</dt><dd>{meanViews(insights.viewsPerApproved)}</dd>
        <dt>Начислено</dt><dd>{formatRubles(values.accruedKopecks)}</dd>
        <dt>За 1 000 просмотров</dt><dd>{price(insights.centsPerThousand)}</dd>
      </dl>
    </article>
  );
}

function Platforms({ platforms, showNew }) {
  return (
    <section>
      <h2 className={ui.sectionTitle}>По площадкам</h2>
      <p className={ui.subtitle}>
        Учтены активные привязки на сегодня.{showNew && ' Новые — привязки, созданные за выбранный период.'}
        {' '}У одного владельца может быть несколько аккаунтов. Средние просмотры на ролик считаем по одобренным.
      </p>
      <div className={styles.platforms}>
        {platforms.map((row) => <Platform key={row.platform} row={row} showNew={showNew} />)}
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
  const filtered = sortVideoCampaigns(campaigns.filter(
    (row) => (!status || row.status === status) && (row.title || '').toLowerCase().includes(search),
  ), sort);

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
              <p className={styles.guide}>
                Доля одобрений и отказов — от проверенных. Средние просмотры на ролик и цена за 1 000 просмотров — по одобренным.
              </p>
              <table className={`${ui.table} ${styles.campaigns}`} aria-label="Видео по офферам">
                <thead>
                  <tr>
                    <th>Оффер</th><th>Прислано видео</th><th>На проверке</th><th>Одобрено</th>
                    <th>Отклонено</th><th>Просмотры</th><th>Начислено</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, limit).map(({ campaignId, title, status: state, metrics: values, insights }) => (
                    <tr key={campaignId}>
                      <td><strong>{title || 'Без названия'}</strong><span>{CAMPAIGN_STATUS_LABELS[state] || state}</span></td>
                      <td data-label="Прислано видео">
                        {formatViews(values.submitted)}<span>Креаторов · {formatViews(values.creators)}</span>
                      </td>
                      <td data-label="На проверке">
                        {formatViews(values.pending)}<span>{share(insights.pendingShare)} от всех</span>
                      </td>
                      <td data-label="Одобрено">
                        {formatViews(values.approved)} · {share(insights.approvalRate)}
                        <span>Со снижением · {formatViews(values.reduced)}</span>
                      </td>
                      <td data-label="Отклонено">
                        {formatViews(values.rejected)} · {share(insights.rejectionRate)}
                      </td>
                      <td data-label="Просмотры">
                        {formatViews(values.views)}<span>У одобренных · {formatViews(values.approvedViews)}</span>
                        <span>На ролик · {meanViews(insights.viewsPerApproved)}</span>
                      </td>
                      <td data-label="Начислено">
                        {formatRubles(values.accruedKopecks)}
                        <span>За 1 000 · {price(insights.centsPerThousand)}</span>
                      </td>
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
  const hasSeries = points?.length > 0 && points.every(({ metrics: values }) => Number.isFinite(values?.submitted));
  return (
    <section className={ui.card}>
      <h2 className={ui.sectionTitle}>Динамика подач</h2>
      {total?.submitted === 0 ? (
        <p className={ui.message}>За этот период видео не присылали.</p>
      ) : hasSeries ? (
        <TimeChart
          points={points.map(({ from, to, metrics: values }) => ({ start: from, end: to, ...values }))}
          step={step} valueKey="submitted" integer formatTick={formatViews}
          rows={chartRows} label="Присланные видео по дате подачи"
        />
      ) : (
        <p className={ui.message}>Для графика не хватает данных.</p>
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
  const total = data?.total ?? {};
  const insights = videoInsights(total);
  const canExport = data?.total && [data.platforms, data.campaigns, data.points]
    .every((rows) => Array.isArray(rows) && rows.every((row) => row.metrics));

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
          <button type="button" className={ui.btnSecondary} disabled={!canExport} onClick={() => downloadVideoReport(data)}
            title={data && !canExport ? 'Данные отчёта неполные' : 'Все офферы за период без данных об отдельных авторах'}>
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
            Период определяем по дате подачи. Статусы, просмотры и суммы показываем на момент отчёта.
            Цена за 1 000 просмотров рассчитана по начислениям за одобренные и завершённые видео.
            Прочерк означает, что для расчёта нет данных.
          </p>
          <Summary data={data} total={total} insights={insights} />
          <Moderation total={total} insights={insights} />
          {data.platforms?.length > 0
            ? <Platforms platforms={data.platforms} showNew={days !== null} />
            : <p className={ui.message}>Нет данных по площадкам.</p>}
          {data.campaigns
            ? <Campaigns campaigns={data.campaigns} activeCampaigns={data.activeCampaigns} />
            : <p className={ui.message}>Нет данных по офферам.</p>}
          <Submissions data={data} />
        </>
      )}
    </div>
  );
}
