import axios from 'axios';
import apiClient from '../apiClient';
import { revisionUpload } from './workRevision.mjs';

const STATS_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
const STATS_MAX_BYTES = 200 * 1024 * 1024;

export const STATS_ACCEPT = STATS_TYPES.join(',');

export const statsRecordingTypeError = (file) => {
  if (!STATS_TYPES.includes(file.type)) return 'Нужна запись экрана: MP4, MOV или WebM';
  if (file.size > STATS_MAX_BYTES) return 'Файл больше 200 МБ';
  return '';
};

// Запись статистики отправляется прямо в хранилище. В заявку передаём только ключ.
const putRecording = async (file, onProgress, { uploadUrl, key }) => {
  if (!uploadUrl || !key) throw new Error('Не удалось получить ссылку для загрузки записи');
  await axios.put(uploadUrl, file, {
    headers: { 'Content-Type': file.type },
    onUploadProgress: (event) => {
      if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100));
    },
  });
  return key;
};

export const uploadStatsRecording = async (file, onProgress) => {
  const { data } = await apiClient.api.presignStatsRecording({
    filename: file.name,
    contentType: file.type,
  });
  return putRecording(file, onProgress, data);
};

export const uploadRevisionRecording = async (work, file, onProgress) => {
  if (!file.size) throw new Error('Запись пустая. Выберите другой файл.');
  const request = revisionUpload(work, file);
  if (!request) throw new Error('Обновите список работ и проверьте запрос на доработку.');
  const { data } = await apiClient.api.presignRevision(work.id, request);
  return putRecording(file, onProgress, data);
};

export const STATS_RECORDING_LABEL = 'Запись экрана со статистикой ролика *';
export const STATS_RECORDING_HINT =
  'Откройте аналитику ролика на площадке и запишите экран: просмотры, география и возраст зрителей, источники трафика. ' +
  'Модератор сверит её с роликом. MP4, MOV или WebM до 200 МБ.';
export const STATS_RECORDING_REQUIRED = 'Приложите запись экрана со статистикой ролика';
