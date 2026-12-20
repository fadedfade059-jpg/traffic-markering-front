import test from 'node:test';
import assert from 'node:assert/strict';
import {
  breakdown, canRestoreEarning, fullRateTotal, matchesPreview, parseTotal, restoreInput, reviewTarget,
} from '../src/components/AdminFraud/earningReview.mjs';

const user = { role: 'SUPER_ADMIN', id: 8 };
const work = { id: 'clip', campaignId: 'offer', creatorId: 7, status: 'APPROVED', fraudStatus: 'VERIFIED' };
const quote = {
  applicationId: work.id, campaignId: work.campaignId, applicationVersion: 3,
  termsSource: 'LEGACY', canRestore: true, restorationLimitKopecks: 600,
  previousKopecks: 120, totalKopecks: 120, creditedKopecks: 70, creditNowKopecks: 0,
};

test('Предпросмотр различает доплату, остаток в холде и зачисление ранее начисленного', () => {
  assert.deepEqual(breakdown(quote), { delta: 0, pending: 50, canApply: false });
  assert.deepEqual(breakdown({ ...quote, creditNowKopecks: 50 }), { delta: 0, pending: 0, canApply: true });
  assert.deepEqual(breakdown({ ...quote, totalKopecks: 600, creditNowKopecks: 180 }),
    { delta: 480, pending: 350, canApply: true });
  assert.equal(breakdown({ ...quote, totalKopecks: 100 }), null);
  assert.equal(breakdown({ ...quote, creditNowKopecks: 51 }), null);
  assert.equal(breakdown({ ...quote, creditedKopecks: null }), null);
});

test('Для восстановления нужны права, разрешение сервера и однозначная связь с заявкой', () => {
  assert.equal(canRestoreEarning(user, work, quote), true);
  assert.equal(canRestoreEarning({ ...user, role: 'ADMIN' }, work, quote), false);
  assert.equal(canRestoreEarning({ ...user, id: work.creatorId }, work, quote), false);
  assert.equal(canRestoreEarning(user, { ...work, fraudStatus: 'FRAUD' }, quote), false);
  for (const fields of [{ campaignId: 'other' }, { applicationId: 'other' }, { canRestore: false },
    { termsSource: undefined }, { termsSource: 'SUBMISSION' }, { termsSource: 'REVIEWED' }]) {
    assert.equal(canRestoreEarning(user, work, { ...quote, ...fields }), false);
  }
});

test('Сверка принимает итог в центах и обоснование, без округления или повторной доплаты', () => {
  assert.equal(parseTotal(' 1,05 '), 105);
  assert.equal(parseTotal('1.2'), 120);
  for (const text of ['1.2.3', '1,006', '-2', '1e2', '5 $', '9007199254740991', '']) {
    assert.equal(parseTotal(text), null);
  }
  const evidence = 'Итог модерации, запись №4';
  assert.equal(restoreInput('1,20', evidence, quote), null);
  assert.equal(restoreInput('6,01', evidence, quote), null);
  assert.equal(restoreInput('6', '          ok', quote), null);
  assert.equal(restoreInput('6', 'a'.repeat(501), quote), null);
  const input = restoreInput('6', ' ' + evidence, quote);
  assert.deepEqual(input, { verifiedTotalKopecks: 600, evidence, confirmation: null });
  const result = { ...quote, totalKopecks: 600 };
  assert.equal(matchesPreview(quote, input, result), true);
  for (const changed of [{ applicationId: 'new' }, { campaignId: 'new' }, { applicationVersion: 4 },
    { previousKopecks: 130 }, { creditedKopecks: 80 }, { totalKopecks: 599 }]) {
    assert.equal(matchesPreview(quote, input, { ...result, ...changed }), false);
  }
});

test('Подстановка по ставке сверяет полный итог с лимитом сервера и не предлагает частичную выплату', () => {
  const example = { ...quote, previousViews: 3820, ratePerThousandKopecks: 75, restorationLimitKopecks: 286 };
  assert.equal(fullRateTotal(example), 286);
  for (const fields of [{ previousViews: null }, { ratePerThousandKopecks: 0 }, { canRestore: false },
    { termsSource: 'REVIEWED' }, { restorationLimitKopecks: 285 }, { previousKopecks: 286 }]) {
    assert.equal(fullRateTotal({ ...example, ...fields }), null);
  }
});

test('Прямая ссылка только задаёт фильтр и код. Сумма и решение из URL не принимаются', () => {
  assert.deepEqual(reviewTarget(new URLSearchParams('filter=legacy&work=TEST0001&amount=555&confirm=1')),
    { filter: 'legacy', search: 'TEST0001' });
  assert.deepEqual(reviewTarget(new URLSearchParams('filter=legacy&work=test%40example.com')),
    { filter: 'legacy', search: '' });
  assert.deepEqual(reviewTarget(new URLSearchParams()), { filter: 'attention', search: '' });
});
