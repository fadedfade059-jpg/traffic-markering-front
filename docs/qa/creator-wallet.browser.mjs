// Из корня фронта: node docs/qa/creator-wallet.browser.mjs [папка сборки]
// Автономный просмотр с вымышленными данными. Форма открывается только для расчёта.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium, expect } = createRequire(import.meta.url)('@playwright/test');

const origin = 'http://localhost:8090';
const build = process.argv[2] || 'dist';
const out = 'node_modules/.cache/creator-wallet-verification';
const html = (await fs.readFile(path.join(build, 'index.html'), 'utf8'))
  .replace(/<link[^>]*https?:\/\/[^>]*>/gs, '')
  .replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; connect-src \'self\'; form-action \'none\'; object-src \'none\'">');
assert.doesNotMatch(html, /https?:\/\//);
const assets = new Map(await Promise.all((await fs.readdir(path.join(build, 'assets'), { withFileTypes: true }))
  .filter(file => file.isFile()).map(async file =>
    ['/assets/' + file.name, await fs.readFile(path.join(build, 'assets', file.name))])));
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2' };
const role = 'CREATOR';
const me = { id: 42, role, name: 'Демо', tabs: [
  { key: 'OVERVIEW', path: '/app', icon: 'chart', label: 'Обзор', exact: true },
  { key: 'BOARD', path: '/app/board', icon: 'board', label: 'Офферы' },
  { key: 'APPLICATIONS', path: '/app/applications', icon: 'video', label: 'Мои работы' },
  { key: 'EARNINGS', path: '/app/earnings', icon: 'wallet', label: 'Мой заработок' },
] };
const token = 'fake.' + Buffer.from(JSON.stringify({ role, sub: 'Демо', exp: 4102444800 })).toString('base64url') + '.fake';
const hour = 3600000;
const now = Date.now();
const day = 24 * hour;
const midnight = Math.floor((now + 3 * hour) / day) * day - 3 * hour;
const msk = (days, hours, minutes) => midnight + days * day + hours * hour + minutes * 60000;
const iso = n => new Date(n).toISOString();
// Ожидание независимо от форматтера приложения и часового пояса браузера.
function moscow(value) {
  const local = iso(Date.parse(value) + 3 * hour);
  return local.slice(8, 10) + '.' + local.slice(5, 7) + '.' + local.slice(2, 4) + ', ' + local.slice(11, 16) + ' МСК';
}
const hold = (id, campaignTitle, platform, amountKopecks, when) => ({
  publicId: id, campaignTitle, platform, amountKopecks, approvedAt: iso(when - 120 * hour), availableFrom: iso(when),
});
const payoutId = 'DEMO0040';
const detailPath = '/app/earnings/' + payoutId;
const api = '/api/earnings';
const operations = api + '/operations';
const detailApi = operations + '/' + payoutId;
function fixture(scenario) {
  const wallet = {
    userId: 42, balanceKopecks: 12000, pendingKopecks: 5800, reservedKopecks: 4000, paidOutKopecks: 0,
    earnedKopecks: 16000, minPayoutKopecks: 1000, commissionPercent: 10, payoutAvailable: true, updatedAt: iso(now),
    payoutNetworks: [{ network: 'TRC20', networkFeeKopecks: 550 }, { network: 'BEP20', networkFeeKopecks: 300 },
      { network: 'TON', networkFeeKopecks: 350 }],
    holds: [
      hold('VIDEO001', 'Город у моря', 'TIKTOK', 3400, msk(1, 14, 0)),
      hold('VIDEO002', 'Тихий сад', 'INSTAGRAM', 2400, msk(3, 10, 30)),
    ],
  };
  if (scenario === 'empty' || scenario === 'below') {
    const balance = scenario === 'below' ? 975 : 0;
    Object.assign(wallet, { balanceKopecks: balance, earnedKopecks: balance, pendingKopecks: 0,
      reservedKopecks: 0, payoutAvailable: false, holds: [] });
    return { wallet, rows: [] };
  }
  const created = msk(scenario === 'overdue' ? -4 : -1, 15, 20);
  const row = {
    publicId: payoutId, type: 'PAYOUT', title: 'Вывод USDT', status: 'PENDING', statusDescription: 'Ожидает отправки',
    amountKopecks: -4000, transferKopecks: 3300, network: 'BEP20', networkFeeKopecks: 300,
    createdAt: iso(created), approvedAt: iso(created - 9 * day), dueAt: iso(created + 72 * hour),
    source: { kind: 'WALLET', label: 'Баланс' }, destination: { kind: 'USDT', label: 'BNB Smart Chain (BEP-20)' },
  };
  if (scenario === 'partial') {
    Object.assign(wallet.holds[1], { approvedAt: null, availableFrom: null,
      payoutReductionPercent:25, payoutReductionReason:null, accruedKopecks:2603, creditedKopecks:203 });
    Object.assign(row, { dueAt: null, transferKopecks: null, networkFeeKopecks: null });
  }
  if (scenario === 'legacy') delete wallet.holds;
  if (scenario === 'lastCredit') {
    wallet.reservedKopecks = 0;
    return {wallet, rows:[]};
  }
  if (scenario === 'sent') Object.assign(row, {status:'SENT', statusDescription:'Отправлено'});
  if (scenario === 'mismatch') wallet.reservedKopecks = 5300;
  if (scenario === 'multiple') {
    wallet.reservedKopecks = 6000;
    return {wallet, rows:[row, {...row, publicId:'DEMO0020', amountKopecks:-2000, transferKopecks:1500,
      status:'SENT', statusDescription:'Отправлено'}]};
  }
  if (scenario === 'large') {
    wallet.balanceKopecks = 12345678901;
    wallet.earnedKopecks = wallet.balanceKopecks + wallet.reservedKopecks;
    wallet.holds[0].amountKopecks = 876543210;
    wallet.holds[0].campaignTitle = 'Большой оффер ' + 'ДлинноеНазвание'.repeat(7);
    wallet.pendingKopecks = wallet.holds.reduce((sum, item) => sum + item.amountKopecks, 0);
  }
  const detail = {
    transaction: { ...row, typeDescription: row.title, balanceAfterKopecks: wallet.balanceKopecks },
    transfer: { network: row.network, commissionKopecks: 400, networkFeeKopecks: row.networkFeeKopecks,
      transferKopecks: row.transferKopecks, usdtRate: 1, approvedAt: row.approvedAt, dueAt: row.dueAt, proofs: [] },
  };
  if (scenario === 'full' || scenario === 'unverified') {
    Object.assign(wallet.holds[1], {payoutReductionPercent:20, accruedKopecks:2400, creditedKopecks:0,
      payoutReductionReason:'Логотип показан меньше времени, чем указано в задании.'});
    wallet.paidOutKopecks = 3000;
    wallet.referralEarnedKopecks = 1850;
    wallet.earnedKopecks += 3000 - wallet.referralEarnedKopecks;
    wallet.payoutReferrals = [
      {publicId:payoutId, grossKopecks:4000, referralKopecks:1250},
      {publicId:'PAID0030', grossKopecks:3000, referralKopecks:600},
    ];
    const paid = {...row, publicId:'PAID0030', createdAt:iso(created-6*day), dueAt:iso(created-3*day),
      status:'CONFIRMED', statusDescription:'Получено',amountKopecks:-3000,transferKopecks:2400};
    if (scenario === 'unverified') {
      paid.transferKopecks = null;
      delete wallet.payoutReferrals;
    }
    return {wallet, rows:[row,paid], detail};
  }
  return { wallet, rows: [row], detail };
}

const results = [];
const contains = (element, text) => expect(element).toContainText(text, { useInnerText: true });
const absent = (element, text) => expect(element).not.toContainText(text, { useInnerText: true });
const usd = amount => new RegExp('(?:^|[^\\d])' + amount + '\\s*\\$');
const net = /(?:^|[^\d])33(?:,00)?\s*USDT/;
const expired = /Срок истёк/i;
const cheer = 'Похвастайся своим друзьям своим доходом!';

async function run(browser, width, scenario) {
  const record = { width, scenario, calls: [], shots: [], errors: [] };
  results.push(record);
  const { calls, errors } = record;
  const { wallet, rows, detail } = fixture(scenario);
  let settle = false;
  const row = rows[0];
  const ctx = await browser.newContext({
    viewport: { width, height: width === 320 ? 740 : width === 390 ? 844 : 960 },
    locale: 'ru-RU', timezoneId: 'America/New_York', offline: true, serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  await ctx.addInitScript(tok => localStorage.setItem('jwt_authentication', tok), token);
  await ctx.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const p = url.pathname;
    if (url.origin !== origin || request.method() !== 'GET') {
      errors.push('Заблокирован запрос вне разрешённых локальных GET');
      return route.abort();
    }
    if (request.isNavigationRequest() && ['/app/earnings', detailPath].includes(p))
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (assets.has(p)) return route.fulfill({ contentType: mime[path.extname(p)] || 'application/octet-stream', body: assets.get(p) });
    if (p.startsWith('/favicon') || p === '/apple-touch-icon.png') return route.fulfill({ status: 204 });
    calls.push(p);
    if (p === '/api/auth/me') return route.fulfill({ json: me });
    if (p === '/api/promos/me') return route.fulfill({ json: { role, state: 'NONE', code: null } });
    if (scenario === 'lastCredit' && settle) {
      if (p === api) return route.fulfill({json:{...wallet, pendingKopecks:0, balanceKopecks:17800, holds:[]}});
      if (p === operations && calls.filter(call=>call===operations).length > 2) {
        return route.fulfill({json:[{publicId:'CREDIT01', type:'EARNING', title:'Зачисление из холда',
          createdAt:iso(now), amountKopecks:5800, status:'DONE',statusDescription:'Зачислено'}]});
      }
    }
    if (p === api) return route.fulfill({ json: wallet });
    if (p === operations) return route.fulfill({ json: rows });
    if (p === detailApi && detail) return route.fulfill({ json: detail });
    errors.push('Неожиданный GET ' + p);
    return route.abort();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', err => errors.push(err.message.slice(0, 180)));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 180)); });
  const main = page.locator('main');
  const button = name => main.getByRole('button', { name });
  const panel = main.locator('#wallet-items');
  const switcher = main.getByRole('group', {name:'Состояние средств'});
  const tab = name => switcher.getByRole('button', { name });
  const preview = panel.getByRole('button', {name:/В очереди|В заявках|Отправлено|Срок истёк/i});
  const holdsTab = tab(/^(?:В холде|Холд)(?![а-я])/i);
  const requestsTab = tab(/^Заявки(?![а-я])/i);
  const withdraw = button(/^Вывести$/);
  const link = main.locator('a[href="' + detailPath + '"]:visible').first();

  async function shot(label, top = true) {
    await page.evaluate(async reset => {
      if (reset) window.scrollTo(0, 0);
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, top);
    const file = 'CREATOR-' + width + '-' + scenario + '-' + label + '.png';
    await page.screenshot({ path: path.join(out, file), fullPage: true, animations: 'disabled' });
    record.shots.push(file);
    const overflow = await main.evaluate(root => {
      const bad = [...root.querySelectorAll('button, [role=tab], input, textarea, a, [role=row]')]
        .filter(el => el.offsetWidth && (el.getBoundingClientRect().right > innerWidth + 1
          || el.getBoundingClientRect().left < -1 || (el.tagName === 'BUTTON' && el.scrollWidth > el.clientWidth + 1)));
      return { extra: document.documentElement.scrollWidth - innerWidth, controls: bad.map(el => el.tagName) };
    });
    assert.ok(overflow.extra <= 1 && !overflow.controls.length, label + ' overflow ' + JSON.stringify(overflow));
    await absent(main, /\b(?:NaN|undefined|Invalid Date|Infinity)\b|01\.01\.70,/);
  }

  try {
    await page.goto(origin + '/app/earnings');
    await expect(holdsTab).toBeVisible();
    await expect(requestsTab).toBeVisible();
    await absent(switcher, /\$|USDT/);
    await expect.poll(() => calls.includes(api) && calls.includes(operations)).toBe(true);
    await absent(panel, cheer);
    if (scenario === 'lastCredit') {
      await contains(panel, 'TikTok');
      settle = true;
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await contains(panel, 'Пока нет средств в холде');
      await contains(main.locator('a[href="/app/earnings/CREDIT01"]'), usd('58'));
      await contains(main, usd('178'));
      await shot('settled');
      return;
    }
    if (!row) {
      await contains(main, scenario === 'below' ? usd('9,75') : usd('0'));
      await expect(withdraw.and(main.locator('button:enabled'))).toHaveCount(0);
      if (scenario === 'below') await contains(main, /До минимума осталось\s*0,25\s*\$/i);
      await holdsTab.click();
      await expect(preview).toHaveCount(0);
      await absent(main, /TikTok|Reels|Instagram/i);
      await shot('holds');
      await requestsTab.click();
      await expect(main.locator('a[href^="/app/earnings/"]')).toHaveCount(0);
      await absent(main, /Срок истёк|В очереди|33,00 USDT/);
      await shot('requests');
      await tab(/^Выплачено/).click();
      await contains(panel, 'Пока нет подтверждённых выплат');
      await absent(panel, cheer);
      return;
    }

    await expect(withdraw).toBeEnabled();
    if (scenario === 'unverified') {
      await tab(/^Выплачено/).click();
      await contains(panel, 'Нет разбивки');
      await absent(panel, cheer);
      await absent(panel, /24,00\s*USDT/);
      await shot('unverified');
      return;
    }
    if (['mismatch','multiple','sent'].includes(scenario)) {
      await contains(preview, usd(String(wallet.reservedKopecks / 100)));
      await absent(preview, /Отправим до|Срок истёк|В очереди/);
      if (scenario === 'sent') await contains(preview, /Отправлено.*Проверьте поступление/s);
      else await contains(preview, 'Посмотреть заявки на вывод');
      await preview.click();
      await expect(requestsTab).toHaveAttribute('aria-pressed','true');
      if (scenario !== 'mismatch') await contains(panel, 'Проверить перевод');
      if (scenario === 'multiple') await contains(panel, 'В очереди');
      await shot('requests');
      return;
    }
    await contains(main, usd('40'));
    if (scenario === 'large') {
      // FitRubles может сокращать миллионы на узком экране. Полная сумма должна остаться в title.
      await expect.poll(() => main.evaluate(root => {
        const text = root.innerText + ' ' + [...root.querySelectorAll('[title]')].map(el => el.title).join(' ');
        return text.replace(/\s+/g, '');
      })).toContain('123456789,01$');
      await contains(main, /Город у моря|Большой оффер/);
      await shot('holds');
      await requestsTab.click();
      await contains(main, net);
      await shot('requests');
      return;
    }
    await contains(main, usd('120'));
    await contains(main, usd('58'));
    if (scenario === 'legacy') {
      await holdsTab.click();
      await absent(main, /TikTok|Reels|Instagram|В холде пока нет|Нет средств в холде/i);
      await shot('no-breakdown');
      return;
    }
    if (scenario === 'overdue') {
      await contains(preview, expired);
      await contains(preview, moscow(row.dueAt));
      await requestsTab.click();
      await contains(main, expired);
      await contains(main, moscow(row.dueAt));
      await shot('requests');
      return;
    }
    // В обычном кошельке работы видны сразу. Таблица операций не должна подменять проверку вкладки.
    await contains(main, /TikTok/i);
    await contains(main, /Reels|Instagram/i);
    await contains(main, usd('34'));
    await contains(main, usd('24'));
    await contains(main, moscow(wallet.holds[0].availableFrom));
    if (scenario === 'partial') {
      await contains(main, 'Причина не указана');
      const reduced = main.locator('[data-wallet] summary').nth(1);
      await reduced.click();
      await contains(main, /Начислено 26,03\s*\$ · уже зачислено 2,03\s*\$ · в холде 24\s*\$/);
      await reduced.click();
      await absent(main, moscow(iso(msk(3, 10, 30))));
      await shot('holds');
      await requestsTab.click();
      await contains(main, 'В очереди');
      await absent(main, net);
      await absent(main, moscow(iso(Date.parse(row.createdAt) + 72 * hour)));
      await absent(main, expired);
      await shot('requests');
      return;
    }
    await contains(main, moscow(wallet.holds[1].availableFrom));
    await contains(main, 'Выплата снижена на 20%');
    await contains(main, 'Логотип показан меньше времени');
    if(width>=1100) {
      const ring=main.locator('[data-wallet] [aria-live="polite"]');
      await contains(ring, usd('120'));
      await button(/^Сектор В холде/).click();
      await contains(ring, usd('58'));
      await button(/^Сектор В заявках/).click();
      await contains(ring, usd('40'));
      await button(/^Сектор Баланс/).click();
      await contains(ring, usd('120'));
    }
    await contains(main, /5\s*сут|120\s*час/i);
    await contains(panel, usd('58'));
    await absent(panel, /Получено после комиссий|24,00\s*USDT/);
    await contains(preview, usd('40'));
    await contains(preview, moscow(row.dueAt));
    const help = panel.getByRole('button', {name:/Холд 5 суток/});
    await help.click();
    await contains(panel, 'с одобрения ролика');
    await help.click();
    await absent(panel, 'с одобрения ролика');
    await shot('holds');
    const video = main.locator('[data-wallet] summary').first();
    await video.click();
    await contains(main, moscow(wallet.holds[0].approvedAt));
    await video.click();

    await preview.click();
    await expect(requestsTab).toHaveAttribute('aria-pressed','true');
    await expect(requestsTab).toBeFocused();
    await contains(panel, 'В очереди');
    await contains(panel, usd('40'));
    await contains(panel, /Из них за приглашения\s*12,50\s*\$/);
    await contains(panel, /За приглашения за всё время · 18,50\s*\$/);
    await absent(panel, cheer);
    await panel.getByRole('button', { name: /Срок 72 часа/ }).click();
    await contains(panel, 'включая выходные');
    await panel.getByRole('button', { name: /Срок 72 часа/ }).click();
    await contains(main, moscow(row.dueAt));
    await absent(main, /TikTok|Reels|Instagram/i);
    await contains(main, net);
    await contains(main, /BEP-?20/);
    await expect(link).toBeVisible();
    await shot('requests');
    const paidTab = tab(/^Выплачено/i);
    await paidTab.click();
    await absent(main.locator('[data-wallet]'), 'В очереди');
    await contains(panel, 'Получено после комиссий');
    await contains(panel, cheer);
    await contains(panel, /Из них за приглашения\s*6\s*\$/);
    await contains(main, usd('30'));
    await contains(main, /24(?:,00)?\s*USDT/);
    await expect(main.getByRole('link',{name:/Чек и комиссии/})).toHaveAttribute('href','/app/earnings/PAID0030');
    await shot('paid');
    await holdsTab.click();
    await absent(panel, cheer);
    await contains(main, /TikTok/i);

    // Адрес оставляем пустым, отправку не нажимаем. Любой запрос кроме GET блокируется выше.
    await withdraw.click();
    const form = main.locator('form:has(#payout-amount)');
    await expect(form).toBeVisible();
    await contains(form, 'вознаграждения за приглашения уже входят в общий баланс');
    await form.locator('input[value="BEP20"]').check();
    await form.locator('#payout-amount').fill('40');
    await contains(form, /−\s*4\s*\$/);
    await contains(form, /−\s*3,00\s*USDT/);
    await contains(form, net);
    await contains(form, /72\s*час/);
    await expect(form.locator('#payout-address')).toHaveValue('');
    await expect(form.getByRole('button', { name: 'Отправить заявку' })).toBeDisabled();
    await shot('quote', false);
    await form.getByRole('button', { name: 'Отмена' }).click();
    await expect(form).toHaveCount(0);
    await expect(withdraw).toBeEnabled();
    await contains(main, usd('120'));

    await requestsTab.click();
    await link.click();
    await page.waitForURL(origin + detailPath);
    await contains(main, 'Сумма заявки');
    assert.ok(calls.includes(detailApi));
    await contains(main, usd('40'));
    await contains(main, usd('4'));
    await contains(main, /(?:^|[^\d])3,00\s*USDT/);
    await contains(main, net);
    await contains(main, /BEP-?20/);
    await contains(main, moscow(row.createdAt));
    await contains(main, moscow(row.dueAt));
    await absent(main, expired);
    await shot('detail');
  } catch (error) {
    errors.push(error.message.slice(0, 900));
    await shot('failed').catch(() => {});
  } finally {
    await ctx.close();
    console.log(width, scenario, errors.length ? 'FAIL' : 'OK', errors);
  }
}

await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome', headless: true,
  args: ['--disable-background-networking', '--disable-component-update', '--disable-sync', '--host-resolver-rules=MAP * ~NOTFOUND'],
});
try {
  for (const scenario of ['full', 'empty', 'below', 'overdue', 'partial', 'legacy', 'large', 'sent', 'multiple', 'mismatch', 'unverified', 'lastCredit']) {
    await Promise.all([390, 320, 1380].map(width => run(browser, width, scenario)));
  }
} finally {
  await browser.close();
  await fs.writeFile(path.join(out, 'results.json'), JSON.stringify({
    synthetic: true, now: iso(now), build, entry: html.match(/\/assets\/index-[^"]+\.js/)?.[0], results,
  }, null, 2));
}
if (results.some(record => record.errors.length)) process.exitCode = 1;
