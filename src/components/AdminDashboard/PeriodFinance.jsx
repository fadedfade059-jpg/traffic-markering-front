import React from 'react';
import { formatPercent, formatRubles, signedRubles } from '../../shared/money';
import FitRubles from '../shared/FitRubles/FitRubles';
import { financeActivity, financeDate, financeTotals } from './financeInsights.mjs';
import ui from '../../shared/ui.module.css';
import styles from './PeriodFinance.module.css';

const period = (days) => days == null ? 'за всё время' : days === 1 ? 'за 24 часа' : `за ${days} дней`;
const steps = {
  DAY: ['Дни', 'дням'],
  WEEK: ['Недели', 'неделям'],
  MONTH: ['Месяцы', 'месяцам'],
};

function Activity({ series, days, generatedAt }) {
  const activity = financeActivity(series, days, generatedAt);
  if (!activity) return null;
  const [unit, plural] = steps[series.step];
  if (!activity.count) {
    return <p className={styles.note}>В выбранном периоде пока нет полных интервалов для сравнения.</p>;
  }
  const { active, count, peak, change, current, previous } = activity;
  return (
    <div className={styles.activity}>
      <h3>Динамика по полным {plural}</h3>
      <dl>
        <div>
          <dt>{unit} с комиссией</dt>
          <dd>{active == null ? '—' : `${active} из ${count}`}</dd>
        </div>
        <div>
          <dt>Максимум комиссии</dt>
          <dd>{formatRubles(peak?.commissionKopecks)}</dd>
          {peak && <small>{financeDate(peak, series)}</small>}
        </div>
        <div>
          <dt>Изменение дохода</dt>
          <dd>{change == null ? '—' : change === 0 ? formatRubles(0) : signedRubles(change)}</dd>
          {change != null && <small>{financeDate(current, series)} к {financeDate(previous, series)}</small>}
          {count < 2 && <small>Нужны два полных интервала</small>}
        </div>
      </dl>
    </div>
  );
}

export default function PeriodFinance({ data, series, days }) {
  const totals = financeTotals(data, days);
  if (!totals) return null;
  const { commission, rewards, income, rewardsShare, incomeShare, showSplit } = totals;
  return (
    <section className={`${ui.card} ${styles.panel}`}>
      <div className={styles.summary}>
        <div>
          <h2 className={styles.title}>Доход {period(days)}</h2>
          <FitRubles kopecks={income} className={`${styles.result} ${income < 0 ? styles.negative : ''}`} />
          <p>Комиссия за вычетом начислений партнёрам, до прочих расходов и налогов.</p>
        </div>
        <div className={styles.split}>
          <div className={styles.line}>
            <span>Комиссия с подтверждённых операций</span>
            <strong>{formatRubles(commission)}</strong>
          </div>
          {showSplit && (
            <div className={styles.track} aria-hidden="true">
              <span style={{ width: `${incomeShare}%` }} />
            </div>
          )}
          <div className={styles.line}>
            <span><i className={styles.offer} aria-hidden="true" />Осталось у OFFER</span>
            <strong>{incomeShare == null ? '—' : formatPercent(incomeShare)}</strong>
          </div>
          <div className={styles.line}>
            <span><i className={styles.partner} aria-hidden="true" />Партнёрам</span>
            <strong>{formatRubles(rewards)}{rewardsShare != null && ` · ${formatPercent(rewardsShare)}`}</strong>
          </div>
        </div>
      </div>
      <div className={styles.flows}>
        <span>Пополнения заказчиков <strong>{formatRubles(totals.topUps)}</strong></span>
        <span>{days == null ? 'Расход по кампаниям' : 'Зачислено креаторам'} <strong>{formatRubles(totals.turnover)}</strong></span>
      </div>
      <Activity series={series} days={days} generatedAt={data.generatedAt} />
    </section>
  );
}
