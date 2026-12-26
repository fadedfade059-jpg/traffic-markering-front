import test from 'node:test';
import assert from 'node:assert/strict';
import { approvalAllowed, canReopenProof, insufficientProof, manualCheck, proofKey, proofRequest, reviewDecision, reviewTime, uncertainWrite } from '../src/components/AdminModeration/brandProof.mjs';

const preview = {proofVersion:'aaddccaa-1718-41dd-9c2a-b2c845efb772',originalUrl:'http://storage.test/original',brandTaskId:'job-5',source:'MANUAL',platform:'INSTAGRAM',videoKey:'post-5',views:1300,billingViews:1000,
  capturedAt:'2026-10-25T23:59:58.672Z',publishedAt:'2026-10-22T23:59:58Z',proofConfirmed:false};
const pending = {status:'PENDING',brandPreview:preview,statsRecordingUrl:'http://storage.test/proof'};
const fields = {originalSource:'on',observedAt:'2026-10-25T23:59:58', observedViews:'1300',reason:'  Видна статистика на момент запроса  '};

test('Замер и публикация в UTC и Москве отражают разные календарные даты', () => {
  assert.equal(reviewTime(preview.capturedAt),'2026-10-25 23:59:58 UTC · 2026-10-26 02:59:58 MSK');
  assert.equal(reviewTime(Date.parse(preview.capturedAt)/1000),reviewTime(preview.capturedAt));
  assert.equal(reviewTime(null),'Нет данных');
  assert.equal(reviewTime('invalid'),'Нет данных');
});

test('Одобрение ручной бренд-заявки требует ответа сервера об успешной сверке', () => {
  assert.equal(manualCheck(pending),true);
  assert.equal(approvalAllowed(pending),false);
  assert.equal(approvalAllowed({...pending, brandPreview:{...preview, proofConfirmed:'true'}}),false);
  assert.equal(approvalAllowed({...pending, brandPreview:{...preview, proofConfirmed:true}}),true);
  assert.equal(approvalAllowed({...pending, brandPreview:{...preview, brandTaskId:null, proofConfirmed:true}}),false);
  assert.equal(approvalAllowed({brandTaskId:'legacy',statsRecordingUrl:'http://storage.test/proof'}),false);
});

test('Обычные заявки и автоматические замеры не требуют ручного подтверждения', () => {
  assert.equal(approvalAllowed({status:'PENDING',statsRecordingUrl:'http://storage.test/proof'}),true);
  assert.equal(approvalAllowed({...pending, brandPreview:{...preview, source:'API'}}),true);
  assert.equal(manualCheck({status:'PENDING'}),false);
});

test('До защиты старого видео нельзя одобрить даже проверенную запись или автоматический замер', () => {
  for (const source of ['MANUAL','API']) {
    const checked = {...preview,source,proofConfirmed:true};
    assert.equal(approvalAllowed({...pending,brandPreview:checked}),true);
    assert.equal(approvalAllowed({...pending,brandPreview:{...checked,originalUrl:null}}),false);
    assert.equal(approvalAllowed({...pending,brandPreview:{...checked,needsSeal:true}}),false);
  }
  assert.equal(approvalAllowed({brandTaskId:'previous'}),false);
});

test('В сверку передаются UTC-секунда, полные просмотры и причина, без суммы или одобрения', () => {
  assert.deepEqual(proofRequest(pending,fields),{body:{decision:'CONFIRM_PROOF',originalSource:true,proofVersion:preview.proofVersion,platform:'INSTAGRAM',videoKey:'post-5',
    reason:fields.reason.trim(), observedAt:'2026-10-25T23:59:58.000Z',observedViews:1300}});
  const zero = {...pending,brandPreview:{...preview,views:0,capturedAt:'2026-10-25T23:59:00Z'}};
  assert.equal(proofRequest(zero,{...fields,observedAt:'2026-10-25 23:59:00',observedViews:'0'}).body.observedViews,0);
});

test('Нельзя подтвердить по локальной дате, соседней секунде, оплатному лимиту, дроби или пустому основанию', () => {
  for (const observedAt of ['2026-10-26T02:59:58','2026-10-25T23:59:59','2026-10-25T23:59:57','','2026-10-25']) {
    assert.match(proofRequest(pending,{...fields,observedAt}).error,/Время на записи/);
  }
  for (const observedViews of ['1000','1300.0','13e2','-1','', ' 1300']) {
    assert.match(proofRequest(pending,{...fields,observedViews}).error,/Число просмотров/);
  }
  assert.match(proofRequest(pending,{...fields,reason:' '}).error,/основание/);
});

test('После подтверждения, при отсутствии видео, поля замера или статуса PENDING запрос запрещён', () => {
  for (const app of [{...pending,brandPreview:{...preview,proofConfirmed:true}},
    {...pending,status:'APPROVED'}, {...pending,statsRecordingUrl:null},
    {...pending,brandPreview:{...preview,views:null}}, {...pending,brandPreview:{...preview,videoKey:null}}]) {
    assert.equal(proofRequest(app,fields).body,undefined);
  }
});

test('Сверка требует версию файла, подтверждаемый источник и секунды, в том числе нулевые', () => {
  for (const proofVersion of [null,'','bad']) {
    assert.equal(proofRequest({...pending,brandPreview:{...preview,proofVersion}},fields).body,undefined);
    assert.equal(insufficientProof({...pending,brandPreview:{...preview,proofVersion}},'Нет секунд').body,undefined);
  }
  assert.equal(proofRequest(pending,{...fields,originalSource:null}).body,undefined);
  const zero = {...pending,brandPreview:{...preview,capturedAt:'2026-10-25T23:59:00Z'}};
  assert.equal(proofRequest(zero,{...fields,observedAt:'2026-10-25 23:59'}).body,undefined);
  assert.notEqual(proofKey(pending),proofKey({...pending,brandPreview:{...preview,proofVersion:'new'}}));
  const legacy = {...pending,brandPreview:{...preview,legacyProofRequired:true,proofConfirmed:true}};
  assert.equal(approvalAllowed(legacy),false);
  assert.equal(insufficientProof(legacy,'Нет секунд').body,undefined);
  assert.equal(insufficientProof(pending,' ').body,undefined);
  assert.deepEqual(insufficientProof(pending,' Нет секунд ').body,{decision:'INSUFFICIENT_PROOF',proofVersion:preview.proofVersion,
    videoKey:preview.videoKey,platform:preview.platform,reason:'Нет секунд'});
});

test('Отказ по условиям требует подтверждения, основания, ID расчёта и версии проверки', () => {
  const item = {kind:'ELIGIBILITY',views:85,reviewId:0,platform:'INSTAGRAM',videoKey:'post',eligibilityHold:'BELOW_MIN',quoteId:'q'};
  const {kind,views,...rest} = item;
  assert.deepEqual(reviewDecision(item,'REASSESS',' Перепроверка ',true),{...rest,decision:'REASSESS',reason:'Перепроверка'});
  assert.deepEqual(reviewDecision(item,'DECLINE_ELIGIBILITY','Причина',true),{...rest,decision:'DECLINE_ELIGIBILITY',reason:'Причина',confirmed:true});
  assert.equal(reviewDecision(item,'DECLINE_ELIGIBILITY','Причина',false),null);
  assert.equal(reviewDecision(item,'DECLINE_ELIGIBILITY','   ',true),null);
  for (const change of [{reviewId:null},{reviewId:-1},{videoKey:null},{platform:null},{quoteId:null},{eligibilityHold:null},{kind:'EVIDENCE'}]) {
    assert.equal(reviewDecision({...item,...change},'DECLINE_ELIGIBILITY','Причина',true),null);
  }
  assert.equal(reviewDecision(item,'REQUEST_PROOF','Комментарий'),null);
  assert.equal(reviewDecision({...item,kind:'COMPARE'},'MATCH','Комментарий'),null);
});

test('Заявленное число ниже лимита не ведёт к отказу без точного архивного замера', () => {
  const values = {reviewId:7,platform:'INSTAGRAM',videoKey:'post',eligibilityHold:'BELOW_MIN',
    proofVersion:preview.proofVersion,quoteId:'q'};
  const item = {...values,kind:'ELIGIBILITY',views:null,claimedViews:1300,manualProofUrl:'http://storage.test/archive',
    capturedAt:preview.capturedAt};
  assert.deepEqual(reviewDecision(item,'REASSESS','Пересмотр'),{...values,decision:'REASSESS',reason:'Пересмотр'});
  assert.deepEqual(reviewDecision(item,'RETURN_PROOF','Нет секунд'),{...values,decision:'RETURN_PROOF',reason:'Нет секунд'});
  assert.deepEqual(reviewDecision(item,'DECLINE_ELIGIBILITY','Лимит',true,fields),{...values,
    decision:'DECLINE_ELIGIBILITY',reason:'Лимит',confirmed:true,originalSource:true,
    observedAt:'2026-10-25T23:59:58.000Z',observedViews:1300});
  for (const change of [{observedAt:'2026-10-25 23:59'},{observedAt:'2026-10-25 23:59:57'},
    {observedViews:'1301'},{observedViews:'13e2'},{originalSource:''}]) {
    assert.equal(reviewDecision(item,'DECLINE_ELIGIBILITY','Лимит',true,{...fields,...change}),null);
  }
  for (const change of [{claimedViews:null},{proofVersion:null},{proofVersion:'bad'}]) {
    assert.equal(reviewDecision({...item,...change},'RETURN_PROOF','Нет секунд'),null);
    assert.equal(reviewDecision({...item,...change},'DECLINE_ELIGIBILITY','Лимит',true,fields),null);
  }
  assert.equal(reviewDecision({...item,manualProofUrl:null},'DECLINE_ELIGIBILITY','Лимит',true,fields),null);
  const lost = {...item,eligibilityHold:'OWNERSHIP'};
  assert.equal(reviewDecision(lost,'DECLINE_ELIGIBILITY','Отвязка',true,fields),null);
  assert.equal(reviewDecision(lost,'REASSESS','Связь восстановлена').proofVersion,preview.proofVersion);
  assert.equal(reviewDecision({...item,claimedViews:0},'DECLINE_ELIGIBILITY','Лимит',true,
    {...fields,observedViews:'0'}).observedViews,0);
});

test('Повторная сверка открывается только по свежему GET той же неподтверждённой версии', () => {
  const locks = new Map([[proofKey(pending),5]]);
  assert.equal(canReopenProof(pending,locks,6),true);
  assert.equal(canReopenProof(pending,locks,5),false);
  assert.equal(canReopenProof(pending,locks,4),false);
  assert.equal(canReopenProof({...pending,status:'APPROVED'},locks,6),false);
  for (const change of [{proofConfirmed:true},{proofConfirmed:null},{legacyProofRequired:true},
    {proofVersion:null},{proofVersion:'bbbbbbbb-1111-4333-a444-555555555555'}]) {
    assert.equal(canReopenProof({...pending,brandPreview:{...preview,...change}},locks,6),false);
  }
});

test('Потерянный ответ, таймаут и сбой сервера считаются неопределённым результатом записи', () => {
  for (const status of [0,408,500,503]) assert.equal(uncertainWrite({response:{status}}),true);
  assert.equal(uncertainWrite(new Error('lost ACK')),true);
  for (const status of [400,403,409,422]) assert.equal(uncertainWrite({response:{status}}),false);
});
