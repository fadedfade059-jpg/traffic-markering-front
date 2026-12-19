import assert from 'node:assert/strict';
import test from 'node:test';
import { recordLanding, sourceUrl } from '../src/shared/trafficSource.mjs';

const code = 'abcdef01-ABCDEF_';

function page(t, href, visibilityState = 'visible') {
  const posts = [];
  const doc = Object.assign(new EventTarget(), { visibilityState });
  const state = { key: 'current' };
  const win = {
    location: new URL(href),
    history: {
      state,
      replaceState(original, _, next) {
        assert.equal(original, state);
        win.location = new URL(next);
      },
    },
  };
  const original = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };
  Object.assign(globalThis, { window: win, document: doc, fetch: async (url, opts) => posts.push({ url, opts }) });
  t.after(() => Object.assign(globalThis, original));
  return { win, doc, posts };
}

test('count a visible landing once, preserving other parameters, the router and the fragment', (t) => {
  const { win, doc, posts } = page(t, 'https://offer.test/?src=' + code + '&ref=abc#offers');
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
});

test('preview does not count until visible, switching tabs does not count twice', (t) => {
  const { doc, posts } = page(t, 'https://offer.test/?src=' + code, 'hidden');
  recordLanding('https://api.test');
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(posts.length, 0);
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
});
