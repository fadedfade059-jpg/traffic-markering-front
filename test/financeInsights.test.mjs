import assert from 'node:assert/strict';
import test from 'node:test';
import { financeActivity, financeDate, financeTotals } from '../src/components/AdminDashboard/financeInsights.mjs';

const summary = {
  periodDays: 7,
  adTurnoverKopecks: { period: 42000, total: 130000 },
  topUpsKopecks: { period: 73000, total: 140000 },
  commissionKopecks: { period: 12000, total: 20000 },
  partnerRewardsKopecks: { period: 1200, total: 5000 },
  platformIncomeKopecks: { period: 10800, total: 15000 },
};

test('доли относятся к подтверждённым комиссиям, начисления партнёрам вычтены сервером один раз', () => {
  assert.deepEqual(financeTotals(summary, 7), {
    turnover: 42000, topUps: 73000, commission: 12000, rewards: 1200, income: 10800,
    rewardsShare: 10, incomeShare: 90, showSplit: true,
  });
  assert.equal(financeTotals(summary, 30), null);
});

test('за всё время используются накопленные поля, включая расход кампаний, а не значения последних 365 дней', () => {
  assert.deepEqual(financeTotals({ ...summary, periodDays: 365 }, null), {
    turnover: 130000, topUps: 140000, commission: 20000, rewards: 5000, income: 15000,
    rewardsShare: 25, incomeShare: 75, showSplit: true,
  });
});

test('нулевая база, отрицательный доход и неизвестная сумма имеют разные представления', () => {
  const zero = financeTotals({ commissionKopecks: { period: 0 }, platformIncomeKopecks: { period: -15 } }, 1);
  assert.equal(zero.commission, 0);
  assert.equal(zero.income, -15);
  assert.equal(zero.incomeShare, null);
  assert.equal(zero.rewards, null);
  assert.equal(zero.showSplit, false);
  const negative = financeTotals({
    commissionKopecks: { period: 100 }, partnerRewardsKopecks: { period: 125 },
    platformIncomeKopecks: { period: -25 },
  }, 7);
  assert.equal(negative.incomeShare, -25);
  assert.equal(negative.rewardsShare, 125);
  assert.equal(negative.showSplit, false);
  for (const value of [null, '', NaN, Infinity, 1.2, Number.MAX_SAFE_INTEGER + 1]) {
    const partial = financeTotals({ ...summary, platformIncomeKopecks: { period: value } }, 7);
    assert.equal(partial.income, null);
    assert.equal(partial.incomeShare, null);
    assert.equal(partial.showSplit, false);
  }
});

const point = (start, end, commissionKopecks, platformIncomeKopecks) =>
  ({ start, end, commissionKopecks, platformIncomeKopecks });
const days = {
  step: 'DAY',
  timeZone: 'UTC',
  points: [
    point('2026-03-01', '2026-03-02', 9000, 9000),
    point('2026-03-02', '2026-03-03', 800, 700),
    point('2026-03-03', '2026-03-04', 0, -50),
    point('2026-03-04', '2026-03-05', 9000, 9000),
  ],
};

test('два неполных края ряда исключены из пика, активности и сравнения дохода', () => {
  const activity = financeActivity(days, 3, '2026-03-04T10:00:00Z');
  assert.equal(activity.count, 2);
  assert.equal(activity.active, 1);
  assert.equal(activity.peak, days.points[1]);
  assert.equal(activity.change, -750);
  assert.equal(activity.current, days.points[2]);
  assert.deepEqual(financeActivity(days, 1, '2026-03-04T10:00:00Z'), { count: 0 });
});

test('за полные нулевые интервалы пика нет, при отсутствии данных нельзя подставить нули', () => {
  const none = financeActivity({ ...days, points: [days.points[2]] }, null, '2026-03-04');
  assert.equal(none.active, 0);
  assert.equal(none.peak, null);
  assert.equal(none.change, null);
  const incomplete = { ...days, points: [days.points[1], { ...days.points[2], commissionKopecks: null, platformIncomeKopecks: null }] };
  const unknown = financeActivity(incomplete, 7, '2026-03-04');
  assert.equal(unknown.active, null);
  assert.equal(unknown.peak, null);
  assert.equal(unknown.change, null);
  assert.equal(financeActivity({ ...days, points: [days.points[0], days.points[2]] }, 7, '2026-03-04'), null);
  assert.equal(financeActivity(days, 7, undefined), null);
});

test('недельные даты указываются в зоне отчёта, исключая правую границу после перевода часов', () => {
  const week = point('2026-03-22T23:00:00Z', '2026-03-29T22:00:00Z', 500, 300);
  const series = { step: 'WEEK', timeZone: 'Europe/Berlin', points: [week] };
  const result = financeActivity(series, 30, week.end);
  assert.equal(result.count, 1);
  assert.match(financeDate(result.peak, series), /23.*29.*2026/);
});

test('в режиме «всё время» месяцы сравниваются по их границам, незаконченный месяц исключён', () => {
  const series = { step: 'MONTH', timeZone: 'Z', points: [
    point('2026-01-01', '2026-02-01', 3600, 3000),
    point('2026-02-01', '2026-03-01', 4000, 3000),
    point('2026-03-01', '2026-04-01', 10000, 7000),
  ] };
  const result = financeActivity(series, null, '2026-03-15');
  assert.equal(result.count, 2);
  assert.equal(result.active, 2);
  assert.equal(result.change, 0);
  assert.match(financeDate(result.peak, series), /фев.*2026/);
});
