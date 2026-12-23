import assert from 'node:assert/strict';
import test from 'node:test';
import { boardOffers, budgetUsagePercent, campaignAvailability, exhaustedBudget, BUDGET_NOTICE } from '../src/shared/offerAvailability.mjs';
import { videoReminder } from '../src/shared/workReminder.js';
import { applicationStats, exhaustedCampaigns } from '../src/components/AppHome/homeStats.js';
import { canRevise } from '../src/shared/workRevision.mjs';

const now = new Date('2027-01-15T12:00:00Z');
const closed = { status: 'ACTIVE', budgetKopecks: 100000, spentKopecks: 100000, remainingKopecks: 0 };

test('Остаток в один цент не округляет расход до 100% на карточках и в аналитике', () => {
  assert.equal(budgetUsagePercent(45_954, 100_000), 46);
  assert.equal(budgetUsagePercent(99_999, 100_000), 99);
  assert.equal(budgetUsagePercent(99_999, 100_000, 1), 99.9);
  assert.equal(budgetUsagePercent(100_000, 100_000), 100);
  assert.equal(budgetUsagePercent(0, 100_000), 0);
  assert.equal(budgetUsagePercent(0, 0), null);
  assert.equal(budgetUsagePercent(null, 100_000), null);
});

test('На доске остаются опубликованные офферы с нулевым остатком и гостевые карточки', () => {
  const guest = { publicId: 'G', remainingKopecks: 0 };
  const offer = { publicId: 'A', ...closed };
  const hidden = ['PAUSED', 'COMPLETED', 'DRAFT'].map((status) => ({ publicId: status, status }));
  assert.deepEqual(boardOffers([guest, offer, ...hidden]), [guest, offer]);
  for (const row of [guest, offer, { budgetExhausted: true }]) {
    assert.deepEqual(campaignAvailability(row), {
      open: false, label: 'Бюджет исчерпан', notice: 'Бюджет исчерпан. Приём заявок возобновится после пополнения.',
    });
  }
});

test('Нулевой остаток закрывает новую подачу для обеих моделей, после пополнения приём открыт', () => {
  for (const paymentModel of ['CONTINUOUS', 'SNAPSHOT']) {
    const row = { ...closed, paymentModel, acceptingApplications: false, budgetExhausted: true };
    assert.equal(campaignAvailability(row).notice, BUDGET_NOTICE);
    const funded = { ...row, budgetKopecks: 100001, remainingKopecks: 1, budgetExhausted: false };
    assert.equal(campaignAvailability(funded).open, false);
    assert.equal(campaignAvailability({ ...funded, acceptingApplications: true }).open, true);
  }
});

test('Ручная пауза, черновик, завершение или срок приёма важнее статуса бюджета', () => {
  for (const condition of [
    { status: 'PAUSED' }, { status: 'COMPLETED' }, { status: 'DRAFT' },
    { startsAt: '2027-02-01T10:00:00Z' }, { endsAt: '2027-01-01T10:00:00Z' },
  ]) {
    for (const remainingKopecks of [0, 100]) {
      const state = campaignAvailability({ ...closed, ...condition, remainingKopecks, budgetExhausted: true }, now);
      assert.equal(state.open, false);
      assert.equal(state.notice, undefined);
    }
  }
});

test('Прежняя выдача без остатка использует точные суммы. Неизвестный бюджет не считается исчерпанным', () => {
  assert.ok(exhaustedBudget({ ...closed, remainingKopecks: undefined }));
  assert.equal(exhaustedBudget({ budgetKopecks: 100000, spentKopecks: 99999 }), false);
  assert.equal(exhaustedCampaigns([closed, { status: 'ACTIVE', remainingKopecks: null }, { status: 'PAUSED', remainingKopecks: 0 }]), 1);
});

test('Для IN_PROGRESS не зовём прикрепить ролик, для PENDING сохраняем доработку', () => {
  const work = { status: 'IN_PROGRESS', campaignBudgetExhausted: true };
  const pending = { id: 'W', status: 'PENDING', campaignBudgetExhausted: true, revisionCount: 1, revisionRequestedAt: now.toISOString() };
  assert.deepEqual(videoReminder(work, now), { tone: 'closed', text: BUDGET_NOTICE });
  assert.equal(videoReminder({ ...work, campaignBudgetExhausted: false }, now).tone, 'calm');
  assert.notEqual(videoReminder({ ...work, campaignEndsAt: '2027-01-10T00:00:00Z' }, now).text, BUDGET_NOTICE);
  assert.ok(canRevise(pending));
  assert.equal(applicationStats([pending, work]).awaitingVideo, 0);
  assert.equal(applicationStats([pending, work]).revisions, 1);
});
