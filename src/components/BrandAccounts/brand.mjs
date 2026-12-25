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
  ? new Date(value).toLocaleString('ru-RU', {day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit'})
  : '—';

export const canPublish = (job, platform, now) =>
  (job.status === 'INSPECTION' || (['RESERVED', 'PUBLISHED'].includes(job.status) && Date.parse(job.expiresAt) > now)) &&
  job.platforms.includes(platform) && !job.links.some((link) => link.platform === platform);

export const canPay = (job, link, now) =>
  job.status === 'PUBLISHED' && Date.parse(link.opensAt) <= now && now < Date.parse(link.deadline);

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

export const fileKey = (file) => [file.name, file.size, file.lastModified].join('|');

function videoRow(file, key) {
  const valid = file.size > 0 && file.size <= 500 * 1024 * 1024 &&
    ['video/mp4', 'video/webm', 'video/quicktime'].includes(fileType(file));
  return {key, file, status: valid ? 'waiting' : 'invalid', progress: 0};
}

export function mergeVideos(rows, files) {
  const known = new Set(rows.map((item) => item.key));
  const result = [...rows];
  for (const file of files) {
    const key = fileKey(file);
    if (known.has(key)) continue;
    known.add(key);
    result.push(videoRow(file, key));
  }
  return result;
}

export function mergeProfileVideos(rows, files, characters, defaultProfileId = '') {
  const normalize = name => name.trim().toLowerCase();
  const profiles = new Map();
  for (const {id, name} of characters) {
    const label = normalize(name);
    if (label) profiles.set(label, profiles.has(label) ? '' : id);
  }
  const fallback = characters.some(c => c.id === defaultProfileId) ? defaultProfileId : '';
  const known = new Set(rows.map(row => row.key));
  const result = [...rows];
  for (const file of Array.from(files)) {
    const path = file.webkitRelativePath || '';
    const segments = path.split(/[\\/]/).slice(0, -1).filter(Boolean);
    const folder = segments.join('/');
    const key = folder ? JSON.stringify([folder, fileKey(file)]) : fileKey(file);
    if (known.has(key)) continue;
    known.add(key);

    let profileId = path ? '' : fallback;
    for (let i = segments.length - 1; i >= 0; i--) {
      const label = normalize(segments[i]);
      if (!profiles.has(label)) continue;
      // Неоднозначную ближайшую папку оставляем для ручного выбора.
      profileId = profiles.get(label);
      break;
    }
    result.push({...videoRow(file, key), profileId, folder});
  }
  return result;
}
