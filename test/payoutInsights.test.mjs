import test from 'node:test';
import assert from 'node:assert/strict';
import { deadlineBasis, payoutDay, payoutReport, payoutTime } from '../src/components/AdminDashboard/payoutInsights.mjs';

const totals = (count = 0, grossKopecks = 0, netKopecks = 0) => ({ count, grossKopecks, netKopecks });
const empty = {
  asOf: '2026-03-30T21:15:00Z', from: '2026-03-23T21:15:00Z', nextCreditAt: null, holdDays: 5,
  pending: totals(), sent: totals(), overdue: totals(), dueWithinDay: totals(),
  submitted: totals(), submittedPending: totals(), submittedConfirmed: totals(), submittedSent: totals(),
  submittedCancelled: totals(), submittedRejected: totals(), submittedOther: totals(),
  urgent: [], deadlines: [], forecast: [],
};

test('submission period stays separate from the open queue and net stays separate from gross', () => {
  const data = {
    ...empty, pending: totals(12, 75000, 66500), sent: totals(8, 46000, 41000),
    submitted: totals(3, 21000, 18600), submittedPending: totals(1, 5000, 4400),
    submittedCancelled: totals(1, 6000, 5300), submittedOther: totals(1, 10000, 8900),
  };
  const { submitted, period } = payoutReport(data, 7);
  assert.deepEqual(submitted, [
    { label: 'Ждут отправки', ...data.submittedPending },
    { label: 'Отменены', ...data.submittedCancelled },
    { label: 'Другие статусы', ...data.submittedOther },
  ]);
  assert.match(period, /24\.03\.2026.*00:15.*31\.03\.2026.*00:15 МСК/);
});

test('all time uses no start date and an empty forecast makes no promises', () => {
  const report = payoutReport({ ...empty, from: null }, null);
  assert.match(report.period, /^Всё время по 31\.03\.2026/);
  assert.equal(report.firstCrossing, null);
  assert.equal(report.holdHours, 120);
  assert.deepEqual(report.submitted, []);
  assert.equal(payoutReport(empty, null), null);
  assert.equal(payoutReport({ ...empty, from: null }, 7), null);
});

test('the first eligible group comes from the forecast, never from dividing credit by the minimum', () => {
  const early = { creditAt: '2026-03-31T02:00:00Z', creditKopecks: 7400, newlyEligible: 0, newBalanceKopecks: 0 };
  const crossing = { creditAt: '2026-04-01T02:00:00Z', creditKopecks: 200, newlyEligible: 1, newBalanceKopecks: 5100 };
  const late = { creditAt: '2026-04-02T02:00:00Z', creditKopecks: 800, newlyEligible: 2, newBalanceKopecks: 10300 };
  const forecast = [late, early, crossing];
  const report = payoutReport({ ...empty, minimumKopecks: 5000, forecast }, 7);
  assert.deepEqual(report.forecast, [early, crossing, late]);
  assert.deepEqual(report.firstCrossing, crossing);
  assert.deepEqual(forecast, [late, early, crossing]);
  assert.equal(payoutReport({ ...empty, forecast: [early] }, 7).firstCrossing, null);
});

test('all deadlines start at submission even when approval is known and keep Moscow dates', () => {
  const a = { ...totals(1, 6100, 5400), publicId: 'DEMO-A', createdAt: '2026-03-24T21:10:00Z',
    approvedAt: '2026-03-20T21:10:00Z', dueAt: '2026-03-27T21:10:00Z', overdue: true, claimed: false };
  const b = { ...a, publicId: 'DEMO-B', createdAt: '2026-03-29T10:00:00Z',
    approvedAt: null, dueAt: '2026-04-01T10:00:00Z', overdue: false, claimed: true };
  const deadlines = ['2026-04-01', '2026-03-28'].map(date => ({ date, pending: totals(1, 6100, 5400) }));
  const report = payoutReport({ ...empty, urgent: [b, a], pending: totals(2, 12200, 10800), deadlines }, 7);
  assert.deepEqual(report.urgent, [a, b]);
  assert.equal(payoutDay(report.deadlines[0].date), '28.03.2026');
  assert.match(payoutTime(a.dueAt), /28\.03\.2026.*00:10/);
  assert.match(deadlineBasis(a), /^Подача · 25\.03\.2026.*00:10/);
  assert.match(deadlineBasis(b), /^Подача · 29\.03\.2026.*13:00/);
});

test('incomplete amounts, unknown statuses and malformed timestamps never become zero', () => {
  assert.equal(payoutReport(null, 7), null);
  assert.equal(payoutTime(null), '—');
  for (const patch of [
    { pending: null }, { overdue: totals(1, 5100, null) }, { submittedConfirmed: undefined },
    { sent: totals(1, Number.MAX_SAFE_INTEGER + 1, 1) }, { forecast: [{ creditAt: 'invalid' }] },
    { urgent: [null] }, { deadlines: [null] }, { nextCreditAt: 'bad-date' }, { holdDays: null },
  ]) assert.equal(payoutReport({ ...empty, ...patch }, 7), null);
});
