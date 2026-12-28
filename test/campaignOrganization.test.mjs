import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignOrganization, organizationValue } from '../src/shared/campaignOrganization.mjs';

const owner = Object.freeze({ customerName: 'alex', customerCompany: 'Агентство' });

test('каждый оффер может показывать свой бренд одного заказчика', () => {
  const ad = { ...owner, organizationName: '  Студия «Север»  ' };
  assert.equal(campaignOrganization(ad), 'Студия «Север»');
  assert.equal(campaignOrganization({ ...owner, organizationName: 'TopGift' }), 'TopGift');
  assert.equal(campaignOrganization(owner), 'Агентство');
});

test('очистка отправляет пустую строку и сразу возвращает подпись из профиля', () => {
  const organizationName = organizationValue('  ');
  assert.equal(JSON.stringify({ organizationName }), '{"organizationName":""}');
  assert.equal(campaignOrganization({ ...owner, organizationName }), 'Агентство');
  assert.equal(campaignOrganization({ customerCompany: ' ', customerName: 'alex' }), 'alex');
});

test('гостям достаточно данных публичной карточки', () => {
  assert.equal(campaignOrganization({ organizationName: 'Мир & Co' }), 'Мир & Co');
  assert.equal(campaignOrganization({ customerCompany: 'Организация' }), 'Организация');
  assert.equal(campaignOrganization({ customerName: null }), '');
  assert.equal(campaignOrganization(null), '');
});
