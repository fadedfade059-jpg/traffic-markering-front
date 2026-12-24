// Из корня фронта: node docs/qa/partner-looks.browser.mjs [папка готовой сборки]
// @playwright/test доступен локально или через NODE_PATH. Для проверки с фирменными
// шрифтами можно задать FONTSOURCE_DIR — путь к локальной папке @fontsource.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const { chromium, expect } = createRequire(import.meta.url)('@playwright/test');
const build = process.argv[2] || 'dist';
const out = 'node_modules/.cache/partner-looks-verification';
const origin = 'http://localhost:8090';
const route = '/app/referral';
const api = '/api/partner';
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

// PartnerDTO и PartnerLevels. Доли уже проведённых операций могут отличаться от текущих.
const dates = n => new Date(Date.UTC(2026, 0, 1 + n, 9)).toISOString();
const tiers = {
  CREATOR: [[0, 500], [10, 750], [30, 1000], [100, 1500]],
  CUSTOMER: [[0, 500], [3, 750], [10, 1000]],
};
const cases = {
  near:    { creators: 8, customers: 3, rates: [500, 750], next: /Ещё 2 активных креатора/i },
  legacy:  { creators: 29, customers: 1, rates: [750, 1000], next: /Ещё 1 активный креатор/i },
  empty:   { creators: 0, customers: 0, rates: [500, 500], next: /Ещё 3 активных рекламодателя/i },
  lastStep:{ creators: 30, customers: 10, rates: [1000, 1000], next: /Ещё 70 активных креаторов/i },
  maximum: { creators: 100, customers: 10, rates: [1500, 1000], next: /Все уровни открыты/i },
  large:   { creators: 30, customers: 9, rates: [1000, 750], next: /Ещё 1 активный рекламодатель/i },
};
const rateText = rate => (rate / 100).toLocaleString('ru-RU') + '%';
function fixture(scenario, ownerRole) {
  const { creators, customers, rates } = cases[scenario];
  const active = scenario !== 'empty';
  const referrals = [], rewards = [];
  const groups = Object.entries(tiers).map(([role, levels], i) => {
    const creator = role === 'CREATOR';
    const activeCount = creator ? creators : customers;
    const invitedCount = activeCount + Number(active && scenario !== 'maximum');
    const legacy = !creator && scenario === 'legacy';
    let earnedKopecks = 0, paidCount = 0;
    for (let k = 0; k < invitedCount; k++) {
      const referralId = String(1000 + referrals.length);
      const name = (creator ? 'Автор ' : 'Бренд ') + (k + 1);
      const activeAt = k < activeCount ? dates(2 + k) : null;
      const paid = activeAt && (!creator || k === activeCount - 1);
      const rateBps = creator ? rates[0] : legacy ? 1000 : k >= 3 ? 750 : 500;
      const commissionKopecks = scenario === 'large' && creator ? 123456789010 : 1000;
      const rewardKopecks = paid ? Math.floor(commissionKopecks * rateBps / 10000) : 0;
      if (paid) {
        paidCount++;
        earnedKopecks += rewardKopecks;
        rewards.unshift({ referralId, role, publicId: 'DEMO' + referralId, sourcePublicId: 'BASE' + referralId,
          referralName: name, createdAt: dates(creator ? k + 8 : k + 2), rateBps, commissionKopecks, rewardKopecks,
          sourceType: creator ? 'PAYOUT' : 'TOP_UP', sourceTypeDescription: creator ? 'Выплата USDT' : 'Пополнение' });
      }
      referrals.unshift({ referralId, role, name, joinedAt: dates(k + 1), activeAt,
        earnedKopecks: rewardKopecks, rewardsCount: Number(Boolean(paid)) });
    }
    return { role, legacy, invitedCount, activeCount, paidCount, rateBps: rates[i], earnedKopecks,
      levels: levels.map(([threshold, rateBps]) => ({threshold, rateBps})) };
  });
  referrals.sort((a,b) => b.joinedAt.localeCompare(a.joinedAt));
  rewards.sort((a,b) => b.createdAt.localeCompare(a.createdAt));
  return { ownerName: scenario === 'large' ? 'ДемонстрационныйПсевдонимБезПробелов' : 'Демо', ownerRole,
    active, code: !active ? null : scenario === 'legacy' ? 'OLDDEMO1' : scenario === 'large' ? 'LONGDEMO12345678' : 'DEMO0001',
    joinedAt: active ? dates(0) : null, commissionPercent: 10, partnerSharePercent: rates[1] / 100,
    paidCount: rewards.length, activeCount: creators + customers, invitedCount: referrals.length,
    earnedKopecks: groups[0].earnedKopecks + groups[1].earnedKopecks, groups, referrals, rewards };
}

const contains = (element, text) => expect(element).toContainText(text, { useInnerText: true });
function layout(root) {
  const issues = new Set();
  if (document.documentElement.scrollWidth > innerWidth + 1) issues.add('страница шире окна');
  // Сопоставляем строки, а не весь блок текста, с видимой частью билета без полей SVG.
  const art = root.querySelector('section > svg[aria-hidden="true"] > g');
  if (art) {
    const ticket = art.getBoundingClientRect();
    const walk = document.createTreeWalker(art.closest('section'), NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (!node.textContent.trim() || node.parentElement.closest('svg')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const line of range.getClientRects()) {
        if (line.right > ticket.left && line.left < ticket.right && line.bottom > ticket.top && line.top < ticket.bottom) {
          issues.add('текст на билете: ' + node.textContent.trim());
        }
      }
    }
  }
  for (const el of root.querySelectorAll('button, a, input, textarea, h1, h2, p, b, strong, li, li small, dialog, [role=group]')) {
    if (!el.offsetWidth || !el.offsetHeight || getComputedStyle(el).visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    const label = el.tagName + ' ' + (el.innerText || el.ariaLabel || '').replace(/\s+/g,' ').slice(0, 52);
    // В мобильной истории предусмотрена горизонтальная прокрутка внутри заголовка.
    const tabs = el.closest('[aria-label="Вид истории"]');
    if (!tabs && (rect.left < -1 || rect.right > innerWidth + 1)) issues.add('за краем окна: ' + label);
    // Уровни соединены полосой до центра соседнего li. Текст шагов проверяем отдельно.
    if (!tabs && el.clientWidth && el.scrollWidth > el.clientWidth + 2 && !el.matches('input,textarea,li')) {
      issues.add('не помещается: ' + label);
    }
    if (el.matches('b,strong') && el.innerText.includes('$')) {
      const box = el.closest('button,section,dialog')?.getBoundingClientRect();
      if (box && (rect.right > box.right + 1 || rect.left < box.left - 1)) issues.add('сумма за краем: ' + label);
      for (const node of el.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        const cents = /\d,\d{2}/.exec(node.textContent);
        if (!cents) continue;
        const range = document.createRange();
        range.setStart(node,cents.index);
        range.setEnd(node,cents.index + cents[0].length);
        if (new Set(Array.from(range.getClientRects(), part => Math.round(part.top))).size > 1) {
          issues.add('разрыв дробной части: ' + label);
        }
      }
    }
  }
  return [...issues];
}

async function run(browser, width, role, scenario, theme) {
  const record = { width, role, scenario, theme, calls: [], shots: [], errors: [] };
  results.push(record);
  const { calls, errors } = record;
  const partner = fixture(scenario, role);
  const creator = role === 'CREATOR';
  const finance = creator ? '/app/earnings' : '/app/wallet';
  const me = { id: 42, role, name: partner.ownerName, tabs: [
    { key: 'OVERVIEW', path: '/app', icon: 'chart', label: 'Обзор', exact: true },
    { key: creator ? 'EARNINGS' : 'WALLET', path: finance, icon: 'wallet', label: 'Финансы' },
    { key: 'REFERRAL', path: route, icon: 'users', label: 'Партнёрам' },
  ] };
  const token = 'fake.' + Buffer.from(JSON.stringify({ role, sub: 'Демо', exp: 4102444800 })).toString('base64url') + '.fake';
  const ctx = await browser.newContext({
    viewport: { width, height: width === 320 ? 740 : width === 390 ? 844 : 960 },
    locale: 'ru-RU', timezoneId: 'Europe/Moscow', offline: true, serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: theme,
  });
  await ctx.addInitScript(({token, theme}) => {
    localStorage.setItem('jwt_authentication', token);
    localStorage.setItem('theme', theme);
    // Обе ветки копирования используют только память этой страницы.
    window.__copies = [];
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async value => window.__copies.push(value),
      write: async items => {
        for (const item of items) window.__copies.push(await (await item.getType('text/plain')).text());
      },
    } });
    document.execCommand = () => { throw Error('Нативное копирование отключено'); };
  }, {token, theme});
  await ctx.route('**/*', async handler => {
    const request = handler.request();
    const url = new URL(request.url());
    const p = url.pathname;
    const block = () => { errors.push('Неожиданный запрос ' + request.method() + ' ' + p); return handler.abort(); };
    if (url.origin !== origin || url.search) return block();
    if (request.method() === 'POST' && p === api && !partner.active && !request.postData()) {
      calls.push('POST ' + p);
      Object.assign(partner, { active: true, code: 'NEWDEMO1', joinedAt: dates(0) });
      return handler.fulfill({ json: partner });
    }
    if (request.method() !== 'GET') return block();
    if (request.isNavigationRequest() && p === route) return handler.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (assets.has(p)) return handler.fulfill({ contentType: mime[path.extname(p)] || 'application/octet-stream', body: assets.get(p) });
    if (p.startsWith('/favicon') || p === '/apple-touch-icon.png') return handler.fulfill({ status: 204 });
    calls.push('GET ' + p);
    if (p === '/api/auth/me') return handler.fulfill({ json: me });
    if (p === api) return handler.fulfill({ json: partner });
    return block();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(4000);
  page.on('pageerror', err => errors.push(err.message.slice(0, 180)));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 180)); });
  const main = page.locator('main');
  const button = name => main.getByRole('button', { name });
  const history = main.getByRole('group', {name:'Вид истории'});
  const dialog = page.getByRole('dialog');
  const copies = () => page.evaluate(() => window.__copies);

  const shot = async (label, viewport = false) => {
    await page.evaluate(async top => {
      if (top && !document.querySelector('dialog[open]')) window.scrollTo(0, 0);
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, !viewport);
    const file = [role,width,scenario,theme,label].join('-') + '.png';
    await page.screenshot({path: path.join(out,file), fullPage: !viewport && !await dialog.count(), animations: 'disabled'});
    record.shots.push(file);
    const issues = await main.evaluate(layout);
    if (issues.length) errors.push(label + ' ' + issues.join(' / '));
    await expect(main).not.toContainText(/\b(?:NaN|undefined|Invalid Date|Infinity)\b|01\.01\.70,/, {useInnerText:true});
  };

  try {
    await page.goto(origin + route);
    await expect(main.getByRole('heading', {name:'Мои уровни'})).toBeVisible();
    await expect(history).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    assert.ok(calls.includes('GET ' + api));
    await contains(main, cases[scenario].next);
    await contains(main, creator ? 'Баланс креатора' : 'Кошелёк заказчика');
    const paths = main.locator('section').filter({has: page.locator('[aria-current="step"]')});
    await expect(paths).toHaveCount(2);
    for (const [i, group] of partner.groups.entries()) {
      await contains(paths.nth(i), i ? 'Рекламодатели' : 'Креаторы');
      await contains(paths.nth(i).locator('[aria-current="step"]'), rateText(group.rateBps));
      if (group.legacy) await contains(paths.nth(i), 'Ставка сохранена');
    }
    if (scenario === 'maximum') await expect(main.getByText('Высший уровень',{exact:true})).toHaveCount(2);
    if (scenario === 'empty') await contains(main, 'Здесь появятся люди');
    const money = (partner.earnedKopecks / 100).toLocaleString('ru-RU', {
      minimumFractionDigits: partner.earnedKopecks % 100 ? 2 : 0, maximumFractionDigits: 2,
    }).replace(/\s/g,'') + '$';
    const sum = button(/Зачислено за всё время/);
    await expect.poll(() => sum.evaluate(node => (node.innerText + ' ' +
      [...node.querySelectorAll('[title]')].map(el => el.title).join(' ')).replace(/\s/g,''))).toContain(money);
    await shot('overview');
    const card = main.locator('section').first();
    const cardFile = [role,width,scenario,theme,'promotion'].join('-') + '.png';
    await card.screenshot({path: path.join(out,cardFile), animations: 'disabled'});
    record.shots.push(cardFile);
    if (width <= 390) {
      // На длинном снимке нижнее меню перекрывает часть шкалы. Проверяем и после прокрутки.
      await paths.first().evaluate(section => window.scrollBy(0, section.getBoundingClientRect().top - 80));
      await shot('levels',true);
    }

    assert.deepEqual(await copies(), []);
    if (scenario === 'empty') {
      await expect(button(/^Копировать ссылку$/)).toHaveCount(0);
      await button(/^Создать и скопировать$/).click();
      await expect(button(/^Создать и скопировать$/)).toHaveCount(0);
      await contains(main, 'NEWDEMO1');
    } else {
      await contains(main, partner.code);
      await button(/^Копировать ссылку$/).click();
    }
    const link = origin + '/register?ref=' + partner.code;
    await expect.poll(copies).toEqual([link]);
    await expect(button(/^Скопировано$/)).toBeVisible();
    if (scenario === 'empty') {
      await shot('created');
      await button('Копировать ссылку ' + link).click();
      await expect.poll(copies).toEqual([link,link]);
    }
    if (scenario === 'legacy') {
      await button(/^Посмотреть приглашение$/).click();
      await expect(dialog.locator('textarea')).toHaveValue(new RegExp(partner.code));
      await shot('invitation');
      await page.keyboard.press('Escape');
    }
    assert.equal(calls.filter(s => s === 'POST ' + api).length, Number(scenario === 'empty'));

    if (scenario === 'near' || scenario === 'large') {
      const i = creator ? 0 : 1;
      await paths.nth(i).getByRole('button',{name:'Расчёт'}).click();
      await expect(dialog).toBeVisible();
      const groups = dialog.getByRole('group',{name:'Группа приглашённых'});
      const selected = dialog.getByRole('group',{name:'Доля комиссии'});
      const amount = dialog.locator('input[inputmode=decimal]');
      await expect(groups.locator('[aria-pressed=true]')).toHaveText(creator ? 'Креаторы' : 'Рекламодатели');
      await expect(selected.locator('[aria-pressed=true]')).toHaveText(rateText(partner.groups[i].rateBps));
      await selected.getByRole('button',{name:'7,5%',exact:true}).click();
      await amount.fill('10,05');
      await contains(dialog, /1,01\s*\$/);
      await contains(dialog, /0,07\s*\$/);
      await shot('calculator');
      await amount.fill('');
      await expect(amount).toHaveAttribute('aria-invalid','true');
      await groups.getByRole('button',{name:creator ? 'Рекламодатели' : 'Креаторы'}).click();
      await expect(selected.locator('[aria-pressed=true]')).toHaveText(rateText(partner.groups[1-i].rateBps));
      if (scenario === 'large') {
        await amount.fill('9999999999,99');
        await contains(dialog, /1\s*000\s*000\s*000\s*\$/);
        await contains(dialog, /100\s*000\s*000\s*\$/);
        await shot('large-quote');
      }
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
    }
    await history.getByRole('button',{name:'Начисления'}).click();
    if (scenario === 'empty') await contains(main, 'Начислений пока нет');
    if (scenario === 'near') {
      await button(/Бренд 3.*Пополнение/).click();
      await contains(dialog, /Ставка на дату операции\s*5%/);
      await contains(dialog, /0,50\s*\$/);
      await shot('historical');
      await page.keyboard.press('Escape');
    }
    await sum.click();
    await expect(history.getByRole('button',{name:'Финансы'})).toHaveAttribute('aria-pressed','true');
    await expect(main.getByRole('link',{name:/Перейти в финансы/})).toHaveAttribute('href',finance);
    if (scenario === 'large' || scenario === 'maximum') await shot('ledger');
  } catch (error) {
    errors.push(error.message.slice(0, 800));
    await shot('failed').catch(() => {});
  } finally {
    await ctx.close();
    console.log(width, role, scenario, theme, errors.length ? 'FAIL' : 'OK', errors);
  }
}

await fs.mkdir(out,{recursive:true});
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome', headless:true,
  args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND'],
});
try {
  for (const [scenario,role,theme,widths] of [
    ['near','CREATOR','light',[390,1380]], ['near','CUSTOMER','dark',[320,1380]],
    ['legacy','CUSTOMER','light',[390,1380]], ['maximum','CREATOR','dark',[320,390,1380]],
    ['lastStep','CREATOR','light',[320,768,1200,1380]],
    ['empty','CREATOR','light',[320,1380]], ['empty','CUSTOMER','dark',[390]],
    ['large','CUSTOMER','light',[320,390,1380]],
  ]) await Promise.all(widths.map(width => run(browser,width,role,scenario,theme)));
} finally {
  await browser.close();
  await fs.writeFile(path.join(out,'results.json'),JSON.stringify({
    synthetic:true, offline:true, fonts:faces?'local':'fallback', build,
    entry:html.match(/\/assets\/index-[^"]+\.js/)?.[0], results,
  },null,2));
}
if (results.some(record => record.errors.length)) process.exitCode = 1;
