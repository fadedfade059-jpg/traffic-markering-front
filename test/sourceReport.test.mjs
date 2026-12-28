import assert from 'node:assert/strict';
import test from 'node:test';
import { registrationStats, sourceReport, sourceTotals } from '../src/components/AdminDashboard/sourceReport.mjs';

const asOf = '2026-12-19T13:03:00Z';
const row = {
  name: 'Промо', code: 'private', telegramUrl: 'https://t.me/offer?start=private',
  createdAt: asOf, enabled: true, periodVisits: 20, totalVisits: 90,
  funnel: {
    creatorRegistrations: 3, advertiserRegistrations: 1, telegramCreators: 2, telegramAdvertisers: 1,
    returnedCreators: 2, returnedAdvertisers: 1,
    creatorsWithAccounts: 3, creatorsWithApplications: 2, creatorsWithVideos: 2, creatorsWithApprovedVideos: 1,
    submittedVideos: 7, approvedVideos: 3, videoViews: 48200,
    advertisersWithCampaigns: 1, advertisersWithActiveCampaigns: 1,
    campaigns: 3, activeCampaigns: 2, campaignVideos: 15, campaignViews: 76950,
    unknownField: 'private',
  },
};

test('role conversions use clicks from the selected period, role shares use confirmed registrations', () => {
  assert.deepEqual(registrationStats(row), {
    registrations: 4, conversionPercent: 20,
    creatorConversionPercent: 15, advertiserConversionPercent: 5,
    creatorSharePercent: 75, advertiserSharePercent: 25,
  });
});

test('zero registrations, no clicks and unavailable attribution are different outcomes', () => {
  const empty = { ...row, funnel: { creatorRegistrations: 0, advertiserRegistrations: 0 } };
  assert.equal(registrationStats(empty).conversionPercent, 0);
  assert.equal(registrationStats(empty).creatorSharePercent, null);
  assert.equal(registrationStats({ ...empty, periodVisits: 0 }).conversionPercent, null);
  const legacy = { ...row, funnel: undefined };
  assert.equal(registrationStats(legacy), null);
  assert.equal(sourceTotals([legacy, row]).funnel, null);
  assert.equal(sourceReport([legacy], null, asOf).sources[0].funnel, null);
});

test('a missing metric in an older API reply never produces a misleading zero, partial total or NaN', () => {
  const older = { ...row, funnel: { creatorRegistrations: 1, advertiserRegistrations: 0 } };
  const totals = sourceTotals([older, row]);
  assert.equal(totals.funnel.creatorRegistrations, 4);
  assert.equal(totals.funnel.telegramCreators, null);
  const report = sourceReport([older, row], 7, asOf);
  assert.equal(report.total.funnel.conversionPercent, 12.5);
  assert.equal(report.sources[0].funnel.campaignVideos, null);
  assert.equal(report.total.funnel.campaignVideos, null);
  assert.equal(registrationStats({ ...row, funnel: {} }), null);
});

test('total converts combined counts, including historical clicks on paused links, and exports only aggregates', () => {
  const paused = { ...row, name: 'Канал', enabled: false, periodVisits: 80 };
  const report = sourceReport([row, paused], 7, asOf);
  assert.equal(report.days, 7);
  assert.equal(report.asOf, asOf);
  assert.equal(report.total.periodVisits, 100);
  assert.equal(report.total.funnel.conversionPercent, 8);
  assert.equal(report.total.funnel.creatorSharePercent, 75);
  assert.equal(report.total.funnel.returnedCreators, 4);
  assert.equal(report.total.funnel.telegramCreators, 4);
  assert.equal(report.total.funnel.telegramAdvertisers, 2);
  assert.equal(report.total.funnel.campaignViews, 153900);
  assert.equal(report.sources[1].funnel.returnedAdvertisers, 1);
  assert.equal(report.sources[1].funnel.creatorConversionPercent, 3.75);
  assert.equal(report.sources[0].funnel.videoViews, 48200);
  assert.equal(JSON.stringify(report).includes('private'), false);
});
