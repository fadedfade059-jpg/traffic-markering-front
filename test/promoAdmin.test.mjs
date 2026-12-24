import assert from 'node:assert/strict';
import test from 'node:test';
import { afterRewards, initialPromo, promoApi, promoLink, promoRequest, promoStatus } from '../src/components/AdminDashboard/promoAdmin.mjs';

const sourceCode = 'source_test_1234';
const sources = [{ code: sourceCode, enabled: true }];
const form = { ...initialPromo, code: 'test_abc' };
const request = patch => promoRequest({ ...form, ...patch }, [], sources);
const row = { ...request({}).body, paused: false, activations: 4 };

test('new promo uses exact cents and only applicable settings', () => {
  assert.deepEqual(request({}).body, {
    code: 'TEST_ABC', sourceCode: null, creators: true, customers: false, days: 10,
    capKopecks: 500, customerCapKopecks: null, maxUsers: null,
  });
  const both = request({ customers: true, sourceCode, days: '90', creatorCap: '0,01', customerCap: '10000.00', maxUsers: '1000000' });
  assert.deepEqual(both.body, { ...request({}).body, customers: true, sourceCode, days: 90,
    capKopecks: 1, customerCapKopecks: 1_000_000, maxUsers: 1_000_000 });
  const customer = request({ creators: false, customers: true, days: '0', creatorCap: '-1' });
  assert.equal(customer.body.customerCapKopecks, null);
  assert.equal(customer.body.days, 10);
  assert.equal(request({ customerCap: '4' }).body.customerCapKopecks, null);
});

test('reject invalid amounts, whole-day and activation limits and stale sources', () => {
  for (const patch of [
    { creators: false }, { code: '12' }, { code: 'ёжик' }, { code: 'a/bc' }, { code: 'a'.repeat(19) },
    { days: '0' }, { days: '91' }, { days: '1.2' }, { days: '' }, { maxUsers: '1000001' },
    { maxUsers: '0' }, { maxUsers: '1e2' }, { maxUsers: '-1' }, { sourceCode },
  ]) assert.ok(promoRequest({ ...form, ...patch }, [], []).error);
  for (const value of ['0', '-0.01', '10000.01', '1,001', '5e2', '1 2', '3,', '1,0.2']) {
    assert.ok(request({ creatorCap: value }).error);
    assert.ok(request({ customers: true, customerCap: value }).error);
  }
  assert.ok(promoRequest(form, [row], []).error);
  assert.ok(promoRequest({ ...form, sourceCode }, [], [{ code: sourceCode, enabled: false }]).error);
});

test('sharing starts from a clean site root and never invents source or partner attribution', () => {
  const origin = 'https://offer.invalid/app/admin/dashboard?ref=OTHER&src=old#private';
  assert.equal(promoLink(row, origin), 'https://offer.invalid/?promo=TEST_ABC');
  assert.equal(promoLink({ ...row, sourceCode }, origin), 'https://offer.invalid/?src=' + sourceCode + '&promo=TEST_ABC');
  assert.equal(promoLink({ ...row, sourceCode: 'bad' }, origin), null);
  assert.equal(promoStatus({ ...row, maxUsers: 4 }), 'Лимит активаций исчерпан');
  assert.equal(promoStatus({ ...row, paused: true }), 'На паузе');
});

test('partner commission is subtracted once and missing metrics stay unknown', () => {
  assert.equal(afterRewards({ feeKopecks: 250, referralKopecks: 26, usedKopecks: 150 }), 224);
  assert.equal(afterRewards({ feeKopecks: 0, referralKopecks: 0 }), 0);
  assert.equal(afterRewards({ feeKopecks: 250 }), null);
  assert.equal(afterRewards({ feeKopecks: null, referralKopecks: 0 }), null);
});

test('admin endpoints use exact methods, activation period and explicit decisions', async () => {
  const calls = [];
  const root = '/api/admin/promos';
  const base = root + '/' + row.code;
  const api = promoApi({
    get: async (url, config) => {
      calls.push(['GET', url, config?.params]);
      return { data: url === root ? [row] : { reviews: [], operations: [] } };
    },
    post: async (url, body) => {
      calls.push(['POST', url, body]);
      return { data: { ...row, ...body } };
    },
  });
  await api.list();
  await api.create(request({}).body);
  await api.report(row.code, null);
  await api.report(row.code, 7);
  await api.pause(row.code, true);
  await api.review(row.code, 4, false);
  await api.review(row.code, 5, true);
  assert.deepEqual(calls, [
    ['GET', root, undefined], ['POST', root, request({}).body],
    ['GET', base, { days: 0 }], ['GET', base, { days: 7 }],
    ['POST', base + '/pause', { paused: true }],
    ['POST', base + '/reviews/4', { approve: false }], ['POST', base + '/reviews/5', { approve: true }],
  ]);
});

test('a malformed response is not a successful create, pause or empty report', async () => {
  const api = promoApi({ get: async () => ({ data: {} }), post: async () => ({ data: row }) });
  await assert.rejects(api.list());
  await assert.rejects(api.report(row.code, 30));
  await assert.rejects(api.create({ ...row, code: 'TEST_ANOTHER' }));
  await assert.rejects(api.pause(row.code, true));
});

test('review data must identify the account and carry its own decision ID and context', async () => {
  const record = { id: 64, userId: 119, role: 'CREATOR', matches: 4, expiresAt: '2026-01-02T08:30:00Z' };
  const report = override => promoApi({
    get: async () => ({ data: { reviews: [{ ...record, ...override }], operations: [] } }),
  }).report(row.code, 7);
  assert.deepEqual((await report({})).reviews, [record]);
  for (const patch of [{ id: 0 }, { userId: null }, { role: 'OTHER' }, { matches: -1 }, { expiresAt: null }]) {
    await assert.rejects(report(patch));
  }
});
