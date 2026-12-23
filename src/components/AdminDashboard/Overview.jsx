import React from 'react';
import { formatRubles, formatViews as count } from '../../shared/money';
import { formatDate } from '../../shared/dictionaries';
import { budgetUsagePercent } from '../../shared/offerAvailability.mjs';
import { errorMessage } from '../../shared/auth';
import Icon from '../shared/Icon/Icon';
import DailyDigest from './DailyDigest';
import { Retry } from './Desk';
import { change, csvReport, moneyKey, percent, periodFields, periodMetrics, queueSegments } from './overviewMetrics.mjs';
import ui from '../../shared/ui.module.css';
import css from './Overview.module.css';

const short = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const pct = n => n == null ? '—' : short.format(n) + '%';
const value = (key, n) => (moneyKey(key) ? formatRubles : count)(n);
const queueLabels = ['До 24 ч', 'Свыше 24 до 72 ч', 'Более 72 ч'];

function Difference({ field, now, before }) {
  const { difference, relative } = change(now, before);
  if (difference == null) return <span>—</span>;
  if (difference === 0) return <span className={css.note}>Без изменений</span>;
  const sign = difference > 0 ? '+' : '−';
  return (
    <span className={css.diff}>
      {sign}{value(field, Math.abs(difference))}
      {relative != null && <span> · {sign}{pct(Math.abs(relative))}</span>}
    </span>
  );
}

function download(data) {
  const file = new Blob([csvReport(data)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = 'offer-overview-' + data.to.slice(0, 10) + '.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function Current({ queue: q, funds: f, onSelect }) {
  const segments = queueSegments(q);
  const spend = budgetUsagePercent(f.activeSpentKopecks, f.activeBudgetKopecks, 1);
  return (
    <div className={css.panels}>
      <section className={ui.card}>
        <div className={css.row}>
          <h3>Очередь модерации</h3>
          <strong>{count(q.pending)}</strong>
        </div>
        {segments && (
          <>
            <div className={css.track} aria-hidden="true">
              {segments.map((n, i) => <i key={i} style={{width: pctWidth(n, q.pending)}} />)}
            </div>
            <div className={css.legend}>
              {segments.map((n, i) => (
                <div key={i}><span>{queueLabels[i]}</span><b>{count(n)}</b></div>
              ))}
            </div>
          </>
        )}
        <dl className={css.list}>
          <div><dt>Самое долгое ожидание</dt><dd>{q.oldestHours == null ? '—' : count(q.oldestHours) + ' ч'}</dd></div>
          <div><dt>Все подачи без замера просмотров</dt><dd>{count(q.unknownViews)}</dd></div>
          <div><dt>Осталось зачислить по одобренным</dt><dd>{formatRubles(q.uncreditedKopecks)}</dd></div>
          <div><dt>Роликов с таким остатком</dt><dd>{count(q.unpaidApproved)}</dd></div>
        </dl>
        <button type="button" className={css.link} onClick={() => onSelect('videos')}>Сравнить офферы →</button>
      </section>
      <section className={ui.card}>
        <div className={css.row}>
          <h3>Бюджеты активных офферов</h3>
          <strong>{pct(spend)}</strong>
        </div>
        <div className={css.track} aria-hidden="true">
          <i className={css.spent} style={{width: pctWidth(f.activeSpentKopecks, f.activeBudgetKopecks)}} />
        </div>
        <div className={css.budgets}>
          <div><span>Лимит</span><b>{formatRubles(f.activeBudgetKopecks)}</b></div>
          <div><span>Потрачено</span><b>{formatRubles(f.activeSpentKopecks)}</b></div>
          <div><span>Осталось</span><b>{formatRubles(f.activeRemainingKopecks)}</b></div>
        </div>
        <dl className={css.list}>
          <div><dt>Активных офферов / владельцев</dt><dd>{count(f.active)} / {count(f.activeCustomers)}</dd></div>
          <div><dt>Осталось не больше 10% лимита</dt><dd>{count(f.lowBudget)}</dd></div>
          <div><dt>Старше недели без подач за 7 дней</dt><dd>{count(f.idle)}</dd></div>
          <div><dt>На паузе / завершено</dt><dd>{count(f.paused)} / {count(f.completed)}</dd></div>
          <div><dt>Передано с историей за всё время</dt><dd>{count(f.handedOff)}</dd></div>
        </dl>
        <button type="button" className={css.link} onClick={() => onSelect('finances')}>Разобрать доход и комиссии →</button>
      </section>
    </div>
  );
}

function pctWidth(n, total) {
  return Math.max(0, Math.min(100, percent(n, total) ?? 0)) + '%';
}

const highlights = [
  ['authors', 'Авторы подач'],
  ['submitted', 'Подано видео'],
  ['approvedViews', 'Просмотры одобренных'],
  ['netKopecks', 'Доход после партнёров'],
];

export default function Overview({ request, days, onSelect }) {
  const {data, loading, error, retry} = request;
  if (loading) return <p className={ui.subtitle} role="status">Собираем сводку…</p>;
  if (error || !data?.current || !data.queue || !data.funds || !data.to) {
    return <Retry onRetry={retry}>{errorMessage(error, 'Не удалось получить обзор')}</Retry>;
  }
  const now = periodMetrics(data.current);
  const prev = days != null && data.previous ? periodMetrics(data.previous) : null;
  const span = data.from ? formatDate(data.from) + ' — ' + formatDate(data.to) : 'Всё время по ' + formatDate(data.to);
  return (
    <div className={css.overview}>
      <div className={css.heading}>
        <div>
          <h2 className={ui.sectionTitle}>Результаты за период</h2>
          <p className={css.note}>{span}</p>
          {prev && <p className={css.note}>Сравнение с {formatDate(data.previousFrom)} по {formatDate(data.from)}</p>}
        </div>
        <div className={ui.pageHeadActions}>
          <DailyDigest />
          <button type="button" className={ui.btnSecondary} onClick={() => download(data)}>
            <Icon name="download" size={16}/> Скачать CSV
          </button>
        </div>
      </div>
      <div className={css.highlights}>
        {highlights.map(([field, label]) => (
          <section className={ui.card} key={field}>
            <span>{label}</span>
            <strong>{value(field, now[field])}</strong>
            {prev && <Difference field={field} now={now[field]} before={prev[field]}/>}
          </section>
        ))}
      </div>
      <p className={css.note}>Просмотры и решения по видео учтены на момент отчёта. У более свежих подач меньше времени на набор просмотров. Из комиссии вычтены начисления партнёрам. Прочие расходы и налоги не учтены.</p>
      <h2 className={ui.sectionTitle}>Сейчас на площадке</h2>
      <Current queue={data.queue} funds={data.funds} onSelect={onSelect} />
      <p className={css.note}>Очередь и бюджеты показаны по всей площадке независимо от периода. Остаток к зачислению включает суммы, которые ещё проходят проверку. Это не сумма просроченных выплат.</p>
      <div className={css.heading}>
        <h2 className={ui.sectionTitle}>{prev ? 'Сравнение периодов' : 'Все показатели'}</h2>
        <button className={ui.btnSecondary} type="button" onClick={retry}><Icon name="refresh" size={16}/> Обновить</button>
      </div>
      <div className={ui.card}>
        <table className={ui.table}>
          <thead><tr><th>Показатель</th><th className={ui.right}>Выбрано</th>
            {prev && <><th className={ui.right}>Ранее</th><th className={ui.right}>Изменение</th></>}</tr></thead>
          <tbody>{periodFields.map(([key, title]) => (
            days == null && ['firstAuthors', 'returningAuthors'].includes(key) ? null :
              <tr key={key}>
                <td>{title}</td>
                <td className={ui.right} data-label="Выбрано"><b>{value(key, now[key])}</b></td>
                {prev && <>
                  <td className={ui.right} data-label="Ранее">{value(key, prev[key])}</td>
                  <td className={ui.right} data-label="Изменение"><Difference field={key} now={now[key]} before={prev[key]}/></td>
                </>}
              </tr>
          ))}</tbody>
        </table>
      </div>
      <details className={css.details}>
        <summary>Как считаются показатели</summary>
        <p>Новые пользователи учитываются по подтверждению аккаунта. Автор учитывается один раз за период, даже если подал ролики на разных площадках. Возвращение означает, что есть более ранние подачи.</p>
        <p>Видео сгруппированы по дате подачи. У старых записей без этой даты используется создание отклика. Статус и просмотры могут измениться позже. В сумме просмотров учтены известные значения. Если счётчик равен нулю и нет данных о замере, такая подача отдельно отмечена в числе роликов без замера.</p>
        <p>Начислено по подачам — текущая сумма для одобренных роликов выбранного периода. Зачислено — операции за период по роликам любых дат. Вкладка «Финансы и аудитория» отдельно группирует публикации по дате выхода. При её отсутствии используется дата создания отклика.</p>
        <p>Лимиты и остатки относятся к активным кампаниям. Передача владельцу сохраняет деньги внутри оффера. Повторная передача той же кампании не увеличивает число переданных офферов.</p>
        <p>В сравнении берём предыдущий отрезок той же длительности. Если раньше было ноль или отрицательное значение, показываем разницу без процента. Прочерк означает отсутствие данных или базы для расчёта.</p>
      </details>
    </div>
  );
}
