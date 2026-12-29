// Из корня фронтенда после pnpm build, с установленными playwright и Chromium
// node docs/qa/attribution.browser.mjs [папка сборки]
// Все запросы перехватываются в офлайн-контексте. Внешние сайты и сервер OFFER не нужны.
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
const source = 'offerTestClick01';
const paused = 'offerTestClick02';
const ref = 'DEMO1234';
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

async function check(browser, width, role, scenario) {
  const mobile = width === 390;
  const creator = role === 'CREATOR';
  const context = await browser.newContext({
    offline: true, serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'ru-RU',
    isMobile: mobile, hasTouch: mobile, viewport: { width, height: mobile ? 844 : 960 },
  });
  const visits = [], starts = [], polls = [], registrations = [], verifications = [], errors = [];
  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': 'X-Offer-Visit',
  };
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    const p = url.pathname;
    const json = (body, status = 200) => route.fulfill({ json: body, status, headers });
    if (url.origin === 'https://telegram.invalid') return route.fulfill({ body: 'Mock bot' });
    if (url.origin === origin && request.isNavigationRequest()) {
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    }
    if (url.origin === origin && files.has(p)) return route.fulfill(files.get(p));
    if (!p.startsWith('/api/')) return route.abort();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (p === '/api/public/campaigns') return json([]);
    if (p === '/api/public/partners/' + ref) return json({ code: ref, name: 'Партнёр' });
    if (request.method() === 'POST') {
      const body = request.postDataJSON();
      if (p.startsWith('/api/public/traffic-links/')) {
        visits.push({ path: p, id: body.eventId });
        const status = p.includes(paused) ? 'ignored' : 'accepted';
        return route.fulfill({ status: 204, headers: { ...headers, 'X-Offer-Visit': status } });
      }
      if (p === '/api/auth/telegram/start') {
        starts.push(body);
        const secret = 'attempt-' + starts.length;
        return json({
          secret, url: 'https://telegram.invalid/' + secret,
          expiresAt: new Date(Date.now() + 600000).toISOString(),
        });
      }
      if (p === '/api/auth/telegram/poll') {
        polls.push(body);
        return json({ status: 'PENDING' });
      }
      if (p === '/api/auth/register') {
        registrations.push(body);
        return json({}, 201);
      }
      if (p === '/api/auth/verify') {
        verifications.push(body);
        // Заканчиваем проверку на границе запроса. Тестовая сессия не создаётся.
        return json({ message: 'Тестовый код' }, 400);
      }
    }
    errors.push(request.method() + ' ' + p);
    return route.abort();
  });

  const page = await context.newPage();
  page.setDefaultTimeout(4500);
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button', { name, exact: true });
  const link = name => page.getByRole('link', { name, exact: true }).first();
  const click = locator => mobile ? locator.tap() : locator.click();
  const accept = () => click(button('Разрешить аналитику'));
  const go = async code => {
    const recorded = page.waitForResponse(resp => resp.request().method() === 'POST' &&
      resp.url().endsWith('/api/public/traffic-links/' + code + '/visit'));
    await page.goto(origin + '/?src=' + code + '&promo=ANYPOST5&ref=' + ref);
    await recorded;
  };
  try {
    await go(source);
    await button('Разрешить аналитику').waitFor();
    assert.equal(visits.length, 1);
    assert.equal(visits[0].path, '/api/public/traffic-links/' + source + '/visit');
    const eventId = visits[0].id;
    assert.match(eventId, /^[0-9a-f-]{36}$/i);
    if (scenario === 'paused') {
      await accept();
      await go(paused);
      await page.locator('header').waitFor();
      assert.equal(visits.length, 2);
      assert.notEqual(visits[1].id, eventId);
    }

    if (mobile) await click(button('Открыть меню'));
    if (scenario.startsWith('menu-')) {
      await click(link(creator ? 'Креаторам' : 'Рекламодателям'));
      await click(page.locator('main').getByRole('link', {
        name: creator ? 'Стать креатором' : 'Запустить кампанию', exact: true,
      }).first());
    } else {
      await click(link('Начать'));
      await click(page.getByRole('button', { name: creator ? /Я креатор/ : /Я рекламодатель/ }));
    }
    await page.locator('[name=name]').waitFor();
    await page.getByText(/подставим промокод ANYPOST5/).waitFor();
    assert.equal(visits.length, scenario === 'paused' ? 2 : 1);
    if (scenario !== 'paused') {
      assert.ok(await button('Разрешить аналитику').isVisible(), 'После перехода потерян выбор согласия');
      assert.ok(starts.every(body => !body.trafficEventId), 'Метка передана до согласия');
    }

    if (scenario.startsWith('telegram-')) {
      const telegram = link('Зарегистрироваться через Telegram');
      if (scenario === 'telegram-early') {
        const prepared = page.waitForResponse(resp => resp.request().method() === 'POST' &&
          resp.url().endsWith('/api/auth/telegram/start') && resp.request().postDataJSON().trafficEventId === eventId);
        await accept();
        const { url } = await (await prepared).json();
        await page.locator('a[href="' + url + '"]').waitFor();
      }
      const target = await telegram.getAttribute('href');
      const secret = new URL(target).pathname.slice(1);
      const attempt = starts[Number(secret.split('-')[1]) - 1];
      assert.equal(attempt.referralCode, ref);
      assert.equal(attempt.role, role);
      assert.equal(attempt.trafficEventId, scenario === 'telegram-early' ? eventId : undefined);
      if (scenario === 'telegram-late') {
        const count = starts.length;
        await click(telegram);
        await page.getByText(/подтвердите вход/).waitFor();
        const updated = page.waitForRequest(req => req.method() === 'POST' &&
          req.url().endsWith('/api/auth/telegram/poll') && req.postDataJSON().trafficEventId === eventId);
        await accept();
        const poll = await updated;
        assert.equal(poll.postDataJSON().secret, secret);
        assert.ok(polls.every(body => body.secret === secret));
        assert.equal(starts.length, count, 'Открытая попытка Telegram заменена');
      }
    } else {
      const declined = scenario === 'decline';
      const late = scenario === 'menu-late' || scenario === 'email-late';
      const permitted = !declined && scenario !== 'skip';
      if (scenario === 'menu-early') await accept();
      if (declined) await click(button('Отказаться'));
      await page.locator('[name=name]').fill('Демо');
      await click(button('Дальше'));
      await page.locator('[name=email]').fill('demo@example.invalid');
      await click(button('Получить код'));
      const input = page.getByLabel('Цифра 1 из 6');
      await input.waitFor();
      assert.equal(registrations.length, 1);
      assert.equal(registrations[0].role, role);
      assert.equal(registrations[0].referralCode, ref);
      assert.equal(registrations[0].trafficEventId, permitted && !late ? eventId : undefined);
      if (declined) assert.equal(registrations[0].trafficDeclined, true);
      if (late) await accept();
      await input.fill('654321');
      const verified = page.waitForResponse(resp => resp.request().method() === 'POST' &&
        resp.url().endsWith('/api/auth/verify'));
      await click(button('Продолжить'));
      await verified;
      assert.equal(verifications.length, 1);
      assert.equal(verifications[0].trafficEventId, permitted ? eventId : undefined);
      if (declined) assert.equal(verifications[0].trafficDeclined, true);
      else assert.ok(!verifications[0].trafficDeclined);
    }
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch();
try {
  for (const width of [390, 1380]) {
    for (const scenario of ['menu-early', 'menu-late', 'email-late', 'skip', 'decline', 'telegram-early', 'telegram-late', 'paused']) {
      const roles = scenario.startsWith('menu-') ? ['CREATOR', 'CUSTOMER'] : [width === 390 ? 'CREATOR' : 'CUSTOMER'];
      for (const role of roles) {
        try {
          await check(browser, width, role, scenario);
          console.log('OK', width, role, scenario);
        } catch (error) {
          process.exitCode = 1;
          console.error('FAIL', width, role, scenario, error.message);
        }
      }
    }
  }
} finally {
  await browser.close();
}
