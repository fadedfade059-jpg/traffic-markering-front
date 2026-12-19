import test from 'node:test';
import assert from 'node:assert/strict';
import {
  networkTitle,
  parsePayoutAmount,
  payoutAddressError,
  payoutDeadline,
  payoutFee,
  payoutOptions,
  payoutQuote,
} from '../src/shared/payout.mjs';

const wallet = {
  payoutAvailable: true,
  balanceKopecks: 10_000,
  minPayoutKopecks: 1_000,
  commissionPercent: 10,
  payoutNetworks: [
    { network: 'BEP20', networkFeeKopecks: 300 },
    { network: 'TRC20', networkFeeKopecks: 550 },
    { network: 'TON', networkFeeKopecks: 350 },
  ],
};

test('a $100 payout deducts the platform share and exactly one fixed fee', () => {
  for (const [network, fee, net] of [['TRC20', 550, 8450], ['BEP20', 300, 8700], ['TON', 350, 8650]]) {
    assert.deepEqual(payoutQuote(wallet, network, 10_000), {
      commissionKopecks: 1000,
      networkFeeKopecks: fee,
      transferKopecks: net,
    });
  }
});

test('preview respects server rates, cent rounding and the gross minimum', () => {
  assert.equal(payoutQuote(wallet, 'TRC20', 1000).transferKopecks, 350);
  assert.equal(payoutQuote(wallet, 'BEP20', 1005).transferKopecks, 604);
  const updated = { ...wallet, commissionPercent: 5, payoutNetworks: [{ network: 'TON', networkFeeKopecks: 400 }] };
  assert.equal(payoutQuote(updated, 'TON', 1000).transferKopecks, 550);
  assert.ok(payoutQuote(updated, 'TRC20', 1000).error);
});

test('only known networks with unambiguous valid wallet prices can be selected', () => {
  assert.deepEqual(payoutOptions(wallet).map((option) => option.network), ['TRC20', 'BEP20', 'TON']);
  assert.deepEqual(payoutOptions({}), []);
  assert.deepEqual(payoutOptions({ payoutNetworks: [
    { network: 'SPL', networkFeeKopecks: 1 },
    { network: 'TRC20', networkFeeKopecks: -1 },
    { network: 'BEP20' },
    { network: 'TON', networkFeeKopecks: 350 },
    { network: 'TON', networkFeeKopecks: 300 },
  ] }), []);
  assert.ok(payoutQuote(wallet, 'ERC20', 1000).error);
  assert.ok(payoutQuote(wallet, '', 1000).error);
});

test('pasting malformed amounts does not silently change the requested withdrawal', () => {
  for (const invalid of ['', '-10', '1e2', '10.025', '1,2.3', '4 2', '0xFF', '9007199254740991']) {
    assert.equal(parsePayoutAmount(invalid), null);
  }
  assert.equal(parsePayoutAmount('1 234,50'), 123450);
  assert.equal(parsePayoutAmount(' 50.03 '), 5003);
});

test('invalid amounts and stale, blocked or nonpositive payouts cannot be submitted', () => {
  for (const cents of [null, 0, -2000, 999, 1000.5, 10_001, Number.POSITIVE_INFINITY]) {
    assert.ok(payoutQuote(wallet, 'TON', cents).error);
  }
  for (const change of [{ payoutAvailable: false }, { commissionPercent: undefined }, { commissionPercent: 100 }]) {
    assert.ok(payoutQuote({ ...wallet, ...change }, 'TON', 1000).error);
  }
  const tinyWallet = { ...wallet, minPayoutKopecks: 1 };
  assert.ok(payoutQuote(tinyWallet, 'BEP20', 333).error);
  assert.equal(payoutQuote(tinyWallet, 'BEP20', 334).transferKopecks, 1);
});

test('client checks address shapes per network before server checksum validation', () => {
  const shapes = { TRC20: 'T' + 'a'.repeat(33), BEP20: '0x' + 'A1'.repeat(20), TON: 'UQ' + 'a-'.repeat(23) };
  for (const [network, value] of Object.entries(shapes)) {
    assert.equal(payoutAddressError(network, ' ' + value + ' '), '');
    for (const other of Object.keys(shapes).filter((key) => key !== network)) {
      assert.ok(payoutAddressError(network, shapes[other]));
    }
    assert.ok(payoutAddressError(network, value.slice(1)));
  }
  assert.ok(payoutAddressError('BEP20', '0x' + '0'.repeat(40)));
  assert.ok(payoutAddressError('TRC20', 'T' + '0'.repeat(33)));
  assert.ok(payoutAddressError('TON', 'kQ' + 'a'.repeat(46)));
  assert.ok(payoutAddressError('TON', 'UQ' + '/_'.repeat(23)));
  assert.equal(payoutAddressError('TON', 'EQ' + 'a/'.repeat(23)), '');
});

test('historical TRON payouts, USDT formatting and 168-hour deadlines', () => {
  assert.equal(networkTitle(null), 'TRON (TRC-20)');
  assert.equal(networkTitle('BEP20'), 'BNB Smart Chain (BEP-20)');
  assert.equal(networkTitle('TON'), 'TON');
  assert.equal(payoutFee(550), '5,50 USDT');
  assert.equal(payoutFee(-550), '—');
  assert.equal(payoutDeadline('2026-03-26T14:30:00+03:00'), '2026-04-02T11:30:00.000Z');
  assert.equal(payoutDeadline(null), null);
  assert.equal(payoutDeadline('unknown'), null);
});
