import test from 'node:test';
import assert from 'node:assert/strict';
import { partnerView, copyCreatedLink } from '../src/components/Referral/partnerEntry.mjs';
import { invitationPath } from '../src/shared/referralInvite.mjs';

const groups = ['CREATOR', 'CUSTOMER'].map(role => ({
  role, activeCount: 0, rateBps: 500, levels: [{ threshold: 0, rateBps: 500 }, {
    threshold: role === 'CREATOR' ? 10 : 3, rateBps: 750,
  }],
}));
const buildLink = code => 'https://offer.example' + invitationPath(code);
const link = 'https://offer.example/register?ref=DEMO0001';

test('first visit shows both tracks without generating a generic or stale URL', () => {
  const view = partnerView({ active: false, code: 'OLD11111', groups }, () => assert.fail('no link yet'));
  assert.equal(view.url, '');
  assert.equal(view.partner.code, '');
  assert.deepEqual(view.partner.groups.map(group => group.gap), [10, 3]);
});

test('both roles reuse the server code on each visit and keep their history', () => {
  for (const ownerRole of ['CREATOR', 'CUSTOMER']) {
    const data = { active: true, ownerRole, code: 'DEMO0001', earnedKopecks: 250, groups };
    assert.equal(partnerView(data, buildLink).url, link);
    assert.equal(partnerView({ ...data }, buildLink).partner.earnedKopecks, 250);
  }
  for (const code of ['', undefined, 'not a valid code']) {
    assert.throws(() => partnerView({ active: true, code, groups }, buildLink));
  }
});

class Item {
  constructor(values) { this.values = values; }
}

test('clipboard write starts inside the click and resolves to the newly issued link', async () => {
  let issue;
  const pending = new Promise(resolve => { issue = resolve; });
  let started = false, copied;
  const result = copyCreatedLink(pending, {
    async write([item]) {
      started = true;
      const blob = await item.values['text/plain'];
      copied = await blob.text();
    },
  }, Item);
  assert.equal(started, true);
  issue(link);
  assert.equal(await result, true);
  assert.equal(copied, link);
});

test('text-only clipboard and unsupported deferred writes both copy exactly once', async () => {
  for (const write of [undefined, async () => { throw new Error('unsupported'); }]) {
    const writes = [];
    const result = await copyCreatedLink(Promise.resolve(link), {
      write, writeText: async value => writes.push(value),
    }, Item);
    assert.equal(result, true);
    assert.deepEqual(writes, [link]);
  }
});

test('blocked clipboard leaves the link usable and does not report a successful copy', async () => {
  const denied = async () => { throw new Error('blocked'); };
  assert.equal(await copyCreatedLink(Promise.resolve(link), { write: denied, writeText: denied }, Item), false);
  assert.equal(await copyCreatedLink(Promise.resolve(link), null, null), false);
});

test('failed creation never copies a placeholder and allows retry', async () => {
  const writes = [];
  const clipboard = {
    write: async ([item]) => writes.push(await item.values['text/plain']),
    writeText: async text => writes.push(text),
  };
  await assert.rejects(copyCreatedLink(Promise.reject(new Error('offline')), clipboard, Item), /offline/);
  assert.deepEqual(writes, []);
  assert.equal(await copyCreatedLink(Promise.resolve(link), { writeText: clipboard.writeText }, null), true);
  assert.deepEqual(writes, [link]);
});
