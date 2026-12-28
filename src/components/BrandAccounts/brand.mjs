export const statuses = {
  RESERVED: 'Бронь',
  INSPECTION: 'Проверяем публикацию',
  PUBLISHED: 'Опубликовано',
  SUBMITTED: 'На проверке',
  REVIEW: 'Нужна запись экрана',
  APPROVED: 'Одобрено',
  REJECTED: 'Отклонено',
  EXPIRED: 'Бронь истекла',
  CLOSED: 'Срок подачи истёк',
};

export const date = (value) => value && Number.isFinite(Date.parse(value))
  ? new Date(value).toLocaleString('ru-RU', {day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit', second:'2-digit'})
  : '—';

export function needsOriginalProof(job) {
  return job.status === 'SUBMITTED' && !!(job.legacyProofRequired || job.proofIssue);
}

export function jobStatus(job) {
  if (job.reconnectRequired) return 'Нужно восстановить связь с аккаунтом';
  if (job.status === 'REVIEW' && job.eligibilityHold) return 'Проверяем условия выплаты';
  if (needsOriginalProof(job)) return 'Нужна исходная запись';
  if (job.revised) return 'Нужно подтвердить новую сумму';
  return statuses[job.status];
}

export const canPublish = (job, platform, now) =>
  // Для PUBLISHED и INSPECTION сервер возвращает только оставшиеся места.
  !job.reconnectRequired && !job.awaitingMatch && !job.selectedPlatform && !job.revised && (['INSPECTION', 'PUBLISHED'].includes(job.status) || (job.status === 'RESERVED' && Date.parse(job.expiresAt) > now)) &&
  job.platforms.includes(platform) && !job.links.some((link) => link.platform === platform);

// Сверка не сдвигает срок замера. До решения модератора фиксируется только выбор и время.
const canRequest = (job, link) => !job.reconnectRequired && !job.revised && !job.awaitingMatch && !job.selectedPlatform &&
  (job.status === 'PUBLISHED' || (['RESERVED','INSPECTION'].includes(job.status) && link.verified === false));

export const canPay = (job, link, now) =>
  canRequest(job, link) && Date.parse(link.opensAt) <= now && now < Date.parse(link.deadline);

// После сверки подтверждается только новая сумма. Первоначальную подачу сервер уже принял в срок.
export function reconfirmation(job) {
  if (job.status !== 'PUBLISHED' || job.awaitingMatch || job.eligibilityHold || job.reconnectRequired || !job.id || !job.selectedPlatform ||
      !job.revised?.quoteId || !Number.isSafeInteger(job.revised.amount) || job.revised.amount < 0 ||
      !Number.isSafeInteger(job.views) || job.views < 0 || !Number.isFinite(Date.parse(job.capturedAt))) return null;
  return {jobId:job.id, platform:job.selectedPlatform, quoteId:job.revised.quoteId};
}

export function validQuote(quote, now) {
  return !!quote?.quoteId && Date.parse(quote.expiresAt) > now &&
    (quote.unavailable === true || (quote.views != null && quote.amount != null));
}

export function canConfirm(job, link, quote, now) {
  if (!canRequest(job, link) || !validQuote(quote, now)) return false;
  const at = Date.parse(quote.capturedAt);
  return now < at + 5 * 60000 && at >= Date.parse(link.opensAt) && at < Date.parse(link.deadline) &&
    (quote.unavailable === true || canPay(job, link, now));
}

export function estimatedAmount(job, views) {
  if (views == null || job.rate == null || job.cap == null) return null;
  if (job.minViews && views < job.minViews) return 0;
  return Math.min(job.cap, Math.floor(Math.min(views, job.maxViews ?? views) * job.rate / 1000));
}

export function reservationBlock(view, now) {
  if (view.pending >= 3) return 'Заняты все 3 места. Подтвердите публикацию одного из роликов, чтобы взять следующий.';
  if (Date.parse(view.blockedUntil) > now) return 'Пауза после пропущенных броней до ' + date(view.blockedUntil);
  if (!view.active) return 'Сейчас выдача новых роликов приостановлена.';
  if (view.config.free != null && view.config.free < view.config.cap) return 'Ждём пополнения бюджета. По взятым роликам можно продолжать работу.';
  return '';
}

export function fileType(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  return file.type || ({mp4:'video/mp4', mov:'video/quicktime', webm:'video/webm', jpeg:'image/jpeg',
    jpg:'image/jpeg', png:'image/png', webp:'image/webp'})[ext];
}

export const normalizeProfile = name => name.normalize('NFC').trim().toLowerCase();

// Keep the name index across renders. Snapshot the two identifying fields so an in-place
// rename, reorder or replacement cannot leave the wrong disambiguation on a profile.
const profileIndexes = new WeakMap();
function indexFor(profiles) {
  const cached = profileIndexes.get(profiles);
  if (cached && cached.snapshot.length === profiles.length &&
      cached.snapshot.every((p,i) => profiles[i].id === p.id && profiles[i].name === p.name)) return cached.names;
  const names = new Map();
  const snapshot = profiles.map(({id,name}) => {
    const key = normalizeProfile(name);
    if (!names.has(key)) names.set(key,[]);
    const entry = {id,name};
    names.get(key).push(entry);
    return entry;
  });
  profileIndexes.set(profiles,{snapshot,names});
  return names;
}

export function profileLabel(item, profiles) {
  if (!item) return 'Профиль недоступен';
  const matches = indexFor(profiles).get(normalizeProfile(item.name)) ?? [];
  if (matches.length < 2) return item.name;
  let length = 8;
  while (length < item.id.length && matches.some(p => p.id !== item.id && p.id.slice(0,length) === item.id.slice(0,length))) length++;
  return item.name.trim() + ' · № ' + item.id.slice(0,length);
}

export const fileKey = (file) => [file.name, file.size, file.lastModified].join('|');

// Сверяем содержимое локально, не читая ролик целиком. В очереди остаётся только отпечаток.
export async function videoDigest(file) {
  const block = 4 * 1024 * 1024;
  const parts = new Uint8Array(32 * Math.ceil(file.size / block));
  for (let start=0, index=0; start < file.size; start+=block, index++) {
    const bytes = await file.slice(start, start+block).arrayBuffer();
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    parts.set(new Uint8Array(hash), index * 32);
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',parts));
  return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
}

function videoRow(file, digest) {
  const valid = file.size > 0 && file.size <= 500 * 1024 * 1024 &&
    ['video/mp4', 'video/webm', 'video/quicktime'].includes(fileType(file));
  return {key:crypto.randomUUID(), file, digest, status: valid ? 'waiting' : 'invalid', progress: 0};
}

// Имя, размер и дата служат только для сверки при восстановлении. Дубли определяет сервер.
export function reattachVideo(row, file, digest) {
  if (row.status !== 'reattach') return row;
  if (fileKey(row.file) !== fileKey(file)) {
    return {...row, error:'Не совпадают имя, размер или дата. Выберите исходный файл или добавьте новый отдельно.'};
  }
  if (row.digest && row.digest !== digest) {
    return {...row, error:'Содержимое отличается. Прикрепите исходный файл к этой строке.'};
  }
  return {...row, ...videoRow(file, digest), key:row.key, needsFile:false, error:''};
}

function appendRows(rows, files, prepare) {
  const known = new Set(rows.map(row => row.file));
  const result = [...rows];
  const incoming = [];
  for (const file of Array.from(files)) {
    if (known.has(file)) continue;
    known.add(file);
    incoming.push(prepare(file));
  }
  // Распределение папок восстанавливаем только при однозначном совпадении полного пути.
  // Отдельные и неоднозначные файлы заново прикрепляются к строкам вручную.
  const path = row => JSON.stringify([row.folder, fileKey(row.file)]);
  const targets = new Map();
  const unique = new Set();
  rows.forEach((row,index) => {
    if (!row.folder) return;
    const label = path(row);
    targets.set(label, targets.has(label) || row.status !== 'reattach' ? null : index);
  });
  for (const row of incoming) {
    if (!row.folder) continue;
    const label = path(row);
    if (unique.has(label)) targets.set(label,null);
    unique.add(label);
  }
  for (const row of incoming) {
    const target = row.folder ? targets.get(path(row)) : null;
    if (target == null) result.push(row);
    else result[target] = reattachVideo(result[target],row.file,row.digest);
  }
  return result;
}

export function mergeVideos(rows, files, digests) {
  return appendRows(rows, files, file => videoRow(file,digests?.get(file)));
}

// Empty means no match. A null result requires a manual choice even if a different
// segment (including the selected root folder) matches exactly one character.
function matchFolder(folder, names) {
  let id = '';
  for (const part of folder.split(/[\\/]/)) {
    const name = normalizeProfile(part);
    const matches = name && names.get(name);
    if (!matches) continue;
    if (matches.length !== 1 || (id && id !== matches[0].id)) return null;
    id = matches[0].id;
  }
  return id;
}

export const needsFolderChoice = row => !!row.folderConflict &&
  (!row.profileId || row.manualProfileId !== row.profileId);

export function chooseProfile(row, id) {
  if (row.storageKey && id !== row.profileId) return row;
  return {...row, profileId:id, manualProfileId:id || undefined};
}

// Older queue entries did not record whether the user had overridden a suggestion.
// Do not change receipts or reassign a key after a possible successful upload.
export function reviewFolders(rows, characters) {
  const names = indexFor(characters);
  const known = new Set(characters.map(p => p.id));
  let changed = false;
  const reviewed = rows.map(row => {
    if (!row.folder || !['reattach','waiting','failed'].includes(row.status)) return row;
    const conflict = matchFolder(row.folder, names) === null;
    const manual = row.manualProfileId === row.profileId && known.has(row.profileId);
    const profileId = conflict && !manual && !row.storageKey ? '' : row.profileId;
    if (!!row.folderConflict === conflict && profileId === row.profileId) return row;
    changed = true;
    return {...row, folderConflict:conflict, profileId};
  });
  return changed ? reviewed : rows;
}

export function mergeProfileVideos(rows, files, characters, defaultProfileId = '', digests) {
  const names = indexFor(characters);
  const fallback = characters.some(c => c.id === defaultProfileId) ? defaultProfileId : '';
  return appendRows(reviewFolders(rows, characters), files, file => {
    const path = file.webkitRelativePath || '';
    const folder = path.split(/[\\/]/).slice(0, -1).filter(Boolean).join('/');
    const matched = path ? matchFolder(folder, names) : fallback;
    return {...videoRow(file, digests?.get(file)), profileId:matched ?? '', folder, folderConflict:matched === null};
  });
}
