import test from 'node:test';
import assert from 'node:assert/strict';
import {
  capturePromoLanding, forgetPromo, normalizePromo, pendingPromo, promoDestination, promoRequest, topUpQuote, validPromo,
} from '../src/shared/promo.mjs';
import { payoutQuote } from '../src/shared/payout.mjs';

const active = {
  role: 'CREATOR', code: 'SAMPLE-25', state: 'ACTIVE', limitKopecks: 700,
  usedKopecks: 150, reservedKopecks: 300, remainingKopecks: 250,
};
const customer = { ...active, role: 'CUSTOMER', usedKopecks: 0, reservedKopecks: 0, remainingKopecks: 700 };
const wallet = {
  payoutAvailable: true, balanceKopecks: 10000, minPayoutKopecks: 1000, commissionPercent: 10,
  payoutNetworks: [{ network: 'BEP20', networkFeeKopecks: 300 }],
};

test('код нормализуется, источник ручного ввода отличается от кода в ссылке', () => {
  assert.deepEqual(promoRequest(' sample-25 ', 'SAMPLE-25'), { code: 'SAMPLE-25', fromLink: true });
  assert.deepEqual(promoRequest('code_1', 'sample-25'), { code: 'CODE_1', fromLink: false });
  assert.deepEqual(promoRequest('200', ''), { code: '200', fromLink: false });
  assert.equal(normalizePromo('d'.repeat(18)), 'D'.repeat(18));
  for (const bad of [null, 100, 'ac', 'a'.repeat(19), 'A$3', 'АБВ', 'a b', 'aßc']) {
    assert.equal(promoRequest(bad, ''), null);
  }
});

test('подстановка не меняет src, ref, роль и якорь, дублирующийся promo не активируется', t => {
  const values = new Map();
  const url = 'http://localhost/register?role=CREATOR&src=demo&promo=demo_1&ref=OLD1#step';
  globalThis.window = {
    location: { href: url },
    history: { replaceState: (state, blank, href) => { window.location.href = href; } },
    sessionStorage: { setItem: (k,v) => values.set(k,v), getItem: k => values.get(k), removeItem: k => values.delete(k) },
  };
  t.after(() => { forgetPromo(); delete globalThis.window; });
  capturePromoLanding();
  assert.equal(window.location.href, 'http://localhost/register?role=CREATOR&src=demo&ref=OLD1#step');
  assert.equal(pendingPromo(), 'DEMO_1');
  window.location.href = 'http://localhost/?promo=one&promo=two';
  capturePromoLanding();
  assert.equal(pendingPromo(), '');
  window.sessionStorage = null;
  window.location.href = 'http://localhost/?promo=demo';
  capturePromoLanding();
  assert.equal(pendingPromo(), 'DEMO');
  forgetPromo();
  assert.equal(pendingPromo(), '');
});

test('переход в кошелёк только по роли и при доступной вкладке', () => {
  assert.equal(promoDestination('CREATOR', tab => tab === 'EARNINGS'), '/app/earnings');
  assert.equal(promoDestination('CUSTOMER', tab => tab === 'WALLET'), '/app/wallet');
  assert.equal(promoDestination('CREATOR', () => false), null);
  assert.equal(promoDestination('SUPER_ADMIN', () => true), null);
});

test('скидка при выводе берётся из доступного остатка, сумма сети и минимум не меняются', () => {
  assert.deepEqual(payoutQuote(wallet, 'BEP20', 10000, active), {
    commissionKopecks: 750, discountKopecks: 250, networkFeeKopecks: 300, transferKopecks: 8950,
  });
  assert.equal(payoutQuote(wallet, 'BEP20', 1005, active).transferKopecks, 705);
  assert.ok(payoutQuote(wallet, 'BEP20', 999, active).error);
  assert.ok(payoutQuote({ ...wallet, payoutAvailable: false }, 'BEP20', 1000, active).error);
  assert.ok(payoutQuote({ ...wallet, minPayoutKopecks: 1 }, 'BEP20', 300, active).error);
  assert.ok(payoutQuote(wallet, 'TRC20', 10000, active).error);
});

test('первое пополнение покрывает только комиссию, полностью или до лимита, включая округление', () => {
  assert.deepEqual(topUpQuote(10000,10,customer), { commissionKopecks:300, discountKopecks:700, transferKopecks:10300 });
  assert.deepEqual(topUpQuote(1005,10,customer), { commissionKopecks:0, discountKopecks:101, transferKopecks:1005 });
  assert.deepEqual(topUpQuote(10000,10,{...customer,limitKopecks:null,remainingKopecks:null}),
    { commissionKopecks:0, discountKopecks:1000, transferKopecks:10000 });
  for (const amount of [null, undefined, -1, 0, 100.5, Infinity, Number.MAX_SAFE_INTEGER]) assert.equal(topUpQuote(amount,10,customer), null);
});

test('чужая роль, незавершённое и неактивное состояние не дают скидку', () => {
  const ordinary = payoutQuote(wallet,'BEP20',10000);
  for (const state of ['NONE','WAITING','RESERVED','USED','EXPIRED','REVIEW','DECLINED','UNKNOWN']) {
    assert.deepEqual(payoutQuote(wallet,'BEP20',10000,{...active,state}), ordinary);
    assert.deepEqual(topUpQuote(10000,10,{...customer,state}), topUpQuote(10000,10));
  }
  assert.deepEqual(payoutQuote(wallet,'BEP20',10000,customer), ordinary);
  assert.deepEqual(topUpQuote(10000,10,active), topUpQuote(10000,10));
  for (const bad of [null, undefined, -10, 800]) assert.equal(validPromo({...active,remainingKopecks:bad},'CREATOR'), false);
});
