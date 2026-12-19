import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chooseTrafficConsent, forgetVisit, needsTrafficConsent, recordLanding, sourceUrl,
  subscribeTraffic, syncTrafficChoice, trafficEventId,
} from '../src/shared/trafficSource.mjs';

import { storedReferralCode } from '../src/shared/referralInvite.mjs';

const code = 'abcdef01-ABCDEF_';

function page(t, href, visibilityState = 'visible') {
  const posts = [];
  const doc = Object.assign(new EventTarget(), { visibilityState });
  const state = { key: 'current' };
  const storage = new Map();
  const win = {
    location: new URL(href),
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
  return { win, doc, posts, storage };
}

test('count a visible landing once, preserving other parameters, the router and the fragment', (t) => {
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

test('keep only the click ID and times for up to 30 days, separately from referrals', (t) => {
  const { storage, posts } = page(t, 'https://offer.test/?src=' + code + '&ref=AFFILIATE');
  storage.set('referral_invite', 'AFFILIATE');
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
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
  globalThis.fetch = () => new Promise((resolve) => pending.push(resolve));
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
  const first = trafficEventId();
  win.location = new URL('https://offer.test/?src=' + code.toLowerCase());
  recordLanding('https://api.test');
  const second = trafficEventId();
  assert.ok(first && second && first !== second);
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
  assert.ok(trafficEventId());
  forgetVisit();
  await Promise.resolve();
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

test('survive blocked storage and discard malformed saved values', (t) => {
  const { storage, win, posts } = page(t, 'https://offer.test/?src=' + code);
  recordLanding('https://api.test');
  chooseTrafficConsent(true);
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

test('sync choices across tabs and refresh a prepared Telegram registration on opt-in', (t) => {
  const { storage, posts } = page(t, 'https://offer.test/?src=' + code);
  const observed = [];
  t.after(subscribeTraffic(() => observed.push(trafficEventId())));
  recordLanding('https://api.test');
  const { eventId } = JSON.parse(posts[0].opts.body);
  const key = 'offer_traffic_visit';
  storage.set(key, JSON.stringify({ eventId: crypto.randomUUID(), savedAt: Date.now() - 60000, acceptedAt: Date.now() }));
  syncTrafficChoice({ key });
  assert.equal(trafficEventId(), eventId);
  assert.equal(needsTrafficConsent(), false);
  storage.delete(key);
  syncTrafficChoice({ key });
  assert.equal(trafficEventId(), undefined);
  assert.deepEqual(observed, [undefined, eventId, undefined]);
});

test('direct registration keeps ref and role while recording the source once with consent', (t) => {
  const { win, posts } = page(t, 'https://offer.test/register/?role=CREATOR&ref=Inviter1&src=' + code);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: win.localStorage });
  recordLanding('https://api.test');
  assert.equal(win.location.search, '?role=CREATOR&ref=Inviter1');
  assert.equal(storedReferralCode(), 'INVITER1');
  assert.equal(needsTrafficConsent(), true);
  assert.equal(trafficEventId(), undefined);
  chooseTrafficConsent(true);
  recordLanding('https://api.test');
  assert.equal(posts.length, 1);
  assert.equal(trafficEventId(), JSON.parse(posts[0].opts.body).eventId);
});

test('declining source attribution keeps the invitation and signed-in traffic cannot replace it', (t) => {
  const { win, posts } = page(t, 'https://offer.test/?src=' + code + '&ref=Invite02');
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: win.localStorage });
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
