import React from 'react';
import ProofPicker from './ProofPicker';
import {
  STATS_ACCEPT,
  STATS_RECORDING_HINT,
  STATS_RECORDING_LABEL,
  statsRecordingTypeError,
  uploadStatsRecording,
} from '../../../shared/statsRecording';

/** Запись экрана из аналитики площадки: менеджер на модерации сверяет просмотры, гео и возраст */
const StatsRecordingPicker = ({
  value, onChange, disabled = false, optional = false, onUploadingChange, upload = uploadStatsRecording,
}) => (
  <ProofPicker
    value={value}
    onChange={onChange}
    disabled={disabled}
    label={optional ? 'Запись статистики · необязательно' : STATS_RECORDING_LABEL}
    hint={optional ? 'MP4, MOV или WebM до 200 МБ. Бот добавит запись или ссылку на неё в карточку.' : STATS_RECORDING_HINT}
    onUploadingChange={onUploadingChange}
    validate={statsRecordingTypeError}
    upload={upload}
    accept={STATS_ACCEPT}
  />
);

export default StatsRecordingPicker;
