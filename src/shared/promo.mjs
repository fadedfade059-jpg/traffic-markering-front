import { commissionOf } from './money.js';

const key = 'offer_promo_prefill';
let fallback;

export function normalizePromo(value) {
  const code = typeof value === 'string' ? value.trim() : '';
  return /^[A-Za-z0-9_-]{3,18}$/.test(code) ? code.toUpperCase() : '';
}

function store(code) {
  // При недоступном sessionStorage переход внутри вкладки работает без сохранения на диск.
  fallback = code;
  try {
    if (code) window.sessionStorage.setItem(key, code);
    else window.sessionStorage.removeItem(key);
    fallback = undefined;
  } catch { /* используется память текущей страницы */ }
}

export function pendingPromo() {
  if (fallback !== undefined) return fallback;
  try {
    return normalizePromo(window.sessionStorage.getItem(key));
  } catch {
    return '';
  }
}

export const forgetPromo = () => store('');

// Очищаем только promo до загрузки роутера. Источник, приглашение и роль живут отдельно.
// Код из ссылки — подсказка для поля. Регистрация и вход не активируют скидку.
export function capturePromoLanding() {
  const url = new URL(window.location.href);
  if (!/^\/(?:(?:register|login|adv|creator|board|welcome|app(?:\/(?:earnings|wallet))?)\/?)?$/.test(url.pathname)) return;
  const values = url.searchParams.getAll('promo');
  if (!values.length) return;
  store(values.length === 1 ? normalizePromo(values[0]) : '');
  url.searchParams.delete('promo');
  try {
    window.history.replaceState(window.history.state, '', url.href);
  } catch { /* не все встроенные браузеры разрешают менять адрес */ }
}

export const promoDestination = (role, hasTab) => {
  if (role === 'CREATOR' && hasTab('EARNINGS')) return '/app/earnings';
  if (role === 'CUSTOMER' && hasTab('WALLET')) return '/app/wallet';
  return null;
};

export function promoRequest(value, suggestion) {
  const code = normalizePromo(value);
  return code ? { code, fromLink: code === normalizePromo(suggestion) } : null;
}

const states = ['NONE', 'WAITING', 'ACTIVE', 'RESERVED', 'USED', 'EXPIRED', 'REVIEW', 'DECLINED'];
const cents = n => Number.isSafeInteger(n) && n >= 0;

export function validPromo(promo, role) {
  if (!promo || promo.role !== role || !states.includes(promo.state)) return false;
  if (promo.state !== 'ACTIVE') return true;
  if (role === 'CUSTOMER' && promo.limitKopecks === null) return true;
  return cents(promo.limitKopecks) && cents(promo.remainingKopecks) && promo.remainingKopecks <= promo.limitKopecks;
}

// Промокод уменьшает только комиссию платформы. Резерв уже вычтен сервером из остатка.
export function promoDiscount(promo, role, commission) {
  if (!cents(commission) || promo?.state !== 'ACTIVE' || !validPromo(promo, role)) return 0;
  if (role === 'CUSTOMER' && promo.limitKopecks === null) return commission;
  return Math.min(commission, promo.remainingKopecks);
}

export function topUpQuote(amount, percent, promo) {
  if (!cents(amount) || !amount || !Number.isFinite(percent) || percent < 0) return null;
  const original = commissionOf(amount, percent);
  const discountKopecks = promoDiscount(promo, 'CUSTOMER', original);
  const commissionKopecks = original - discountKopecks;
  const transferKopecks = amount + commissionKopecks;
  return cents(transferKopecks) ? { commissionKopecks, discountKopecks, transferKopecks } : null;
}
