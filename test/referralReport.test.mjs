import assert from 'node:assert/strict';
import test from 'node:test';
import { referralReport } from '../src/components/AdminDashboard/referralReport.mjs';
import { sourceReport } from '../src/components/AdminDashboard/sourceReport.mjs';

const to = '2026-12-19T13:03:00Z';
const counts = { registered: 0, activated: 1, rewardedPeople: 1, rewards: 2, referralName: 'private' };
const money = { commissionKopecks: 1_000, rewardKopecks: 75, netKopecks: 925, walletId: 'private' };
const data = {
  to, total: counts,
  roles: [{ ownerRole: 'CREATOR', referralRole: 'CREATOR', counts }],
  sources: [{ source: null, counts, code: 'private' }],
};

test('reports separate registrations, activations and rewards without account or wallet identifiers', () => {
  const report = referralReport(data);
  assert.equal(report.period.from, null);
  assert.equal(report.total.registered, 0);
  assert.equal(report.roles[0].activated, 1);
  assert.equal(report.sources[0].rewards, 2);
  assert.equal(report.sources[0].source, null);
  assert.equal(Object.hasOwn(report, 'rates'), false);
  assert.equal(Object.hasOwn(report, 'offers'), false);
  assert.ok(!JSON.stringify(report).includes('private'));
});

test('financial report preserves historical rates and keeps offer slices separate from totals', () => {
  const report = referralReport({
    ...data, total: { ...counts, money },
    rates: [{ operation: 'PAYOUT', rateBps: 750, rewards: 2, money }],
    offers: [{ publicId: 'DEMO', title: 'Оффер', money, owner: 'private' }],
  });
  assert.equal(report.total.rewardUsdCents, 75);
  assert.equal(report.total.netUsdCents, 925);
  assert.equal(report.rates[0].rateBps, 750);
  assert.equal(report.offers[0].rewardUsdCents, 75);
  assert.ok(!JSON.stringify(report).includes('private'));
});

test('source analytics keeps first actions by role separate and distinguishes unavailable from zero', () => {
  const row = { periodVisits: 3, totalVisits: 3, funnel: {
    creatorRegistrations: 2, advertiserRegistrations: 1, invitedCreators: 2, invitedAdvertisers: 1,
    activatedCreators: 1, activatedAdvertisers: 0,
  } };
  const report = sourceReport([row, row], 7, to);
  assert.equal(report.total.funnel.activatedCreators, 2);
  assert.equal(report.total.funnel.activatedAdvertisers, 0);
  assert.equal(sourceReport([row, { ...row, funnel: {} }], 7, to).total.funnel.activatedCreators, null);
});
