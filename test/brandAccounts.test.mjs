import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseProfile, needsFolderChoice, reviewFolders,
  canPay, canPublish, canConfirm, jobStatus, needsOriginalProof, reconfirmation, profileLabel, reattachVideo, videoDigest, estimatedAmount, reservationBlock, fileType, mergeVideos, mergeProfileVideos,
} from '../src/components/BrandAccounts/brand.mjs';

import { canUploadOn, loadQueue, queueKey, registerVideo, saveQueue } from '../src/components/BrandAccounts/uploadQueue.mjs';

const hour = 3600_000;
const t = Date.parse('2026-12-01T10:00:00Z');
const iso = hours => new Date(t + hours * hour).toISOString();
const link = { platform: 'TIKTOK', publishedAt: iso(0), opensAt: iso(24), deadline: iso(168) };
const job = { platforms: ['TIKTOK', 'INSTAGRAM', 'YOUTUBE_SHORTS'], status: 'PUBLISHED',
  links: [link], expiresAt: iso(22), cap: 170, rate: 301 };
const view = { active: true, config: {cap: 50, free: 50}, pending: 2 };

test('Блокировка выплаты, повторная запись и обычная ручная проверка не смешиваются', () => {
  const review = {...job,status:'REVIEW',selectedPlatform:'TIKTOK'};
  assert.equal(jobStatus(review),'Нужна запись экрана');
  assert.equal(jobStatus({...review,reconnectRequired:true,eligibilityHold:'OWNERSHIP'}),'Нужно восстановить связь с аккаунтом');
  for (const eligibilityHold of ['BLOCKED','BELOW_MIN','OWNERSHIP']) {
    const held = {...review,eligibilityHold};
    assert.equal(jobStatus(held),'Проверяем условия выплаты');
    assert.equal(canPay(held,link,t+27*hour),false);
    assert.equal(needsOriginalProof(held),false);
    assert.equal(reconfirmation(held),null);
  }
  for (const change of [{legacyProofRequired:true},{proofIssue:'Нет секунд'}]) {
    assert.equal(needsOriginalProof({...job,status:'SUBMITTED',...change}),true);
    assert.equal(needsOriginalProof({...job,status:'APPROVED',...change}),false);
  }
});

test('После сверки изменённую сумму подтверждаем по сохранённому замеру даже спустя 168 ч', () => {
  const revised = {amount:0,quoteId:'updated'};
  const adjusted = {...job,id:'job',selectedPlatform:'TIKTOK',capturedAt:iso(167),views:0,revised,awaitingMatch:false};
  const quote = {amount:100,quoteId:'old',views:0,capturedAt:iso(167),expiresAt:iso(168)};
  assert.deepEqual(reconfirmation(adjusted),{jobId:'job',platform:'TIKTOK',quoteId:'updated'});
  for (const now of [t+167*hour,t+169*hour]) {
    assert.equal(canPay(adjusted,link,now),false);
    assert.equal(canConfirm(adjusted,link,quote,now),false);
    assert.equal(canPublish(adjusted,'INSTAGRAM',now),false);
  }
  for (const change of [{status:'SUBMITTED'},{awaitingMatch:true},{selectedPlatform:null},{views:null},
    {capturedAt:null},{revised:null},{revised:{amount:50}},{revised:{...revised,amount:null}},{revised:{...revised,amount:-1}}]) {
    assert.equal(reconfirmation({...adjusted,...change}),null);
  }
});

test('После срока брони принимаем только оставшиеся на проверке площадки, повторная ссылка недоступна', () => {
  assert.equal(canPublish(job, 'INSTAGRAM', t + 22 * hour - 1), true);
  assert.equal(canPublish(job, 'YOUTUBE_SHORTS', t), true);
  assert.equal(canPublish(job, 'TELEGRAM', t), false);
  assert.equal(canPublish(job, 'TIKTOK', t), false);
  assert.equal(canPublish({...job,status:'RESERVED'}, 'INSTAGRAM', t + 22 * hour), false);
  assert.equal(canPublish(job, 'INSTAGRAM', t + 22 * hour), true);
  assert.equal(canPublish({...job,platforms:['TIKTOK']}, 'INSTAGRAM', t + 22 * hour), false);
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
  for (const size of [200 * 1024 * 1024,200 * 1024 * 1024 + 1,500 * 1024 * 1024]) {
    assert.equal(mergeVideos([], [{...file,size}])[0].status,'waiting');
  }
  assert.equal(mergeVideos([], [{...file,size:500 * 1024 * 1024 + 1}])[0].status,'invalid');
});

const profiles = [{id:'game', name:'Игра'}, {id:'brand', name:'  Бренд '}];
const clip = {name:'intro.mp4', size:1234, lastModified:5678, type:''};
const inFolder = folder => ({...clip, webkitRelativePath: folder + '/' + clip.name});

test('При двух профилях выбор ручной, путь сохраняет вложенность и исходное написание', () => {
  const files = {0:inFolder('Игра/ БРЕНД /Январь'), 1:inFolder('иГРА/Январь'), length:2};
  const rows = mergeProfileVideos([], files, profiles);
  assert.deepEqual(rows.map(({profileId, folder}) => [profileId, folder]), [
    ['', 'Игра/ БРЕНД /Январь'], ['game', 'иГРА/Январь'],
  ]);
  assert.equal(rows[0].file, files[0]);
  assert.notEqual(rows[0].key, rows[1].key);
});

test('1000 профилей. Путь назначается только при совпадении с одним ID на всех уровнях', () => {
  const catalog = Array.from({length:1000}, (_,i) => ({id:'m'+i, name:'Model '+i}));
  const folders = catalog.map(({name}) => inFolder('catalog/'+name+'/videos'));
  const ready = mergeProfileVideos([], folders, catalog);
  assert.deepEqual(ready.map(r=>r.profileId), catalog.map(p=>p.id));
  const cases = [
    'catalog/Model 0/videos/Model 1', 'catalog/Model 1/videos/Model 0',
    'Model 0/Model 999', 'Model 0/folder/Model 1/back/Model 0',
    'Model 1\\videos\\Model 999',
  ];
  const disputed = mergeProfileVideos([], cases.map(inFolder), catalog, 'm7');
  assert(disputed.every(r=>!r.profileId && needsFolderChoice(r)));
  const ok = mergeProfileVideos([], [
    inFolder('Model 0/videos'), inFolder('catalog/Model 1/videos/ MODEL 1 '),
    inFolder('unknown'), {...clip,name:'Model 1.mp4',webkitRelativePath:'Model 0/Model 1.mp4'},
  ],catalog,'m7');
  assert.deepEqual(ok.map(r=>r.profileId), ['m0','m1','','m0']);
  assert(ok.every(r=>!needsFolderChoice(r)));
});

test('Одноимённые профили в корне, середине и последней папке требуют ручного выбора', () => {
  const catalog = [...profiles, {id:'alias',name:'ИГРА'}];
  const paths = ['Игра/Бренд', 'Общее/ Игра /Бренд', 'Бренд/Игра', 'Игра'];
  const result = mergeProfileVideos([], paths.map(inFolder), catalog, 'brand');
  assert(result.every(r=>!r.profileId && needsFolderChoice(r)));
  const selected = chooseProfile(result[0], 'alias');
  assert(!needsFolderChoice(selected));
  assert(needsFolderChoice(chooseProfile(selected,'')));
  catalog[2].name = 'Январь';
  const [clean] = mergeProfileVideos([], [inFolder('Игра/ролики')], catalog);
  assert.equal(clean.profileId,'game');
  catalog[2].name = 'ролики';
  const [changed] = reviewFolders([clean],catalog);
  assert(needsFolderChoice(changed));
  assert.equal(changed.profileId,'');
});

test('Спорные папки после reload. Выбор по ID сохраняется, старое автоматическое назначение сбрасывается', () => {
  const file = inFolder('Игра/видео/Бренд');
  const digest = new Map([[file,'hash']]);
  const [row] = mergeProfileVideos([], [file], profiles, '',digest);
  let snapshot;
  globalThis.sessionStorage = {getItem:()=>snapshot, setItem:(_,s)=>{snapshot=s;}};
  try {
    const reload = entry => {
      assert(saveQueue('bulk',[entry]));
      return mergeProfileVideos(loadQueue('bulk'),[file],profiles,'',digest)[0];
    };
    const manual = reload(chooseProfile(row,'game'));
    assert.equal(manual.key,row.key);
    assert.equal(manual.status,'waiting');
    assert.equal(manual.profileId,'game');
    assert(!needsFolderChoice(manual));
    const old = {...row, profileId:'brand', folderConflict:undefined};
    const restored = reload(old);
    assert.equal(restored.profileId,'');
    assert(needsFolderChoice(restored));
    const [target] = reviewFolders([{...old,status:'reattach'}],profiles);
    assert(needsFolderChoice(reattachVideo(target,file,'hash')));
    for (const status of ['saved','duplicate']) {
      const completed = {...old, status, id:'receipt'};
      assert.equal(reviewFolders([completed],profiles)[0],completed);
    }
  } finally { delete globalThis.sessionStorage; }
});

test('После потери ответа спорный старый ключ ждёт подтверждения того же ID без второго PUT', async () => {
  const row = {...mergeProfileVideos([], [inFolder('Игра/Бренд')],profiles)[0],
    folderConflict:undefined, profileId:'brand', storageKey:'storage-key', status:'failed', allowedPlatforms:['TIKTOK']};
  const [pending] = reviewFolders([row],profiles);
  assert(needsFolderChoice(pending));
  assert.equal(chooseProfile(pending,'game'),pending);
  const calls = [];
  const submit = (entry,id) => registerVideo(entry,id,()=>assert.fail('повторный PUT'), args=>calls.push(args),()=>{});
  await assert.rejects(submit(pending,'brand'),/Спорная папка/);
  const confirmed = chooseProfile(pending,'brand');
  await assert.rejects(submit(confirmed,'game'),/Спорная папка/);
  assert.equal(calls.length,0);
  await submit(confirmed,'brand');
  assert.deepEqual(calls,[{characterId:'brand',key:'storage-key',title:clip.name,allowedPlatforms:['TIKTOK']}]);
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
  assert.equal(mergeVideos([], [first, inFolder('Общее/2')]).length, 2);
});

test('Ручные партии с одинаковыми метаданными не подменяют другой профиль', () => {
  const first = mergeProfileVideos([], [clip], profiles, 'game');
  const second = mergeProfileVideos(first, [{...clip}], profiles, 'brand');
  assert.equal(mergeProfileVideos([], [clip,{...clip}], profiles).length, 2);
  assert.equal(mergeVideos([], [clip,{...clip},clip]).length, 2);
  assert.equal(mergeProfileVideos(second, [clip], profiles, 'brand').length, 2);
  assert.deepEqual(second.map(r => r.profileId), ['game','brand']);
  assert.notEqual(second[0].key, second[1].key);
});

test('Равные метаданные разных объектов не объединяются, повторно привязываем только к выбранной строке', () => {
  const list = mergeProfileVideos([], [clip,{...clip}],profiles);
  const old = list.map((r,i) => ({...r,file:{...r.file},status:'reattach',profileId:profiles[i].id}));
  const next = mergeProfileVideos(old, [clip],profiles);
  assert.deepEqual(next.map(r=>r.profileId),['game','brand','']);
  assert.deepEqual(next.map(r=>r.status),['reattach','reattach','waiting']);
  const wrong = reattachVideo(old[1],{...clip,name:'other.mp4'});
  assert.equal(wrong.status,'reattach');
  const attached = reattachVideo(old[1],clip);
  assert.equal(attached.key,old[1].key);
  assert.equal(attached.file,clip);
  assert.equal(attached.profileId,'brand');
  assert.equal(attached.status,'waiting');
  const manual = mergeVideos([], [clip]);
  assert.equal(reattachVideo({...manual[0],file:{...clip},status:'reattach'},clip).status,'waiting');
  const ambiguous = old.map(r=>({...r,folder:'Общее'}));
  const folder = mergeProfileVideos(ambiguous,[inFolder('Общее')],profiles);
  assert.deepEqual(folder.map(r=>r.profileId),['game','brand','']);
});

test('Одноимённые профили различаются даже при совпавшем начале UUID', () => {
  const list = [{id:'123456789a', name:' Ёж '}, {id:'123456789b', name:'е\u0308ж'}];
  assert.notEqual(...list.map(p => profileLabel(p,list).toLowerCase()));
  assert.equal(mergeProfileVideos([], [inFolder('Ёж')], list)[0].profileId, '');
  assert.equal(profileLabel(profiles[0], profiles), 'Игра');
});

test('Подтверждённое время до сбоя сохраняется до конца окна подтверждения, обычный платёж после 168 часов запрещён', () => {
  const at = t + 168 * hour;
  const quote = {quoteId:'q',views:0,amount:0,capturedAt:new Date(at - 60000).toISOString(),
    expiresAt:new Date(at + 240000).toISOString()};
  assert.equal(canConfirm(job, link, quote, at - 1),true);
  assert.equal(canConfirm(job, link, quote, at),false);
  assert.equal(canConfirm(job, link, {...quote, unavailable:true}, at),true);
  assert.equal(canConfirm(job, link, {...quote, unavailable:true, capturedAt:iso(168)}, at),false);
  assert.equal(canConfirm(job, link, {...quote, unavailable:true}, at + 240000),false);
  assert.equal(canConfirm(job, link, {...quote, amount:null}, at - 1),false);
  assert.equal(canConfirm({...job,status:'REVIEW'}, link, quote, at - 1),false);
  assert.equal(canConfirm(job, {...link,verified:false}, quote, at - 1),true);
  assert.equal(canPay(job, {...link,verified:false}, at - 1),true);
});

test('До PUT восстанавливаем выбор профиля, но ждём повторного выбора файла', () => {
  const scope = queueKey(1, 'a', null);
  const old = mergeProfileVideos([], [inFolder('Игра'), inFolder('Бренд')], profiles);
  old[0].digest = 'hash-a';
  old[0].profileId = 'brand';
  old[1].status = 'saved';
  old[1].id = 'saved-id';
  const values = new Map();
  globalThis.sessionStorage = {getItem:k => values.get(k), setItem:(k,v) => values.set(k,v), removeItem:k => values.delete(k)};
  try {
    assert.equal(saveQueue(scope, old), true);
    for (const other of [queueKey(2,'a',null),queueKey(1,'b',null),queueKey(1,'a','game'),null]) {
      assert.deepEqual(loadQueue(other),[]);
    }
    const restored = loadQueue(scope);
    assert.deepEqual(restored.map(r=>r.status), ['reattach','saved']);
    const merged = mergeProfileVideos(restored, old.map(r=>r.file), profiles,'',new Map([[old[0].file,'hash-a']]));
    assert.equal(merged[0].profileId,'brand');
    assert.equal(merged[0].file, old[0].file);
    assert.equal(merged[0].status,'waiting');
    assert.equal(merged[1].id,'saved-id');
    saveQueue(scope, []);
    assert.deepEqual(loadQueue(scope), []);
    values.set(scope, 'invalid');
    assert.deepEqual(loadQueue(scope), []);
  } finally { delete globalThis.sessionStorage; }
});

test('Потерянный ответ video после PUT → reload → тот же ключ и одна отправка файла', async () => {
  let snapshot;
  globalThis.sessionStorage = {getItem:() => snapshot, setItem:(_,s) => {snapshot=s;}};
  try {
    const row = {...mergeVideos([], [clip])[0], allowedPlatforms:['TIKTOK'], status:'sending', uploadUrl:'never-store-this'};
    const calls = [];
    let puts = 0;
    const upload = async () => 'storage-key-' + ++puts;
    const register = async body => {
      calls.push(body);
      if (calls.length === 1) throw new Error('lost ACK');
      return {id:'one'};
    };
    await assert.rejects(registerVideo(row,'game',upload,register,
      update => saveQueue('scope', [{...row,...update}])), /lost ACK/);
    assert.doesNotMatch(snapshot,/never-store-this/);
    const [retry] = loadQueue('scope');
    assert.equal(retry.status,'failed');
    assert.deepEqual(await registerVideo(retry,'game',upload,register,()=>{}), {id:'one'});
    assert.deepEqual(calls[1].allowedPlatforms,['TIKTOK']);
    assert.equal(puts,1);
    assert.deepEqual(calls[0],calls[1]);
  } finally { delete globalThis.sessionStorage; }
});

test('Права партии — непустой набор разрешённых площадок оффера', () => {
  const valid = ['TIKTOK','YOUTUBE_SHORTS'];
  assert.equal(canUploadOn([],valid),false);
  assert.equal(canUploadOn(['TIKTOK'],[]),false);
  assert.equal(canUploadOn(['TIKTOK','INSTAGRAM'],valid),false);
  assert.equal(canUploadOn(['TIKTOK'],valid),true);
  assert.equal(canUploadOn(valid,valid),true);
});

test('Ровно 24 ч и 168 ч, замер до сверки и блокировка повторной подачи', () => {
  const end = t + 168 * hour;
  const booked = {...job,status:'RESERVED',expiresAt:iso(24),links:[]};
  assert.equal(canPublish(booked,'TIKTOK',t + 24 * hour - 1),true);
  assert.equal(canPublish(booked,'TIKTOK',t + 24 * hour),false);
  const post = {...link, verified:false};
  const quote = {quoteId:'last',capturedAt:new Date(end-60000).toISOString(),
    expiresAt:new Date(end+240000).toISOString(),unavailable:true};
  for (const status of ['RESERVED','INSPECTION','PUBLISHED']) {
    const before = {...job,status,links:[post]};
    assert.equal(canPay(before,post,end-60000),true);
    assert.equal(canPay(before,post,end),false);
    assert.equal(canConfirm(before,post,quote,end+239999),true);
    assert.equal(canConfirm(before,post,quote,end+240000),false);
    const after = {...before,awaitingMatch:true,selectedPlatform:'TIKTOK'};
    assert.equal(canConfirm(after,post,quote,end),false);
    assert.equal(canPay(after,post,end-1),false);
    assert.equal(canPublish(after,'INSTAGRAM',t),false);
  }
});

test('Потерянный PUT, сбой хранилища и восстановление регистрации без повторного PUT', async () => {
  const row = {...mergeVideos([], [clip])[0], allowedPlatforms:['TIKTOK']};
  const update = props => Object.assign(row,props);
  let puts=0;
  const send = async (file,progress,allocated) => {
    puts++;
    allocated('key');
    throw new Error('lost PUT');
  };
  await assert.rejects(registerVideo(row,'A',send,assert.fail,update), /lost PUT/);
  assert.equal(row.storageKey,'key');
  const temporary = async () => { throw {response:{status:400,data:{message:'Хранилище недоступно. Повторите сохранение позже.'}}}; };
  await assert.rejects(registerVideo(row,'A',send,temporary,update));
  assert.equal(row.storageKey,'key');
  const saved = await registerVideo(row,'A',send,async args => args,update);
  assert.equal(saved.key,'key');
  assert.equal(puts,1);
});

test('Новый PUT только после подтверждения отсутствия объекта, после reload ждём повторного выбора файла', async () => {
  const row = {...mergeVideos([], [clip])[0], storageKey:'missing', allowedPlatforms:['TIKTOK']};
  const missing = async args => {
    if (args.key==='missing') throw {response:{status:400,data:{message:'Файл не найден в хранилище. Повторите загрузку.'}}};
    return args;
  };
  let puts=0;
  const send = async () => 'new-'+(++puts);
  await assert.rejects(registerVideo({...row,needsFile:true}, 'A', send, missing, ()=>{}));
  assert.equal(puts,0);
  const saved = await registerVideo(row, 'A', send, missing, ()=>{});
  assert.equal(saved.key,'new-1');
  assert.deepEqual(saved.allowedPlatforms,['TIKTOK']);
  assert.equal(puts,1);
});

test('AA и BB с одинаковыми метаданными не подменяют содержимое при восстановлении', async () => {
  const make = s => new File([s],'intro.mp4',{type:'video/mp4',lastModified:2000});
  const first=make('AA'), other=make('BB');
  const digest = await videoDigest(first);
  const row = {file:first, digest, key:'x', profileId:'game',status:'reattach'};
  const wrong = reattachVideo(row,other,await videoDigest(other));
  assert.equal(wrong.status,'reattach');
  assert.match(wrong.error,/Содержимое отличается/);
  const restored=reattachVideo(wrong,first,await videoDigest(first));
  assert.equal(restored.status,'waiting');
  assert.equal(restored.profileId,'game');
});
