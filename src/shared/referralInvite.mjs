const STORAGE_KEY = 'referral_invite';
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const CODE_RE = /^[A-Z0-9]{4,16}$/;

export const normalizeReferralCode = (value) => {
  const code = String(value ?? '').trim().toUpperCase();
  return CODE_RE.test(code) ? code : '';
};

// В приватном режиме сохраняем приглашение только до закрытия страницы.
let inMemory = null;

export const rememberReferralCode = (value) => {
  const code = normalizeReferralCode(value);
  if (!code) return;
  const invite = { code, savedAt: Date.now() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(invite));
    inMemory = null;
  } catch {
    inMemory = invite;
  }
};

export const storedReferralCode = () => {
  try {
    const saved = inMemory ?? JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || !Number.isFinite(saved.savedAt)) return '';
    const age = Date.now() - saved.savedAt;
    if (age < 0 || age > TTL_MS) return '';
    return normalizeReferralCode(saved.code);
  } catch {
    return '';
  }
};

export const forgetReferralCode = () => {
  inMemory = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('localStorage недоступен:', e);
  }
};

// Явный параметр в текущей ссылке важнее кода прежнего перехода из этого браузера.
export const registrationReferralCode = (ref) =>
  ref == null ? storedReferralCode() : normalizeReferralCode(ref);

const withReferral = (path, code) => {
  const ref = normalizeReferralCode(code);
  return ref ? `${path}?ref=${encodeURIComponent(ref)}` : path;
};

export const invitationPath = (code) => withReferral('/register', code);
export const loginWithReferral = (code) => withReferral('/login', code);
