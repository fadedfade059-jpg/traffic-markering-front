// После сборки, с установленными Playwright и Chromium
// node docs/qa/referral.browser.mjs [папка сборки]
// Для проверки другого формата ссылки можно задать REFERRAL_TEST_CODE.
// Все ответы вымышленные. Запросы перехватываются до открытия первой страницы.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = (() => {
  try { return require('playwright'); } catch { return require('@playwright/test'); }
})();
const build = process.argv[2] || 'dist';
const origin = 'https://offer.test';
const code = process.env.REFERRAL_TEST_CODE || 'DEMO1234';
assert.match(code, /^[A-Z0-9]{4,16}$/);
const inviteUrl = origin + '/register?ref=' + code;
const html = (await fs.readFile(path.join(build, 'index.html'), 'utf8'))
  .replace(/<link[^>]*https?:\/\/[^>]*>/gs, '');
const files = new Map();
for (const name of await fs.readdir(path.join(build, 'assets'))) {
  if (/\.(css|js)$/.test(name)) {
    files.set('/assets/' + name, {
      body: await fs.readFile(path.join(build, 'assets', name)),
      contentType: name.endsWith('.css') ? 'text/css' : 'text/javascript',
    });
  }
}

const roles = ['CREATOR', 'CUSTOMER'];
const me = { id: 42, name: 'Партнёр Демо', role: 'CREATOR', tabs: [
  { key: 'OVERVIEW', path: '/app', icon: 'chart', label: 'Обзор', exact: true },
  { key: 'EARNINGS', path: '/app/earnings', icon: 'wallet', label: 'Финансы' },
  { key: 'REFERRAL', path: '/app/referral', icon: 'users', label: 'Партнёрам' },
] };
function partner(registered) {
  const joinedAt = '2025-01-05T12:00:00Z';
  const groups = roles.map((role, i) => ({
    role, activeCount: 0, invitedCount: registered ? 1 : 0, paidCount: 0, rateBps: 500,
    earnedKopecks: 0, legacy: false, levels: [{ threshold: 0, rateBps: 500 }, { threshold: i ? 3 : 10, rateBps: 750 }],
  }));
  const referrals = registered ? roles.map((role, i) => ({
    role, joinedAt, activeAt: null, name: i ? 'Бренд Демо' : 'Автор Демо',
    referralId: String(i + 1), earnedKopecks: 0, rewardsCount: 0,
  })) : [];
  return {
    ownerName: me.name, ownerRole: me.role, active: true, code, joinedAt, commissionPercent: 10,
    partnerSharePercent: 5, paidCount: 0, activeCount: 0, invitedCount: referrals.length,
    earnedKopecks: 0, groups, rewards: [], referrals,
  };
}

async function check(browser, width, role) {
  const mobile = width === 390;
  const context = await browser.newContext({
    offline: true, serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'ru-RU',
    isMobile: mobile, hasTouch: mobile, viewport: { width, height: mobile ? 844 : 960 },
  });
  const errors = [], starts = [], registrations = [];
  let visits = 0, documents = 0, partnerLoads = 0, registered = false;
  if (!role) {
    const token = 'mock.' + Buffer.from(JSON.stringify({ role: me.role, sub: 'demo', exp: 4102444800 })).toString('base64url') + '.mock';
    await context.addInitScript(value => localStorage.setItem('jwt_authentication', value), token);
  }
  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  };
  await context.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const json = (body, status = 200) => route.fulfill({ json: body, status, headers });
    if (url.origin === origin && req.isNavigationRequest()) {
      documents++;
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    }
    if (url.origin === origin && files.has(p)) return route.fulfill(files.get(p));
    if (!p.startsWith('/api/')) return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (req.method() === 'GET') {
      if (p === '/api/public/partners/' + code) return json({ code, name: me.name });
      if (p === '/api/auth/me' && !role) return json(me);
      if (p === '/api/partner' && !role) {
        partnerLoads++;
        return json(partner(registered));
      }
    }
    if (req.method() === 'POST') {
      if (p.endsWith('/visit')) {
        visits++;
        return route.fulfill({ status: 204, headers });
      }
      if (p === '/api/auth/telegram/start') {
        starts.push(req.postDataJSON());
        return json({ secret: 'mock-' + starts.length, url: '#offline', expiresAt: new Date(Date.now() + 600000).toISOString() });
      }
      if (p === '/api/auth/register') {
        registrations.push(req.postDataJSON());
        return json({}, 201);
      }
    }
    errors.push(req.method() + ' ' + p);
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', err => errors.push(err.message));
  const click = locator => mobile ? locator.tap() : locator.click();
  const button = name => page.getByRole('button', { name, exact: true });
  const link = name => page.getByRole('link', { name, exact: true });
  const invitation = page.getByText('Регистрация по приглашению ' + me.name + '.', { exact: true });
  const chooseRole = async () => {
    await click(page.getByRole('button', { name: role === 'CREATOR' ? /Я креатор/ : /Я рекламодатель/ }));
    await link('Зарегистрироваться через Telegram').waitFor();
    await invitation.waitFor();
    assert.equal(starts.at(-1).role, role);
  };
  try {
    if (role) {
      await page.goto(inviteUrl);
      await invitation.waitFor();
      assert.equal(await button('Разрешить аналитику').count(), 0);
      await chooseRole();
      assert.equal(new URL(page.url()).searchParams.get('ref'), code);
      await page.reload();
      await invitation.waitFor();
      await link('Зарегистрироваться через Telegram').waitFor();
      assert.equal(starts.at(-1).role, role);
      await click(link('Войти'));
      await link('Войти через Telegram').waitFor();
      assert.equal(new URL(page.url()).searchParams.get('ref'), code);
      assert.equal(starts.at(-1).role, undefined);
      await click(link('Создать аккаунт'));
      await invitation.waitFor();
      await chooseRole();
      // Прямое открытие формы без параметров в том же браузере.
      await page.goto(origin + '/register');
      await invitation.waitFor();
      await chooseRole();
      await page.locator('[name=name]').fill('Тест');
      await click(button('Дальше'));
      await page.locator('[name=email]').fill('demo@example.invalid');
      await click(button('Получить код'));
      await page.getByLabel('Цифра 1 из 6').waitFor();
      assert.ok(starts.length >= 5);
      assert.equal(registrations.length, 1);
      assert.equal(registrations[0].role, role);
      for (const body of [...starts, ...registrations]) {
        assert.equal(body.referralCode, code);
        assert.equal(body.trafficEventId, undefined);
      }
      assert.equal(visits, 0, 'Партнёрская ссылка без src не создаёт рекламный переход');
    } else {
      await page.goto(origin + '/app/referral');
      const main = page.locator('main');
      const stat = name => main.getByRole('button', { name });
      await stat('Копировать ссылку ' + inviteUrl).waitFor();
      await stat(/Приглашены\s*0/).waitFor();
      const initialLoads = partnerLoads;
      registered = true;
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await stat(/Приглашены\s*2/).waitFor();
      assert.ok(partnerLoads > initialLoads, 'При возврате на вкладку статистика не запрошена');
      assert.equal(documents, 1, 'Обновление не должно перезагружать страницу');
      await stat(/Активные\s*0/).waitFor();
      await click(stat(/Приглашены\s*2/));
      await main.getByText('Ожидают первого действия · 2').waitFor();
      const filters = main.getByRole('group', { name: 'Статус' });
      await click(filters.getByRole('button', { name: 'Активные' }));
      await main.getByText('Нет участников с выбранным статусом.').waitFor();
      await click(filters.getByRole('button', { name: 'Ожидают' }));
      await stat(/Автор Демо.*Ждём ролик/).waitFor();
      await stat(/Бренд Демо.*Ждём взнос/).waitFor();
    }
    assert.deepEqual(errors, []);
    console.log('OK', width, role || 'focus 0 → 2');
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch();
try {
  for (const width of [390, 1380]) {
    for (const role of [...roles, null]) await check(browser, width, role);
  }
} finally {
  await browser.close();
}
