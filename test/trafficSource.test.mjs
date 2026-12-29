import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chooseTrafficConsent, forgetVisit, needsTrafficConsent, recordLanding, sourceUrl,
  registrationTraffic, subscribeTraffic, syncTrafficChoice, trafficChoice, trafficEventId, trafficSnapshot,
} from '../src/shared/trafficSource.mjs';

import { storedReferralCode } from '../src/shared/referralInvite.mjs';

const code = 'abcdef01-ABCDEF_';

function page(t, href, visibilityState = 'visible') {
  const posts = [];
  const doc = Object.assign(new EventTarget(), { visibilityState });
  const state = { key: 'current' };
  const storage = new Map();
  const session = new Map();
  const win = {
    location: new URL(href),
    performance: { getEntriesByType: () => [{ type: 'navigate' }] },
    sessionStorage: {
      getItem: (key) => session.get(key) ?? null,
      setItem: (key, value) => session.set(key, value),
      removeItem: (key) => session.delete(key),
    },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
    history: {
      state,
      replaceState(original, _, next) {
        assert.equal(original, state);
        win.location = new URL(next);
      },
    },
  };
  const original = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };
  const fetch = async (url, opts) => {
    posts.push({ url, opts });
    return { ok: true };
  };
  Object.assign(globalThis, { window: win, document: doc, fetch });
  t.after(() => {
    forgetVisit();
    Object.assign(globalThis, original);
  });
  return { win, doc, posts, storage, session };
}

test('count a visible landing once, preserving other parameters, the router and the fragment', async (t) => {
  const { win, doc, posts, storage } = page(t, 'https://offer.test/?src=' + code + '&ref=abc#offers');
  assert.equal(sourceUrl(code), 'https://offer.test/?src=' + code);
  recordLanding('https://api.test/');
  assert.equal(win.location.href, 'https://offer.test/?ref=abc#offers');
  recordLanding('https://api.test/');
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, 'https://api.test/api/public/traffic-links/' + code + '/visit');
  const { opts } = posts[0];
  assert.equal(opts.credentials, 'omit');
  assert.equal(opts.referrerPolicy, 'no-referrer');
  assert.equal(opts.method, 'POST');
  assert.deepEqual(Object.keys(JSON.parse(opts.body)), ['eventId']);
  assert.match(JSON.parse(opts.body).eventId, /^[0-9a-f-]{36}$/);
  assert.equal(storage.size, 0);
  assert.equal(trafficEventId(), undefined);
  assert.equal(needsTrafficConsent(), true);
  chooseTrafficConsent(true);
  assert.equal(trafficEventId(), undefined);
  await Promise.resolve();
  assert.equal(trafficEventId(), JSON.parse(opts.body).eventId);
  assert.equal(needsTrafficConsent(), false);
});

test('preview does not count until visible, switching tabs does not count twice', (t) => {
  const { doc, posts } = page(t, 'https://offer.test/?src=' + code, 'hidden');
  recordLanding('https://api.test');
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(posts.length, 0);
  assert.equal(trafficEventId(), undefined);
  assert.equal(needsTrafficConsent(), false);
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(posts.length, 1);
});

test('leave other routes and malformed tags untouched', (t) => {
  const { win, posts } = page(t, 'https://offer.test/app/?src=' + code);
  recordLanding('https://api.test');
  win.location = new URL('https://offer.test/?src=short');
  recordLanding('https://api.test');
  assert.equal(win.location.search, '?src=short');
  assert.equal(posts.length, 0);
  assert.equal(needsTrafficConsent(), false);
});

test('store only the decision after a refusal, never the ID, and stop showing the banner', (t) => {
  const { win, storage, posts } = page(t, 'https://offer.test/?src=' + code);
  recordLanding('https://api.test');
  chooseTrafficConsent(false);
  assert.equal(needsTrafficConsent(), false);
  assert.equal(trafficEventId(), undefined);
  assert.deepEqual(Object.keys(JSON.parse([...storage.values()][0])), ['declinedAt']);
  win.location = new URL('https://offer.test/?src=' + code.toLowerCase());
  recordLanding('https://api.test');
  assert.equal(posts.length, 2);
  assert.equal(needsTrafficConsent(), false);
  assert.equal(trafficEventId(), undefined);
});

test('keep only the click ID and times for up to 30 days, separately from referrals', async (t) => {
  const { storage, posts } = page(t, 'https://offer.test/?src=' + code + '&ref=AFFILIATE');
  storage.set('referral_invite', 'AFFILIATE');
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
  await Promise.resolve();
  const { eventId } = JSON.parse(posts[0].opts.body);
  assert.deepEqual([...storage.values()], ['AFFILIATE', JSON.stringify({ eventId, savedAt: now, acceptedAt: now })]);
  now += 30 * 24 * 60 * 60 * 1000 - 1;
  assert.equal(trafficEventId(), eventId);
  now++;
  assert.equal(trafficEventId(), undefined);
  assert.deepEqual([...storage.values()], ['AFFILIATE']);
});

test('a later visit wins even when the previous request fails late', async (t) => {
  const { win } = page(t, 'https://offer.test/?src=' + code);
  const pending = [];
  const ids = [];
  globalThis.fetch = (_, { body }) => new Promise((resolve) => {
    ids.push(JSON.parse(body).eventId);
    pending.push(resolve);
  });
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
  win.location = new URL('https://offer.test/?src=' + code.toLowerCase());
  recordLanding('https://api.test');
  const [first, second] = ids;
  assert.ok(first && second && first !== second);
  assert.equal(trafficEventId(), undefined);
  pending[1]({ ok: true });
  pending[0]({ ok: false });
  await Promise.resolve();
  assert.equal(trafficEventId(), second);
});

test('a failed pending click cannot delete an answer another tab has just saved', async (t) => {
  const { storage, win } = page(t, 'https://offer.test/?src=' + code);
  const key = 'offer_traffic_visit';
  globalThis.fetch = async () => ({ ok: false });
  for (const decision of [
    { eventId: crypto.randomUUID(), savedAt: Date.now(), acceptedAt: Date.now() },
    { declinedAt: Date.now() },
  ]) {
    storage.clear();
    win.location = new URL('https://offer.test/?src=' + code);
    recordLanding('https://api.test');
    assert.equal(needsTrafficConsent(), true);
    // localStorage уже изменён, а событие storage ещё не дошло до этой вкладки.
    storage.set(key, JSON.stringify(decision));
    await Promise.resolve();
    assert.equal(needsTrafficConsent(), false);
    assert.equal(storage.get(key), JSON.stringify(decision));
    assert.equal(trafficEventId(), decision.eventId);
  }
});

test('consenting in a stale tab keeps the most recent consented visit', (t) => {
  const { storage } = page(t, 'https://offer.test/?src=' + code);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  recordLanding('https://api.test');
  now += 1000;
  const eventId = crypto.randomUUID();
  storage.set('offer_traffic_visit', JSON.stringify({ eventId, savedAt: now, acceptedAt: now }));
  chooseTrafficConsent(true);
  assert.equal(trafficEventId(), eventId);
  assert.equal(needsTrafficConsent(), false);
});

test('login consumes the visit permanently, including while its request is in flight', async (t) => {
  const { storage } = page(t, 'https://offer.test/?src=' + code);
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
  const fields = registrationTraffic();
  forgetVisit();
  await Promise.resolve();
  assert.deepEqual(await fields, {});
  assert.equal(trafficEventId(), undefined);
  assert.equal(storage.size, 0);
});

test('signed-in clicks count without becoming registration sources, even on a hidden tab', (t) => {
  const { doc, posts } = page(t, 'https://offer.test/?src=' + code, 'hidden');
  let signedIn = true;
  recordLanding('https://api.test', () => signedIn);
  signedIn = false;
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(posts.length, 1);
  assert.equal(trafficEventId(), undefined);
  assert.equal(needsTrafficConsent(), false);
});

test('opening a signed-in tab after logout preserves the guest click in another tab', (t) => {
  const { doc, posts, storage } = page(t, 'https://offer.test/?src=' + code, 'hidden');
  let signedIn = true;
  recordLanding('https://api.test', () => signedIn);
  signedIn = false;
  const eventId = crypto.randomUUID();
  storage.set('offer_traffic_visit', JSON.stringify({ eventId, savedAt: Date.now(), acceptedAt: Date.now() }));
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(posts.length, 1);
  assert.notEqual(JSON.parse(posts[0].opts.body).eventId, eventId);
  assert.equal(trafficEventId(), eventId);
});

test('survive blocked storage and discard malformed saved values', async (t) => {
  const { storage, win, posts } = page(t, 'https://offer.test/?src=' + code);
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
  await Promise.resolve();
  const [key] = storage.keys();
  storage.set(key, '{');
  assert.equal(trafficEventId(), undefined);
  storage.set(key, JSON.stringify({ eventId: 'invalid', savedAt: Date.now(), acceptedAt: Date.now() }));
  assert.equal(trafficEventId(), undefined);
  storage.set(key, JSON.stringify({ eventId: crypto.randomUUID(), savedAt: Date.now() }));
  assert.equal(trafficEventId(), undefined);
  Object.defineProperty(win, 'localStorage', { get() { throw new Error('blocked'); } });
  win.location = new URL('https://offer.test/?src=' + code);
  recordLanding('https://api.test');
  assert.equal(trafficEventId(), undefined);
  chooseTrafficConsent(true);
  await Promise.resolve();
  assert.equal(trafficEventId(), JSON.parse(posts[1].opts.body).eventId);
  forgetVisit();
  assert.equal(trafficEventId(), undefined);
});

test('failed click requests do not create a persistent source', async (t) => {
  page(t, 'https://offer.test/?src=' + code);
  globalThis.fetch = async () => { throw new Error('offline'); };
  recordLanding('https://api.test');
  await Promise.resolve();
  assert.equal(trafficEventId(), undefined);
  assert.equal(needsTrafficConsent(), false);
});

test('sync choices across tabs and refresh a prepared Telegram registration on opt-in', async (t) => {
  const { storage, posts } = page(t, 'https://offer.test/?src=' + code);
  const observed = [];
  t.after(subscribeTraffic(() => observed.push(trafficEventId())));
  recordLanding('https://api.test');
  await Promise.resolve();
  const { eventId } = JSON.parse(posts[0].opts.body);
  const key = 'offer_traffic_visit';
  storage.set(key, JSON.stringify({ eventId: crypto.randomUUID(), savedAt: Date.now() - 60000, acceptedAt: Date.now() }));
  syncTrafficChoice({ key });
  assert.equal(trafficEventId(), eventId);
  assert.equal(needsTrafficConsent(), false);
  storage.delete(key);
  syncTrafficChoice({ key });
  assert.equal(trafficEventId(), undefined);
  assert.deepEqual(observed, [undefined, undefined, eventId, undefined]);
});

function usePageStorage(t, win) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: win.localStorage });
}

test('direct registration keeps ref and role while recording the source once with consent', async (t) => {
  const { win, posts } = page(t, 'https://offer.test/register/?role=CREATOR&ref=Inviter1&src=' + code);
  usePageStorage(t, win);
  recordLanding('https://api.test');
  assert.equal(win.location.search, '?role=CREATOR&ref=Inviter1');
  assert.equal(storedReferralCode(), 'INVITER1');
  assert.equal(needsTrafficConsent(), true);
  assert.equal(trafficEventId(), undefined);
  chooseTrafficConsent(true);
  await Promise.resolve();
  recordLanding('https://api.test');
  assert.equal(posts.length, 1);
  assert.equal(trafficEventId(), JSON.parse(posts[0].opts.body).eventId);
});

test('declining source attribution keeps the invitation and signed-in traffic cannot replace it', (t) => {
  const { win, posts } = page(t, 'https://offer.test/?src=' + code + '&ref=Invite02');
  usePageStorage(t, win);
  recordLanding('https://api.test');
  chooseTrafficConsent(false);
  assert.equal(storedReferralCode(), 'INVITE02');
  assert.equal(trafficEventId(), undefined);
  win.location = new URL('https://offer.test/adv?ref=OTHER123&src=' + code);
  recordLanding('https://api.test', () => true);
  assert.equal(posts.length, 2);
  assert.equal(storedReferralCode(), 'INVITE02');
  assert.equal(trafficEventId(), undefined);
});

const reply = (value) => ({ ok: true, headers: new Headers({ 'X-Offer-Visit': value }) });

test('the first form submission can omit tracking and verification can send a later choice', async (t) => {
  const { posts, storage } = page(t, 'https://offer.test/?src=' + code + '&promo=ANYPOST5');
  recordLanding('https://api.test');
  assert.deepEqual(await registrationTraffic(), {});
  assert.equal(storage.size, 0);
  chooseTrafficConsent(true);
  assert.deepEqual(await registrationTraffic(), { trafficEventId: JSON.parse(posts[0].opts.body).eventId });
  assert.deepEqual(await registrationTraffic(() => true), {});
});

test('an explicit refusal is distinct from ignoring a banner even if /visit is in flight', async (t) => {
  const { storage } = page(t, 'https://offer.test/?src=' + code);
  let resolve;
  globalThis.fetch = () => new Promise((done) => { resolve = done; });
  recordLanding('https://api.test');
  assert.equal(trafficChoice(), undefined);
  assert.deepEqual(await registrationTraffic(), {});
  chooseTrafficConsent(false);
  resolve(reply('accepted'));
  await Promise.resolve();
  assert.equal(trafficChoice(), false);
  assert.deepEqual(await registrationTraffic(), { trafficDeclined: true });
  assert.deepEqual(Object.keys(JSON.parse(storage.get('offer_traffic_visit'))), ['declinedAt']);
  forgetVisit();
  assert.deepEqual(await registrationTraffic(), {});
});

test('a later paused, failed or unavailable link never replaces the last confirmed visit', async (t) => {
  const { posts, win, storage } = page(t, 'https://offer.test/?src=' + code);
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
  const expected = { trafficEventId: JSON.parse(posts[0].opts.body).eventId };
  assert.deepEqual(await registrationTraffic(), expected);
  const before = storage.get('offer_traffic_visit');
  for (const result of [reply('ignored'), { ok: false }, null]) {
    let finish;
    globalThis.fetch = () => new Promise((resolve, reject) => {
      finish = () => result ? resolve(result) : reject(new Error('offline'));
    });
    win.location = new URL('https://offer.test/?src=' + code.toLowerCase());
    recordLanding('https://api.test');
    const form = registrationTraffic();
    assert.equal(storage.get('offer_traffic_visit'), before);
    finish();
    assert.deepEqual(await form, expected);
    assert.equal(storage.get('offer_traffic_visit'), before);
  }
});

test('a paused link alone leaves no event and no banner', async (t) => {
  const { storage } = page(t, 'https://offer.test/?src=' + code);
  globalThis.fetch = async () => reply('ignored');
  recordLanding('https://api.test');
  await Promise.resolve();
  assert.equal(needsTrafficConsent(), false);
  assert.equal(storage.size, 0);
  assert.deepEqual(await registrationTraffic(), {});
});

test('the most recent accepted visit wins regardless of response order', async (t) => {
  const { win } = page(t, 'https://offer.test/?src=' + code);
  const queue = [];
  globalThis.fetch = (_, { body }) => new Promise((resolve) => {
    queue.push({ id: JSON.parse(body).eventId, resolve });
  });
  for (const order of [[0, 1], [1, 0]]) {
    for (const latest of ['accepted', 'ignored']) {
      forgetVisit();
      queue.length = 0;
      for (const source of [code, code.toLowerCase()]) {
        win.location = new URL('https://offer.test/?src=' + source);
        recordLanding('https://api.test');
      }
      chooseTrafficConsent(true);
      const form = registrationTraffic();
      for (const index of order) {
        queue[index].resolve(reply(index ? latest : 'accepted'));
        await Promise.resolve();
      }
      const expected = queue[latest === 'accepted' ? 1 : 0].id;
      assert.deepEqual(await form, { trafficEventId: expected });
      assert.equal(trafficEventId(), expected);
    }
  }
});

test('a refusal in a second tab cancels an in-flight consented click', async (t) => {
  const { storage } = page(t, 'https://offer.test/?src=' + code);
  let finish;
  globalThis.fetch = () => new Promise((resolve) => { finish = resolve; });
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
  const form = registrationTraffic();
  storage.set('offer_traffic_visit', JSON.stringify({ declinedAt: Date.now() }));
  syncTrafficChoice({ key: 'offer_traffic_visit' });
  finish(reply('accepted'));
  assert.deepEqual(await form, { trafficDeclined: true });
  assert.equal(trafficChoice(), false);
});

test('one reload after consent retries the same UUID, never recording the source before consent', async (t) => {
  const { win, session, storage } = page(t, 'https://offer.test/?src=' + code);
  const sent = [];
  globalThis.fetch = (url, { body }) => new Promise(resolve => {
    sent.push({ url, body, resolve });
  });
  recordLanding('https://api.test');
  assert.equal(session.size, 0);
  assert.equal(storage.size, 0);
  chooseTrafficConsent(true);
  assert.equal(trafficSnapshot(), null);
  assert.equal(storage.size, 0);
  assert.equal(session.size, 1);
  const reloaded = await import('../src/shared/trafficSource.mjs?reload');
  win.performance.getEntriesByType = () => [{ type: 'reload' }];
  reloaded.recordLanding('https://api.test');
  assert.equal(session.size, 0);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].url, sent[0].url);
  assert.equal(sent[1].body, sent[0].body);
  assert.equal(reloaded.needsTrafficConsent(), false);
  const waiting = reloaded.registrationTraffic();
  sent[1].resolve(reply('accepted'));
  assert.deepEqual(await waiting, { trafficEventId: JSON.parse(sent[0].body).eventId });
  assert.equal(session.size, 0);
  reloaded.recordLanding('https://api.test');
  assert.equal(sent.length, 2);
});

test('restoration is cancelled on expiry, refusal, login, a changed source or a new navigation', async (t) => {
  const { win, session, storage, posts } = page(t, 'https://offer.test/');
  const entry = {
    eventId: crypto.randomUUID(), code, savedAt: Date.now(), acceptedAt: Date.now(),
  };
  for (const reason of ['expired', 'decline', 'login', 'newer', 'navigate', 'invalid']) {
    storage.clear();
    const data = { ...entry };
    win.performance.getEntriesByType = () => [{ type: reason === 'navigate' ? 'navigate' : 'reload' }];
    if (reason === 'expired') data.savedAt -= 60_001;
    if (reason === 'invalid') data.code = 'bad';
    if (reason === 'decline') storage.set('offer_traffic_visit', JSON.stringify({ declinedAt: Date.now() }));
    if (reason === 'newer') storage.set('offer_traffic_visit', JSON.stringify({ ...entry, eventId: crypto.randomUUID() }));
    session.set('offer_traffic_retry', JSON.stringify(data));
    recordLanding('https://api.test', () => reason === 'login');
    assert.equal(posts.length, 0, reason);
    assert.equal(session.size, 0, reason);
  }
  storage.clear();
  win.location = new URL('https://offer.test/?src=' + code.toLowerCase());
  session.set('offer_traffic_retry', JSON.stringify(entry));
  recordLanding('https://api.test');
  assert.equal(posts.length, 1);
  assert.notEqual(JSON.parse(posts[0].opts.body).eventId, entry.eventId);
  assert.equal(session.size, 0);
  await Promise.resolve();
  assert.equal(needsTrafficConsent(), true);
});

test('a hanging analytics request cannot block auth or expose an unconfirmed event', async (t) => {
  const { session } = page(t, 'https://offer.test/?src=' + code);
  globalThis.fetch = () => new Promise(() => {});
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
  assert.equal(session.size, 1);
  assert.deepEqual(await registrationTraffic(), {});
  forgetVisit();
  assert.equal(session.size, 0);
});
