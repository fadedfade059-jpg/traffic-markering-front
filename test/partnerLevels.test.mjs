import test from 'node:test';
import assert from 'node:assert/strict';
import {
  progress, nearest, filled, preview, exampleShare, destination, rowsFor, percent,
} from '../src/components/Referral/levels.mjs';

const creator = {
  role: 'CREATOR', activeCount: 8, rateBps: 500,
  levels: [
    { threshold: 0, rateBps: 500 }, { threshold: 10, rateBps: 750 },
    { threshold: 30, rateBps: 1000 }, { threshold: 100, rateBps: 1500 },
  ],
};
const customer = {
  role: 'CUSTOMER', activeCount: 2, rateBps: 500,
  levels: [
    { threshold: 0, rateBps: 500 }, { threshold: 3, rateBps: 750 },
    { threshold: 10, rateBps: 1000 },
  ],
};

test('closest promotion compares remaining active people, independent of partner role', () => {
  const groups = [progress(creator), progress(customer)];
  assert.equal(nearest(groups).role, 'CUSTOMER');
  assert.equal(nearest(groups).gap, 1);
  assert.equal(filled(groups[0], 0), 80);
  const promoted = progress({ ...customer, rateBps: 750, activeCount: 3 });
  assert.equal(nearest([groups[0], promoted]).role, 'CREATOR');
  assert.equal(filled(promoted, 0), 100);
  assert.equal(filled(promoted, 1), 0);
  assert.equal(promoted.gap, 7);
  const middle = progress({ ...creator, activeCount: 20, rateBps: 750 });
  assert.equal(filled(middle, 1), 50);
  assert.equal(filled(middle, 2), 0);
});

test('server thresholds, maximums and protected customer agreements', () => {
  const custom = progress({ ...customer, levels: [{ threshold: 0, rateBps: 500 }, { threshold: 7, rateBps: 750 }] });
  assert.equal(custom.gap, 5);
  const legacy = progress({ ...customer, activeCount: 0, rateBps: 1000, legacy: true });
  assert.equal(legacy.gap, 0);
  assert.equal(legacy.current, 2);
  assert.equal(nearest([legacy, progress({ ...creator, activeCount: 100, rateBps: 1500 })]), undefined);
  assert.equal(nearest([legacy, progress(creator)]).role, 'CREATOR');
});

test('hypothetical commission is rounded half-up, partner share is always floored', () => {
  assert.deepEqual(preview('100', 10, 500), { commission: 1000, reward: 50 });
  assert.deepEqual(preview('100,00', 10, 750), { commission: 1000, reward: 75 });
  assert.deepEqual(preview('10.05', 10, 750), { commission: 101, reward: 7 });
  assert.deepEqual(preview('2,00', 7.5, 1500), { commission: 15, reward: 2 });
  assert.equal(exampleShare(19, 500), 0);
  assert.equal(exampleShare(20, 500), 1);
  assert.equal(percent(750), '7,5%');
  for (const invalid of ['', '0', '-0.01', '100.999', 'NaN', '1e4']) assert.equal(preview(invalid, 10, 750), null);
});

test('registrations, first actions and earnings remain distinct across both roles', () => {
  const partner = {
    referrals: [
      { role: 'CREATOR', activeAt: '2026-01-03', rewardsCount: 0 },
      { role: 'CUSTOMER', activeAt: null, rewardsCount: 0 },
      { role: 'CUSTOMER', activeAt: '2026-01-04', rewardsCount: 2 },
    ],
    rewards: [
      { role: 'CUSTOMER', rateBps: 500, rewardKopecks: 50 },
      { role: 'CUSTOMER', rateBps: 750, rewardKopecks: 75 },
    ],
  };
  assert.equal(rowsFor(partner, 'people', 'ALL', 'active').length, 2);
  assert.equal(rowsFor(partner, 'people', 'ALL', 'waiting').length, 1);
  assert.equal(rowsFor(partner, 'people', 'ALL', 'paid').length, 1);
  assert.equal(rowsFor(partner, 'people', 'CREATOR', 'paid').length, 0);
  assert.deepEqual(rowsFor(partner, 'wallet', 'ALL'), rowsFor(partner, 'rewards', 'CUSTOMER'));
  assert.equal(rowsFor(partner, 'wallet', 'ALL').reduce((n, r) => n + r.rewardKopecks, 0), 125);
  assert.equal(rowsFor(partner, 'rewards', 'CREATOR').length, 0);
});

test('partners see the credit destination and only links available in their own menu', () => {
  const personal = key => ['EARNINGS', 'WALLET'].includes(key);
  const management = key => ['CUSTOMER_WALLETS', 'PAYOUTS', 'REFERRAL'].includes(key);
  assert.equal(destination('CREATOR', personal).url, '/app/earnings');
  assert.equal(destination('CUSTOMER', personal).url, '/app/wallet');
  assert.equal(destination('CREATOR', key => key === 'WALLET').url, null);
  assert.equal(destination('CUSTOMER', key => key === 'EARNINGS').url, null);
  assert.equal(destination('CREATOR', management).url, null);
  assert.deepEqual(destination('CUSTOMER', management), { account: 'Кошелёк заказчика', url: null });
});
