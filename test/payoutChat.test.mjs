import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeChatCode, validChatCode, payoutChatUrl } from '../src/components/FinancePayouts/payoutChat.mjs';

test('finance opens only the private moderation bot and never an account transfer link', () => {
  const start = 'paylink_' + 'b'.repeat(32);
  assert.equal(payoutChatUrl('@admin_bot', start), 'https://t.me/admin_bot?start=' + start);
  assert.equal(payoutChatUrl('admin_bot'), 'https://t.me/admin_bot?start=payouts');
  assert.equal(payoutChatUrl('admin_bot', 'studio_link'), null);
  assert.equal(payoutChatUrl('admin_bot', start + '&next=other'), null);
  assert.equal(payoutChatUrl('invalid/path', start), null);
  assert.equal(payoutChatUrl(null), null);
});

test('accepts a pasted eight-digit Telegram code, rejects partial and malformed values', () => {
  assert.equal(normalizeChatCode(' 1234-5678 '), '12345678');
  assert.equal(validChatCode('12345678'), true);
  for (const value of ['123456', '12X45678', '012345678', '']) assert.equal(validChatCode(value), false);
});
