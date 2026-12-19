import assert from 'node:assert/strict';
import test from 'node:test';
import { payoutStats } from '../src/components/AppHome/homeStats.js';
import {
  isClaimed, netPayout, payoutActions, payoutAddress, payoutDate, payoutDue,
  payoutHashError, pendingFirst, totalPayout,
} from '../src/shared/payoutQueue.mjs';

const transaction = {
  publicId: 'Q123',
  type: 'PAYOUT',
  status: 'PENDING',
  amountKopecks: -10_000,
  createdAt: '2026-12-25T21:15:00Z',
};
const transfer = {
  network: 'BEP20',
  walletAddress: '0x' + '1'.repeat(40),
  transferKopecks: 8700,
  commissionKopecks: 1000,
  networkFeeKopecks: 300,
};
const assigned = { ...transfer, claimedById: 7, claimedAt: '2026-12-26T12:00:00.123456Z' };
const none = { claim: false, reject: false, send: false, release: false };

test('only the claimant may mark sent or release, and the original timestamp is required', () => {
  assert.deepEqual(payoutActions({ transaction, transfer }, 7), { ...none, claim: true, reject: true });
  assert.equal(isClaimed(transfer), false);
  assert.equal(isClaimed(assigned), true);
  assert.deepEqual(payoutActions({ transaction, transfer: assigned }, 7), { ...none, send: true, release: true });
  assert.deepEqual(payoutActions({ transaction, transfer: assigned }, 8), none);
  for (const missing of [{ claimedAt: null }, { claimedById: null }]) {
    const partial = { ...assigned, ...missing };
    assert.deepEqual(payoutActions({ transaction, transfer: partial }, 7), none);
    assert.equal(isClaimed(partial), true);
  }
});

test('SENT and closed payouts cannot be paid or rejected, even when still assigned', () => {
  for (const status of ['SENT', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'EXPIRED']) {
    const tx = { ...transaction, status };
    assert.deepEqual(payoutActions({ transaction: tx, transfer: assigned }, 7), none);
    assert.deepEqual(payoutActions({ transaction: tx, transfer }, 7), none);
    assert.equal(payoutDue(tx), null);
  }
  for (const type of ['TOP_UP', 'WITHDRAWAL']) {
    const tx = { ...transaction, type };
    assert.deepEqual(payoutActions({ transaction: tx, transfer }, 7), none);
    assert.equal(payoutDue(tx), null);
  }
});

test('network and amount must be present for a transfer, TRON address only applies to TRC20', () => {
  const tronAddress = 'T' + '1'.repeat(33);
  assert.equal(payoutAddress({ tronAddress }), tronAddress);
  assert.equal(payoutAddress({ network: 'TON', tronAddress }), null);
  for (const invalid of [
    { network: null }, { network: 'OTHER' }, { walletAddress: null },
    { networkFeeKopecks: null }, { commissionKopecks: -10 }, { transferKopecks: 9999 },
    { network: 'TON', walletAddress: tronAddress }, { transferKopecks: 0 }, { transferKopecks: null },
  ]) {
    assert.equal(payoutActions({ transaction, transfer: { ...assigned, ...invalid } }, 7).send, false);
    assert.equal(payoutActions({ transaction, transfer: { ...transfer, ...invalid } }, 7).claim, false);
  }
  const old = { ...assigned, network: 'TRC20', tronAddress, walletAddress: null, networkFeeKopecks: 0, transferKopecks: 9000 };
  assert.equal(payoutActions({ transaction, transfer: old }, 7).send, true);
  const ton = { ...assigned, network: 'TON', walletAddress: 'UQ' + 'a'.repeat(46), networkFeeKopecks: 350, transferKopecks: 8650 };
  assert.equal(payoutActions({ transaction, transfer: ton }, 7).send, true);
});

test('net totals exclude sent payouts from the send queue and preserve historical fees', () => {
  const rows = [
    { ...transaction, ...transfer },
    { ...transaction, transferKopecks: 9000, networkFeeKopecks: 0 },
    { ...transaction, status: 'SENT', transferKopecks: 8650 },
    { ...transaction, status: 'CONFIRMED', transferKopecks: 8450 },
    { ...transaction, status: 'CANCELLED', transferKopecks: 9300 },
  ];
  assert.deepEqual(payoutStats(rows), { open: 3, pendingKopecks: 17700, paidKopecks: 8450 });
  for (const invalid of [undefined, null, 0, -1, 0.1, '100', Number.MAX_SAFE_INTEGER + 1]) {
    const row = { ...transaction, transferKopecks: invalid };
    assert.equal(netPayout(row), null);
    assert.equal(totalPayout([...rows, row], 'PENDING'), null);
  }
});

test('the 168-hour deadline starts at creation and changes warning exactly at 24 hours and zero', () => {
  const tx = { ...transaction, ...assigned };
  const expected = '2027-01-01T21:15:00.000Z';
  const end = Date.parse(expected);
  assert.deepEqual(payoutDue(tx, end - 86_400_001), { dueAt: expected, urgency: 'normal' });
  assert.equal(payoutDue(tx, end - 86_400_000).urgency, 'soon');
  assert.equal(payoutDue(tx, end).urgency, 'overdue');
  const override = { ...tx, dueAt: '2027-01-02T21:15:00Z' };
  assert.equal(payoutDue(override, end).urgency, 'soon');
  assert.match(payoutDate(expected), /02\.01\.27.*00:15 МСК/);
});

test('oldest pending payouts come first, SENT stays after pending', () => {
  const rows = [
    { ...transaction, publicId: 'A', status: 'SENT' },
    { ...transaction, publicId: 'B', createdAt: '2026-12-28T15:00:00Z' },
    { ...transaction, publicId: 'C' },
  ];
  assert.deepEqual(rows.sort(pendingFirst).map((row) => row.publicId), ['C', 'B', 'A']);
});

test('hash field rejects empty values, spaces and control characters', () => {
  for (const invalid of ['', ' ', '0x', '0X', 'tx 01', 'tx\u000001', 't'.repeat(256)]) {
    assert.ok(payoutHashError(invalid));
  }
  assert.equal(payoutHashError(' 0x' + 'a'.repeat(64) + ' '), '');
});
