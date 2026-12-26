// From the repo root, with the installed dependencies and a local Playwright + Chromium:
//   node --test --test-isolation=none test/*.test.mjs
//   node node_modules/vite/bin/vite.js build
//   node qa/brandAccounts.browser.mjs
// NODE_PATH can point to an existing Playwright installation. QA_CHROMIUM may specify its headless executable.
// The site uses the default local Vite API URL. All requests are intercepted.
// No live Offer, social network, Telegram, payments, remote media or real sessions.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve('dist');
const site = 'http://localhost:3000';
const id = '11111111-2222-4333-a444-555555555555';
const a = 'aaaaaaaa-1111-4333-a444-555555555555';
const b = 'bbbbbbbb-1111-4333-a444-555555555555';
const originalVideoId = 'c0decafe-3333-4444-aaaa-bbbbbbbbbbbb';
const platforms = ['TIKTOK','INSTAGRAM','YOUTUBE_SHORTS'];
const minute = m => new Date(Date.now() + m * 60000).toISOString();
const fixture = {name:'intro.mp4', mimeType:'video/mp4', buffer:Buffer.from('Реклама · синтетический персонаж · тест')};
const button = (p,name) => p.getByRole('button',{name, exact:typeof name === 'string'});
const see = (p,text) => p.getByText(text).first().waitFor({state:'visible'});
// Check UI size boundaries without allocating or transferring a 200 MiB fixture.
const pickRecordingSize = (input,size) => input.evaluate((element,size) => {
  const file = new File(['Синтетический тест · реклама'],'size.mp4',{type:'video/mp4'});
  Object.defineProperty(file,'size',{value:size});
  Object.defineProperty(element,'files',{value:[file],configurable:true});
  try { element.dispatchEvent(new Event('change',{bubbles:true})); } finally { delete element.files; }
},size);
const fit = async p => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), true, 'Horizontal overflow on ' + p.url());

async function run(browser, width, role) {
  const ctx = await browser.newContext({viewport:{width,height:850},isMobile:width < 600,
    hasTouch:width < 600, serviceWorkers:'block', offline:true});
  const owner = role === 'CUSTOMER';
  const user = {id:owner ? 2 : 1, name:'Тест', role, tabs:[
    {key:'BOARD',label:'Офферы',path:'/app/board',icon:'home'},
    owner ? {key:'CAMPAIGNS',label:'Мои кампании',path:'/app/campaigns',icon:'home'}
      : {key:'APPLICATIONS',label:'Мои работы',path:'/app/applications',icon:'home'}]};
  if (role === 'ADMIN') user.tabs = [{key:'MODERATION',label:'Проверка',path:'/app/admin/moderation',icon:'home'}];
  const wallet = {key:'WALLET',label:'Финансы',shortLabel:'Финансы',path:'/app/wallet',icon:'wallet',exact:false};
  const earnings = {...wallet,key:'EARNINGS',path:'/app/earnings'};
  if (owner || role === 'ADMIN') user.tabs.push(wallet);
  if (role === 'CREATOR' || role === 'ADMIN') user.tabs.push(earnings);
  const reviews = ['COMPARE','ABSENCE','MEASUREMENT'].map((kind,i)=>({
    id:'job-'+i,kind,reviewId:0,platform:platforms[i],videoKey:'source-'+i,username:'test',title:'Реклама · синтетический персонаж',
    originalUrl:'https://storage.test/original',url:'https://social.test/post',publishedAt:minute(-120),capturedAt:minute(-5)}));
  reviews[0].originalUrl=null;
  reviews[1].originalUrl=null;
  reviews[2].originalUrl=null;
  const application = {id:'app-m',status:'PENDING',publicId:'M-1',creatorName:'QA вручную',
    campaignId:id,campaignTitle:'Тестовая ручная проверка',platform:'TIKTOK',ratePerThousandKopecks:300,
    videoUrl:'https://social.test/post/1',createdAt:minute(-300),statsRecordingUrl:'http://storage.test/proof',
    brandPreview:{proofVersion:a,originalUrl:null,brandTaskId:'job-m',source:'MANUAL',platform:'TIKTOK',videoKey:'post-1234',views:1300,billingViews:1000,
      capturedAt:'2026-10-25T23:59:58.672Z',publishedAt:'2026-10-22T23:59:58Z',proofConfirmed:false,
      total:400,video:300,seriesBonus:100,cap:300}};
  const ordinaryApp = {...application,id:'app-o',publicId:'O-1',creatorName:'QA обычная',brandPreview:null};
  const decisions = [];
  let failReviewGet = false, failProofRead = false;
  const reconnects=[];
  let needsSeal = true;
  const seals = [];
  if (role) await ctx.addInitScript(s => {
    if (location.origin === 'http://localhost:3000') localStorage.setItem('jwt_authentication',s);
  }, 'fixture.' + Buffer.from(JSON.stringify({role,sub:'qa.invalid'})).toString('base64url') + '.fixture');
  const campaign = {id,publicId:'42',title:'Тестовый оффер',brandAccounts:true,platforms,customerId:2,
    status:'ACTIVE',ratePerThousandKopecks:300,budgetKopecks:5000,spentKopecks:0,paymentModel:'CONTINUOUS',
    description:'Реклама. Синтетический персонаж. Собственный тестовый материал.',materials:[]};
  const character = {name:'Альфа',enabled:true,available:0,chosen:2,active:0,rate:300,avatars:[]};
  const view = {id,owner,title:campaign.title,platforms,active:true,characters:[{...character,id:a},{...character,id:b}],
    accounts:[],profiles:platforms.map((platform,i) => ({id:'p'+i, username:'qa'+i,characterId:a,platform})),
    jobs:[],pending:0,config:{rate:300,cap:600,budget:5000,free:4000,reserved:1000,goal:3,bonus:100,approved:1,delay:0}};
  const page = await ctx.newPage();
  const errors = [], events = [], registrations = [], records = [], confirmations = [];
  const replacements=[];
  let pendingQuote = true, conflict = false;
  let losePlatformSave = false, platformPuts = 0;
  let loseProfileRead = false, loseNextPut = false;
  let putCount = 0, grants = 0, quoteMode = 'ordinary', failedPreview = true;
  page.setDefaultTimeout(4500);
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog',d=>d.accept());
  await ctx.route('**/*',async route => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const ok = (json,status=200) => route.fulfill({json,status,headers:{
      'access-control-allow-origin':'*','access-control-allow-methods':'GET,PUT,POST,PATCH,OPTIONS',
      'access-control-allow-headers':'*'}});
    if (url.origin === site && req.resourceType()==='document') return route.fulfill({path:resolve(root,'index.html')});
    if (url.origin === site && /^\/(assets\/|favicon)/.test(path)) {
      const file = resolve(root,'.'+path);
      if (file.startsWith(root+sep) && ['.js','.css','.woff2','.png','.svg','.webp','.jpg'].includes(extname(file))) {
        return route.fulfill({body:readFileSync(file),contentType:({'.js':'text/javascript','.css':'text/css'})[extname(file)] || 'application/octet-stream'});
      }
    }
    if (url.origin !== 'http://localhost:8090' && url.origin !== 'http://storage.test') return route.abort();
    if (req.method()==='OPTIONS') return ok({});
    if (url.origin === 'http://storage.test') {
      if (req.headers().authorization) errors.push('Offer Authorization in storage request');
      if (path === '/guide') return ok({});
      putCount++;
      if (loseNextPut) { loseNextPut=false; return route.abort(); }
      return ok({});
    }
    const body = req.postData() && req.headers()['content-type']?.includes('application/json') ? req.postDataJSON() : {};
    events.push(req.method()+' '+path);
    if (path === '/api/auth/me') return ok(user);
    if (path === '/api/public/campaigns') return ok([campaign,{...campaign,id:b,publicId:'43',title:'Обычный',brandAccounts:false}]);
    if (path === '/api/public/campaigns/42') return ok(campaign);
    if (path === '/api/public/campaigns/43') return ok({...campaign,id:b,publicId:'43',title:'Обычный',brandAccounts:false});
    if (path === '/api/files/campaign-material/presign')
      return ok({uploadUrl:'http://storage.test/guide',key:'campaign-material/guide.pdf'});
    if (path === '/api/campaigns/'+id) {
      if (req.method()==='PUT') {
        if (campaign.status==='DRAFT' && !view.platforms.length && body.platforms?.length) {
          platformPuts++;
          if (losePlatformSave) { losePlatformSave=false; return ok({message:'Нет ответа'},503); }
          view.platforms=[...body.platforms];
        }
        Object.assign(campaign,body);
      }
      return ok(campaign);
    }
    if (path === '/api/campaigns/'+id+'/applications') return ok([{
      id:'test-application',status:'PENDING',platform:'TIKTOK',creatorName:'Тестовый креатор',
      ...(campaign.brandAccounts ? {brandTaskId:'job',statsRecordingUrl:'http://storage.test/proof'} : {})}]);
    if (path === '/api/applications/my') return ok([]);
    if (path === '/api/wallet/operations' || path === '/api/earnings/operations') return ok([]);
    if (path === '/api/earnings') return ok({balanceKopecks:0,pendingKopecks:0,paidOutKopecks:0});
    if (path === '/api/wallet') return ok({balanceKopecks:25000,availableKopecks:25000});
    if (path === '/api/admin/moderation/applications' && failProofRead) {
      failProofRead=false;
      return route.abort();
    }
    if (path === '/api/admin/moderation/applications') return ok([application,ordinaryApp].filter(x=>x.status==='PENDING'));
    if (path.startsWith('/api/admin/moderation/applications/')) {
      const row = path.endsWith('app-m') ? application : ordinaryApp;
      if (row.brandPreview && (!row.brandPreview.originalUrl || !row.brandPreview.proofConfirmed)) errors.push('Approval before proof');
      decisions.push({id:row.id,status:body.status});
      row.status=body.status;
      return ok(row);
    }
    if (path === '/api/brand/reviews') {
      if (failReviewGet) { failReviewGet=false; return route.abort(); }
      return ok(reviews);
    }
    if (path.startsWith('/api/brand/reviews/')) {
      records.push({...body,id:path.split('/').pop()});
      if (body.decision==='INSUFFICIENT_PROOF') {
        if (body.proofVersion!==application.brandPreview.proofVersion) return ok({message:'Файл заменён'},409);
        application.brandPreview.legacyProofRequired=true;
        return ok({outcome:'REQUESTED'});
      }
      if (body.decision==='CONFIRM_PROOF') {
        if (body.proofVersion!==application.brandPreview.proofVersion) return ok({message:'Файл заменён'},409);
        if (body.videoKey!==application.brandPreview.videoKey) return ok({message:'Нет ID поста'},409);
        if (width === 390) { failProofRead=true; return route.abort(); }
        application.brandPreview.proofConfirmed=true;
        return ok({outcome:'CONFIRMED'});
      }
      const index=reviews.findIndex(r=>r.id===path.split('/').pop());
      const item=reviews[index];
      if (!item || body.reviewId!==item.reviewId) return ok({message:'Данные изменились'},409);
      if (item.kind==='ELIGIBILITY') {
        if (body.decision==='REASSESS' && !item.reviewId) {
          item.reviewId=3;
          item.quoteId=a;
          item.reason=body.reason;
          if (width===390) return route.abort();
          return ok({outcome:'HELD'});
        }
        reviews.splice(index,1);
        return ok({outcome:body.decision==='REASSESS'?'RESTORED':body.decision});
      }
      if (body.decision==='REQUEST_PROOF' || (width===1440 && body.decision==='RECHECK')) {
        item.reviewId++;
        item.reason=body.reason;
      }
      if (item.id==='job-new' && body.decision==='MATCH') {
        if (records.filter(x=>x.id==='job-new').length===1) return route.abort();
        reviews.splice(index,1);
        return ok({outcome:'MATCH'});
      }
      if (width === 390) {
        if (body.decision==='MATCH') { reviews.shift(); failReviewGet=true; }
        return route.abort();
      }
      if (body.decision==='MATCH') reviews.shift();
      if (body.decision==='REQUEST_PROOF') reviews.find(x=>x.kind==='MEASUREMENT').reason=body.reason;
      return ok({outcome:body.decision==='RECHECK' ? 'UNRESOLVED' : 'OK'});
    }
    if (path === '/api/brand/'+id) {
      if (loseProfileRead) { loseProfileRead=false; return route.abort(); }
      return ok(view);
    }
    if (path === '/api/brand') return ok([{id,title:campaign.title}]);
    if (!path.startsWith('/api/brand/'+id+'/')) return ok([]);
    switch (path.split('/').pop()) {
      case 'character':
        records.push(body);
        if (body.id) {
          const saved=view.characters.find(c=>c.id===body.id);
          Object.assign(saved,body);
          if ('avatarKeys' in body) saved.legacyAvatarCount=0;
          return ok(view);
        }
        loseProfileRead = width < 600;
        if (!view.characters.some(c=>c.requestId===body.requestId)) view.characters.push({...character,...body,id:'cccccccc-1111-4333-a444-555555555555'});
        return route.abort();
      case 'retryPreview': failedPreview=false;return ok({});
      case 'seal':
        seals.push(body);
        if (seals.length === 1) return ok({message:'Файл не совпадает с исходником'},400);
        needsSeal=false;
        return ok({id:body.videoId});
      case 'library':
        if (body.characterId===a) return ok({videos:[{id:'legacy-id',title:'Ролик из предыдущей версии',
          needsSeal,previewUrl:null,previewStatus:needsSeal?'FAILED':'PENDING',enabled:false,uses:2}]});
        return ok({videos:[{id:'exhausted-id',title:'Тест 2',previewStatus:'FAILED',canRetryPreview:false,enabled:true},{id:'sample-id',title:'Тест',allowedPlatforms:['TIKTOK'],previewStatus:failedPreview?'FAILED':'PENDING',uses:0,enabled:true}]});
      case 'stats':
        if (body.days===7) return ok({stats:[{characterId:a,platforms:[{platform:'INSTAGRAM',accrued:750}]}]});
        return ok({stats:[{characterId:a,approvedViews:100,views:500,average:100,accrued:800,credited:700,seriesBonus:100,approved:1,measured:4,posts:5,platforms:[
          {platform:'TIKTOK',creators:1,availableSlots:3,profiles:2,active:1,views:350,average:70,approved:1,approvedViews:100,accrued:450,measured:4,posts:5,
            usedFiles:1,unusedFiles:2,topVideos:[{id:'video-id',title:'Ролик в рейтинге',views:350,posts:5}]}]},
        {characterId:b,approvedViews:null,views:null,average:null,accrued:null,leaders:[{name:'Тест',views:null,posts:1}]}]});
      case 'legacyRecording':
        replacements.push(body);
        return ok({key:'legacy-proof',uploadUrl:'http://storage.test/legacy-proof'});
      case 'replaceRecording':
        replacements.push(body);
        Object.assign(view.jobs[0],{legacyProofRequired:false,proofIssue:null});
        return width===390 ? route.abort() : ok(view);
      case 'upload':
      case 'recording': {
        if (path.endsWith('/recording')) records.push(body);
        const key = 'fixture-'+(++grants);
        return ok({key, uploadUrl:'http://storage.test/'+key});
      }
      case 'video':
        registrations.push(body);
        if (body.characterId===b && registrations.filter(x=>x.characterId===b).length===1) return route.abort();
        if (body.title==='copy.mp4') return ok({message:'Этот ролик уже загружен',code:'DUPLICATE_VIDEO',
          id:originalVideoId,characterId:b,allowedPlatforms:['TIKTOK']},409);
        return ok({id:body.characterId===b ? originalVideoId : 'video-id-'+body.key});
      case 'options': return ok({available:2,options:['video-one','video-two'].map(id=>({id,title:id,previewStatus:'PENDING'}))});
      case 'reserve':
        view.pending=1;
        view.jobs=[{id:'job',...body,status:'RESERVED',rate:222,cap:666,
          instructions:'Реклама · синтетический персонаж · тестовая версия требований', delay:0,
          expiresAt:minute(60),title:'Ролик',links:[]}];
        return ok(view);
      case 'publish': {
        if (body.url.endsWith('/bad')) return ok({message:'Нет подтверждения аккаунта'},400);
        const job=view.jobs[0];
        job.reviewReason='Проверяем тестовый сюжет';
        job.links.push({...body,videoKey:'qa-post-id',verified:false,publishedAt:minute(-120),opensAt:minute(-60),deadline:minute(60)});
        return ok(view);
      }
      case 'quote': {
        if (pendingQuote) {
          pendingQuote=false;
          return ok({state:'PENDING',unavailable:false,views:null,amount:null});
        }
        const previous = view.jobs[0].links.find(l=>l.platform===body.platform).quote;
        const quote={quoteId:'q'+body.platform,capturedAt:minute(0),expiresAt:minute(5),
          ...(quoteMode==='ordinary'?{amount:222,views:1000}:{unavailable:true})};
        if (conflict) Object.assign(quote,{quoteId:'adjusted',amount:189,capturedAt:previous.capturedAt});
        view.jobs[0].links.find(l=>l.platform===body.platform).quote=quote;
        return ok(quote);
      }
      case 'reconnect': {
        reconnects.push(body);
        if (reconnects.length===1) return ok({message:'Нет активного аккаунта с тем же ID'},400);
        view.jobs[0].reconnectRequired=false;
        return width===390 ? route.abort() : ok(view);
      }
      case 'reconfirm': {
        confirmations.push(body);
        if (confirmations.length===1) {
          view.jobs[0].revised={amount:173,quoteId:b};
          return ok({message:'Сумма изменилась. Обновите расчёт и подтвердите заново'},409);
        }
        Object.assign(view.jobs[0],{status:'SUBMITTED',revised:null});
        return ok(view);
      }
      case 'pay': {
        const job = view.jobs[0];
        if (job.claimedViews!=null) {
          records.push(body);
          if (body.claimedViews!==job.claimedViews) return ok({message:'Число изменено'},400);
          Object.assign(job,{status:'SUBMITTED',proofIssue:null});
          return ok(view);
        }
        if (!job.links.find(l=>l.platform===body.platform)?.verified) {
          Object.assign(job,{awaitingMatch:true,selectedPlatform:body.platform,capturedAt:minute(0),
            views:quoteMode==='failure' ? null : 1000});
          return ok(view);
        }
        if (quoteMode==='ordinary' && !conflict) {
          conflict=true;
          return ok({message:'Сумма изменилась. Обновите расчёт и подтвердите заново'},409);
        }
        records.push(body);
        Object.assign(view.jobs[0],{selectedPlatform:body.platform,capturedAt:minute(0),
          status:body.recordingKey || quoteMode==='ordinary' ? 'SUBMITTED' : 'REVIEW'});
        return ok(view);
      }
      default: return ok({},400);
    }
  });
  try {
    if (role) {
      // The API uses the same label for two distinct sections. Keep both links when a user has both.
      const checks = role === 'ADMIN' ? [[wallet,'Кошелёк'],[earnings,'Заработок']]
        : [[owner ? wallet : earnings,'Финансы']];
      const start = events.length;
      await page.goto(site + checks[0][0].path);
      for (const [tab,label] of checks) {
        const mobile = width <= 900;
        if (mobile) await button(page,'Открыть меню').click();
        const nav = page.locator(mobile ? '#offer-drawer nav' : 'aside:not(#offer-drawer) nav');
        const link = nav.locator('a[href="'+tab.path+'"]');
        await link.waitFor({state:'visible'});
        assert.equal(await link.innerText(),label);
        assert.equal(await nav.getByRole('link',{name:'Финансы',exact:true}).count(),role === 'ADMIN' ? 0 : 1);
        await link.click();
        await page.waitForURL(site+tab.path);
        if (mobile) await page.locator('#offer-drawer[aria-hidden=true]').waitFor({state:'attached'});
        await page.getByRole('heading',{name:tab === wallet ? 'Кошелёк' : 'Мой заработок',exact:true}).waitFor();
        await page.locator('header').getByText(new RegExp(label+'$')).first().waitFor({state:'attached'});
        assert.equal(await nav.locator('a[aria-current="page"]').getAttribute('href'),tab.path);
        if (mobile) assert.equal(await page.locator('nav[aria-label="Быстрые разделы"] a[href="'+tab.path+'"]').innerText(),label);
        await fit(page);
      }
      assert(events.slice(start).every(e=>e.startsWith('GET ')));
    }
    if (!role) {
      await page.goto(site+'/');
      await see(page,'Готовый контент');
      await fit(page);
      await page.getByRole('link',{name:/Тестовый оффер/}).first().click();
      await see(page,'Войти и посмотреть профили');
      await fit(page);
      await page.getByRole('link',{name:'Войти и посмотреть профили'}).first().click();
      await page.waitForURL(/\/login\?from=/);
      await page.goto(site+'/campaigns/43');
      await see(page,'Войти и откликнуться');
      assert(!events.some(e=>e.includes('/api/brand')));
    } else if (role === 'ADMIN') {
      await page.goto(site+'/app/admin/moderation');
      await see(page,'Сверка с исходником');
      await see(page,'Нужна запись статистики');
      await fit(page);
      const manual = page.locator('li').filter({hasText:'QA вручную'}).last();
      const ordinary = page.locator('li').filter({hasText:'QA обычная'}).last();
      const repeat = locator => locator.evaluate(el=>{el.click();el.click();});
      await see(page,'Ручной замер · MANUAL');
      await see(page,'2026-10-25 23:59:58 UTC · 2026-10-26 02:59:58 MSK');
      await see(page,'2026-10-22 23:59:58 UTC · 2026-10-23 02:59:58 MSK');
      await see(page,'TikTok · ID публикации post-1234');
      assert(await button(manual,'Одобрить').isDisabled());
      assert(await button(ordinary,'Одобрить').isEnabled());
      await see(page,'Сравнение недоступно');
      await see(page,'Одобрение недоступно');
      assert(await button(page,'Исходник совпадает').isDisabled());
      assert(await button(page,'Другой ролик').isDisabled());
      assert(await button(page,'Проверить заново на площадке').isEnabled());
      assert(await button(page,'Записать, какое доказательство нужно').isEnabled());
      reviews[0].originalUrl='http://storage.test/secured';
      await button(page,'Обновить проверки').click();
      await page.getByRole('link',{name:'Исходник',exact:true}).waitFor();
      await button(page,'Исходник совпадает').click();
      assert.equal(records.length,0);
      await page.getByLabel('Основание решения').first().fill('Совпадение тестового исходника');
      await repeat(button(page,'Исходник совпадает'));
      await button(page,'Исходник совпадает').waitFor({state:'detached'});
      if (width === 390) {
        await see(page,'Неизвестно, записано ли решение');
        await see(page,'Сервер недоступен');
        assert.equal(await button(page,'Проверить заново на площадке').count(),0);
        await button(page,'Обновить проверки').click();
      }
      await page.getByLabel('Основание решения').first().fill('Тестовый источник недоступен');
      await repeat(button(page,'Проверить заново на площадке'));
      if (width === 390) {
        await see(page,'Повторная отправка этой проверки заблокирована');
        assert.equal(await button(page,'Проверить заново на площадке').count(),0);
      } else await see(page,'Источник не подтвердил отсутствие поста');
      await see(page,'Проверка отсутствия публикации');
      await page.getByLabel('Основание решения').last().fill('Нужны время запроса и число просмотров');
      await repeat(button(page,'Записать, какое доказательство нужно'));
      if (width === 390) {
        await page.getByText('Повторная отправка этой проверки заблокирована',{exact:false}).nth(1).waitFor();
        await button(page,'Обновить проверки').click();
        await page.getByText('Повторная отправка этой проверки заблокирована',{exact:false}).nth(1).waitFor();
        assert.equal(await page.getByLabel('Основание решения').count(),0);
      } else await see(page,'Последняя запись · Нужны время запроса и число просмотров');
      assert.deepEqual(records.map(x=>[x.decision,x.platform,x.id,x.videoKey]),[
        ['MATCH','TIKTOK','job-0','source-0'],['RECHECK','INSTAGRAM','job-1','source-1'],
        ['REQUEST_PROOF','YOUTUBE_SHORTS','job-2','source-2']]);
      assert(records.every(x=>x.reason));
      assert(events.filter(e=>e==='GET /api/brand/reviews').length >= 4);
      const time = manual.getByLabel('Время на записи, UTC, до секунды');
      const count = manual.getByLabel('Просмотры на записи');
      const send = button(manual,'Подтвердить сверку записи');
      const ask=button(manual,'Запросить исходную запись');
      await ask.click();
      await see(manual,'Укажите, чего не хватает для сверки');
      assert.equal(records.length,3);
      await manual.getByLabel('Основание сверки').fill('Архив не содержит секунд');
      await repeat(ask);
      await see(manual,'Одобрение заблокировано до получения исходной записи');
      assert.equal(await manual.locator('video').count(),0);
      assert.equal(await manual.getByRole('link',{name:'Открыть запись'}).count(),0);
      assert.equal(await send.count(),0);
      assert(await button(manual,'Одобрить').isDisabled());
      assert.equal(decisions.length,0);
      assert.deepEqual(records.slice(3),[{decision:'INSUFFICIENT_PROOF',id:'job-m',platform:'TIKTOK',videoKey:'post-1234',
        proofVersion:a,reason:'Архив не содержит секунд'}]);
      Object.assign(application.brandPreview,{legacyProofRequired:false,proofVersion:b});
      await button(page,'Обновить').click();
      await manual.getByLabel(/На записи видны источник/).check();
      await time.fill('2026-10-25T23:59:59');
      await count.fill('1300');
      await manual.getByLabel('Основание сверки').fill('Сверено по записи в UTC');
      await send.click();
      await see(page,'Время на записи не совпадает');
      await time.fill('2026-10-25T23:59:58');
      await count.fill('1000');
      await send.click();
      await see(page,'Число просмотров на записи не совпадает');
      assert.equal(records.length,4);
      assert.equal(decisions.length,0);
      assert(await button(manual,'Одобрить').isDisabled());
      await count.fill('1300');
      await repeat(send);
      if (width === 390) {
        await see(page,'Ответ на сверку не получен');
        await see(page,'Сервер недоступен');
        const recover=button(page,'Открыть новую сверку записи');
        assert.equal(await recover.count(),0);
        await button(page,'Обновить').click();
        await see(page,'Подтверждения на сервере пока нет');
        assert(await button(manual,'Одобрить').isDisabled());
        assert.equal(await send.count(),0);
        await see(page,'Версия записи не изменилась');
        await recover.click();
        await send.waitFor();
        assert.equal(await time.inputValue(),'');
        assert.equal(await count.inputValue(),'');
        assert.equal(await manual.getByLabel('Основание сверки').inputValue(),'');
        assert(!await manual.getByLabel(/На записи видны источник/).isChecked());
        assert.equal(records.length,5);
        assert.equal(decisions.length,0);
        assert(await button(manual,'Одобрить').isDisabled());
        application.brandPreview.proofConfirmed=true;
        await button(page,'Обновить').click();
      }
      await see(page,'Запись сверена');
      assert.deepEqual(records.slice(4),[{proofVersion:b,decision:'CONFIRM_PROOF',originalSource:true,id:'job-m',platform:'TIKTOK',videoKey:'post-1234',
        reason:'Сверено по записи в UTC',observedAt:'2026-10-25T23:59:58.000Z',observedViews:1300}]);
      assert.equal(decisions.length,0);
      assert(await button(manual,'Одобрить').isDisabled());
      await see(page,'Ручной замер · MANUAL');
      assert.equal(decisions.length,0);
      application.brandPreview.originalUrl='http://storage.test/secured';
      await button(page,'Обновить').click();
      await manual.getByRole('link',{name:'Сверить с исходником'}).waitFor();
      await repeat(button(manual,'Одобрить'));
      await manual.waitFor({state:'detached'});
      await button(ordinary,'Одобрить').click();
      await see(page,'Очередь пуста');
      assert.deepEqual(decisions,[{id:'app-m',status:'APPROVED'},{id:'app-o',status:'APPROVED'}]);
      assert.equal(records.length,5);
      assert(records.slice(0,3).every(x=>x.reviewId===0));
      const openReview=button(page,'Сверил данные · открыть новое решение');
      if (width===390) {
        await see(page,'Новой записи решения пока нет');
        await see(page,'Появилась новая запись проверки');
      }
      await openReview.first().click();
      assert.equal(await page.getByLabel('Основание решения').first().inputValue(),'');
      await button(page,'Проверить заново на площадке').waitFor();
      await openReview.first().click();
      await button(page,'Записать, какое доказательство нужно').waitFor();
      assert.equal(records.length,5);
      const review={id:'job-new',kind:'COMPARE',reviewId:0,platform:'TIKTOK',videoKey:'id-post',
        originalUrl:'http://storage.test/original',username:'qa',title:'Реклама · синтетический персонаж'};
      reviews.splice(0,reviews.length,review);
      await button(page,'Обновить проверки').click();
      await button(page,'Исходник совпадает').waitFor();
      const reason=page.getByLabel('Основание решения');
      await reason.fill('Совпадение');
      await repeat(button(page,'Исходник совпадает'));
      await see(page,'Новой записи решения пока нет');
      assert.equal(records.length,6);
      await openReview.click();
      assert.equal(records.length,6);
      assert.equal(await reason.inputValue(),'');
      await reason.fill('Повторная сверка по публикации');
      await repeat(button(page,'Исходник совпадает'));
      await see(page,'Ожидающих проверок нет');
      assert.equal(records.length,7);
      const eligibility={...review,id:'hold',kind:'ELIGIBILITY',quoteId:b,eligibilityHold:width===390?'BLOCKED':'BELOW_MIN',
        creatorId:1234,views:1300,minViews:1200,reason:'Сохранён исходный замер'};
      reviews.push({...review,id:'info',kind:'EVIDENCE',reason:'Без секунд'},eligibility);
      await button(page,'Обновить проверки').click();
      await see(page,'Креатор № 1234');
      await see(page,'Последняя запись · Без секунд');
      assert.equal(await reason.count(),1);
      const refuse=button(page,'Отказать в выплате');
      const agree=page.getByLabel('Подтверждаю отказ по указанному основанию');
      assert(await refuse.isDisabled());
      await agree.check();
      await refuse.click();
      await reason.fill('    ');
      await refuse.click();
      assert.equal(records.length,7);
      await agree.uncheck();
      await reason.fill('Первая проверка ограничений');
      const assess=button(page,'Перепроверить условия выплаты');
      await repeat(assess);
      await see(page,'Появилась новая запись проверки');
      if (width===390) await see(page,'Повторная отправка этой проверки заблокирована');
      else await see(page,'Ограничение сохраняется');
      assert.equal(await refuse.count(),0);
      assert.equal(records.length,8);
      await openReview.click();
      assert.equal(await reason.inputValue(),'');
      assert(await refuse.isDisabled());
      await reason.fill('Проверено повторно');
      if (width===390) {
        await agree.check();
        await repeat(refuse);
      } else {
        await repeat(assess);
        await see(page,'Креатору нужно подтвердить сумму');
      }
      await page.getByText('Креатор № 1234',{exact:false}).first().waitFor({state:'detached'});
      await see(page,'Последняя запись · Без секунд');
      assert.equal(await reason.count(),0);
      const base={id:'hold',platform:'TIKTOK',quoteId:b,eligibilityHold:eligibility.eligibilityHold,videoKey:'id-post'};
      assert.deepEqual(records.slice(7),[
        {...base,reviewId:0,decision:'REASSESS',reason:'Первая проверка ограничений'},
        {...base,quoteId:a,reviewId:3,reason:'Проверено повторно',...(width===390?{decision:'DECLINE_ELIGIBILITY',confirmed:true}:{decision:'REASSESS'})}
      ]);
      // Модератор открыл предыдущую версию карточки, коллега успел обновить её.
      const stale={...review,id:'concurrent',reviewId:8};
      reviews.splice(0,reviews.length,stale);
      await button(page,'Обновить проверки').click();
      await button(page,'Исходник совпадает').waitFor();
      stale.reviewId=9;
      await reason.fill('Проверил прежнюю версию');
      await repeat(button(page,'Исходник совпадает'));
      await see(page,'Текущая версия · 9');
      assert.equal(await button(page,'Исходник совпадает').count(),0);
      assert.equal(records.length,10);
      assert.equal(records.at(-1).reviewId,8);
      await openReview.click();
      assert.equal(await reason.inputValue(),'');
      assert.equal(records.length,10);
      const disputed={...eligibility,id:'no-owner',eligibilityHold:'OWNERSHIP',reviewId:15,views:null,
        claimedViews:987,manualProofUrl:'http://storage.test/archive',proofVersion:b,capturedAt:'2026-10-25T23:59:58.672Z'};
      reviews.splice(0,reviews.length,disputed);
      await button(page,'Обновить проверки').click();
      await see(page,'Заявлено, не проверено · 987');
      await see(page,'Потеряна связь с аккаунтом');
      assert.equal(await refuse.count(),0);
      assert.equal(await page.getByRole('link',{name:'Открыть архив статистики'}).getAttribute('href'),disputed.manualProofUrl);
      await reason.fill('Связь восстановлена');
      await repeat(assess);
      await see(page,'Следующий шаг — сверка или запрос записи');
      assert.deepEqual(records.at(-1),{...base,id:'no-owner',eligibilityHold:'OWNERSHIP',reviewId:15,
        quoteId:a,proofVersion:b,decision:'REASSESS',reason:'Связь восстановлена'});
      reviews.push({...disputed,id:'manual-held',eligibilityHold:'BELOW_MIN',reviewId:16});
      await button(page,'Обновить проверки').click();
      await see(page,'До отказа проверьте ID публикации');
      const archiveTime=page.getByLabel('Время в архиве, UTC, до секунды');
      const archiveViews=page.getByLabel('Просмотры в архиве');
      await reason.fill('Проверил источник');
      await agree.check();
      await archiveTime.fill('2026-10-25 23:59');
      await archiveViews.fill('987');
      await refuse.click();
      await see(page,'Проверьте основание отказа');
      await archiveTime.fill('2026-10-25 23:59:58');
      await refuse.click();
      await page.getByLabel(/Архив подтверждает источник/).check();
      await archiveViews.fill('988');
      await refuse.click();
      assert.equal(records.length,11);
      const manualBody={...base,id:'manual-held',eligibilityHold:'BELOW_MIN',quoteId:a,proofVersion:b,reviewId:16};
      if (width===390) {
        await archiveViews.fill('987');
        await repeat(refuse);
        await see(page,'Ожидающих проверок нет');
        assert.deepEqual(records.at(-1),{...manualBody,reason:'Проверил источник',decision:'DECLINE_ELIGIBILITY',
          confirmed:true,originalSource:true,observedViews:987,observedAt:'2026-10-25T23:59:58.000Z'});
      } else {
        await reason.fill('Недостаточно данных');
        await repeat(button(page,'Запросить исходную запись без отказа'));
        await see(page,'Ожидающих проверок нет');
        assert.deepEqual(records.at(-1),{...manualBody,reason:'Недостаточно данных',decision:'RETURN_PROOF'});
      }
      assert.equal(records.length,12);
      await fit(page);
    } else if (owner) {
      const base = site+'/app/campaigns/'+id;
      const profiles = view.characters;
      // Real file picker events and local digests. Nothing is uploaded or booked in this scale test.
      view.characters=Array.from({length:1000},(_,i)=>({...character,name:i<2?'Model '+i:'Модель'+(i+1),
        id:(10000000+i).toString()+'-1111-4333-a444-555555555555'}));
      const last=view.characters[999];
      campaign.status='DRAFT';
      await page.goto(base+'?step=content');
      await see(page,'Найдено 1000 из 1000');
      assert.equal(await button(page,'Контент и настройки').count(),24);
      await page.getByLabel('Поиск по профилям').fill(last.id);
      await see(page,'Найдено 1 из 1000');
      await button(page,'Найти папку персонажа').click();
      const chooseProfileId=async profileId=>{
        const search=page.getByLabel('Поиск профиля по имени или ID');
        await search.fill(profileId);
        await page.locator('dialog[open] [data-assign-id="'+profileId+'"]').click();
      };
      await chooseProfileId(last.id);
      await see(page,'Добавить в папку «Модель1000»');
      await fit(page);
      await button(page,'Загрузить по профилям').click();
      await page.locator('input[webkitdirectory]').first().evaluate(input=>{
        const batch=new DataTransfer();
        for(let i=1;i<=1000;i++){
          const dir=i===999?'Неизвестный':i<=2?'Model '+(i-1):'Модель'+i;
          const file=new File(['Реклама · синтетический тест '+i],'clip.mp4',{type:'video/mp4',lastModified:i});
          Object.defineProperty(file,'webkitRelativePath',{value:'Все/'+dir+'/clip.mp4'});
          batch.items.add(file);
        }
        input.files=batch.files;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      });
      await page.getByText(/Групп · 1000 · без полного назначения · 1/).first().waitFor({timeout:30000});
      assert.equal(await page.locator('button[aria-label^="Профиль для группы"]').count(),20);
      assert.equal(await page.locator('select option').count(),0);
      await button(page,'Следующие папки').click();
      await page.getByLabel('Поиск папки',{exact:true}).fill('Модель1000');
      const assigned=button(page,'Профиль для группы Все/Модель1000');
      assert.equal(await assigned.getAttribute('data-profile-id'),last.id);
      await page.getByLabel('Поиск папки',{exact:true}).fill('');
      await page.getByLabel('Только нераспределённые папки').check();
      const missingFolder=button(page,'Профиль для группы Все/Неизвестный');
      assert.equal(await missingFolder.getAttribute('data-profile-id'),'');
      await missingFolder.click();
      await page.getByLabel('Поиск профиля по имени или ID').fill('Модель1000');
      assert.equal(await missingFolder.getAttribute('data-profile-id'),'');
      await chooseProfileId(last.id);
      await see(page,'Все папки распределены');
      assert.equal(putCount,0);
      await fit(page);
      await button(page,'Очистить список').click();
      console.log('PASS',width,'1000 profiles, 1000 local clips, 1 unresolved folder, zero uploads');
      // Two real directory selections, each with a single root. Root and nested matches must agree.
      const nested='catalog/Model 0/videos/Model 1', ordinary='catalog/Model 1/videos';
      const rootConflict='Model 0/videos/Model 1', rootOnly='Model 0/videos';
      const pickFolders=dirs=>page.locator('input[webkitdirectory]').first().evaluate((input,folders)=>{
        const batch=new DataTransfer();
        for(const folder of folders){
          const file=new File(['Реклама · синтетический тест · '+folder],'clip.mp4',{type:'video/mp4',lastModified:1000});
          Object.defineProperty(file,'webkitRelativePath',{value:folder+'/clip.mp4'});
          batch.items.add(file);
        }
        input.files=batch.files;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      },dirs);
      const group=folder=>button(page,'Профиль для группы '+folder);
      const checkMapping=async (folder,expected)=>{
        assert.equal(await group(folder).getAttribute('data-profile-id'),expected,folder);
        assert.equal(await button(page,'Профиль для '+folder+'/clip.mp4').getAttribute('data-profile-id'),expected,folder);
      };
      const attachConflicts=async unresolved=>{
        await pickFolders([nested,ordinary]);
        await see(page,'Групп · 2 · без полного назначения · '+(unresolved ? 1 : 0));
        await pickFolders([rootConflict,rootOnly]);
        await see(page,'Групп · 4 · без полного назначения · '+(unresolved ? 2 : 0));
        await see(page,'Всего 4 · загружено 0');
        await checkMapping(ordinary,view.characters[1].id);
        await checkMapping(rootOnly,view.characters[0].id);
      };
      await attachConflicts(true);
      await checkMapping(nested,'');
      await checkMapping(rootConflict,'');
      const onlyMissing=page.getByLabel('Только нераспределённые папки');
      await onlyMissing.check();
      assert.equal(await group(ordinary).count()+await group(rootOnly).count(),0);
      const warning=page.getByText('Спорная папка. Выберите профиль вручную.',{exact:true});
      assert.equal(await warning.count(),2);
      const rights=page.getByLabel(/Подтверждаю права/);
      await rights.check();
      assert(await button(page,'Загрузить 4').isDisabled());
      await group(nested).click();
      await chooseProfileId(last.id);
      assert.equal(await rights.isChecked(),false);
      assert.equal(await group(nested).count(),0);
      assert.equal(await warning.count(),1);
      await group(rootConflict).click();
      await chooseProfileId(view.characters[0].id);
      await see(page,'Все папки распределены');
      await onlyMissing.uncheck();
      const resolved=async()=>{
        await checkMapping(nested,last.id);
        await checkMapping(rootConflict,view.characters[0].id);
        assert.equal(await warning.count(),0);
        await fit(page);
      };
      await resolved();
      await page.reload();
      await button(page,/Продолжить · По профилям/).click();
      await see(page,'Осталось прикрепить файлов · 4');
      await attachConflicts(false);
      await resolved();
      assert.equal(await rights.isChecked(),false);
      assert.equal(putCount,0);
      await button(page,'Очистить список').click();
      console.log('PASS',width,'1000 profiles, nested and root conflicts, manual IDs survive reload, zero uploads');
      view.characters=[];
      campaign.status='DRAFT';
      campaign.brandAccounts=false;
      await page.goto(base+'?step=brief');
      await see(page,'Бриф и материалы');
      assert.equal(await page.getByPlaceholder('Ссылка на материалы').count(),1);
      campaign.brandAccounts=true;
      await page.goto(base+'?step=brief');
      await see(page,'О бренде и задаче');
      assert.equal(await page.getByPlaceholder('Ссылка на материалы').count(),0);
      await page.goto(base+'?step=content');
      await see(page,'Загрузить позже');
      await see(page,'Материалы по папкам');
      await page.getByPlaceholder('Ссылка на материалы').fill('https://example.test/common');
      await page.getByPlaceholder('Подпись',{exact:true}).fill('Памятка всем');
      await button(page,'Добавить ссылку').click();
      await see(page,'Памятка всем');
      await fit(page);
      await button(page,'Загрузить позже').click();
      await page.waitForURL(url=>url.searchParams.get('step')!=='content');
      view.characters=profiles;
      view.characters[0].legacyAvatarCount=2;
      assert.equal(campaign.materials.length,1);
      assert.equal(campaign.materials[0].characterId,null);
      view.platforms=[];
      campaign.platforms=[];
      await page.goto(base+'?step=content');
      const folders=page.getByRole('group',{name:'Папки материалов'});
      await button(folders,/aaaaaaaa/).click();
      await page.getByPlaceholder('Ссылка на материалы').fill('https://example.test/unfinished');
      await button(folders,/bbbbbbbb/).click();
      assert.equal(await page.getByPlaceholder('Ссылка на материалы').inputValue(),'');
      await button(folders,/aaaaaaaa/).click();
      assert.equal(await page.getByPlaceholder('Ссылка на материалы').inputValue(),'https://example.test/unfinished');
      await page.getByPlaceholder('Ссылка на материалы').fill('');
      await page.getByLabel('Добавить файл в папку').setInputFiles(fixture);
      await see(page,'Для ролика выберите');
      await page.getByLabel('Добавить файл в папку').setInputFiles({
        name:'guide.pdf',mimeType:'application/pdf',buffer:Buffer.from('Синтетический тест')});
      await see(page,'guide.pdf');
      await button(folders,/bbbbbbbb/).click();
      assert.equal(await page.getByText('guide.pdf',{exact:true}).count(),0);
      await page.getByPlaceholder('Ссылка на материалы').fill('https://example.test/b');
      await page.getByPlaceholder('Подпись',{exact:true}).fill('Инструкция Б');
      await button(page,'Добавить ссылку').click();
      await see(page,'Инструкция Б');
      await fit(page);
      if (process.env.QA_MENU_DIR) {
        const panel = page.locator('section[aria-label="Инструкции и материалы"]');
        await page.getByText('Для ролика выберите',{exact:false}).first().waitFor({state:'hidden',timeout:8500});
        await page.getByText('Файл загружен',{exact:true}).first().waitFor({state:'hidden',timeout:8500});
        // Leave enough height for the sticky app header and tab bar outside the captured panel.
        const height = Math.max(850, Math.ceil((await panel.boundingBox()).height) + 230);
        await page.setViewportSize({width,height});
        await panel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        await panel.screenshot({path:resolve(process.env.QA_MENU_DIR,'folders-'+width+'.png')});
        await page.setViewportSize({width,height:850});
      }
      const saveFolder=()=>Promise.all([page.waitForResponse(r=>r.request().method()==='PUT' && r.url().endsWith('/api/campaigns/'+id)),button(page,'Сохранить черновик').click()]);
      await saveFolder();
      assert.deepEqual(campaign.materials.map(m=>m.characterId),[null,a,b]);
      await page.reload();
      await see(page,'Памятка всем');
      await button(folders,/aaaaaaaa/).click();
      await see(page,'guide.pdf');
      await page.getByLabel('Переместить материал «guide.pdf»').selectOption(b);
      await button(folders,/bbbbbbbb/).click();
      await see(page,'guide.pdf');
      await see(page,'Инструкция Б');
      await page.getByLabel('Переместить материал «Инструкция Б»').selectOption('');
      await saveFolder();
      assert.deepEqual(campaign.materials.map(m=>m.characterId),[null,b,null]);
      await page.reload();
      await see(page,'Инструкция Б');
      await button(folders,/bbbbbbbb/).click();
      await see(page,'guide.pdf');
      await fit(page);
      await button(page,'Контент и настройки').first().click();
      await see(page,'Сначала выберите площадки');
      assert.equal(await button(folders,/aaaaaaaa/).getAttribute('aria-pressed'),'true');
      assert.equal(await page.getByText('guide.pdf',{exact:true}).count(),0);
      assert.equal(await page.locator('input[accept*=".mp4"]').count(),0);
      const savePlatforms=button(page,'Сохранить площадки и продолжить');
      assert(await savePlatforms.isDisabled());
      await page.getByRole('group',{name:'Площадки',exact:true}).getByLabel('TikTok').check();
      losePlatformSave=true;
      await savePlatforms.click();
      await see(page,'Не удалось подтвердить сохранение');
      loseProfileRead=true;
      await savePlatforms.click();
      await button(page,'Проверить площадки ещё раз').click();
      await see(page,'Выберите или перетащите ролики');
      assert.equal(platformPuts,2);
      assert.deepEqual(view.platforms,['TIKTOK']);
      assert.deepEqual(campaign.platforms,['TIKTOK']);
      assert.deepEqual(campaign.materials.map(m=>m.characterId),[null,b,null]);
      view.platforms=platforms;
      campaign.platforms=platforms;
      campaign.status='ACTIVE';
      await page.goto(base);
      await button(page,/Тестовый креатор/).first().click();
      assert.equal(await button(page,'Одобрить').count(),0);
      assert.equal(await button(page,'Отклонить').count(),0);
      assert.equal(await page.locator('a[href$="/proof"]').count(),0);
      assert.equal(await page.getByText('Воронка кампании').count(),0);
      await button(page,'Загрузить по профилям').click();
      await fit(page);
      const dest=page.getByLabel('Профиль для новых файлов');
      assert.match(await dest.innerText(), /aaaaaaaa/);
      assert.match(await dest.innerText(), /bbbbbbbb/);
      const attachFolder = async () => page.locator('input[webkitdirectory]').first().evaluate(input => {
        const batch = new DataTransfer();
        for (const dir of ['Альфа','Неизвестный']) {
          const file = new File(['Реклама · синтетический персонаж · '+dir], 'intro.mp4', {type:'video/mp4',lastModified:1000});
          Object.defineProperty(file,'webkitRelativePath',{value:'Общее/'+dir+'/intro.mp4'});
          batch.items.add(file);
        }
        input.files = batch.files;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      });
      await attachFolder();
      await see(page,'Осталось выбрать профиль для файлов · 2');
      await page.getByLabel(/Подтверждаю права/).check();
      assert(await button(page,'Загрузить 2').isDisabled());
      await page.getByLabel('Профиль для группы Общее/Альфа').selectOption(a);
      await page.getByLabel('Профиль для Общее/Неизвестный/intro.mp4').selectOption(b);
      assert(await button(page,'Загрузить 2').isDisabled());
      await page.reload();
      await button(page,/Продолжить · По профилям/).click();
      await see(page,'Осталось прикрепить файлов · 2');
      await attachFolder();
      assert.equal(await page.getByLabel('Профиль для Общее/Альфа/intro.mp4').inputValue(), a);
      assert.equal(await page.getByLabel('Профиль для Общее/Неизвестный/intro.mp4').inputValue(), b);
      assert.equal(putCount,0);
      await button(page,'Очистить список').click();
      const manualInput = page.locator('input[accept*=".mp4"]').first();
      const attachManual = async (target,variants) => target.evaluate((input,files) => {
        const batch = new DataTransfer();
        for (const text of files) {
          batch.items.add(new File(['Реклама · синтетический персонаж · '+text], 'intro.mp4', {type:'video/mp4',lastModified:2000}));
        }
        input.files = batch.files;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      },variants);
      await attachManual(manualInput,['A','B']);
      await see(page,'Осталось выбрать профиль для файлов · 2');
      const individual=page.locator('select[aria-label="Профиль для intro.mp4"]');
      await individual.first().selectOption(a);
      await individual.last().selectOption(b);
      await page.reload();
      await button(page,/Продолжить · По профилям/).click();
      await see(page,'Осталось прикрепить файлов · 2');
      await attachManual(page.getByLabel('Прикрепить к строке 1'),['B']);
      await see(page,'Содержимое отличается');
      assert.equal(await button(page,'Загрузить 1').count(),0);
      await attachManual(page.getByLabel('Прикрепить к строке 2'),['B']);
      await see(page,'Осталось прикрепить файлов · 1');
      await attachManual(page.getByLabel('Прикрепить к строке 1'),['A']);
      await see(page,'Загрузить 2');
      assert.equal(await individual.first().inputValue(), a);
      assert.equal(await individual.last().inputValue(), b);
      assert(await button(page,'Загрузить 2').isDisabled());
      assert.equal(putCount,0);
      await button(page,'Очистить список').click();
      const picker=page.locator('input[accept*=".mp4"]').first();
      await dest.selectOption(a);
      await picker.setInputFiles(fixture);
      await see(page,'Загрузить 1');
      await dest.selectOption(b);
      const secondFile={...fixture, buffer:Buffer.from('Реклама · синтетический персонаж · втор')};
      await picker.setInputFiles(secondFile);
      await see(page,'Загрузить 2');
      await page.getByLabel(/Подтверждаю права/).check();
      await page.getByLabel('Instagram',{exact:true}).uncheck();
      assert(await button(page,'Загрузить 2').isDisabled());
      await page.getByLabel('YouTube Shorts',{exact:true}).uncheck();
      await page.getByLabel('TikTok',{exact:true}).uncheck();
      await see(page,'Выберите хотя бы одну площадку');
      await page.getByLabel(/Подтверждаю права/).check();
      assert(await button(page,'Загрузить 2').isDisabled());
      await page.getByLabel('TikTok',{exact:true}).check();
      await page.getByLabel(/Подтверждаю права/).check();
      await button(page,'Загрузить 2').click();
      await see(page,'Повторить неудачные');
      assert.equal(putCount,2);
      user.id=9;
      await page.reload();
      await button(page,'Загрузить по профилям').click();
      assert.equal(await button(page,'Повторить').count(),0);
      user.id=2;
      await page.reload();
      await button(page,/Продолжить · По профилям/).click();
      assert(await button(page,'Повторить').isDisabled());
      await page.getByLabel(/Подтверждаю права/).check();
      await button(page,'Повторить').click();
      await see(page,'загружено 2');
      assert.equal(putCount,2);
      assert.equal(registrations.length,3);
      assert.deepEqual(registrations.map(r=>r.allowedPlatforms),[['TIKTOK'],['TIKTOK'],['TIKTOK']]);
      assert.deepEqual(registrations.filter(r=>r.characterId===b)[0],registrations[2]);
      await dest.selectOption(a);
      await picker.setInputFiles({...secondFile,name:'copy.mp4'});
      await page.getByLabel(/Подтверждаю права/).check();
      await button(page,'Загрузить 1').click();
      await see(page,'Дубль пропущен');
      assert.deepEqual(registrations.at(-1).allowedPlatforms, platforms);
      assert.equal(registrations.at(-1).characterId,a);
      assert.notEqual(registrations.at(-1).key,registrations[2].key);
      const checkReceipt = async () => {
        await see(page,'ID ролика · ' + originalVideoId);
        const row = page.getByText('Дубль пропущен').locator('..');
        assert.match(await row.innerText(),/Ролик остался в исходном профиле · Альфа · № bbbbbbbb/);
        assert.match(await row.innerText(),/Площадки исходника · TikTok/);
        assert.doesNotMatch(await row.innerText(),/aaaaaaaa|Instagram|YouTube Shorts/);
      };
      await checkReceipt();
      await page.reload();
      await button(page,'Загрузить по профилям').click();
      await checkReceipt();
      assert.equal(registrations.length,4);
      await dest.selectOption(a);
      loseNextPut = true;
      await picker.setInputFiles({...fixture,name:'new-party.mp4'});
      await see(page,'Загрузить 1');
      await page.getByLabel('TikTok',{exact:true}).uncheck();
      await page.getByLabel(/Подтверждаю права/).check();
      await button(page,'Загрузить 1').click();
      await see(page,'Повторить неудачные');
      const sent=putCount;
      await page.reload();
      await button(page,/Продолжить · По профилям/).click();
      await page.getByLabel(/Подтверждаю права/).check();
      await button(page,'Повторить').click();
      await see(page,'загружено 3');
      assert.equal(putCount,sent);
      assert.deepEqual(registrations.at(-1).allowedPlatforms,['INSTAGRAM','YOUTUBE_SHORTS']);
      await button(page,'Все профили').click();
      view.platforms=['INSTAGRAM'];
      await page.reload();
      await button(page,'Аналитика').click();
      await see(page,'Нет данных о просмотрах');
      await see(page,/8\s*\$/);
      await page.getByRole('combobox',{name:/Площадка/}).selectOption('TIKTOK');
      await see(page,'Ролик в рейтинге');
      await see(page,/4,50\s*\$/);
      await see(page,'4 из 5');
      assert.match(await page.getByRole('combobox',{name:/Площадка/}).innerText(),/TikTok · закрыта для новых работ/);
      await see(page,'Нет данных по этой площадке.');
      const platformFilter=page.getByRole('combobox',{name:/Площадка/});
      const periodFilter=page.getByRole('combobox',{name:/Период/});
      await periodFilter.selectOption('7');
      await page.getByRole('option',{name:'TikTok · нет данных за период'}).waitFor({state:'attached'});
      assert.equal(await platformFilter.inputValue(),'TIKTOK');
      await see(page,'Нет данных по этой площадке.');
      await platformFilter.selectOption('INSTAGRAM');
      await see(page,/7,50\s*\$/);
      await fit(page);
      await button(page,'Профили и контент').click();
      await button(page,'Добавить профиль').click();
      await page.getByLabel('Название профиля').fill('Новый');
      await button(page,'Добавить профиль').click();
      if (width < 600) {
        await see(page,'Сервер недоступен');
        await page.getByLabel('Название профиля').fill('Новый с правками');
        await button(page,'Добавить профиль').click();
        await see(page,'Медиатека · Новый с правками');
        assert.equal(view.characters.length,3);
        assert.equal(records[1].id,view.characters[2].id);
      } else await see(page,'Медиатека · Новый');
      await see(page,'Площадки · TikTok');
      await see(page,'Площадки · Все площадки оффера');
      await button(page,'Повторить подготовку').click();
      await see(page,'Готовим превью');
      assert.equal(events.filter(x=>x.endsWith('/retryPreview')).length,1);
      assert.equal(records.length,width < 600 ? 2 : 1);
      assert.match(records[0].requestId,/^[\da-f-]{36}$/);
      await button(page,'Все профили').click();
      await see(page,'Старые фото недоступны · 2');
      await button(page,'Контент и настройки').first().click();
      await see(page,'Ролик из предыдущей версии');
      await see(page,'Старый исходник недоступен для выдачи');
      await see(page,'выдач 2');
      assert.equal(await button(page,'Вернуть в выдачу').count(),0);
      assert.equal(await button(page,'Повторить подготовку').count(),0);
      await button(page,'Сверить и защитить').evaluate(el=>{el.click();el.click();});
      await see(page,'Файл не совпадает с исходником');
      assert.deepEqual(seals,[{videoId:'legacy-id'}]);
      assert.equal(await button(page,'Вернуть в выдачу').count(),0);
      await button(page,'Сверить и защитить').click();
      await button(page,'Вернуть в выдачу').waitFor();
      assert.equal(seals.length,2);
      assert.equal(events.filter(x=>x.endsWith('/toggle')).length,0);
      await see(page,'выдач 2');
      await button(page,'Изменить профиль').click();
      await see(page,'Если список не менять, они сохранятся');
      await page.getByLabel('Описание профиля').fill('Изменено только описание');
      await button(page,'Сохранить').click();
      await see(page,'Старые фото недоступны · 2');
      await button(page,'Изменить профиль').waitFor();
      assert.equal(records.at(-1).id,a);
      assert.equal('avatarKeys' in records.at(-1),false);
      assert.equal(view.characters[0].legacyAvatarCount,2);
      await button(page,'Изменить профиль').click();
      await page.locator('input[accept*="image/png"]').setInputFiles({
        name:'test.png',mimeType:'image/png',
        buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')});
      await button(page,'Сохранить').click();
      await button(page,'Изменить профиль').waitFor();
      assert.equal(records.at(-1).avatarKeys.length,1);
      assert.equal(view.characters[0].legacyAvatarCount,0);
      assert.equal(await page.getByText('Старые фото недоступны',{exact:false}).count(),0);
      await fit(page);
      campaign.brandAccounts=false;
      await page.reload();
      await button(page,/Тестовый креатор/).first().click();
      await see(page,'Воронка кампании');
      await button(page,'Одобрить').waitFor();
      await button(page,'Отклонить').waitFor();
    } else {
      await page.goto(site+'/app/admin/moderation');
      await page.waitForURL(url=>url.pathname==='/app');
      assert(!events.some(e=>e.includes('/api/brand/reviews')));
      await page.goto(site+'/app/board');
      await page.getByRole('link',{name:/Тестовый оффер/}).first().click();
      await page.getByRole('link',{name:'Выбрать профиль'}).first().click();
      await see(page,'Сейчас нет доступных роликов');
      await fit(page);
      assert.equal(await button(page,'Выбрать видео').count(),0);
      view.characters[1].lastUpload=minute(-20);
      view.pending=3;
      await button(page,'Обновить').click();
      await see(page,'Заняты все 3 места');
      await see(page,'Привяжите свой аккаунт, чтобы проверить доступность роликов.');
      await button(page,'Посмотреть профиль').first().click();
      await see(page,'Где планируете публикацию?');
      assert.equal(events.some(e=>e.endsWith('/options')),false);
      await button(page,'Профили бренда').click();
      view.pending=0;
      view.characters[0].available=2;
      await button(page,'Обновить').click();
      await button(page,'Выбрать видео').click();
      await see(page,'video-two');
      await page.getByRole('checkbox').nth(1).check();
      await page.getByRole('checkbox').nth(2).check();
      await see(page,'video-two');
      assert.equal(await button(page,'Забронировать на 24 ч').count(),2);
      await button(page,'Забронировать на 24 ч').first().evaluate(el=>{el.click();el.click();});
      await see(page,'тестовая версия требований');
      assert.equal(events.filter(e=>e.endsWith('/reserve')).length,1);
      assert.equal(view.jobs[0].platforms.length,3);
      await fit(page);
      await page.getByPlaceholder('Ссылка на публикацию').first().fill('https://social.test/bad');
      await button(page,'Я опубликовал').first().click();
      await see(page,'Нет подтверждения аккаунта');
      await see(page,'Без подтверждения · 1 из 3');
      assert.equal(view.jobs[0].links.length,0);
      await page.getByPlaceholder('Ссылка на публикацию').first().fill('https://social.test/post/1');
      await button(page,'Я опубликовал').first().click();
      await see(page,'Сверяем пост с исходником');
      await see(page,'Экранных часов с точностью до минуты недостаточно');
      await see(page,'qa-post-id');
      await see(page,'Проверяем тестовый сюжет');
      quoteMode=width < 600 ? 'failure' : 'ordinary';
      await button(page,'Рассчитать выплату').click();
      await see(page,'Замер выполняется. Обновите расчёт.');
      assert.equal(events.filter(x=>x.endsWith('/pay')).length,0);
      await button(page,'Рассчитать выплату').click();
      await button(page,quoteMode==='ordinary' ? 'Зафиксировать и подать' : 'Сохранить запрос для проверки').evaluate(el=>{el.click();el.click();});
      await see(page,'Ждём сверки с исходником, начисления нет');
      assert.equal(events.filter(x=>x.endsWith('/pay')).length,1);
      assert.equal(await button(page,'Рассчитать выплату').count(),0);
      assert.equal(await button(page,'Я опубликовал').count(),0);
      await page.reload();
      await see(page,'Ждём сверки с исходником, начисления нет');
      const job = view.jobs[0];
      // Отдельное задание с уже завершённой сверкой, тот же маршрут.
      Object.assign(job,{awaitingMatch:false,selectedPlatform:null,capturedAt:null,views:null});
      delete job.links[0].quote;
      quoteMode='ordinary';
      job.status='PUBLISHED';
      job.expiresAt=minute(-20);
      view.pending=0;
      job.links[0].verified=true;
      job.links.push({...job.links[0],platform:'INSTAGRAM',url:'https://social.test/post/2'});
      view.config.free=1;
      view.characters[0].rate=999;
      await button(page,'Обновить').click();
      await see(page,'Ждём пополнения бюджета');
      await see(page,'Остались места на проверке');
      await see(page,/2,22\s*\$/);
      await button(page,'Рассчитать выплату').first().click();
      await see(page,'До комиссии');
      assert.equal(records.length,0);
      await button(page,'Отмена').click();
      quoteMode=width < 600 ? 'failure' : 'ordinary';
      await button(page,'Рассчитать выплату').last().click();
      if (quoteMode==='failure') {
        await see(page,'Статистика недоступна');
        await page.reload();
        await button(page,'Продолжить расчёт').last().click();
        await button(page,'Сохранить запрос для проверки').click();
        await see(page,'Просмотры на записи');
        await page.getByLabel('Просмотры на записи').fill('1250');
        await page.locator('input[type=file]').first().setInputFiles(fixture);
        await see(page,'intro.mp4');
        await button(page,'Отправить на проверку').click();
      } else {
        await button(page,'Зафиксировать и подать').evaluate(el=>{el.click();el.click();});
        await see(page,'Сумма изменилась');
        await see(page,/1,89\s*\$/);
        assert.equal(records.length,0);
        await button(page,'Зафиксировать и подать').evaluate(el=>{el.click();el.click();});
      }
      await see(page,'Проверяем работу.');
      assert.equal(records.length,quoteMode==='failure' ? 3 : 1);
      assert.equal(records[0].quoteId, quoteMode==='ordinary'?'adjusted':'qINSTAGRAM');
      if (quoteMode==='failure') {
        assert.equal(records[1].platform,'INSTAGRAM');
        assert.equal(records[2].claimedViews,1250);
        assert.equal(records[2].recordingKey,'fixture-1');
      }
      await fit(page);
      // Сверка завершилась через 170 часов после публикации. Подано на 167-м часу.
      const capturedAt=minute(-180);
      view.jobs=[{...job,id:'expired-job',status:'PUBLISHED',reviewReason:null,awaitingMatch:false,
        selectedPlatform:'INSTAGRAM',capturedAt,views:1300,expiresAt:minute(-9000),revised:{amount:191,quoteId:a},
        links:job.links.map(l=>({...l,verified:true,quote:undefined,publishedAt:minute(-10200),opensAt:minute(-10140),deadline:minute(-120)}))}];
      const held=view.jobs[0];
      const saved=held.revised;
      const beforeHold=events.length;
      Object.assign(held,{status:'REVIEW',revised:null,eligibilityHold:'BLOCKED',reviewReason:'Сигнал проверки'});
      await page.goto(site+'/app/applications?brand='+id+'&jobs=1');
      await see(page,'Проверяем условия выплаты');
      await button(page,'Открыть').last().click();
      await see(page,'Сигнал проверки');
      await see(page,'Проверка на накрутку временно заблокировала выплату');
      await see(page,'Денежный резерв сохранён, начисления нет');
      await see(page,/1\s*300/);
      assert.equal(await page.locator('input[type=file]').count(),0);
      held.eligibilityHold='BELOW_MIN';
      await page.reload();
      await see(page,'меньше просмотров, чем требовалось при бронировании');
      assert.equal(await page.locator('input[type=file]').count(),0);
      assert.equal(await button(page,/Рассчитать выплату|Подтвердить новую сумму|Я опубликовал|Отправить на проверку/).count(),0);
      assert.equal(events.slice(beforeHold).filter(x=>x.startsWith('POST /api/brand/')).length,0);
      Object.assign(held,{status:'PUBLISHED',eligibilityHold:null,reviewReason:null,revised:saved});
      await page.goto(site+'/app/applications?brand='+id+'&jobs=1');
      await see(page,'Нужно подтвердить новую сумму');
      await button(page,'Проверить сумму').click();
      const panel=page.getByRole('region',{name:'Новая сумма'});
      await see(panel,'Instagram');
      await see(panel,/1\s*300/);
      await see(panel,/1,91\s*\$/);
      await see(panel,'лимит выплаты по уровню доверия');
      const originalTime=await page.evaluate(value=>new Date(value).toLocaleString('ru-RU',
        {day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit', second:'2-digit'}),capturedAt);
      await see(panel,originalTime);
      await fit(page);
      assert.equal(await button(page,/Рассчитать выплату|Продолжить расчёт|Я опубликовал|Зафиксировать и подать/).count(),0);
      assert.equal(await page.getByText('Подать до').count(),0);
      const before=events.length;
      const expected={jobId:'expired-job',platform:'INSTAGRAM'};
      const reconfirm=button(page,'Подтвердить новую сумму');
      await reconfirm.evaluate(el=>{el.click();el.click();});
      await see(panel,/1,73\s*\$/);
      await see(panel,originalTime);
      assert.deepEqual(confirmations,[{...expected,quoteId:a}]);
      assert(events.slice(before).includes('GET /api/brand/'+id));
      await page.reload();
      await see(panel,/1,73\s*\$/);
      assert.equal(confirmations.length,1);
      await reconfirm.click();
      await see(page,'Проверяем работу.');
      assert.equal(await reconfirm.count(),0);
      assert.deepEqual(confirmations,[{...expected,quoteId:a},{...expected,quoteId:b}]);
      assert.deepEqual(events.slice(before).filter(x=>x.startsWith('POST /api/brand/')),Array(2).fill('POST /api/brand/'+id+'/reconfirm'));
      const beforeReplace=events.length;
      Object.assign(view.jobs[0],width===390?{legacyProofRequired:true}:{proofIssue:'Нет секунд у источника'});
      await page.reload();
      const proof=page.getByRole('region',{name:'Исходная запись'});
      await see(proof,'Приложите исходную запись повторно');
      await see(proof,originalTime);
      await see(proof,'Instagram');
      await see(proof,'qa-post-id');
      await see(proof,/1\s*300/);
      await see(proof,'Экранных часов с точностью до минуты недостаточно');
      assert.equal(await page.locator('input:not([type=file])').count(),0);
      const replace=button(proof,'Передать исходную запись на сверку');
      assert(await replace.isDisabled());
      await see(proof,'до 200 МБ включительно');
      const picker=proof.locator('input[type=file]');
      await pickRecordingSize(picker,0);
      await see(page,'Пустая запись');
      await pickRecordingSize(picker,200*1024*1024+1);
      await see(page,'Файл больше 200 МБ');
      await pickRecordingSize(picker,500*1024*1024);
      assert.equal(replacements.length,0);
      assert(await replace.isDisabled());
      await pickRecordingSize(picker,200*1024*1024);
      await see(proof,'size.mp4');
      await replace.evaluate(el=>{el.click();el.click();});
      await see(page,'Проверяем работу.');
      assert.equal(await replace.count(),0);
      assert.deepEqual(replacements,[{...expected,contentType:'video/mp4'},{...expected,recordingKey:'legacy-proof'}]);
      assert.deepEqual(events.slice(beforeReplace).filter(x=>x.startsWith('POST /api/brand/')),
        ['legacyRecording','replaceRecording'].map(op=>'POST /api/brand/'+id+'/'+op));
      if (width===390) assert.equal(events.at(-1),'GET /api/brand/'+id);
      // A closed campaign still permits re-linking the same active external identity.
      view.active=false;
      Object.assign(view.jobs[0],{status:'REVIEW',eligibilityHold:'OWNERSHIP',reconnectRequired:true,views:null,claimedViews:987});
      await page.reload();
      await see(page,'Одного совпадения имени недостаточно');
      await see(page,'Заявлено, не проверено');
      assert.equal(await page.getByRole('link',{name:'Настройки аккаунтов'}).getAttribute('href'),'/app/profile#socials');
      assert.equal(await page.locator('input[type=file]').count(),0);
      const reconnect=button(page,'Проверить связь с аккаунтом');
      await reconnect.click();
      await see(page,'Нет активного аккаунта с тем же ID');
      assert.deepEqual(reconnects,[expected]);
      const startReconnect=events.length;
      await reconnect.evaluate(el=>{el.click();el.click();});
      await see(page,'Связь восстановлена. Модератор перепроверит условия выплаты.');
      await page.waitForFunction(()=>!document.body.innerText.includes('Проверить связь с аккаунтом'));
      assert.deepEqual(reconnects,[expected,expected]);
      assert.equal(await page.locator('input[type=file]').count(),0);
      assert.deepEqual(events.slice(startReconnect).filter(e=>e.includes('/api/brand/')),['POST /api/brand/'+id+'/reconnect','GET /api/brand/'+id]);
      Object.assign(view.jobs[0],{eligibilityHold:null,proofIssue:'Нет подтверждения секунд в архиве'});
      await page.reload();
      await see(page,'Нет подтверждения секунд в архиве');
      await see(page,'Число просмотров сохранено');
      const readOnly=page.getByLabel('Просмотры на записи');
      assert.equal(await readOnly.inputValue(),'987');
      assert.equal(await readOnly.isEditable(),false);
      await readOnly.evaluate(el=>{el.value='9999';});
      const startProof=records.length;
      await page.locator('input[type=file]').setInputFiles(fixture);
      await see(page,'intro.mp4');
      await button(page,'Отправить на проверку').evaluate(el=>{el.click();el.click();});
      await see(page,'Проверяем работу.');
      assert.deepEqual(records.slice(startProof),[
        {...expected,contentType:'video/mp4'},{...expected,recordingKey:'fixture-'+grants,claimedViews:987}]);
      await fit(page);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,role || 'GUEST',events.length,'synthetic requests');
  } catch (e) {
    console.error(width,role,page.url(),errors,events.slice(-9), (await page.locator('body').innerText()).slice(-900));
    throw e;
  } finally { await ctx.close(); }
}

const browser = await chromium.launch({executablePath:process.env.QA_CHROMIUM,headless:true});
try {
  for (const width of [390,1440]) for (const role of ['', 'CUSTOMER', 'CREATOR', 'ADMIN']) await run(browser,width,role);
} finally { await browser.close(); }
