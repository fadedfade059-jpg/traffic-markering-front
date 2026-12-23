import test from 'node:test';
import assert from 'node:assert/strict';
import {
  change, csvReport, percent, periodMetrics, queueSegments,
} from '../src/components/AdminDashboard/overviewMetrics.mjs';

test('spend, top-ups and earnings never enter commission minus partner rewards', () => {
  const values = periodMetrics({ authors: 7, returningAuthors: 5, topUpsKopecks: 100000,
    accruedKopecks: 45954, earningKopecks: 123, commissionKopecks: 501, partnerRewardsKopecks: 703 });
  assert.equal(values.netKopecks, -202);
  assert.equal(values.firstAuthors, 2);
  assert.equal(values.earningKopecks, 123);
  assert.equal(values.accruedKopecks, 45954);
});
test('unknowns stay missing and zero is a value', () => {
  const missing = periodMetrics({ authors: 6, commissionKopecks: 500, approved: 0 });
  assert.equal(missing.netKopecks, null);
  assert.equal(missing.firstAuthors, null);
  assert.equal(missing.approved, 0);
  assert.equal(percent(0, 20), 0);
  assert.equal(percent(0, 0), null);
  assert.equal(percent(null, 10), null);
  assert.equal(periodMetrics({authors: 1, returningAuthors: 2}).firstAuthors, null);
});
test('absolute changes for negative and zero bases, no misleading percentage', () => {
  assert.deepEqual(change(20, 0), { difference: 20, relative: null });
  assert.deepEqual(change(20, -40), { difference: 60, relative: null });
  assert.deepEqual(change(30, 40), { difference: -10, relative: -25 });
  assert.deepEqual(change(30, null), { difference: null, relative: null });
});
test('queue segments do not double count the oldest videos', () => {
  assert.deepEqual(queueSegments({pending: 95, over24h: 50, over72h: 13}), [45, 37, 13]);
  assert.deepEqual(queueSegments({pending: 0, over24h: 0, over72h: 0}), [0, 0, 0]);
  assert.equal(queueSegments({pending: 5, over24h: 4, over72h: 6}), null);
  assert.equal(queueSegments({pending: 10}), null);
});
test('CSV uses fixed metrics, includes timestamp boundaries and omits private or untrusted fields', () => {
  const raw = {from:'2026-02-02T00:00:00Z',to:'2026-02-03T00:00:00Z', previousFrom:'2026-02-01T00:00:00Z',
    current:{submitted: 147, commissionKopecks: 345, partnerRewardsKopecks: 502, title:'=arbitrary'},
    previous:{submitted:0},queue:{pending:95},funds:{activeRemainingKopecks:54046,owner:'private'}};
  const csv = csvReport(raw);
  assert.match(csv, /"147";"0";"147"/);
  assert.match(csv, /"540,46"/);
  assert.match(csv, /"-1,57"/);
  assert.doesNotMatch(csv, /arbitrary|private/);
  assert.match(csv, /2026-02-01T00:00:00.000Z/);
  assert.ok(csv.split('\r\n').every(row => row.split(';').length === 9));
  assert.doesNotMatch(csvReport({...raw, from:null, previous:null, previousFrom:null}), /Авторы с первой подачей/);
});
