import { needsFolderChoice } from './brand.mjs';

// Вкладка хранит только метаданные. Файлы, согласие и подписанные ссылки не сохраняем.
export function queueKey(ownerId, campaignId, profileId) {
  return ownerId && campaignId ? ['offer.brand.queue.v1', ownerId, campaignId, profileId || 'bulk'].join(':') : null;
}

export function saveQueue(key, rows) {
  if (!key) return false;
  try {
    if (!rows.length) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(rows.map(row => {
      const {name, size, lastModified, type} = row.file;
      const {key, id, status, folder, profileId, manualProfileId, folderConflict, storageKey, allowedPlatforms, digest} = row;
      return {key, id, status, folder, profileId, manualProfileId, folderConflict, storageKey, allowedPlatforms, digest, file:{name,size,lastModified,type}};
    })));
    return true;
  } catch {
    // Не оставляем старый снимок, если браузер запретил запись или квота исчерпана.
    try { sessionStorage.removeItem(key); } catch { /* приватный режим */ }
    return false;
  }
}

export function loadQueue(key) {
  if (!key) return [];
  try {
    const rows = JSON.parse(sessionStorage.getItem(key) || '[]');
    return rows.filter(r => typeof r.key === 'string' && typeof r.file?.name === 'string' && r.file.size >= 0)
      .map(row => {
        if (['saved','duplicate','invalid'].includes(row.status)) return row;
        // Повтор после PUT использует тот же ключ. До PUT браузеру снова потребуется доступ к файлу.
        return row.storageKey
          ? {...row, status:'failed', needsFile:true, error:'Повторите сохранение. Если хранилище не получило файл, прикрепите его заново.'}
          : {...row, profileId:row.digest ? row.profileId : '', status:'reattach'};
      });
  } catch {
    return [];
  }
}

export function canUploadOn(selected, platforms) {
  return Array.isArray(selected) && selected.length > 0 && selected.every(p => platforms.includes(p));
}

export async function registerVideo(row, characterId, upload, register, update) {
  if (needsFolderChoice(row) || (row.folderConflict && row.profileId !== characterId))
    throw new Error('Спорная папка. Выберите профиль вручную.');
  const {file} = row;
  const send = async () => {
    const key = await upload(file, progress => update({progress}), storageKey => update({storageKey}));
    update({storageKey:key});
    return key;
  };
  const submit = async (key, retry) => {
    try {
      return await register({characterId, title:file.name.slice(0,255), key, allowedPlatforms:row.allowedPlatforms});
    } catch (e) {
      // Ошибка сети или временная недоступность S3 не означает, что объект потерян.
      if (![400,404].includes(e.response?.status) ||
        !e.response?.data?.message?.startsWith('Файл не найден в хранилище')) throw e;
      update({storageKey:undefined});
      if (retry && !row.needsFile) return submit(await send(), false);
      throw e;
    }
  };
  return submit(row.storageKey || await send(), !!row.storageKey);
}
