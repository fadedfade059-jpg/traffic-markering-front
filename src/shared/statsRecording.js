import axios from 'axios';
import apiClient from '../apiClient';

const STATS_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
const STATS_MAX_BYTES = 200 * 1024 * 1024;

export const STATS_ACCEPT = STATS_TYPES.join(',');

export const statsRecordingTypeError = (file) => {
  if (!STATS_TYPES.includes(file.type)) return 'Нужна запись экрана: MP4, MOV или WebM';
  if (file.size > STATS_MAX_BYTES) return 'Файл больше 200 МБ';
  return '';
};

// Запись экрана со статистикой ролика — прямо в хранилище; наружу отдаём ключ для подачи
export const uploadStatsRecording = async (file, onProgress) => {
  const res = await apiClient.api.presignStatsRecording({
    filename: file.name,
    contentType: file.type,
  });
  await axios.put(res.data.uploadUrl, file, {
    headers: { 'Content-Type': file.type },
    onUploadProgress: (event) => {
      if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100));
    },
  });
  return res.data.key;
};

export const STATS_RECORDING_LABEL = 'Запись экрана со статистикой ролика *';
export const STATS_RECORDING_HINT =
  'Откройте аналитику ролика на площадке и запишите экран: просмотры, география и возраст зрителей, источники трафика. ' +
  'Модератор сверит её с роликом. MP4, MOV или WebM до 200 МБ.';
export const STATS_RECORDING_REQUIRED = 'Приложите запись экрана со статистикой ролика';
