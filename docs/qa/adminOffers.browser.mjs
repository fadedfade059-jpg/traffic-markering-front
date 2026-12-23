import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium, expect } = require('@playwright/test');
const origin = 'http://localhost:8090';
const out = path.resolve('node_modules/.cache/admin-offers-checks');
await fs.mkdir(out, { recursive: true });
const html = (await fs.readFile('dist/index.html', 'utf8'))
  .replace(/<link[^>]*https?:\/\/[^>]*>/gs, '')
  .replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; connect-src \'self\'; object-src \'none\'">');
assert(!html.includes('https://fonts.'));
const assets = new Map(await Promise.all((await fs.readdir('dist/assets')).map(async name =>
  ['/assets/' + name, await fs.readFile('dist/assets/' + name)])));
const notice = 'Бюджет исчерпан. Приём заявок возобновится после пополнения.';
const id = '10000000-0000-4000-8000-000000000001';
const campaign = {
  id, publicId: 'DEMO1', title: 'Фестиваль настольных игр', status: 'ACTIVE', statusDescription: 'Активно',
  organizationName: 'Тестовая студия', customerName: 'Анна Пример', description: 'Расскажите о фестивале в коротком видео.',
  applicationsCount: 2, totalViews: 123000, minVideoSeconds: 30, viewRegion: 'WORLD', platforms: ['TIKTOK'],
  budgetKopecks: 100000, spentKopecks: 100000, remainingKopecks: 0, budgetExhausted: true,
  acceptingApplications: false, ratePerThousandKopecks: 120, paymentModel: 'CONTINUOUS',
};
const draft = { ...campaign, id:'10000000-0000-4000-8000-000000000002', publicId:'DRAFT2', title:'Закрытый черновик',
  status:'DRAFT', statusDescription:'Черновик', budgetKopecks: null, spentKopecks: 0, remainingKopecks: null, budgetExhausted: false,
  applicationsCount: 0, totalViews: 0, customerName:'Иван Пример' };
const paused = { ...draft, id:'10000000-0000-4000-8000-000000000003', publicId:'PAUSED3', title:'Старая пауза',
  status:'PAUSED', statusDescription:'На паузе', budgetKopecks: 0, remainingKopecks: 0 };
const finished = { ...campaign, id:'10000000-0000-4000-8000-000000000004', publicId:'END4', title:'Осенняя ярмарка',
  status:'COMPLETED', statusDescription:'Завершено', budgetExhausted:false };
const baseWork = { id:'review', publicId:'WORK1', status:'PENDING', campaignId:id, campaignPublicId:campaign.publicId, campaignTitle:campaign.title,
  creatorId:18, creatorName:'Тестовый автор', platform:'TIKTOK', ratePerThousandKopecks:120,
  videoUrl:'https://example.invalid/synthetic/video', views:4800, accruedKopecks:0, revisionCount:1,
  revisionRequestedAt:'2026-10-12T08:00:00Z', revisionReason:'Покажите географию зрителей.' };
const placement = { baseRatePerThousandKopecks:100, selectedRatePerThousandKopecks:120, linkBonusPerThousandKopecks:20,
  link:{kind:'LINK',offered:true,kindDescription:'Ссылка',state:'PENDING',stateDescription:'На проверке'},
  promo:{kind:'PROMO',state:'NOT_SELECTED'} };
const tabs = [{key:'OVERVIEW',label:'Обзор',icon:'chart',path:'/app',exact:true}];
const adminTab = { key:'ADMIN_OFFERS',label:'Все офферы',shortLabel:'Офферы',icon:'eye',path:'/app/admin/offers',exact:false };
const creatorTabs = [{key:'BOARD',label:'Офферы',icon:'grid',path:'/app/board'}, {key:'APPLICATIONS',label:'Мои работы',icon:'briefcase',path:'/app/applications'}];
const outcomes = [];

async function run(browser, width, role) {
  const record = { width, role, calls:[], errors:[], checks:[] };
  outcomes.push(record);
  const { calls, errors, checks } = record;
  const context = await browser.newContext({ viewport:{ width,height:width===390 ? 844 : 960 }, locale:'ru-RU', timezoneId:'UTC', serviceWorkers:'block' });
  const token = 'mock.' + Buffer.from(JSON.stringify({ role, sub:'Тест', name:'Пример', exp:4102444800 })).toString('base64url') + '.mock';
  if (role !== 'GUEST') await context.addInitScript(tok => localStorage.setItem('jwt_authentication', tok), token);
  let open = false, snapshot = false, inProgress = false, updated = false;
  const base = () => ({ ...campaign,...(open && {budgetKopecks:115000,remainingKopecks:15000,budgetExhausted:false,acceptingApplications:true}),
    ...(snapshot && {paymentModel:'SNAPSHOT'}), ...(role==='GUEST' && {budgetKopecks:null,spentKopecks:null,customerName:null,applicationsCount:null}) });
  const rows = () => [base(),draft,paused,finished];
  const works = () => [
    { ...baseWork,...(updated && {revisionRequestedAt:null,revisionReason:null}) },
    ...(inProgress ? [{...baseWork,id:'preparing', status:'IN_PROGRESS',videoUrl:null, revisionReason:null,revisionRequestedAt:null,
      revisionCount:0, campaignBudgetExhausted:!open,...(snapshot && {placement}) }] : []),
  ];
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if(url.origin !== origin) { errors.push('blocked non-local request'); return route.abort(); }
    if(req.isNavigationRequest()) return route.fulfill({ contentType:'text/html; charset=utf-8',body:html });
    if(assets.has(p)) return route.fulfill({ contentType:p.endsWith('.css')?'text/css':'text/javascript',body:assets.get(p) });
    if(p.startsWith('/favicon') || p==='/apple-touch-icon.png') return route.fulfill({status:204});
    const call = req.method()+' '+p;
    calls.push(call);
    const reply = json => route.fulfill({json});
    try {
      if(call==='GET /api/auth/me') {
        const nav = [...tabs];
        if(role==='CREATOR') nav.push(...creatorTabs);
        if(role==='SUPER_ADMIN') {
          if(width===1400) nav.push(adminTab);
          nav.push({key:'CAMPAIGNS',label:'Мои кампании',icon:'briefcase',path:'/app/campaigns'});
        } else nav.push(adminTab); // неверный ключ вкладки не должен дать роль
        return reply({ id:42,name:'Пример',role,tabs:nav });
      }
      if(call==='GET /api/public/campaigns') return reply([base()]);
      if(call==='GET /api/public/campaigns/DEMO1') return reply(base());
      if(call==='GET /api/public/campaigns/DEMO1/segment') return reply({});
      if(call==='GET /api/rating/top') return reply({creators:[],totalCreators:0});
      if(call==='GET /api/social/accounts' || call==='GET /api/earnings/operations') return reply([]);
      if(call==='GET /api/earnings' || call==='GET /api/wallet') return reply({});
      if(role==='CUSTOMER' && (call==='GET /api/campaigns' || call==='GET /api/wallet/operations')) return reply([]);
      if(role==='GUEST' && call==='POST /api/auth/telegram/start') return reply({expiresAt:'2099-01-01T00:00:00Z'});
      if(role==='SUPER_ADMIN') {
        if(call==='GET /api/superadmin/campaigns') return reply(rows().map(({id,publicId,title,organizationName,customerName,status,statusDescription,remainingKopecks,budgetExhausted}) =>
          ({id,publicId,title,organizationName,customerName,status,statusDescription,remainingKopecks,budgetExhausted})));
        if(call==='GET /api/campaigns') return reply([base()]);
        for(const row of rows()) {
          if(call==='GET /api/superadmin/campaigns/'+row.id+'/creator-preview' || call==='GET /api/campaigns/'+row.id) return reply(row);
          if(call==='GET /api/campaigns/'+row.id+'/applications') return reply(row.id===id ?
            [{...baseWork,revisionCount:0,revisionRequestedAt:null,moderatedByName:'Скрытый модератор',placement:{...placement,billingViews:4800}},
              {...baseWork,id:'done',creatorName:'Другой автор',status:'APPROVED',views:123000,accruedKopecks:100000}] : []);
        }
      }
      if(role==='CREATOR') {
        if(call==='GET /api/applications/my') return reply(works());
        if(call==='POST /api/applications/review/revision/presign') {
          assert.deepEqual(req.postDataJSON(), {filename:'stats.mp4',contentType:'video/mp4',revisionCount:1});
          return reply({key:'stats-1',uploadUrl:origin+'/mock-upload'});
        }
        if(call==='PUT /mock-upload') {
          assert.equal(req.postDataBuffer().toString(),'synthetic');
          return route.fulfill({status:200,body:''});
        }
        if(call==='PUT /api/applications/review/revision') {
          assert.deepEqual(req.postDataJSON(),{statsRecordingKey:'stats-1',revisionCount:1});
          updated=true;
          return reply(works()[0]);
        }
      }
      throw new Error('unexpected '+call);
    } catch(e) { errors.push(e.message); return route.abort(); }
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if(m.type()==='error')errors.push(m.text().slice(0,200)); });
  page.setDefaultTimeout(4500);
  const go = path => page.goto(origin+path);
  const button = name => page.getByRole('button',{name,exact:true});
  const text = name => page.getByText(name,{exact:true});
  const main = page.locator('main');
  const shot = async label => {
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:path.join(out,role+'-'+width+'-'+label+'.png'),fullPage:true,animations:'disabled'});
    const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(overflow<=1,'overflow '+label+' '+overflow);
    checks.push(label);
  };
  try {
    if(role==='SUPER_ADMIN') {
      await go('/app/campaigns');
      await expect(main.getByRole('link',{name:'Все офферы'})).toBeVisible();
      await main.getByRole('link',{name:'Все офферы'}).click();
      await expect(text('Показано 4 из 4')).toBeVisible();
      await shot('list');
      await page.getByRole('searchbox').fill('Анна');
      await button('Активные').click();
      await expect(text('Показано 1 из 4')).toBeVisible();
      await page.getByRole('link',{name:'Как креатор'}).click();
      await expect(text(notice)).toBeVisible();
      await expect(page.getByRole('heading',{name:campaign.title})).toBeVisible();
      assert(!calls.some(c=>c.includes('/api/applications/my')));
      await shot('creator');
      await page.getByRole('link',{name:'Как рекламодатель'}).click();
      await page.getByRole('button',{name:/Тестовый автор/}).click();
      await expect(text('Скрытый модератор')).toHaveCount(0);
      assert(!(await main.innerText()).includes('Скрытый модератор'));
      assert(!(await main.innerText()).includes(baseWork.revisionReason));
      for(const name of ['Одобрить','Отклонить','Завершить','Удалить','Подтвердить','Не подтверждать','Проверить профиль','Передать оффер','Памятка модератору']) await expect(button(name)).toHaveCount(0);
      await expect(page.getByRole('link',{name:'Изменить объявление'})).toHaveCount(0);
      await shot('advertiser');
      await main.getByRole('link',{name:'Все офферы'}).click();
      await expect(text('Показано 1 из 4')).toBeVisible();
      await expect(page.getByRole('searchbox')).toHaveValue('Анна');
      await page.getByRole('searchbox').fill('');
      await button('Черновики').click();
      await page.getByRole('link',{name:'Как креатор'}).click();
      await expect(page.getByRole('heading',{name:draft.title})).toBeVisible();
      await expect(text('Черновик. Оффер не отображается на доске.')).toBeVisible();
      await shot('draft');
      await page.getByRole('link',{name:'Как рекламодатель'}).click();
      await expect(text('Пока нет откликов')).toBeVisible();
      await expect(button('Удалить')).toHaveCount(0);
      await shot('draft-advertiser');
      open=true;
      await go('/app/admin/offers?id='+id+'&as=creator');
      await expect(button('Взять в работу').first()).toBeDisabled();
      await expect(page.getByRole('link',{name:'В личный кабинет'})).toHaveCount(0);
      await shot('funded-preview');
      assert.equal(await page.evaluate(()=>localStorage.getItem('jwt_authentication')),token);
      assert(calls.every(c=>c.startsWith('GET ')));
    } else if(role==='CREATOR'||role==='GUEST') {
      if(role==='CREATOR') {
        await go('/app/admin/offers?id='+draft.id+'&as=creator');
        await page.waitForURL(origin+'/app');
        await expect(main.getByRole('heading',{level:1})).toBeVisible();
        await expect(page.locator('a[href="/app/admin/offers"]')).toHaveCount(0);
        await shot('no-access');
        await go('/app/board?scope=applied');
        await expect(main.locator('a[href="/app/admin/offers"]')).toHaveCount(0);
      } else {
        await go('/app/admin/offers?id='+draft.id+'&as=creator');
        await page.waitForURL(url=>url.pathname==='/login');
        await expect(text(draft.title)).toHaveCount(0);
        await shot('no-access');
        await go('/');
      }
      await expect(text(notice)).toBeVisible();
      await expect(text(draft.title)).toHaveCount(0);
      await shot('board');
      await page.getByRole('link',{name:/Фестиваль настольных игр/}).click();
      await expect(page.getByRole('heading',{name:campaign.title})).toBeVisible();
      await expect(text(notice)).toBeVisible();
      await expect(page.getByRole('link',{name:'Войти и откликнуться'})).toHaveCount(0);
      await expect(button('Бюджет исчерпан').first()).toBeDisabled();
      await shot('closed');
      if(role==='CREATOR') {
        inProgress=true;
        await go('/campaigns/DEMO1/apply');
        await expect(page.getByText(notice,{exact:false})).toBeVisible();
        await expect(button('Отправить ролик')).toBeDisabled();
        await expect(page.locator('#apply-video-url')).toBeDisabled();
        await shot('closed-form');
        snapshot=true;
        await page.reload();
        await expect(page.locator('#snapshot-video-url')).toBeDisabled();
        await expect(button('Рассчитать')).toBeDisabled();
        await shot('closed-snapshot');
        snapshot=false;
        await go('/app/applications');
        await expect(text(notice)).toBeVisible();
        await expect(page.getByRole('link',{name:'Прикрепить ролик'})).toHaveCount(0);
        await button('Исправить статистику').click();
        await page.locator('input[type=file]').setInputFiles({name:'stats.mp4',mimeType:'video/mp4',buffer:Buffer.from('synthetic')});
        await button('Отправить на проверку').click();
        await expect(text('Исправлено')).toBeVisible();
        await shot('revision');
        assert(updated);
        open=true;
        await page.reload();
        await page.getByRole('link',{name:'Прикрепить ролик'}).click();
        await expect(button('Отправить ролик')).toBeEnabled();
        await expect(page.locator('#apply-video-url')).toBeEnabled();
        await shot('refunded');
        snapshot=true;
        await page.reload();
        await expect(page.locator('#snapshot-video-url')).toBeEnabled();
        await expect(button('Рассчитать')).toBeEnabled();
        await shot('refunded-snapshot');
      } else {
        open=true;
        await page.reload();
        await expect(page.getByRole('link',{name:'Войти и откликнуться'}).first()).toBeVisible();
        await shot('refunded');
      }
      assert(!calls.some(c=>c.includes('/api/superadmin')));
    } else {
      await go('/app/admin/offers?id='+id+'&as=creator');
      await page.waitForURL(origin+'/app');
      await expect(main.getByRole('heading',{level:1})).toBeVisible();
      await expect(page.locator('a[href="/app/admin/offers"]')).toHaveCount(0);
      assert(!calls.some(c=>c.includes('/api/superadmin')));
      await shot('no-access');
    }
  } catch(e) {errors.push(e.message.slice(0,850));await shot('failed').catch(()=>{});}
  finally {
    await context.close();
    console.log(width,role,checks,errors.length?'FAIL':'OK',JSON.stringify(errors));
  }
}
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
try {
  for(const width of [1400,390]) {
    await Promise.all(['SUPER_ADMIN','CREATOR','GUEST','ADMIN','CUSTOMER','FINANCE_MANAGER'].map(role=>run(browser,width,role)));
  }
} finally {
  await browser.close();
  await fs.writeFile(path.join(out,'results.json'),JSON.stringify(outcomes,null,2));
}
if(outcomes.some(x=>x.errors.length))process.exitCode=1;
