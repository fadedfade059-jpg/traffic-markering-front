export function payoutChatUrl(username, start = 'payouts') {
  const name = username?.replace(/^@/, '');
  if (!name || !/^[a-zA-Z0-9_]+$/.test(name)) return null;
  if (start !== 'payouts' && !/^paylink_[0-9a-f]{32}$/.test(start)) return null;
  return 'https://t.me/' + name + '?start=' + start;
}

export const normalizeChatCode = (input) => input.replace(/[\s-]/g, '');
export const validChatCode = (code) => /^[0-9]{8}$/.test(code);
