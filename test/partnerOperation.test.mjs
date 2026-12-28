import test from 'node:test';
import assert from 'node:assert/strict';
import { partnerOperation } from '../src/shared/partnerOperation.mjs';

const tx = { type: 'REFERRAL_REWARD', publicId: 'REWARD01', amountKopecks: 75 };
const reward = {
  publicId: tx.publicId, sourcePublicId: 'PAYOUT01', role: 'CREATOR', referralName: 'Алексей',
  sourceType: 'PAYOUT', sourceTypeDescription: 'Выплата', commissionKopecks: 1000,
  rateBps: 750, rewardKopecks: 75,
};

test('история креатора показывает ставку на момент начисления и отдельный номер выплаты', () => {
  const unrelated = { ...reward, publicId: 'REWARD02', sourcePublicId: tx.publicId, rateBps: 1500 };
  const facts = partnerOperation(tx, [unrelated, reward]);
  assert.equal(facts.ratePercent, 7.5);
  assert.equal(facts.commissionKopecks, 1000);
  assert.equal(facts.sourcePublicId, 'PAYOUT01');
  assert.equal(facts.role, 'CREATOR');
  assert.equal(facts.referralName, 'Алексей');
});

test('при отсутствии архивной ставки не подставляется текущий процент', () => {
  const legacy = { ...reward, sourceType: 'TOP_UP', role: 'CUSTOMER', rateBps: null };
  const facts = partnerOperation(tx, [legacy]);
  assert.equal(facts.ratePercent, null);
  assert.equal(facts.role, 'CUSTOMER');
  assert.equal(facts.sourceType, 'TOP_UP');
});

test('несовпадающие или неполные данные не подменяют сведения из кошелька', () => {
  assert.equal(partnerOperation(tx, undefined), null);
  assert.equal(partnerOperation(tx, []), null);
  assert.equal(partnerOperation({ ...tx, publicId: reward.sourcePublicId }, [reward]), null);
  assert.equal(partnerOperation({ ...tx, type: 'EARNING' }, [reward]), null);
  assert.equal(partnerOperation({ ...tx, amountKopecks: 100 }, [reward]), null);
});
