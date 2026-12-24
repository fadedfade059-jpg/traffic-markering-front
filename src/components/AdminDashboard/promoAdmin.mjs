// Список не зависит от периода. У отчёта период задаёт дату активации, 0 означает всё время.
const endpoint = '/api/admin/promos';
const codePattern = /^[A-Z0-9_-]{3,18}$/;
const sourcePattern = /^[a-zA-Z0-9_-]{16}$/;
const validCount = n => Number.isSafeInteger(n) && n >= 0;
const validCap = n => Number.isSafeInteger(n) && n >= 1 && n <= 1_000_000;

export const initialPromo = {
  code: '', sourceCode: '', creators: true, customers: false,
  days: '10', creatorCap: '5', customerCap: '', maxUsers: '',
};

function cents(value) {
  const match = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(value.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null;
}

function integer(value) {
  return /^\d+$/.test(value.trim()) ? Number(value) : null;
}

export function promoRequest(form, codes, sources) {
  const code = form.code.trim().replace(/[a-z]/g, letter => letter.toUpperCase());
  if (!codePattern.test(code)) return { error: 'Введите от 3 до 18 знаков. Подойдут латинские буквы, цифры, дефис и подчёркивание.' };
  if (codes.some(row => row.code === code)) return { error: 'Такой промокод уже есть. Выберите другой.' };
  const sourceCode = form.sourceCode || null;
  if (sourceCode && (!sourcePattern.test(sourceCode) || !sources.some(row => row.code === sourceCode && row.enabled))) {
    return { error: 'Выберите действующий источник или уберите привязку.' };
  }
  const { creators, customers } = form;
  if (!creators && !customers) return { error: 'Выберите хотя бы одну аудиторию.' };

  const days = integer(creators ? form.days : initialPromo.days);
  const capKopecks = cents(creators ? form.creatorCap : initialPromo.creatorCap);
  const customerCapKopecks = customers && form.customerCap.trim() ? cents(form.customerCap) : null;
  const maxUsers = form.maxUsers.trim() ? integer(form.maxUsers) : null;
  if (!days || days > 90) return { error: 'Для креатора укажите от 1 до 90 целых суток.' };
  if (!validCap(capKopecks) || (customers && form.customerCap.trim() && !validCap(customerCapKopecks))) {
    return { error: 'Лимит скидки должен быть от 0,01 до 10 000 $ с точностью до цента.' };
  }
  if (form.maxUsers.trim() && !validCap(maxUsers)) return { error: 'Укажите целое число активаций от 1 до 1 000 000.' };
  return { body: { code, sourceCode, creators, customers, days, capKopecks, customerCapKopecks, maxUsers } };
}

export function promoLink(row, origin) {
  if (!codePattern.test(row.code) || (row.sourceCode != null && !sourcePattern.test(row.sourceCode))) return null;
  const url = new URL('/', origin);
  if (row.sourceCode) url.searchParams.set('src', row.sourceCode);
  url.searchParams.set('promo', row.code);
  return url.href;
}

export function promoStatus(row) {
  if (row.paused) return 'На паузе';
  if (row.maxUsers != null && row.activations >= row.maxUsers) return 'Лимит активаций исчерпан';
  return 'Активен';
}

export function afterRewards(metrics) {
  if (!validCount(metrics?.feeKopecks) || !validCount(metrics?.referralKopecks)) return null;
  return metrics.feeKopecks - metrics.referralKopecks;
}

function validPromo(row) {
  return typeof row?.code === 'string' && codePattern.test(row.code) &&
    (row.sourceCode == null || (typeof row.sourceCode === 'string' && sourcePattern.test(row.sourceCode))) &&
    typeof row.paused === 'boolean' && typeof row.creators === 'boolean' && typeof row.customers === 'boolean' &&
    (row.creators || row.customers) && validCount(row.activations) &&
    (row.maxUsers == null || validCap(row.maxUsers)) && (!row.creators ||
      (validCap(row.capKopecks) && Number.isInteger(row.days) && row.days >= 1 && row.days <= 90)) &&
    (row.customerCapKopecks == null || validCap(row.customerCapKopecks));
}

const pathFor = code => endpoint + '/' + encodeURIComponent(code);

export function promoApi(http) {
  return {
    async list() {
      const { data } = await http.get(endpoint);
      if (!Array.isArray(data) || !data.every(validPromo)) throw new Error('Список промокодов неполный. Обновите данные.');
      return data;
    },
    async create(body) {
      const { data } = await http.post(endpoint, body);
      if (!validPromo(data) || data.code !== body.code) throw new Error('Не удалось подтвердить создание. Обновите список.');
      return data;
    },
    async pause(code, paused) {
      const { data } = await http.post(pathFor(code) + '/pause', { paused });
      if (!validPromo(data) || data.code !== code || data.paused !== paused) {
        throw new Error('Не удалось подтвердить статус. Обновите список.');
      }
      return data;
    },
    async report(code, days) {
      const { data } = await http.get(pathFor(code), { params: { days: days ?? 0 } });
      if (!Array.isArray(data?.reviews) || !Array.isArray(data?.operations) ||
          data.reviews.some(row => !Number.isSafeInteger(row?.id) || row.id <= 0 ||
            !Number.isSafeInteger(row.userId) || row.userId <= 0 || !validCount(row.matches) ||
            !Number.isFinite(Date.parse(row.expiresAt)) || row.role !== 'CREATOR') ||
          data.operations.some(row => !row || typeof row !== 'object')) {
        throw new Error('Данные промокода неполные. Попробуйте обновить отчёт.');
      }
      return data;
    },
    async review(code, id, approve) {
      await http.post(pathFor(code) + '/reviews/' + encodeURIComponent(id), { approve });
    },
  };
}
