import assert from 'node:assert/strict';
import test from 'node:test';
import { trialPayout, trialProgress } from '../src/components/AdminModeration/trial.mjs';

const trial = { id: 8, views: 8000, payoutKopecks: 192, status: 'APPROVED', payoutReductionPercent: 20 };

test('the trial API returns the final amount once. A reduction is not applied a second time', () => {
  assert.deepEqual(trialPayout(trial), { reduced: true, amount: 192, label: 'После снижения' });
  assert.equal(trialPayout({ ...trial, payoutKopecks: 0 }).amount, 0);
  assert.equal(trialPayout({ ...trial, status: 'REJECTED', payoutKopecks: 0 }).reduced, false);
});

test('unknown views and undelivered tests do not become payouts, zero views are valid', () => {
  for (const status of ['EXPIRED', 'FAILED', 'CANCELLED', 'SKIPPED']) {
    assert.equal(trialPayout({ ...trial, status }).amount, null);
  }
  assert.equal(trialPayout({ ...trial, views: null, payoutKopecks: 0 }).amount, null);
  assert.deepEqual(trialPayout({ ...trial, status: 'DELIVERED', views: 0, payoutKopecks: 0 }),
    { reduced: false, amount: 0, label: 'Расчёт' });
});

test('a manager can be released before the first poll, even if another trial replaced the previous one', () => {
  const waiting = new Set([trial.id]);
  assert.equal(trialProgress(waiting, [{ ...trial, status: 'DELIVERED' }]).finished, false);
  assert.equal(trialProgress(waiting, [trial]).finished, true);
  assert.equal(trialProgress(waiting, [{ ...trial, status: 'SKIPPED' }]).finished, true);
  const replacement = { ...trial, id: 9, status: 'SENDING' };
  const changed = trialProgress(waiting, [replacement, trial]);
  assert.equal(changed.finished, true);
  assert.deepEqual([...changed.active], [9]);
  assert.equal(trialProgress(changed.active, [replacement, trial]).finished, false);
});
