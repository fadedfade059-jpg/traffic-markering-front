// Из корня фронта: node docs/qa/embedded-promo.browser.mjs [папка готовой сборки]
// @playwright/test доступен локально или через NODE_PATH. Для проверки с фирменными
// шрифтами можно задать FONTSOURCE_DIR — путь к локальной папке @fontsource.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const { chromium, expect } = createRequire(import.meta.url)('@playwright/test');
const build = process.argv[2] || 'dist';
const out = 'node_modules/.cache/embedded-promo-verification';
const origin = 'http://localhost:8090';
const results = [];
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2' };
const assets = new Map(await Promise.all((await fs.readdir(path.join(build, 'assets'), { withFileTypes: true }))
  .filter(entry => entry.isFile()).map(async entry =>
    ['/assets/' + entry.name, await fs.readFile(path.join(build, 'assets', entry.name))])));
let faces = '';
if (process.env.FONTSOURCE_DIR) {
  for (const font of ['manrope', 'unbounded']) for (const weight of [400, 500, 600, 700]) {
    for (const subset of ['latin', 'cyrillic']) {
      const file = [font, subset, weight, 'normal.woff2'].join('-');
      const data = await fs.readFile(path.join(process.env.FONTSOURCE_DIR, font, 'files', file));
      faces += '@font-face{font-family:' + font + ';font-weight:' + weight + ';src:url(data:font/woff2;base64,' +
        data.toString('base64') + ');unicode-range:' + (subset === 'latin' ? 'U+0000-03FF,U+1E00-FFFF' : 'U+0400-052F') + '}';
    }
  }
}
const policy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
  "font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; form-action 'none'; object-src 'none'";
const html = (await fs.readFile(path.join(build, 'index.html'), 'utf8'))
  .replace(/<link[^>]*https?:\/\/[^>]*>/gs, '')
  .replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '"><style>' + faces + '</style>');
assert.doesNotMatch(html, /https?:\/\//);

// Любые неподготовленные запросы блокируются. Почта, кошельки и коды вымышленные.
const oldAddress = 'T' + 'A'.repeat(33);
const newAddress = 'T' + 'B'.repeat(33);
const adminApi = '/api/superadmin/top-up-address';
const source = 'DEMO_SOURCE_1234';
const after = ms => new Date(Date.now() + ms).toISOString();
const rolePaths = { CREATOR: '/app/earnings', CUSTOMER: '/app/wallet' };
const token = role => 'fake.' + Buffer.from(JSON.stringify({ role, sub: 'demo', exp: 4102444800 })).toString('base64url') + '.fake';

async function run(browser, role, scenario, width) {
  const signup = scenario === 'signup';
  const creator = role === 'CREATOR';
  const customer = role === 'CUSTOMER';
  const receipt = scenario === 'receipt';
  const pathName = receipt ? '/app/finance/operations/DEMO0001' : rolePaths[role] || '/app/finance/top-ups';
  const beforeFirstPayout = creator && (signup || scenario === 'manual');
  const result = { role, scenario, width, calls: [], shots: [], errors: [] };
  results.push(result);
  const { calls, errors } = result;
  const count = cmd => calls.filter(item => cmd === item).length;
  const me = { id: 33, role, name: 'Демо', tabs: [
    { key: 'OVERVIEW', path: '/app', icon: 'chart', label: 'Обзор', exact: true },
    { key: creator ? 'EARNINGS' : customer ? 'WALLET' : receipt ? 'OPERATIONS' : 'TOP_UPS',
      path:receipt ? '/app/finance/operations' : pathName, icon: 'wallet',
      label: creator ? 'Мой заработок' : customer ? 'Кошелёк' : 'Пополнения' },
  ] };
  const promo = {
    code: signup || scenario === 'manual' ? null : 'TEST-5',
    state: signup || scenario === 'manual' ? 'NONE' : scenario === 'declined' ? 'DECLINED' : 'ACTIVE', role, days: creator ? 7 : null,
    usedKopecks: 0, reservedKopecks: 0, startsAt: beforeFirstPayout ? null : after(-3600000),
    expiresAt: creator && !beforeFirstPayout ? after(6 * 86400000) : null,
    limitKopecks: scenario === 'unlimited' ? null : 500,
    remainingKopecks: scenario === 'unlimited' ? null : 500,
  };
  const wallet = {
    userId: 33, balanceKopecks: signup || beforeFirstPayout ? 0 : 10000, reservedKopecks: 0, pendingKopecks: 0, paidOutKopecks: 0,
    spentKopecks: 0, allocatedKopecks: 0, commissionPercent: 10, updatedAt: after(-100),
    minPayoutKopecks: 1000, payoutAvailable: !beforeFirstPayout, payoutNetworks: [{ network: 'BEP20', networkFeeKopecks: 300 }],
    topUpTronAddress: oldAddress,
  };
  const setting = { address: oldAddress, version: 7, updatedAt: null, history: [] };
  const detail = {
    transaction: { publicId: 'DEMO0001', type:'TOP_UP', amountKopecks:10000, status:receipt ? 'SENT' : 'PENDING', createdAt:after(-60_000) },
    transfer: { transferKopecks:10000, commissionKopecks:0, tronAddress:oldAddress, expiresAt:after(1800_000) },
  };
  let eventId;
  let promoUnavailable = scenario === 'unavailable';
  const context = await browser.newContext({
    viewport: {width, height:width < 700 ? 844 : 960}, locale:'ru-RU', timezoneId:'Europe/Moscow',
    offline:true, serviceWorkers:'block', reducedMotion:'reduce', colorScheme:width === 390 ? 'dark' : 'light',
  });
  if (!signup) await context.addInitScript(jwt => localStorage.setItem('jwt_authentication', jwt), token(role));
  const page = await context.newPage();
  page.setDefaultTimeout(4500);
  page.on('pageerror', e => errors.push(e.message.slice(0,200)));
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const cmd = req.method() + ' ' + p;
    const json = (body,status=200) => route.fulfill({ json:body, status });
    try {
      assert.equal(url.origin,origin);
      if (req.method() === 'GET') {
        if (req.isNavigationRequest() && [pathName,'/register'].includes(p)) {
          return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
        }
        if (assets.has(p)) return route.fulfill({contentType:mime[path.extname(p)] || 'application/octet-stream',body:assets.get(p)});
        if (p.startsWith('/favicon') || p === '/apple-touch-icon.png') return route.fulfill({status:204});
      }
      assert.equal(url.search,'');
      calls.push(cmd);
      const body = req.postData() ? req.postDataJSON() : null;
      if (cmd === 'GET /api/auth/me') return json(me);
      if (signup) {
        if (cmd === 'POST /api/public/traffic-links/' + source + '/visit') {
          eventId = body.eventId;
          assert.ok(eventId);
          assert.deepEqual(Object.keys(body), ['eventId']);
          return json({});
        }
        if (cmd === 'GET /api/public/partners/TESTREF') return json({code:'TESTREF',name:'Демо'});
        if (cmd === 'POST /api/auth/telegram/start') return json({expiresAt:after(600000),url:'#',secret:'demo'});
        if (cmd === 'POST /api/auth/register') {
          assert.deepEqual(body,{ name:'Демо',email:'demo@example.invalid',role,referralCode:'TESTREF',
            ...(creator ? {trafficEventId:eventId} : {}) });
          return json({});
        }
        if (cmd === 'POST /api/auth/verify') return json({token:token(role),role});
        if (cmd === 'POST /api/promos/apply') {
          assert.deepEqual(body,{code:creator ? 'OFFER-42' : 'CUSTOM_9', fromLink:creator});
          Object.assign(promo,{code:body.code,state:creator ? 'WAITING' : 'ACTIVE'});
          return json(promo);
        }
      }
      if (creator || customer) {
        if (cmd === 'GET /api/promos/me') return promoUnavailable ? route.abort() : json(promo);
        if (cmd === 'POST /api/promos/apply' && scenario === 'manual') {
          assert.deepEqual(body,{code:'CUSTOM_9', fromLink:false});
          Object.assign(promo,{code:body.code,state:creator ? 'WAITING' : 'ACTIVE'});
          return json(promo);
        }
        const api = creator ? '/api/earnings' : '/api/wallet';
        if (cmd === 'GET ' + api) return json(wallet);
        if (cmd === 'GET ' + api + '/operations') return json([]);
        if (creator && cmd === 'POST /api/earnings/payouts') {
          assert.deepEqual(body,{amountKopecks:10000,expectedTransferKopecks:promoUnavailable ? 8700 : 9200,network:'BEP20',walletAddress:'0x'+'A1'.repeat(20)});
          if (!promoUnavailable) promo.state = 'REVIEW';
          promoUnavailable = false;
          return json({message:'Промокод на проверке. Проверьте сумму.'},409);
        }
        if (customer && cmd === 'POST /api/wallet/top-ups') {
          assert.deepEqual(body, {amountKopecks:10000,expectedCommissionKopecks:promoUnavailable ? 1000 : scenario === 'unlimited' ? 0 : 500,
            expectedTronAddress:oldAddress});
          if (promoUnavailable) {
            promoUnavailable = false;
            return json({message:'Комиссия изменилась.'},409);
          }
          wallet.topUpTronAddress = newAddress;
          if (scenario === 'conflict') {
            promo.state = 'RESERVED';
            promo.reservedKopecks = 500;
            return json({message:'Адрес изменился.'},409);
          }
          return json(detail);
        }
        if (customer && cmd === 'GET /api/wallet/operations/DEMO0001') return json(detail);
      } else {
        if (cmd === 'GET /api/finance/top-ups') return json([]);
        if (receipt && cmd === 'GET /api/finance/operations/DEMO0001') return json(detail);
        assert.equal(role,'SUPER_ADMIN');
        if (cmd === 'GET ' + adminApi) return json(setting);
        if (cmd === 'POST ' + adminApi + '/request') {
          assert.deepEqual(body,{address:newAddress,expectedVersion:7});
          return json({challengeId:'demo-1',expiresAt:after(300000)});
        }
        if (cmd === 'POST ' + adminApi + '/confirm') {
          assert.deepEqual(body,{address:newAddress,expectedVersion:7,challengeId:'demo-1',code:'01234567'});
          if (scenario === 'stale') return json({message:'Запрос устарел.'},409);
          Object.assign(setting,{address:newAddress,updatedAt:after(0),version:8,
            history:[{version:8,address:newAddress,previousAddress:oldAddress,changedByName:'Демо',changedAt:after(0)}]});
          return json(setting);
        }
      }
      throw new Error('Неожиданный запрос');
    } catch (error) {
      errors.push(cmd+' '+error.message.slice(0,280));
      return route.abort();
    }
  });
  const button = name => page.getByRole('button',{name,exact:true});
  const main = page.locator('main');
  const panel = main.getByRole('region',{name:'Промокод'});
  const shot = async label => {
    const file = [role,width,scenario,label].join('-') + '.png';
    await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0,0); });
    await page.screenshot({path:path.join(out,file),fullPage:true,animations:'disabled'});
    result.shots.push(file);
    const overflow = await page.evaluate(() => {
      const bad = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('горизонтальная прокрутка');
      for (const el of document.querySelectorAll('main button, main input, main code, main h2, main section[aria-label="Промокод"]')) {
        const r = el.getBoundingClientRect();
        if (r.width && (r.left < -1 || r.right > innerWidth + 1 || el.tagName !== 'INPUT' && el.scrollWidth > el.clientWidth + 3 && el.clientWidth)) {
          bad.push(el.tagName + ' ' + el.innerText.slice(0,35));
        }
      }
      return bad;
    });
    if (overflow.length) errors.push(label + ' ' + overflow.join(' / '));
  };
  try {
    await page.goto(origin + (signup ? '/register?role='+role+'&ref=TESTREF&src='+source+'&promo=offer-42' : pathName));
    if (signup) {
      await button(creator ? 'Разрешить аналитику' : 'Отказаться').click();
      assert.equal(new URL(page.url()).search,'?role='+role+'&ref=TESTREF');
      await page.locator('[name=name]').fill('Демо');
      await button('Дальше').click();
      await page.locator('[name=email]').fill('demo@example.invalid');
      await button('Получить код').click();
      await page.getByLabel('Цифра 1 из 6').fill('654321');
      await button('Продолжить').click();
      await page.waitForURL(origin+pathName);
      const input = panel.getByRole('textbox');
      await expect(input).toHaveValue('OFFER-42');
      assert.equal(count('POST /api/promos/apply'),0);
      await shot('prefill');
      if (!creator) await input.fill('custom_9');
      await button('Применить').click();
      await expect(panel).toContainText(creator ? 'Промокод принят' : 'Скидка на комиссию');
      await expect(input).toHaveCount(0);
      assert.equal(count('POST /api/promos/apply'),1);
      await shot('accepted');
    } else if (scenario === 'manual') {
      const toggle = button('Есть промокод?');
      await expect(toggle).toHaveAttribute('aria-expanded','false');
      if (customer) {
        await button('Пополнить баланс').click();
        await expect(main.locator('input[inputmode=decimal]')).toBeFocused();
        await expect(toggle).toBeInViewport();
        await main.locator('input[inputmode=decimal]').fill('100');
      } else {
        await expect(main.getByRole('region',{name:'Баланс'}).getByRole('button',{name:'Есть промокод?'})).toBeVisible();
      }
      await shot('folded');
      await toggle.click();
      await expect(panel).toContainText('На аккаунт можно применить только один промокод');
      await panel.getByRole('textbox').fill('custom_9');
      await panel.getByRole('textbox').press('Enter');
      await expect(panel).toContainText(creator ? 'Промокод принят' : 'Скидка на комиссию');
      assert.equal(count('POST /api/promos/apply'),1);
      assert.equal(count('POST /api/wallet/top-ups'),0);
    } else if (scenario === 'unavailable') {
      await expect(panel).toContainText('Не удалось проверить промокод');
      if (creator) {
        await button('Вывести').click();
        await page.getByRole('radio').check();
        await expect(main).toContainText(/87,00\s*USDT/);
        await page.locator('#payout-address').fill('0x'+'A1'.repeat(20));
        await button('Отправить заявку').click();
        await expect(button('Обновить баланс и историю')).toBeVisible();
        assert.equal(count('POST /api/earnings/payouts'),1);
      } else {
        await main.locator('input[inputmode=decimal]').fill('100');
        await expect(main).toContainText(/110,00\s*USDT/);
        await button('Создать заявку').click();
        await expect(main).toContainText(/105,00\s*USDT/);
        assert.equal(count('POST /api/wallet/top-ups'),1);
      }
      await expect(panel).toContainText('Скидка на комиссию');
      await shot('recovered');
    } else if (scenario === 'declined') {
      await expect(panel).toContainText('Промокод отклонён');
      await expect(panel.getByRole('textbox')).toHaveCount(0);
      await button('Вывести').click();
      await page.getByRole('radio').check();
      await expect(main).toContainText(/87,00\s*USDT/);
      await shot('normal');
    } else if (creator) {
      await expect(panel).toContainText('Осталось скидки');
      await button('Вывести').click();
      await page.getByRole('radio').check();
      await expect(main).toContainText(/92,00\s*USDT/);
      await page.locator('#payout-address').fill('0x'+'A1'.repeat(20));
      await shot('discount');
      await button('Отправить заявку').click();
      await expect(panel).toContainText('Промокод на проверке');
      await button('Обновить баланс и историю').click();
      await button('Вывести').click();
      await page.getByRole('radio').check();
      await expect(main).toContainText(/87,00\s*USDT/);
      assert.equal(count('POST /api/earnings/payouts'),1);
      await shot('review');
    } else if (customer) {
      await main.locator('input[inputmode=decimal]').fill('100');
      await expect(main).toContainText(scenario === 'unlimited' ? /100,00\s*USDT/ : /105,00\s*USDT/);
      await shot('quote');
      await button('Создать заявку').click();
      if (scenario === 'conflict') {
        await expect(main).toContainText('Адрес изменился');
        await expect(main).toContainText(/110,00\s*USDT/);
        await expect(panel).toContainText('Скидка в заявке');
      } else {
        await expect(main).toContainText(oldAddress);
        await expect(main).not.toContainText(newAddress);
        await expect(main).toContainText('без комиссии');
      }
      assert.equal(count('POST /api/wallet/top-ups'),1);
      await shot('result');
    } else if (receipt) {
      await expect(main).toContainText('Адрес из заявки · TRC-20');
      await expect(main.locator('code')).toHaveText(oldAddress);
      await expect(button('Подтвердить поступление')).toBeVisible();
      assert.equal(count('GET '+adminApi),0);
      await shot('incoming');
    } else {
      await expect(main).toContainText('Заявок пока нет');
      if (role !== 'SUPER_ADMIN') {
        await expect(button('Изменить адрес')).toHaveCount(0);
        assert.equal(count('GET '+adminApi),0);
      } else {
        await button('Изменить адрес').click();
        await page.getByLabel('Новый адрес TRON').fill(newAddress);
        await button('Получить код на почту').click();
        const code = page.getByLabel('Код из письма');
        await expect(code).toBeVisible();
        await expect(main).toContainText(oldAddress);
        await expect(main).toContainText(newAddress);
        const confirm = button('Подтвердить смену адреса');
        await code.fill('0123456');
        await expect(confirm).toBeDisabled();
        assert.equal(count('POST '+adminApi+'/confirm'),0);
        await shot('challenge');
        await code.fill('01234567');
        await confirm.click();
        if (scenario === 'stale') {
          await expect(main).toContainText('Запрос устарел');
          await expect.poll(() => count('GET '+adminApi)).toBe(2);
          await expect(main).toContainText(oldAddress);
        } else {
          await expect(main).toContainText('Адрес изменён для новых заявок.');
          await main.getByText('История изменений').click();
          await expect(main.locator('ol')).toContainText(oldAddress);
          await expect(main.locator('ol')).toContainText(newAddress);
        }
        assert.equal(count('POST '+adminApi+'/confirm'),1);
        await expect(code).toHaveCount(0);
      }
      await shot('settings');
    }
  } catch (error) {
    errors.push(error.message.slice(0,700));
    await shot('failed').catch(() => {});
  } finally {
    await context.close();
    console.log(role,scenario,width,errors.length?'FAIL':'OK',errors);
  }
}

await fs.mkdir(out,{recursive:true});
const browser = await chromium.launch({
  channel:process.env.CHROME_CHANNEL || 'chrome',headless:true,
  args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND'],
});
try {
  for (const [role,scenario,widths] of [
    ['CREATOR','signup',[390,1380]],['CUSTOMER','signup',[320,1380]],
    ['CREATOR','review',[390,1380]],['CUSTOMER','unlimited',[390,1380]],['CUSTOMER','conflict',[320]],
    ['CREATOR','unavailable',[1380]],['CUSTOMER','unavailable',[390]],['CREATOR','declined',[320]],
    ['CREATOR','manual',[390,1380]],['CUSTOMER','manual',[320]],
    ['SUPER_ADMIN','address',[390,1380]],['SUPER_ADMIN','stale',[320]],['FINANCE_MANAGER','ordinary',[1380]],
    ['FINANCE_MANAGER','receipt',[390,1380]],
  ]) await Promise.all(widths.map(width => run(browser,role,scenario,width)));
} finally {
  await browser.close();
  await fs.writeFile(path.join(out,'results.json'),JSON.stringify({
    synthetic:true,offline:true,entry:html.match(/\/assets\/index-[^"]+\.js/)?.[0],fonts:faces?'local':'fallback',results,
  },null,2));
}
if (results.some(result => result.errors.length)) process.exitCode = 1;
