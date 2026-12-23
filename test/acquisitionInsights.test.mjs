import assert from 'node:assert/strict';
import test from 'node:test';
import { referralInsights, share, sourceSteps } from '../src/components/AdminDashboard/acquisitionInsights.mjs';
import { sourceTotals } from '../src/components/AdminDashboard/sourceReport.mjs';

const funnel = {
  creatorRegistrations: 100, creatorsWithAccounts: 3, creatorsWithApplications: 80,
  creatorsWithVideos: 20, creatorsWithApprovedVideos: 10, submittedVideos: 350, approvedVideos: 150,
  advertiserRegistrations: 50, advertisersWithCampaigns: 20, advertisersWithActiveCampaigns: 5,
  campaigns: 80, activeCampaigns: 32, invitedCreators: 4, activatedCreators: 1,
  invitedAdvertisers: 5, activatedAdvertisers: 3,
};

test('each step uses distinct people from its own preceding step, not video, account or campaign counts', () => {
  const [creators, customers] = sourceSteps(funnel);
  assert.deepEqual(creators.steps.map((s) => [s.conversion, s.gap]), [[80, 20], [25, 60], [50, 10]]);
  assert.deepEqual(customers.steps.map((s) => [s.conversion, s.gap]), [[40, 30], [25, 15]]);
  assert.equal(creators.invited.conversion, 25);
  assert.equal(customers.invited.conversion, 60);
});

test('all sources use combined denominators including earlier activity from paused links', () => {
  const rows = [
    { enabled: false, periodVisits: 500, funnel },
    { enabled: true, periodVisits: 20, funnel: { ...funnel, creatorRegistrations: 10, creatorsWithApplications: 10,
      creatorsWithVideos: 10, creatorsWithApprovedVideos: 10 } },
  ];
  const total = sourceTotals(rows);
  assert.equal(sourceSteps(total.funnel)[0].steps[1].conversion, 30 * 100 / 90);
  assert.equal(share(20, total.periodVisits), 20 * 100 / 520);
});

test('a known zero conversion remains visible, unlike missing data or an empty denominator', () => {
  assert.equal(share(0, 5), 0);
  for (const [part, total] of [[0, 0], [1, null], [null, 8], [2, 1], [-1, 4], [NaN, 1], [1, Infinity]]) {
    assert.equal(share(part, total), null);
  }
  assert.deepEqual(sourceSteps(null), []);
  assert.deepEqual(sourceSteps({ creatorRegistrations: 0, creatorsWithApplications: 0 }), []);
  const [group] = sourceSteps({ creatorRegistrations: 7, creatorsWithApplications: 0, creatorsWithVideos: 0 });
  assert.deepEqual(group.steps.map((s) => [s.gap, s.conversion]), [[7, 0]]);
  assert.equal(group.invited, null);
});

test('invitation events are not registration cohorts and do not expose financial data to an admin', () => {
  const total = { registered: 0, activated: 8, rewardedPeople: 4, rewards: 10 };
  const sources = [
    { source: 'Источник', counts: { rewards: 7 }, extra: 'private' },
    { source: null, counts: { rewards: 3, money: { commissionKopecks: 700 } } },
  ];
  const result = referralInsights({ total, sources });
  assert.deepEqual(result, { perPerson: 2.5, repeatRewards: 6, unattributed: 3, unattributedPercent: 30 });
  assert.deepEqual(referralInsights({ total: { ...total, registered: 90, activated: 1 }, sources }), result);
});

test('commission share uses the aggregate monetary base and attribution requires a complete breakdown', () => {
  const total = { rewardedPeople: 2, rewards: 5, money: { commissionKopecks: 2400, rewardKopecks: 126 } };
  const partial = referralInsights({ total, sources: [{ source: null, counts: { rewards: 1 } }] });
  assert.equal(partial.partnerPercent, 5.25);
  assert.equal(partial.unattributed, null);
  assert.equal(partial.unattributedPercent, null);
  const complete = referralInsights({ total, sources: [{ source: 'Все', counts: { rewards: 5 } }] });
  assert.equal(complete.unattributedPercent, 0);
  const empty = referralInsights({ total: { rewards: 0, rewardedPeople: 0,
    money: { commissionKopecks: 0, rewardKopecks: 0 } }, sources: [] });
  assert.equal(empty.perPerson, null);
  assert.equal(empty.partnerPercent, null);
  assert.equal(empty.unattributedPercent, null);
});
