import assert from 'node:assert/strict';
import test from 'node:test';
import { belowMinimum, canSubmitQuote } from '../src/components/ApplyPage/quoteGuard.mjs';

test('Отправка требует расчёта и проходит на границе минимума', () => {
  const quote = { snapshotId: 31, views: 5100, billableViews: 5000, minPaidViews: 5000 };
  assert.equal(canSubmitQuote(null), false);
  assert.equal(canSubmitQuote({ ...quote, snapshotId: null }), false);
  assert.equal(canSubmitQuote(quote), true);
  assert.equal(canSubmitQuote({ ...quote, minPaidViews: null }), true);
  assert.equal(canSubmitQuote({ ...quote, belowMinPaidViews: true }), false);
});

test('Для порога важен замер после округления, даже если на площадке просмотров больше', () => {
  const quote = { snapshotId: 31, views: 5099, billableViews: 5000, minPaidViews: 5050 };
  assert.equal(belowMinimum(quote), true);
  assert.equal(canSubmitQuote(quote), false);
  assert.equal(canSubmitQuote({ ...quote, billableViews: 5100, views: 5150 }), true);
});
