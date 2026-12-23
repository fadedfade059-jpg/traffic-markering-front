import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canRevise, needsRevision, revisionAccepted, revisionLabel, revisionRequest, revisionUpload, statusDecision, workPriority,
} from '../src/shared/workRevision.mjs';

const pending = Object.freeze({ id: 'a', status: 'PENDING', videoUrl: 'https://example.invalid/video', views: 12_345 });
const open = Object.freeze({ ...pending, revisionRequestedAt: '2026-11-03T11:30:00Z', revisionCount: 2 });
const corrected = Object.freeze({ ...open, revisionRequestedAt: null, revisionReason: null });
const file = { name: 'screen.mp4', type: 'video/mp4' };
const uploaded = { workId: open.id, revisionCount: open.revisionCount, key: 'new-key' };

test('ожидание, запрос, повторная проверка и решение различаются без изменения статуса заявки', () => {
  assert.equal(revisionLabel(pending), '');
  assert.equal(revisionLabel({ ...pending, revisionCount: 0 }), '');
  assert.equal(needsRevision(open), true);
  assert.equal(revisionLabel(open), 'На доработке');
  assert.equal(needsRevision(corrected), false);
  assert.equal(revisionLabel(corrected), 'Исправлено');
  for (const status of ['IN_PROGRESS', 'APPROVED', 'COMPLETED', 'REJECTED']) {
    assert.equal(revisionLabel({ ...corrected, status }), '');
    assert.equal(canRevise({ ...open, status }), false);
  }
});

test('причина может быть скрыта от заказчика, но обычное решение всё равно недоступно', () => {
  assert.equal(needsRevision({ ...open, revisionReason: null }), true);
  assert.equal(needsRevision({ ...corrected, revisionReason: 'Старый комментарий' }), false);
});

test('решение по исходной карточке не подтверждает более позднюю версию записи', () => {
  const oldDecision = statusDecision(pending, 'APPROVED');
  assert.deepEqual(oldDecision, { status: 'APPROVED', revisionCount: 0 });
  assert.deepEqual(statusDecision(corrected, 'APPROVED'), { status: 'APPROVED', revisionCount: 2 });
  assert.notEqual(oldDecision.revisionCount, corrected.revisionCount);
});

test('отказ привязан к показанной до открытия диалога версии, на доработке решения недоступны', () => {
  const rejection = statusDecision(corrected, 'REJECTED', 'Не видно статистику');
  assert.deepEqual(rejection, { status: 'REJECTED', revisionCount: 2, reason: 'Не видно статистику' });
  assert.equal(statusDecision(corrected, 'COMPLETED').revisionCount, 2);
  for (const status of ['APPROVED', 'REJECTED', 'COMPLETED']) {
    assert.equal(statusDecision(open, status), null);
    assert.equal(statusDecision({ ...pending, revisionCount: -1 }, status), null);
  }
});

test('обе операции привязаны к текущей доработке и не передают ссылку, ставку или просмотры', () => {
  for (const work of [open, { ...open, placement: { billingViews: 12345 }, paymentModel: 'SNAPSHOT' }]) {
    assert.deepEqual(revisionUpload(work, file), { filename: file.name, contentType: file.type, revisionCount: 2 });
    assert.deepEqual(revisionRequest(work, uploaded), { statsRecordingKey: 'new-key', revisionCount: 2 });
  }
});

test('неполный запрос, закрытая заявка и отсутствие номера доработки блокируют отправку', () => {
  for (const work of [undefined, pending, corrected, { ...open, id: null }, ...[null, 0, -1, 1.5, '2'].map(
    (revisionCount) => ({ ...open, revisionCount }),
  )]) {
    assert.equal(revisionRequest(work, uploaded), null);
    assert.equal(revisionUpload(work, file), null);
  }
});

test('новая запись обязательна и не переносится между заявками или раундами', () => {
  for (const value of [null, {}, { ...uploaded, key: ' ' }, { ...uploaded, workId: 'b' },
    { ...uploaded, revisionCount: 1 }, { ...uploaded, revisionCount: 3 }]) {
    assert.equal(revisionRequest(open, value), null);
  }
});

test('успех требует подтверждения именно этой доработки от сервера', () => {
  assert.equal(revisionAccepted(open, corrected), true);
  for (const result of [null, open, pending, { ...corrected, id: 'b' },
    { ...corrected, revisionCount: 3 }, { ...corrected, status: 'REJECTED' }]) {
    assert.equal(revisionAccepted(open, result), false);
  }
});

test('на главной доработку видно раньше заданий без ролика, остальной порядок сохраняется', () => {
  const draft = { id: 'd', status: 'IN_PROGRESS' };
  const approved = { id: 'c', status: 'APPROVED' };
  assert.deepEqual([pending, draft, approved, open].sort(workPriority), [open, draft, pending, approved]);
});
