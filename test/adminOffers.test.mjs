import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advertiserApplication, matchesOffer, offerTabs, OFFERS_TAB, previewLink, previewTarget,
} from '../src/shared/adminOffers.mjs';

test('Вкладка всех офферов доступна только супер-администратору, включая переход со старого /me', () => {
  const overview = { key: 'OVERVIEW', path: '/app' };
  const stale = [overview];
  const current = [overview, OFFERS_TAB];
  assert.deepEqual(offerTabs('SUPER_ADMIN', stale), current);
  assert.deepEqual(offerTabs('SUPER_ADMIN', current), current);
  for (const role of ['ADMIN', 'CREATOR', 'CUSTOMER', 'FINANCE_MANAGER', null]) {
    assert.deepEqual(offerTabs(role, current), stale);
    assert.deepEqual(offerTabs(role, stale), stale);
  }
  assert.equal(stale.length, 1);
});

test('Оба режима адресуют тот же оффер. Неизвестный режим не выбирает кабинет рекламодателя', () => {
  for (const mode of ['creator', 'advertiser']) {
    const url = new URL(previewLink('offer-5', mode), 'https://example.test');
    assert.equal(url.pathname, '/app/admin/offers');
    assert.deepEqual(previewTarget(url.searchParams), { id: 'offer-5', mode });
  }
  for (const query of ['id=offer-5', 'id=offer-5&as=edit', 'as=creator', 'as=advertiser&id=x/y']) {
    assert.equal(previewTarget(new URLSearchParams(query)), null);
  }
});

test('Поиск по названию, владельцу, организации и номеру учитывает статус, сохраняет пустые черновики', () => {
  const row = { title: 'Весна', customerName: 'Никита', organizationName: 'Тест', publicId: 'AB5', status: 'PAUSED' };
  for (const query of ['вес', ' НИКИТА ', 'тест', 'ab5']) {
    assert.ok(matchesOffer(row, 'ALL', query));
    assert.ok(matchesOffer(row, 'PAUSED', query));
    assert.equal(matchesOffer(row, 'ACTIVE', query), false);
  }
  assert.ok(matchesOffer({ status: 'DRAFT', title: null }, 'ALL', ''));
});

test('Предпросмотр рекламодателя получает поля своего экрана без служебной информации модератора', () => {
  const row = {
    id: 'response', creatorName: 'Автор', moderatedByName: 'Служебное имя', revisionReason: 'Только для автора',
    revisionCount: 2, views: 1000, accruedKopecks: 800, placement: {
      selectedRatePerThousandKopecks: 800,
      link: { kind: 'LINK', state: 'PENDING', internal: 'Скрыто' },
      secret: 'Скрыто',
    },
  };
  assert.deepEqual(advertiserApplication(row), {
    id: 'response', creatorName: 'Автор', revisionCount: 2, views: 1000, accruedKopecks: 800,
    placement: { selectedRatePerThousandKopecks: 800, link: { kind: 'LINK', state: 'PENDING' } },
  });
  assert.ok(row.moderatedByName);
});
