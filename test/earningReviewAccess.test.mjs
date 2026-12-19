import assert from 'node:assert/strict';
import test from 'node:test';
import { canReviewEarning } from '../src/components/AdminFraud/earningReviewAccess.mjs';

const work = { creatorId: 7, status: 'APPROVED', creatorTrustLevel: 'NEW', fraudStatus: 'CLEAN' };

test('both administrator roles can review another creator’s approved work', () => {
  for (const role of ['ADMIN', 'SUPER_ADMIN']) {
    const user = { id: 8, role };
    assert.equal(canReviewEarning(user, work), true);
    assert.equal(canReviewEarning(user, { ...work, status: 'COMPLETED', fraudStatus: 'VERIFIED' }), true);
    assert.equal(canReviewEarning({ id: '7', role }, work), false);
    assert.equal(canReviewEarning({ role }, work), false);
    assert.equal(canReviewEarning(user, { ...work, creatorId: null }), false);
  }
});

test('other roles and missing sessions cannot open a recalculation', () => {
  for (const role of ['FINANCE_MANAGER', 'CREATOR', 'CUSTOMER', 'SERVICE']) {
    assert.equal(canReviewEarning({ role, id: 8 }, work), false);
  }
  assert.equal(canReviewEarning(null, work), false);
});

test('administrators cannot bypass moderation, reductions or fraud restrictions', () => {
  for (const override of [{ status: 'PENDING' }, { status: 'REJECTED' }, { payoutReductionPercent: 10 },
    { fraudStatus: 'SUSPICIOUS' }, { fraudStatus: 'FRAUD' }, { creatorTrustLevel: 'RESTRICTED' },
    { creatorTrustLevel: 'BLOCKED' }]) {
    assert.equal(canReviewEarning({ role: 'ADMIN', id: 8 }, { ...work, ...override }), false);
  }
});
