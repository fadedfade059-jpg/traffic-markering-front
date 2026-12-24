import { commissionOf, formatRubles, formatUsdt, rubToKopecks } from './money.js';
import { promoDiscount } from './promo.mjs';

const networks = {
  TRC20: {
    name: 'TRON',
    standard: 'TRC-20',
    placeholder: 'T…',
    format: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
    hint: 'Адрес TRON начинается с T и состоит из 34 символов.',
  },
  BEP20: {
    name: 'BNB Smart Chain',
    standard: 'BEP-20',
    placeholder: '0x…',
    format: /^0x(?!0{40}$)[a-fA-F0-9]{40}$/,
    hint: 'Адрес BNB Smart Chain начинается с 0x и состоит из 42 символов.',
  },
  TON: {
    name: 'TON',
    placeholder: 'EQ… или UQ…',
    format: /^[EU]Q(?:[A-Za-z0-9_-]{46}|[A-Za-z0-9+/]{46})$/,
    hint: 'Адрес TON начинается с EQ или UQ и состоит из 48 символов.',
  },
};

export const PAYOUT_NETWORKS = Object.keys(networks);

// До выбора сети на сайте все выводы шли в TRON.
export const networkTitle = (network) => {
  const { name, standard } = networks[network ?? 'TRC20'] ?? {};
  if (!name) return 'Неизвестная сеть';
  return standard ? `${name} (${standard})` : name;
};

export const payoutFee = (kopecks) =>
  Number.isSafeInteger(kopecks) && kopecks >= 0 ? formatUsdt(kopecks / 100) : '—';

// Тарифы берём из кошелька. Не показываем сеть с отсутствующим или неоднозначным тарифом.
export const payoutOptions = (wallet) => {
  if (!Array.isArray(wallet?.payoutNetworks)) return [];
  return PAYOUT_NETWORKS.flatMap((network) => {
    const matches = wallet.payoutNetworks.filter((item) => item?.network === network);
    const fee = matches[0]?.networkFeeKopecks;
    if (matches.length !== 1 || !Number.isSafeInteger(fee) || fee < 0) return [];
    return [{ network, networkFeeKopecks: fee, ...networks[network] }];
  });
};

// Здесь проверяем формат. Контрольную сумму и пригодность адреса проверяет сервер.
export const payoutAddressError = (network, address) => {
  if (!PAYOUT_NETWORKS.includes(network)) return 'Выберите сеть для перевода.';
  const { format, hint } = networks[network];
  return typeof address === 'string' && format.test(address.trim()) ? '' : hint;
};

// Не превращаем вставленные «-15» или «1e2» в другую, допустимую сумму.
export const parsePayoutAmount = (value) => {
  const text = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d{0,2})?$/.test(text)) return null;
  const amount = rubToKopecks(text);
  return Number.isSafeInteger(amount) ? amount : null;
};

export const payoutQuote = (wallet, network, amountKopecks, promo) => {
  const option = payoutOptions(wallet).find((item) => item.network === network);
  const { balanceKopecks, minPayoutKopecks, commissionPercent } = wallet ?? {};
  if (!option) return { error: 'Выберите сеть для перевода.' };
  if (
    !wallet.payoutAvailable || !Number.isSafeInteger(balanceKopecks) ||
    !Number.isSafeInteger(minPayoutKopecks) || minPayoutKopecks < 0 ||
    !Number.isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent >= 100
  ) return { error: 'Вывод временно недоступен. Обновите страницу.' };
  if (!Number.isSafeInteger(amountKopecks)) {
    return { error: 'Укажите сумму в долларах с точностью до двух знаков после запятой.' };
  }
  if (amountKopecks <= 0) return { error: 'Введите сумму больше нуля.' };
  if (amountKopecks < minPayoutKopecks) return { error: `Вывод от ${formatRubles(minPayoutKopecks)}.` };
  if (amountKopecks > balanceKopecks) return { error: `Доступно ${formatRubles(balanceKopecks)}.` };

  const original = commissionOf(amountKopecks, commissionPercent);
  const discountKopecks = promoDiscount(promo, 'CREATOR', original);
  const commissionKopecks = original - discountKopecks;
  const transferKopecks = amountKopecks - commissionKopecks - option.networkFeeKopecks;
  if (transferKopecks <= 0) {
    return { error: 'Сумма должна покрывать обе комиссии. Увеличьте её или выберите другую сеть.' };
  }
  const result = { commissionKopecks, networkFeeKopecks: option.networkFeeKopecks, transferKopecks };
  return discountKopecks ? { ...result, discountKopecks } : result;
};
