import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../../apiClient';
import { errorMessage } from '../../../shared/auth';
import { uploadRevisionRecording } from '../../../shared/statsRecording';
import { canRevise, revisionAccepted, revisionRequest } from '../../../shared/workRevision.mjs';
import StatsRecordingPicker from '../Placement/StatsRecordingPicker';
import ui from '../../../shared/ui.module.css';
import styles from './WorkCard.module.css';

const StatsRevision = ({ work, editing, setEditing, busy, onRevised, onChanged }) => {
  const [recording, setRecording] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const request = revisionRequest(work, recording);
  const disabled = busy || uploading || sending;

  const choose = (value) => {
    setError('');
    setRecording(value ? { ...value, workId: work.id, revisionCount: work.revisionCount } : null);
  };

  const upload = async (file, progress) => {
    // При ошибке замены нельзя случайно отправить предыдущий файл.
    choose(null);
    try {
      return await uploadRevisionRecording(work, file, progress);
    } catch (err) {
      if (err.response?.status === 409) onChanged();
      throw err;
    }
  };

  const submit = async () => {
    if (!request || disabled || lock.current) return;
    lock.current = true;
    setSending(true);
    setError('');
    try {
      const { data } = await apiClient.api.submitRevision(work.id, request);
      if (!revisionAccepted(work, data)) {
        setRecording(null);
        setError('Не удалось подтвердить отправку. Проверьте текущий статус работы.');
        await onChanged();
        return;
      }
      onRevised(data);
      setEditing(false);
      toast.success('Статистика отправлена на повторную проверку');
    } catch (err) {
      const message = errorMessage(err, 'Не удалось отправить исправления');
      setError(message);
      if ([404, 409].includes(err.response?.status)) {
        setRecording(null);
        toast.error(message);
        await onChanged();
      }
    } finally {
      lock.current = false;
      setSending(false);
    }
  };

  return (
    <div className={styles.revision}>
      <strong>Модератор просит обновить запись статистики</strong>
      {work.revisionReason && <p className={styles.revisionReason}>{work.revisionReason}</p>}
      {!canRevise(work) ? (
        <button type="button" className={ui.btnSecondary} onClick={onChanged}>Обновить список работ</button>
      ) : !editing ? (
        <button type="button" className={ui.btnPrimary} onClick={() => setEditing(true)} disabled={busy}>
          Исправить статистику
        </button>
      ) : (
        <>
          <p className={styles.hint}>
            Загрузите новую запись экрана для этого ролика. Ссылка, условия и просмотры при подаче сохранятся.
          </p>
          <StatsRecordingPicker value={recording} onChange={choose} upload={upload}
            disabled={busy || sending} onUploadingChange={setUploading} />
          {error && <p role="alert" className={ui.errorText}>{error}</p>}
          <div className={styles.revisionActions}>
            <button type="button" className={ui.btnPrimary} disabled={!request || disabled} onClick={submit}>
              {sending ? 'Отправляем…' : 'Отправить на проверку'}
            </button>
            <button type="button" className={ui.btnSecondary} disabled={disabled}
              onClick={() => { choose(null); setEditing(false); }}>
              Отмена
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default StatsRevision;
