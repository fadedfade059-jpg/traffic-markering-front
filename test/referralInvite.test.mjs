import test from 'node:test';
import assert from 'node:assert/strict';
import {
  forgetReferralCode,
  invitationPath,
  registrationReferralCode,
  rememberReferralCode,
  storedReferralCode,
} from '../src/shared/referralInvite.mjs';

test('Одна ссылка ведёт к выбору роли и не позволяет передать дополнительные параметры', () => {
  assert.equal(invitationPath(' abCd1234 '), '/register?ref=ABCD1234');
  assert.equal(invitationPath('ABCD&role=CUSTOMER'), '/register');
  assert.equal(invitationPath('A'.repeat(17)), '/register');
});

test('Код в ссылке приоритетнее сохранённого. После входа приглашение удаляется', (t) => {
  const values = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  } });

  rememberReferralCode('First001');
  assert.equal(registrationReferralCode(null), 'FIRST001');
  assert.equal(registrationReferralCode('second02'), 'SECOND02');
  assert.equal(registrationReferralCode('invalid!'), '');
  forgetReferralCode();
  assert.equal(storedReferralCode(), '');

  values.set('referral_invite', JSON.stringify({ code: 'FIRST001', savedAt: Date.now() - 31 * 86400000 }));
  assert.equal(storedReferralCode(), '');
  values.set('referral_invite', JSON.stringify({ code: 'FIRST001' }));
  assert.equal(storedReferralCode(), '');
  values.set('referral_invite', 'broken');
  assert.equal(storedReferralCode(), '');
});
