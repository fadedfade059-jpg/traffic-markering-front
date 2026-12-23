// Сервер сохраняет PENDING. Счётчик остаётся после ответа, новая запись нужна только при открытой доработке.
export const needsRevision = (work) => work?.status === 'PENDING' && Boolean(work.revisionRequestedAt);

export const revisionLabel = (work) => {
  if (needsRevision(work)) return 'На доработке';
  return work?.status === 'PENDING' && work.revisionCount > 0 ? 'Исправлено' : '';
};

const priority = (work) => needsRevision(work) ? 2 : work.status === 'IN_PROGRESS' ? 1 : 0;
export const workPriority = (a, b) => priority(b) - priority(a);

export const canRevise = (work) => needsRevision(work) && Boolean(work.id)
  && Number.isSafeInteger(work.revisionCount) && work.revisionCount > 0;

export const revisionUpload = (work, file) => {
  if (!canRevise(work) || !file?.name || !file.type) return null;
  return { filename: file.name, contentType: file.type, revisionCount: work.revisionCount };
};

export const revisionRequest = (work, recording) => {
  if (!canRevise(work) || recording?.workId !== work.id || recording.revisionCount !== work.revisionCount
      || typeof recording.key !== 'string' || !recording.key.trim()) return null;
  return { statsRecordingKey: recording.key, revisionCount: work.revisionCount };
};

export const revisionAccepted = (work, updated) => canRevise(work) && updated?.id === work.id
  && updated.revisionCount === work.revisionCount && !updated.revisionRequestedAt && updated.status === 'PENDING';

// Берём номер из карточки, по которой приняли решение, в том числе при открытом диалоге отказа.
export const statusDecision = (work, status, reason) => {
  if (!work || needsRevision(work)) return null;
  const revisionCount = work.revisionCount ?? 0;
  if (!Number.isSafeInteger(revisionCount) || revisionCount < 0) return null;
  return { status, revisionCount, ...(reason !== undefined && { reason }) };
};
