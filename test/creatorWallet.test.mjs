import test from 'node:test';
import assert from 'node:assert/strict';
import {walletSummary, reductionOf, chartParts, isPartialCredit} from '../src/components/CreatorEarnings/walletSummary.mjs';

const now = Date.parse('2026-03-01T10:00:00Z');
const wallet = {balanceKopecks: 12000, pendingKopecks: 5800, reservedKopecks: 4000, paidOutKopecks: 3000};
const paid = {type:'PAYOUT', status:'CONFIRMED', amountKopecks:-3000, transferKopecks:2400};
const open = {type:'PAYOUT', status:'PENDING', amountKopecks:-4000, transferKopecks:3300};
const hold = {amountKopecks:3400, approvedAt:'2026-02-26T10:00:00Z',availableFrom:'2026-03-03T10:00:00Z'};

test('a reduced earning retains its remaining exact cents and never derives a second deduction', () => {
  const item = {...hold, payoutReductionPercent:25, payoutReductionReason:'  Звук  ', amountKopecks:550,
    accruedKopecks:753, creditedKopecks:203};
  assert.deepEqual(reductionOf(item),{percent:25,reason:'Звук'});
  assert.equal(isPartialCredit(item),true);
  assert.equal(isPartialCredit({...item,payoutReductionPercent:null}),true);
  assert.equal(walletSummary({pendingKopecks:550,holds:[item]},[]).holds[0].amountKopecks,550);
  assert.equal(isPartialCredit({...item,creditedKopecks:202}),false);
  assert.equal(reductionOf({...item,payoutReductionReason:'  '}).reason,'');
  for (const percent of [null, 100, -1, 0, '5', 2.5]) {
    assert.equal(reductionOf({...item,payoutReductionPercent:percent}),null);
  }
});

test('chart contains only wallet, hold and open applications, never invents amounts', () => {
  const parts = chartParts(12000,5800,4000);
  assert.equal(parts[0].fraction,12000/21800);
  assert.equal(parts[1].start,parts[0].fraction);
  assert.equal(parts[2].start+parts[2].fraction,1);
  assert.deepEqual(chartParts(0,0,0),[]);
  assert.deepEqual(chartParts(1,null,100),[]);
  assert.deepEqual(chartParts(-1,500,0),[]);
  assert.equal(chartParts(0,5,0)[1].fraction,1);
});

test('amounts already in requests do not reduce the balance again or count as paid', () => {
  const view = walletSummary(wallet,[open, paid, {...paid, trial:true}, {...paid, type:'EARNING'},
    {...paid, status:'CANCELLED'}, {...paid, status:'REJECTED'}],now);
  assert.deepEqual([view.available, view.held, view.reserved, view.paidNet], [12000,5800,4000,2400]);
  assert.equal(view.paid.length,1);
  assert.equal(view.requests.length,1);
  assert.equal(view.requests[0].due,null);
  assert.equal(view.split, 100*12000/17800);
});
test('sent but unconfirmed remains separate and never shows an overdue warning', () => {
  const row = {...open, status:'SENT', dueAt:'2026-02-28T15:00:00Z'};
  const view = walletSummary(wallet,[row],now);
  assert.equal(view.requests[0].statusLabel,'Отправлено');
  assert.equal(view.requests[0].late,false);
  assert.equal(view.paidNet,null);
  assert.equal(view.paid.length,0);
});
test('only exact known net amounts from matching history can be totalled', () => {
  for (const rows of [[{...paid,transferKopecks:null}],[{...paid,amountKopecks:-1000}],[],[paid, paid]]) {
    assert.equal(walletSummary(wallet, rows).paidNet,null);
  }
  assert.equal(walletSummary({...wallet, paidOutKopecks:0}, []).paidNet,0);
});
test('only reconciled rows with exact dates take part in the next hold date', () => {
  const unknown = {...hold, amountKopecks:2400, availableFrom:null};
  const v = walletSummary({...wallet,holds:[unknown,hold]}, [], now);
  assert.equal(v.next.percent,60);
  assert.equal(v.holds[1].percent,null);
  assert.equal(walletSummary({...wallet,holds:[unknown]}, [], now).next,null);
  assert.equal(walletSummary({...wallet,holds:[unknown,hold]}, [],Date.parse(hold.availableFrom)).next,null);
  assert.equal(walletSummary(null, null).available,null);
});
test('pending at the precise due instant is overdue even when claimed', () => {
  const view = walletSummary(wallet,[{...open, claimedById:7,dueAt:new Date(now).toISOString()}],now);
  assert.equal(view.requests[0].late,true);
});

test('referral parts match the exact gross payout without affecting the wallet or net transfer', () => {
  const part = {publicId:'p1',grossKopecks:4000,referralKopecks:900};
  const rows = [{...open,publicId:'p1'}, {...paid,publicId:'p2'}];
  const summary = parts => walletSummary({...wallet,payoutReferrals:parts}, rows, now);
  const view = summary([part, {publicId:'p2',grossKopecks:3000,referralKopecks:0}]);
  assert.deepEqual([view.requests[0].referralPart,view.paid[0].referralPart], [900,0]);
  assert.deepEqual([view.available,view.held,view.reserved,view.paidNet], [12000,5800,4000,2400]);
  for (const parts of [undefined, [], [part,part], [{...part,grossKopecks:4100}], [{...part,publicId:'p2'}],
    [{...part,referralKopecks:4100}],[{...part,referralKopecks:-10}],[{...part,referralKopecks:null}]]) {
    assert.equal(summary(parts).requests[0].referralPart,null);
  }
});
