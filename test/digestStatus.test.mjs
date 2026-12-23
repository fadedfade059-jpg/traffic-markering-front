import assert from 'node:assert/strict';
import test from 'node:test';
import { digestStatusView } from '../src/components/AdminDashboard/digestStatus.mjs';

const now = new Date('2027-01-01T07:02:00Z');
const connected = {
  botUsername: 'demo_bot', recipient: 'private-recipient', connected: true,
  deliveryStatus: 'NONE', reportDay: null, attempts: 0, retryAt: null,
};
const claim = {
  ...connected, reportDay: '2026-12-31', deliveryStatus: 'UNCONFIRMED',
  attempts: 1, retryAt: '2027-01-01T07:05:00Z',
};

test('missing or older responses do not imply a disconnected subscription or a successful report', () => {
  for (const value of [null, {}, { botUsername: 'demo_bot' }, { ...claim, connected: false }]) {
    assert.match(digestStatusView(value, now).title, /неизвестен/);
  }
  const old = digestStatusView({ botUsername: 'demo_bot', recipient: 'private-recipient' }, now);
  assert.match(old.delivery, /неизвестен/);
  assert.match(digestStatusView({ connected: false, botUsername: 'demo_bot' }, now).title, /не подключена/);
  assert.match(digestStatusView({ ...connected, botUsername: null }, now).title, /недоступен/);
});

test('invite and manual confirmation have distinct labels without any recipient details', () => {
  const invite = { connected: false, expiresAt: '2027-01-01T07:10:00Z' };
  const pending = { ...invite, pendingRecipient: 'private-recipient', pendingId: 'private-id' };
  assert.match(digestStatusView(invite, now).title, /Завершите/);
  assert.match(digestStatusView(pending, now).title, /Подтвердите/);
  assert.match(digestStatusView(pending, new Date(invite.expiresAt)).title, /неизвестен/);
  for (const value of [connected, claim, pending]) {
    assert.doesNotMatch(JSON.stringify(digestStatusView(value, now)), /private-|demo_bot/);
  }
});

test('the next regular run switches at 10:00 Moscow regardless of the device time zone', () => {
  const before = digestStatusView(connected, new Date('2027-01-01T06:59:59Z'));
  assert.match(before.title, /сегодня в 10:00 МСК/);
  assert.match(before.delivery, /ещё не было/);
  assert.match(digestStatusView(connected, now).title, /завтра в 10:00 МСК/);
  assert.match(digestStatusView(connected, new Date('2027-01-01T21:00:00Z')).title, /сегодня/);
});

test('report day is the reported day and only a coherent acknowledgement means Telegram accepted it', () => {
  const sent = { ...claim, deliveryStatus: 'SENT', retryAt: null, attempts: 2 };
  const view = digestStatusView(sent, now);
  assert.equal(view.delivery, 'Telegram принял сводку за 31.12.2026');
  assert.equal(view.attempts, 2);
  assert.equal(view.retry, undefined);
  for (const invalid of [
    { attempts: 0 }, { attempts: 4 }, { reportDay: null }, { reportDay: '2026-02-29' },
    { reportDay: '2027-01-01' }, { deliveryStatus: 'UNKNOWN' }, { retryAt: claim.retryAt },
  ]) {
    assert.match(digestStatusView({ ...sent, ...invalid }, now).delivery, /неизвестен/);
  }
});

test('unconfirmed attempts allow a retry only before the third attempt and within the Moscow dispatch day', () => {
  assert.match(digestStatusView(claim, now).retry, /10:05 МСК/);
  assert.match(digestStatusView({ ...claim, retryAt: Date.parse(claim.retryAt) / 1000 }, now).retry, /10:05 МСК/);
  assert.match(digestStatusView(claim, new Date(claim.retryAt)).retry, /До конца дня/);
  for (const value of [
    { attempts: 3 }, { retryAt: '2027-01-01T21:01:00Z' }, { retryAt: null },
    { reportDay: '2026-12-30' }, { retryAt: 'invalid' },
  ]) {
    const view = digestStatusView({ ...claim, ...value }, now);
    assert.match(view.delivery, /не подтверждена/);
    assert.equal(view.retry, undefined);
  }
  assert.equal(digestStatusView(claim, new Date('2027-01-01T21:00:00Z')).retry, undefined);
});
