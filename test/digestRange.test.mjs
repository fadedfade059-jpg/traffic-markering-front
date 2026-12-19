import assert from 'node:assert/strict';
import test from 'node:test';
import { digestRange, moscowToday, rangeError } from '../src/components/AdminDashboard/digestRange.mjs';

test('Moscow midnight switches the digest date independently of the browser time zone', () => {
  assert.equal(moscowToday(new Date('2026-12-31T20:59:59Z')), '2026-12-31');
  assert.equal(moscowToday(new Date('2026-12-31T21:00:00Z')), '2027-01-01');
});

test('quick periods are inclusive, including leap day and the turn of the year', () => {
  assert.deepEqual(digestRange('today', '2027-01-01'), { from: '2027-01-01', to: '2027-01-01' });
  assert.deepEqual(digestRange('yesterday', '2027-01-01'), { from: '2026-12-31', to: '2026-12-31' });
  assert.deepEqual(digestRange('week', '2027-01-01'), { from: '2026-12-26', to: '2027-01-01' });
  assert.deepEqual(digestRange('month', '2024-03-01'), { from: '2024-02-01', to: '2024-03-01' });
});

test('allow up to 365 calendar days, reject future, inverted, incomplete and malformed periods', () => {
  const check = (from, to) => rangeError({ from, to }, '2026-12-31');
  assert.equal(check('2026-01-01', '2026-12-31'), '');
  assert.equal(check('2026-12-31', '2026-12-31'), '');
  assert.match(check('2024-01-01', '2024-12-31'), /365/);
  assert.match(check('2026-01-01', '2027-01-01'), /Москве/);
  assert.match(check('2026-02-01', '2026-01-03'), /начала/);
  for (const invalid of ['', '2026-02-29', '2026-13-01', '2026-12-1', undefined]) {
    assert.ok(check(invalid, '2026-12-31'));
    assert.ok(check('2026-01-01', invalid));
  }
});
