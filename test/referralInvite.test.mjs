import test from 'node:test';
import assert from 'node:assert/strict';
import {
  forgetReferralCode,
  invitationPath,
  loginWithReferral,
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

test('Вход через Telegram и возврат к выбору роли сохраняют приглашение без localStorage', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
    removeItem() {},
  } });
  rememberReferralCode('first001');
  assert.equal(registrationReferralCode(null), 'FIRST001');
  const login = loginWithReferral(registrationReferralCode('second02'));
  assert.equal(login, '/login?ref=SECOND02');
  const ref = new URL(login, 'https://offer.test').searchParams.get('ref');
  assert.equal(invitationPath(registrationReferralCode(ref)), '/register?ref=SECOND02');
  assert.equal(loginWithReferral('bad&role=CREATOR'), '/login');
  forgetReferralCode();
  assert.equal(storedReferralCode(), '');
});
