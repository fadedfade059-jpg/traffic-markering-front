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
const StatsRecordingPicker = ({ value, onChange, disabled = false }) => (
  <ProofPicker
    value={value}
    onChange={onChange}
    disabled={disabled}
    label={STATS_RECORDING_LABEL}
    hint={STATS_RECORDING_HINT}
    validate={statsRecordingTypeError}
    upload={uploadStatsRecording}
    accept={STATS_ACCEPT}
  />
);

export default StatsRecordingPicker;
