import { normalizeReferralCode } from '../../shared/referralInvite.mjs';
import { progress } from './levels.mjs';

export function partnerView(data, buildLink) {
  const code = data?.active ? normalizeReferralCode(data.code) : '';
  if (!data?.groups?.length || (data.active && !code)) {
    throw new Error('Не удалось получить данные программы. Обновите страницу.');
  }
  return {
    partner: { ...data, code, groups: data.groups.map(progress) },
    url: code ? buildLink(code) : '',
  };
}

// Safari требует начать запись при нажатии, пока сервер ещё создаёт ссылку.
// Если запись запрещена, ссылка остаётся в кабинете для ручного копирования.
export async function copyCreatedLink(pendingUrl, clipboard = globalThis.navigator?.clipboard, Item = globalThis.ClipboardItem) {
  if (clipboard?.write && Item) {
    const content = pendingUrl.then(url => new Blob([url], { type: 'text/plain' }));
    // При раннем отказе браузера он может не прочитать Promise из ClipboardItem.
    content.catch(() => {});
    try {
      await clipboard.write([new Item({ 'text/plain': content })]);
      await pendingUrl;
      return true;
    } catch {
      // В некоторых браузерах доступен только writeText.
    }
  }

  const url = await pendingUrl;
  try {
    await clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}
