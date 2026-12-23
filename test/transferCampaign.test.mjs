import assert from 'node:assert/strict';
import test from 'node:test';
import { formatRubles } from '../src/shared/money.js';
import { campaignBudget } from '../src/components/CampaignEditor/campaignBudget.mjs';
import {
  canReceiveCampaign, isTransferAdmin, matchesTransferResult, transferOptions, transferRequest, validTransferSummary,
} from '../src/components/CampaignEditor/transferCampaign.mjs';

const campaign = {
  id: 'offer', customerId: 7, version: 0, status: 'ACTIVE', applicationsCount: 82, handedOff: false,
  budgetKopecks: 100000, spentKopecks: 45954, remainingKopecks: 54046, transferredBudgetKopecks: 0,
};
const empty = { ...campaign, applicationsCount: 0, spentKopecks: 0, remainingKopecks: 100000 };
const customer = { id: 8, role: 'CUSTOMER' };

test('Для передачи с историей нужны суперадмин и другой заказчик', () => {
  assert.ok(isTransferAdmin('SUPER_ADMIN'));
  for (const role of ['ADMIN', 'CUSTOMER', 'CREATOR', 'FINANCE_MANAGER', null]) {
    assert.equal(isTransferAdmin(role), false);
  }
  assert.ok(canReceiveCampaign(customer, 7, true));
  assert.equal(transferRequest(campaign, { ...customer, id: 7 }, true), null);
  for (const role of ['ADMIN', 'SUPER_ADMIN', 'CREATOR', 'FINANCE_MANAGER', null]) {
    assert.equal(transferRequest(campaign, { ...customer, role }, true), null);
  }
});

test('У кампании с 82 откликами сохраняется весь лимит 1 000 $, включая расход и остаток', () => {
  const amounts = [campaign.budgetKopecks, campaign.spentKopecks, campaign.remainingKopecks];
  assert.deepEqual(amounts.map((n) => formatRubles(n).replaceAll('\u00a0', ' ')),
    ['1 000 $', '459,54 $', '540,46 $']);
  const options = transferOptions(campaign);
  assert.equal(options.preserve, true);
  assert.equal(options.canFund, false);
  // Даже если от другого режима осталась введённая сумма, новый бюджет не отправляется.
  assert.deepEqual(transferRequest(campaign, customer, options.preserve, 54046), {
    url: '/api/superadmin/campaigns/offer/transfer-with-history',
    body: {
      userId: 8, expectedOwnerId: 7, expectedVersion: 0, expectedBudgetKopecks: 100000,
      expectedSpentKopecks: 45954, expectedApplicationsCount: 82,
    },
  });
  assert.equal(transferRequest(campaign, customer, false, 100000), null);
});

test('Неполные данные или расхождение на один цент блокируют подтверждение', () => {
  for (const fields of [
    { version: null }, { customerId: undefined }, { applicationsCount: null },
    { spentKopecks: null }, { remainingKopecks: 54045 }, { budgetKopecks: 100000.5 },
    { transferredBudgetKopecks: 100001 }, { spentKopecks: -1, remainingKopecks: 100001 },
  ]) {
    const invalid = { ...campaign, ...fields };
    assert.equal(validTransferSummary(invalid), false);
    assert.equal(transferRequest(invalid, customer, true), null);
  }
});

test('Нулевой остаток или пауза не отменяют передачу с историей', () => {
  for (const status of ['PAUSED', 'COMPLETED']) {
    const spent = { ...campaign, status, remainingKopecks: 0, spentKopecks: 100000 };
    const request = transferRequest(spent, customer, true);
    assert.equal(request.body.expectedSpentKopecks, 100000);
    assert.equal(request.body.expectedBudgetKopecks, 100000);
    assert.equal('status' in request.body, false);
  }
});

test('У кампании на паузе с нулевым лимитом сохраняются отклики и право повторной передачи с историей', () => {
  const zero = { ...campaign, status: 'PAUSED', budgetKopecks: 0, spentKopecks: 0, remainingKopecks: 0 };
  for (const row of [zero, { ...zero, applicationsCount: 0, handedOff: true }]) {
    assert.equal(transferOptions(row).preserve, true);
    assert.equal(transferOptions(row).legacy, false);
    const request = transferRequest(row, customer, true);
    assert.equal(request.body.expectedBudgetKopecks, 0);
    assert.equal(request.body.expectedApplicationsCount, row.applicationsCount);
    assert.equal(transferRequest(row, customer, false, 100000), null);
    const result = { ...row, version: 1, handedOff: true, customerId: customer.id };
    assert.equal(matchesTransferResult(row, customer, true, result), true);
  }
});

test('Подтверждение требует обновлённую карточку того же оффера, правильного заказчика и сохранённый лимит', () => {
  const saved = { ...campaign, customerId: customer.id, version: 1, transferredBudgetKopecks: 100000, handedOff: true };
  assert.equal(matchesTransferResult(campaign, customer, true, saved), true);
  for (const result of [
    null, { ...saved, id: 'other' }, { ...saved, customerId: 7 }, { ...saved, version: 0 }, { ...saved, handedOff: false },
    { ...saved, status: 'PAUSED' }, { ...saved, applicationsCount: 0 },
    { ...saved, transferredBudgetKopecks: 54046 }, { ...saved, remainingKopecks: 54045 },
    { ...saved, spentKopecks: 0, remainingKopecks: 100000 },
  ]) {
    assert.equal(matchesTransferResult(campaign, customer, true, result), false);
  }
  const oldFlow = { ...empty, customerId: customer.id, budgetKopecks: 0, remainingKopecks: 0, status: 'PAUSED' };
  assert.equal(matchesTransferResult(empty, customer, false, oldFlow), true);
});

test('Без откликов текущий бюджет сохраняется по умолчанию, возврат доступен до первой передачи с резервом', () => {
  assert.equal(transferOptions(empty).preserve, true);
  assert.equal(transferOptions(empty).legacy, true);
  assert.deepEqual(transferRequest(empty, customer, false, 90000), {
    url: '/api/superadmin/campaigns/offer/transfer', body: { userId: 8, budgetKopecks: 90000 },
  });
  const next = { ...empty, transferredBudgetKopecks: 80000, version: 2, customerId: 8 };
  const another = { ...customer, id: 10 };
  assert.equal(transferOptions(next).legacy, false);
  assert.equal(transferRequest(next, another, false), null);
  assert.equal(transferRequest(next, another, true).body.expectedBudgetKopecks, 100000);
});

test('Черновик и кампания без бюджета и откликов используют прежнюю передачу', () => {
  const draft = { ...empty, status: 'DRAFT', budgetKopecks: null, remainingKopecks: 0 };
  const paused = { ...draft, status: 'PAUSED', budgetKopecks: 0 };
  for (const row of [draft, paused]) {
    assert.equal(transferOptions(row).preserve, false);
    assert.equal(transferRequest(row, customer, true), null);
    assert.deepEqual(transferRequest(row, customer, false, 0).body, { userId: 8 });
  }
  assert.deepEqual(transferRequest(draft, customer, false, 75000).body, { userId: 8 });
  assert.deepEqual(transferRequest(paused, customer, false, 75000).body, { userId: 8, budgetKopecks: 75000 });
});

test('Заказчик с пустым кошельком может сохранить переданный лимит 1 000 $, но не увеличить и не вернуть его', () => {
  const { availableKopecks, budgetError } = campaignBudget({
    campaign: { ...campaign, transferredBudgetKopecks: 100000 },
    wallet: { balanceKopecks: 0 }, ownsWallet: true, minBudgetKopecks: 10000,
  });
  assert.equal(availableKopecks, 100000);
  assert.equal(budgetError(100000), '');
  assert.match(budgetError(100001), /Не хватает/);
  for (const amount of [0, 45954, 54046, 99999]) {
    assert.match(budgetError(amount), /переданного лимита/);
  }
});

test('Вернуть можно только свободный остаток пополнения сверх переданного лимита', () => {
  const { budgetError } = campaignBudget({
    campaign: { ...campaign, transferredBudgetKopecks: 100000, budgetKopecks: 120000, spentKopecks: 105000 },
    wallet: { balanceKopecks: 100 }, ownsWallet: true,
  });
  assert.match(budgetError(100000), /уже начисленного/);
  assert.equal(budgetError(105000), '');
  assert.equal(budgetError(120100), '');
  assert.match(budgetError(120101), /Не хватает/);
  const regular = campaignBudget({ campaign: empty, ownsWallet: false, minBudgetKopecks: 1000 });
  assert.equal(regular.budgetError(0), '');
  assert.match(regular.budgetError(999), /Минимальный бюджет/);
});
