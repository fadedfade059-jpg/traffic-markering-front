import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canPay, canPublish, estimatedAmount, reservationBlock, fileType, mergeVideos, mergeProfileVideos,
} from '../src/components/BrandAccounts/brand.mjs';

const hour = 3600_000;
const t = Date.parse('2026-12-01T10:00:00Z');
const iso = hours => new Date(t + hours * hour).toISOString();
const link = { platform: 'TIKTOK', publishedAt: iso(0), opensAt: iso(24), deadline: iso(168) };
const job = { platforms: ['TIKTOK', 'INSTAGRAM', 'YOUTUBE_SHORTS'], status: 'PUBLISHED',
  links: [link], expiresAt: iso(22), cap: 170, rate: 301 };
const view = { active: true, config: {cap: 50, free: 50}, pending: 2 };

test('Бронь на три площадки не позволяет повторно отправить ссылку или добавить её на границе срока', () => {
  assert.equal(canPublish(job, 'INSTAGRAM', t + 22 * hour - 1), true);
  assert.equal(canPublish(job, 'YOUTUBE_SHORTS', t), true);
  assert.equal(canPublish(job, 'TELEGRAM', t), false);
  assert.equal(canPublish(job, 'TIKTOK', t), false);
  assert.equal(canPublish(job, 'INSTAGRAM', t + 22 * hour), false);
  assert.equal(canPublish({...job,status:'SUBMITTED'}, 'INSTAGRAM', t), false);
  assert.equal(canPublish({...job,status:'INSPECTION'}, 'INSTAGRAM', t + 25 * hour), true);
});

test('Каждая площадка имеет своё окно подачи, крайние семь суток проверяются строго', () => {
  assert.equal(canPay(job, link, t + 24 * hour - 1), false);
  assert.equal(canPay(job, link, t + 24 * hour), true);
  assert.equal(canPay(job, link, t + 168 * hour - 1), true);
  assert.equal(canPay(job, link, t + 168 * hour), false);
  assert.equal(canPay(job, {...link, deadline: iso(169)}, t + 168 * hour), true);
  for (const status of ['RESERVED','REVIEW','SUBMITTED','APPROVED','REJECTED','CLOSED','EXPIRED']) {
    assert.equal(canPay({...job,status}, link, t + 167 * hour), false);
  }
});

test('Лимит креатора, пауза и бюджет независимо запрещают новую выдачу', () => {
  assert.equal(reservationBlock(view,t), '');
  assert.match(reservationBlock({...view,pending:3}, t), /3 места/);
  assert.match(reservationBlock({...view,blockedUntil:iso(5)},t), /Пауза/);
  assert.equal(reservationBlock({...view,blockedUntil:iso(5)},t+5*hour), '');
  assert.match(reservationBlock({...view,config:{cap:50,free:49}},t), /бюджета/);
  assert.match(reservationBlock({...view,active:false},t), /приостановлена/);
});

test('Предварительная выплата учитывает только выбранную площадку, пороги и округление вниз', () => {
  assert.equal(estimatedAmount(job, null), null);
  assert.equal(estimatedAmount(job, 0), 0);
  assert.equal(estimatedAmount(job, 333), 100);
  assert.equal(estimatedAmount(job, 100000), 170);
  assert.equal(estimatedAmount({...job,minViews:500}, 499), 0);
  assert.equal(estimatedAmount({...job,maxViews:500}, 999), 150);
});

test('Партия пополняется без повторного добавления тех же файлов и сохраняет состояния при повторе', () => {
  const file = { name:'Кира.MP4',size:500,lastModified:10,type:'' };
  const broken = {...file,name:'empty.webm',size:0};
  const rows = mergeVideos([], [file, broken, file, {...file,name:'avatar.jpg'}]);
  assert.equal(fileType(file), 'video/mp4');
  assert.deepEqual(rows.map(row => row.status), ['waiting','invalid','invalid']);
  rows[0].status = 'saved';
  const next = mergeVideos(rows,[file,{...file,name:'second.mov'}]);
  assert.equal(next.length,4);
  assert.equal(next[0].status,'saved');
  assert.equal(fileType(next[3].file),'video/quicktime');
  assert.equal(mergeVideos([], [{...file,size:500 * 1024 * 1024 + 1}])[0].status,'invalid');
});

const profiles = [{id:'game', name:'Игра'}, {id:'brand', name:'  Бренд '}];
const clip = {name:'intro.mp4', size:1234, lastModified:5678, type:''};
const inFolder = folder => ({...clip, webkitRelativePath: folder + '/' + clip.name});

test('Ближайшая совпавшая папка задаёт профиль, путь сохраняет вложенность и исходное написание', () => {
  const files = {0:inFolder('Игра/ БРЕНД /Январь'), 1:inFolder('иГРА/Январь'), length:2};
  const rows = mergeProfileVideos([], files, profiles);
  assert.deepEqual(rows.map(({profileId, folder}) => [profileId, folder]), [
    ['brand', 'Игра/ БРЕНД /Январь'], ['game', 'иГРА/Январь'],
  ]);
  assert.equal(rows[0].file, files[0]);
  assert.notEqual(rows[0].key, rows[1].key);
});

test('Профиль по умолчанию действует только для отдельных файлов и должен существовать', () => {
  const rows = mergeProfileVideos([], [clip, inFolder('Общее'), inFolder('Бренд')], profiles, 'game');
  assert.deepEqual(rows.map(row => row.profileId), ['game', '', 'brand']);
  assert.equal(rows[0].folder, '');
  assert.equal(mergeProfileVideos([], [clip], profiles, 'removed')[0].profileId, '');
  const ambiguous = [...profiles, {id:'second', name:'бренд'}];
  assert.equal(mergeProfileVideos([], [inFolder('Игра/бренд')], ambiguous, 'game')[0].profileId, '');
});

test('Повторная загрузка сохраняет ручной выбор и прогресс, одинаковые файлы в разных папках остаются', () => {
  const first = inFolder('Общее/1');
  const rows = mergeProfileVideos([], [first, first], profiles);
  assert.equal(rows.length, 1);
  rows[0] = {...rows[0], profileId:'brand', status:'saved', progress:100};
  const next = mergeProfileVideos(rows, [first, inFolder('Общее/2'), {...clip,size:0}], profiles, 'game');
  assert.equal(rows.length, 1);
  assert.equal(next[0], rows[0]);
  assert.deepEqual(next.map(row => row.status), ['saved', 'waiting', 'invalid']);
  assert.deepEqual(next.map(row => row.profileId), ['brand', '', 'game']);
  assert.equal(mergeVideos([], [first, inFolder('Общее/2')]).length, 1);
});
