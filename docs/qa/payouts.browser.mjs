import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium, expect } = createRequire(import.meta.url)('@playwright/test');
const origin = 'http://localhost:8090';
const build = 'dist';
const out = 'node_modules/.cache/payouts-verification';
await fs.mkdir(out, {recursive:true});
const html = (await fs.readFile(build+'/index.html','utf8'))
  .replace(/<link[^>]*https?:\/\/[^>]*>/gs,'')
  .replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; connect-src \'self\'; object-src \'none\'">');
assert(!html.includes('https://'));
const assets = new Map(await Promise.all((await fs.readdir(build+'/assets')).map(async name =>
  ['/assets/'+name, await fs.readFile(build+'/assets/'+name)])));
const totals = n => ({ count:n, grossKopecks:n*3600, netKopecks:n*3000, referralKopecks:n*750 });
const asOf = '2026-03-30T21:15:30Z';
const urgent = ['2026-03-27T21:10:00Z','2026-03-28T01:10:00Z','2026-03-29T04:30:00Z','2026-03-30T12:15:00Z']
  .map((createdAt,index) => ({publicId:'DEMO'+index, createdAt, claimed:index===2, grossKopecks:3600, netKopecks:3000,
    approvedAt:index===0 ? '2026-03-21T02:05:00Z' : null,
    dueAt:new Date(Date.parse(createdAt)+72*3600000).toISOString(), overdue:index===0}));
const full = days => ({
  asOf, from:days ? new Date(Date.parse(asOf)-days*86400000).toISOString() : null,
  holdDays:5, minimumKopecks:1000, nextCreditAt:'2026-03-30T21:16:00Z', linkedChats:3, chatLinked:true,
  walletKopecks:1049590, eligibleWallets:47, eligibleKopecks:1018530, blockedWalletKopecks:13760,
  uncreditedKopecks:126000, frozenKopecks:20000, unscheduledKopecks:1000,
  forecast:[{creditAt:'2026-03-30T21:16:00Z',creditKopecks:1000,newlyEligible:0,newBalanceKopecks:0},
    {creditAt:'2026-03-30T23:10:00Z',creditKopecks:104000,newlyEligible:12,newBalanceKopecks:107257}],
  referralEarnedKopecks:days===1 ? 1840 : 6230,
  pending:totals(4), overdue:totals(1), dueWithinDay:totals(1), sent:{...totals(1),referralKopecks:null},
  submitted:totals(days===1 ? 1 : 6), submittedPending:totals(days===1 ? 1 : 4),
  submittedSent:totals(days===1 ? 0 : 1), submittedConfirmed:totals(days===1 ? 0 : 1),
  submittedRejected:totals(0),submittedCancelled:totals(0),submittedOther:totals(0),
  deadlines:[{date:'2026-03-31',pending:totals(2)},{date:'2026-04-01',pending:totals(1)},{date:'2026-04-02',pending:totals(1)}],
  urgent
});
const results=[];
const run = async (browser,width,role) => {
  const record={width,role,calls:[],errors:[],checks:[]};
  results.push(record);
  const {calls,errors,checks}=record;
  const ctx=await browser.newContext({viewport:{width,height:width===390?844:960},serviceWorkers:'block',
    timezoneId:'America/New_York',locale:'ru-RU',offline:true});
  const jwt='fake.'+Buffer.from(JSON.stringify({role,sub:'Демо',exp:4102444800})).toString('base64url')+'.fake';
  await ctx.addInitScript(tok=>localStorage.setItem('jwt_authentication',tok),jwt);
  let state='active';
  await ctx.route('**/*',async route=>{
    const request=route.request(), url = new URL(request.url()), p=url.pathname;
    if(url.origin!==origin || request.method()!=='GET') { errors.push('blocked request'); return route.abort(); }
    if(request.isNavigationRequest())return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
    if(assets.has(p))return route.fulfill({contentType:p.endsWith('.css')?'text/css':'text/javascript',body:assets.get(p)});
    if(p.startsWith('/favicon')||p==='/apple-touch-icon.png')return route.fulfill({status:204});
    calls.push(p+url.search);
    const reply=json=>route.fulfill({json});
    if(p==='/api/auth/me')return reply({id:42,name:'Пользователь',role,tabs:[
      {key:'OVERVIEW',label:'Обзор',icon:'chart',path:'/app',exact:true},
      {key:'DASHBOARD',label:'Аналитика',icon:'chart',path:'/app/admin/dashboard',exact:false},
      {key:'PAYOUTS',label:'Выплаты',icon:'download',path:'/app/finance/payouts',exact:false}]});
    if(p==='/api/superadmin/dashboard/overview')return reply({to:asOf,from:null,current:{},queue:{},funds:{}});
    if(p==='/api/admin/analytics/digest')return reply({connected:false});
    if(p==='/api/admin/analytics/videos')return reply({to:asOf,total:{submitted:0},campaigns:[],platforms:[],points:[]});
    if(p==='/api/superadmin/dashboard/payouts'&&role==='SUPER_ADMIN') {
      const body=full(Number(url.searchParams.get('days')));
      if(state==='missing')return reply({...body,forecast:null});
      if(state==='empty') {
        for(const [k,v] of Object.entries(body))if(v && typeof v==='object' && 'count' in v)body[k]=totals(0);
        return reply({...body,referralEarnedKopecks:0,urgent:[],deadlines:[],forecast:[],chatLinked:false,linkedChats:0,nextCreditAt:null});
      }
      return reply(body);
    }
    errors.push('unexpected API '+p);
    return route.abort();
  });
  const page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if(m.type()==='error')errors.push(m.text().slice(0,200)); });
  const main=page.locator('main');
  const button=name=>main.getByRole('button',{name,exact:true});
  const shot=async label=>{
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:path.join(out,role+'-'+width+'-'+label+'.png'),fullPage:true,animations:'disabled'});
    const overflow=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
      ...[...document.querySelectorAll('main table')].filter(el=>el.offsetWidth>0).map(el=>el.scrollWidth-el.parentElement.clientWidth)));
    assert.ok(overflow<=1,'overflow='+overflow+' '+label);
    checks.push(label);
  };
  page.setDefaultTimeout(4500);
  try{
    await page.goto(origin+'/app/admin/dashboard');
    await expect(main.getByRole('heading',{name:'Аналитика площадки'})).toBeVisible();
    if(role!=='SUPER_ADMIN'){
      await expect(button('Выплаты')).toHaveCount(0);
      assert(!calls.some(p=>p.startsWith('/api/superadmin')));
      checks.push('ordinary-admin-no-tab-or-superadmin-request');
      return;
    }
    await button('Выплаты').click();
    const rewards=main.getByRole('region',{name:'Реферальные вознаграждения'});
    await expect(rewards).toContainText(/62,30\s*\$/);
    await expect(rewards).toContainText(/Ждут отправки\s*30\s*\$/);
    await expect(rewards).toContainText('Нет разбивки');
    await expect(rewards).toContainText(/по дате подачи\s*7,50\s*\$/);
    await expect(main.getByText(/120 часов после одобрения/)).toBeVisible();
    await expect(main.getByText(/72 часа с подачи/)).toBeVisible();
    await expect(main.getByText(/сразу после подачи.*10:00 МСК/)).toBeVisible();
    await expect(main.getByText('Подача · 28.03.2026, 00:10')).toBeVisible();
    await expect(main.getByText('Просрочена · 31.03.2026, 00:10')).toBeVisible();
    await expect(main.getByText(/Одобрение ·|за сутки и за час|7 суток от/)).toHaveCount(0);
    await expect(main.getByText('31.03.2026, 00:16',{exact:true}).first()).toBeVisible();
    await expect(main.locator('a[href="/app/finance/payouts/DEMO0"]')).toBeVisible();
    await expect(main.getByRole('link',{name:'Настроить уведомления'})).toHaveAttribute('href','/app/finance/payouts');
    assert(calls.includes('/api/superadmin/dashboard/payouts?days=30'));
    await shot('current');
    await button('Показать ещё 1').click();
    await expect(main.locator('a[href="/app/finance/payouts/DEMO3"]')).toBeVisible();
    await main.getByText('Все ожидающие отправки по дням').click();
    await main.getByText('Кто может подключиться и как это сделать').click();
    await expect(main.getByText('02.04.2026',{exact:true})).toBeVisible();
    await shot('expanded');
    await button('24 часа').click();
    await expect(rewards).toContainText(/18,40\s*\$/);
    await expect(rewards).toContainText(/Ждут отправки\s*30\s*\$/);
    await expect(main.getByText(/Подано заявок — 1\./)).toBeVisible();
    await expect(main.getByText('В списке 4 из 4 заявок')).toBeVisible();
    await button('Всё время').click();
    await expect(main.getByText(/Всё время по 31.03.2026/)).toBeVisible();
    assert(calls.includes('/api/superadmin/dashboard/payouts'));
    checks.push('period-only-cohort-and-no-days');
    state='missing';
    await button('Обновить').click();
    await expect(main.getByRole('alert')).toContainText('Не удалось получить данные о выплатах');
    state='empty';
    await button('Повторить').click();
    await expect(main.getByText(/За этот период заявок на вывод не поступало/)).toBeVisible();
    await expect(main.getByText(/Ваш чат не подключён/)).toBeVisible();
    await expect(main.getByText('Нет расписания',{exact:true})).toBeVisible();
    await expect(rewards.getByText(/^0\s*\$$/)).toHaveCount(4);
    await shot('empty');
  } catch(e) {errors.push(e.message.slice(0,700));await shot('failed').catch(()=>{});}
  finally {
    await ctx.close();
    console.log(width,role,checks,errors.length?'FAIL':'OK',JSON.stringify(errors));
  }
};
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
try {
  for(const width of [390,1400]) await Promise.all(['SUPER_ADMIN','ADMIN'].map(role=>run(browser,width,role)));
} finally {
  await browser.close();
  await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));
}
if(results.some(r=>r.errors.length))process.exitCode=1;
