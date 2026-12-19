import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanRules, ruleError, sameRules, ruleParts, minimumConflict } from '../src/shared/creatorRules.mjs';

test('legacy offers and empty editor rows produce no rules', () => {
  for (const input of [undefined, null, {}, [' ', '\n', null]]) assert.deepEqual(cleanRules(input), []);
  assert.deepEqual(cleanRules([' A ', '   ', 'B', ' A']), ['A', 'B', 'A']);
  assert.ok(sameRules(['A'], [' A ', '']));
  assert.ok(!sameRules(['A', 'B'], ['B', 'A']));
  assert.ok(!sameRules(['A', 'B'], ['A', 'A']));
  assert.ok(!sameRules(['A'], []));
});

test('server and editor accept at most 20 rules of 300 characters', () => {
  assert.equal(ruleError(Array(20).fill('я'.repeat(300))), '');
  assert.match(ruleError(['A', 'я'.repeat(301)]), /2 до 300/);
  assert.match(ruleError(['', 'я'.repeat(301)]), /2 до 300/);
  assert.match(ruleError(Array(21).fill('A')), /20/);
});

test('emphasis leaves HTML literal and preserves unmatched tokens', () => {
  assert.deepEqual(ruleParts('до **6,3 секунды** <b>текст</b> **'), ['до ', '6,3 секунды', ' <b>текст</b> **']);
});

test('minimum warning checks rules as well as the old description', () => {
  const form = { minPaidViews: '3 000', description: 'Минимум просмотров — 3000' };
  assert.equal(minimumConflict(form), false);
  assert.equal(minimumConflict({ ...form, creatorRules: ['от **1 500** просмотров'] }), true);
  assert.equal(minimumConflict({ ...form, creatorRules: ['Ролик от 10 секунд'] }), false);
  assert.equal(minimumConflict({ ...form, description: 'Минимум просмотров: 2000' }), true);
});
