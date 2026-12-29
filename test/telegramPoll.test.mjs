import assert from 'node:assert/strict';
import test from 'node:test';
import { createTelegramPoll } from '../src/shared/telegramPoll.mjs';

test('poll serializes focus, timer and consent changes and uses the latest choice after PENDING', async () => {
  const requests = [];
  const results = [];
  let choice, finish;
  const poll = createTelegramPoll(() => {
    requests.push(choice);
    if (requests.length === 1) return new Promise((resolve) => { finish = resolve; });
    return { status: 'DONE' };
  }, result => results.push(result.status));
  const initial = poll();
  choice = 'accepted';
  await poll();
  choice = false;
  await poll();
  assert.deepEqual(requests, [undefined]);
  finish({ status: 'PENDING' });
  await initial;
  await poll();
  assert.deepEqual(requests, [undefined, false]);
  assert.deepEqual(results, ['DONE']);
});

test('a queued poll cannot consume the same completed attempt twice or race its response', async () => {
  for (const status of ['DONE', 'NEED_EMAIL', 'CANCELLED', 'EXPIRED']) {
    let count = 0, finish;
    const results = [];
    const poll = createTelegramPoll(() => new Promise(resolve => {
      count++;
      finish = resolve;
    }), result => results.push(result.status));
    const first = poll();
    await poll();
    finish({ status });
    await first;
    await poll();
    assert.equal(count, 1);
    assert.deepEqual(results, [status]);
  }
});

test('a transient poll error leaves the same attempt available for retry', async () => {
  let tries = 0;
  const results = [];
  const poll = createTelegramPoll(async () => {
    if (++tries === 1) throw new Error('offline');
    return { status: 'DONE' };
  }, result => results.push(result.status));
  await poll();
  await poll();
  assert.equal(tries, 2);
  assert.deepEqual(results, ['DONE']);
});
