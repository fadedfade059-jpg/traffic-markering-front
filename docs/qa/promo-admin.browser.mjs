// Из корня фронта: node docs/qa/promo-admin.browser.mjs [каталог сборки]. Все ответы локальные.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium, expect } = createRequire(import.meta.url)('@playwright/test');
const origin = 'http://localhost:8090';
const build = process.argv[2] || 'dist';
const out = 'node_modules/.cache/promo-admin-results';
await fs.mkdir(out, { recursive: true });
const html = (await fs.readFile(path.join(build, 'index.html'), 'utf8'))
  .replace(/<link[^>]*https?:\/\/[^>]*>/gs, '')
  .replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; connect-src \'self\'; form-action \'none\'">');
assert.doesNotMatch(html, /https?:\/\//);
const assets = new Map(await Promise.all((await fs.readdir(path.join(build, 'assets'))).map(async name =>
  ['/assets/' + name, await fs.readFile(path.join(build, 'assets', name))])));
const root = '/api/admin/promos';
const sourceCode = 'source_test_1234';
const createdAt = '2026-03-30T21:15:30Z';
const metrics = {
  activated: 14, fromLink: 6, attributed: 5, invited: 4, submitted: 9, approved: 8, eligible: 7,
  requested: 5, completed: 3, repeatUsers: 2, discountedUsers: 3, usedKopecks: 735, reservedKopecks: 250,
  returnedKopecks: 120, volumeKopecks: 34500, feeKopecks: 2715, referralKopecks: 140,
  firstVolumeKopecks: 22400, waiting: 7, active: 3, exhausted: 1, expired: 1, remainingKopecks: 5715,
  expiredKopecks: 300, declined: 1, duplicates: 2, ineligible: 5,
};
const results = [];
async function run(browser, width, role) {
  const record = { width, role, calls: [], shots: [], errors: [] };
  const { calls, errors } = record;
  results.push(record);
  const ctx = await browser.newContext({
    viewport: { width, height: width < 500 ? 844 : 960 }, locale: 'ru-RU', timezoneId: 'America/New_York',
    offline: true, serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  const jwt = 'fake.' + Buffer.from(JSON.stringify({ role, sub: 'Демо', exp: 4102444800 })).toString('base64url') + '.fake';
  await ctx.addInitScript(token => {
    localStorage.setItem('jwt_authentication', token);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.savedLink = text; } } });
  }, jwt);
  let brokenList = true;
  let row;
  let reviews = [61, 62].map(id => ({
    id, userId: 100 + id, role: 'CREATOR', createdAt, matches: id - 60, expiresAt: '2026-04-04T21:15:30Z',
  }));
  const decisions = [];
  const code = 'TEST_ABC';
  const base = root + '/' + code;
  await ctx.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const method = req.method();
    const deny = () => { errors.push('blocked ' + method + ' ' + p); return route.abort(); };
    if (url.origin !== origin || !['GET', 'POST'].includes(method)) return deny();
    const reply = json => route.fulfill({ json });
    calls.push(method + ' ' + p + url.search);
    if (method === 'POST') {
      if (role !== 'SUPER_ADMIN') return deny();
      const body = req.postDataJSON();
      if (p === root && !row) {
        row = { ...body, paused: false, activations: 28, createdAt };
        return reply(row);
      }
      if (p === base + '/pause') { row.paused = body.paused; return reply(row); }
      const review = reviews.find(item => base + '/reviews/' + item.id === p);
      if (review) {
        decisions.push([review.id, body.approve]);
        reviews = reviews.filter(item => item !== review);
        return route.fulfill({ status: 204 });
      }
      return deny();
    }
    if (p === '/app/admin/dashboard') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (assets.has(p)) return route.fulfill({ contentType: p.endsWith('.css') ? 'text/css' : 'text/javascript', body: assets.get(p) });
    if (p.startsWith('/favicon') || p === '/apple-touch-icon.png') return route.fulfill({ status: 204 });
    if (p === '/api/auth/me') return reply({ id: 42, name: 'Пользователь', role, tabs: [
      { key: 'OVERVIEW', label: 'Обзор', icon: 'chart', path: '/app', exact: true },
      { key: 'DASHBOARD', label: 'Аналитика', icon: 'chart', path: '/app/admin/dashboard' },
      { key: 'OPERATIONS', label: 'Операции', icon: 'wallet', path: '/app/finance/operations' },
    ] });
    if (p === '/api/superadmin/dashboard/overview') return reply({ to: createdAt, from: null, current: {}, queue: {}, funds: {} });
    if (p === '/api/admin/analytics/digest') return reply({ connected: false });
    if (p === '/api/admin/analytics/videos') return reply({ to: createdAt, total: { submitted: 0 }, campaigns: [], platforms: [], points: [] });
    if (p === '/api/admin/traffic-links') return reply([{ code: sourceCode, enabled: true, createdAt, name: 'Канал · демо', totalVisits: 15, periodVisits: 9 }]);
    if (p === root && role === 'SUPER_ADMIN') return reply(brokenList ? {} : row ? [row] : []);
    if (p === base && role === 'SUPER_ADMIN') return reply({
      creators: metrics, customers: { ...metrics, feeKopecks: null }, reviews,
      operations: [{ publicId: 'DEMO001', role: 'CREATOR', status: 'CONFIRMED', createdAt,
        amountKopecks: 4000, discountKopecks: 200, commissionKopecks: 200, referralKopecks: 40 }],
    });
    return deny();
  });

  const page = await ctx.newPage();
  page.setDefaultTimeout(4800);
  page.on('pageerror', e => errors.push(e.message.slice(0, 280)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  const main = page.locator('main');
  const section = main.getByRole('region', { name: 'Промокоды' });
  const button = (where, name) => where.getByRole('button', { name, exact: true });
  const shot = async (label, area) => {
    const name = role + '-' + width + '-' + label + '.png';
    if (area) await area.screenshot({ path: path.join(out, name), animations: 'disabled' });
    else await page.screenshot({ path: path.join(out, name), animations: 'disabled' });
    record.shots.push(name);
    const extra = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth,
      ...[...document.querySelectorAll('dialog[open], main [aria-label="Промокоды"] button, main [aria-label="Промокоды"]')]
        .filter(el => el.offsetWidth).map(el => el.scrollWidth - el.clientWidth)));
    assert.ok(extra <= 1, label + ' overflow=' + extra);
  };
  try {
    await page.goto(origin + '/app/admin/dashboard');
    await button(main, 'Источники').click();
    await expect(main.getByText('Канал · демо', { exact: true })).toBeVisible();
    if (role !== 'SUPER_ADMIN') {
      await expect(section).toHaveCount(0);
      assert(!calls.some(s => s.includes(root)));
      return;
    }
    await expect(section.getByRole('alert')).toBeVisible();
    await expect(button(main, 'Создать ссылку')).toBeVisible();
    brokenList = false;
    await button(section, 'Повторить').click();
    await expect(section).toContainText('Промокодов пока нет');
    await button(section, 'Создать промокод').click();
    const dialog = page.getByRole('dialog', { name: 'Новый промокод' });
    await dialog.locator('input[name="promoCode"]').fill(code.toLowerCase());
    await dialog.getByRole('combobox').selectOption(sourceCode);
    await dialog.getByRole('checkbox', { name: 'Рекламодатели' }).check();
    await shot('drawer');
    if (width < 500) {
      // Моделируем уменьшение видимой области при вводе с экранной клавиатуры.
      await page.setViewportSize({ width, height: 330 });
      const max = dialog.getByLabel(/^Максимум активаций/);
      await max.fill('20');
      await expect(max).toBeInViewport({ ratio: 0.99 });
      await expect(max).toHaveValue('20');
      await max.fill('');
      await button(dialog, 'Создать промокод').scrollIntoViewIfNeeded();
      await expect(button(dialog, 'Создать промокод')).toBeInViewport({ ratio: 0.99 });
      await shot('short');
      await page.setViewportSize({ width, height: 844 });
    }
    const days = dialog.getByLabel(/^Срок, суток/);
    await days.fill('0');
    await button(dialog, 'Создать промокод').click();
    await expect(dialog.getByRole('alert')).toContainText('от 1 до 90');
    assert.equal(row, undefined);
    await days.fill('10');
    await button(dialog, 'Создать промокод').click();
    await expect(dialog).toHaveCount(0);
    assert.deepEqual(row, { code, customers: true, creators: true, days: 10, capKopecks: 500,
      customerCapKopecks: null, maxUsers: null, sourceCode, paused: false, createdAt, activations: 28 });
    await button(section, 'Копировать ссылку с промокодом ' + code).click();
    assert.equal(await page.evaluate(() => window.savedLink), origin + '/?src=' + sourceCode + '&promo=' + code);
    await button(section, 'На паузу · ' + code).click();
    await expect(section).toContainText('На паузе');
    await button(section, 'Возобновить · ' + code).click();
    await expect(section).toContainText('Активен');
    await expect(page.getByText('Пауза снята', { exact: true })).toHaveCount(0, { timeout: 6200 });
    await shot('list', section);
    await button(section, 'Аналитика промокода ' + code).click();
    await expect(section).toContainText('Проверка скидок · 2');
    await expect(section).toContainText('Креатор · аккаунт № 161');
    await expect(section).toContainText('Других участников с теми же реквизитами · 2');
    await expect(section).toContainText('скидка до 05.04.26, 00:15 МСК');
    assert(calls.includes('GET ' + base + '?days=30'));
    await expect(section).toContainText(/25,75\s*\$/);
    await expect(section).not.toContainText(/NaN|undefined|Infinity/);
    await button(section, 'Разрешить скидку').first().click();
    await shot('review', section.getByText('Проверка скидок · 2').locator('..'));
    await button(section, 'Отмена').click();
    assert.equal(decisions.length, 0);
    await button(section, 'Разрешить скидку').first().click();
    await button(section, 'Подтвердить').click();
    await expect(section).toContainText('Проверка скидок · 1');
    await button(section, 'Отключить скидку').click();
    await button(section, 'Подтвердить').click();
    await expect(section).toContainText('Проверка скидок · 0');
    assert.deepEqual(decisions, [[61, true], [62, false]]);
    await button(main, 'Год').click();
    await expect.poll(() => calls.includes('GET ' + base + '?days=365')).toBe(true);
    await expect(section).toContainText('Проверка скидок · 0');
    await button(main, 'Всё время').click();
    await expect.poll(() => calls.includes('GET ' + base + '?days=0')).toBe(true);
    await section.locator('summary').click();
    await expect(section.locator('a[href="/app/finance/operations/DEMO001"]')).toBeVisible();
    await expect(page.getByText('Скидка отключена', { exact: true })).toHaveCount(0, { timeout: 6200 });
    await shot('report', section);
  } catch (e) {
    errors.push(e.message.slice(0, 740));
    await shot('failed').catch(() => {});
  } finally {
    await ctx.close();
    console.log(width, role, errors.length ? 'FAIL' : 'OK', JSON.stringify(errors));
  }
}
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true,
  args: ['--disable-background-networking', '--disable-component-update', '--disable-sync', '--host-resolver-rules=MAP * ~NOTFOUND'] });
try {
  await run(browser, 390, 'ADMIN');
  await Promise.all([320, 390, 1380].map(width => run(browser, width, 'SUPER_ADMIN')));
} finally {
  await browser.close();
  await fs.writeFile(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
}
if (results.some(item => item.errors.length)) process.exitCode = 1;
