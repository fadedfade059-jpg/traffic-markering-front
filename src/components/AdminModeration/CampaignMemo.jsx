import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { useSession } from '../../shared/session';
import Icon from '../shared/Icon/Icon';
import FieldError from '../shared/FieldError/FieldError';
import ui from '../../shared/ui.module.css';
import styles from '../shared/ModerationDialog.module.css';

const MEMO_LIMIT = 500;

const MemoDialog = ({ campaignId, title, onClose }) => {
  const dialog = useRef(null);
  const [original, setOriginal] = useState(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const url = `/api/admin/moderation/campaigns/${campaignId}/memo`;

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    let active = true;
    setError('');
    apiClient.instance.get(url)
      .then(({ data }) => {
        if (!active) return;
        const memo = data.memo ?? '';
        setOriginal(memo);
        setDraft(memo);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Не удалось загрузить памятку'));
      });
    return () => { active = false; };
  }, [url, attempt]);

  const memo = draft.trim();
  const canSave = original !== null && memo !== original && draft.length <= MEMO_LIMIT && !saving;
  const removing = Boolean(original) && !memo;

  const submit = async (event) => {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError('');
    try {
      await apiClient.instance.put(url, { memo });
      toast.success(removing ? 'Памятка удалена' : 'Памятка сохранена');
      dialog.current?.close();
    } catch (err) {
      setError(errorMessage(err, 'Не удалось сохранить памятку'));
      setSaving(false);
    }
  };

  const close = () => {
    if (!saving) dialog.current.close();
  };

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      onClose={onClose}
      onCancel={(event) => saving && event.preventDefault()}
      onClick={(event) => event.target === dialog.current && close()}
      aria-labelledby="memo-title"
    >
      <form className={styles.body} onSubmit={submit}>
        <header className={styles.head}>
          <div>
            <h2 id="memo-title" className={styles.title}>Памятка модератору</h2>
            <p className={styles.subject}>{title || 'Кампания без названия'}</p>
          </div>
          <button type="button" className={styles.close} onClick={close} disabled={saving} aria-label="Закрыть">
            <Icon name="close" size={18} />
          </button>
        </header>

        {original === null ? (
          error ? (
            <>
              <p className={ui.errorBanner} role="alert">{error}</p>
              <button type="button" className={ui.btnSecondary} onClick={() => setAttempt((n) => n + 1)}>
                Повторить
              </button>
            </>
          ) : <p className={ui.hint} role="status">Загружаем памятку…</p>
        ) : (
          <>
            <label className={ui.label} htmlFor="memo-text">Что проверить в ролике</label>
            <textarea
              id="memo-text"
              className={ui.textarea}
              rows={5}
              value={draft}
              onChange={(event) => { setDraft(event.target.value); setError(''); }}
              maxLength={MEMO_LIMIT}
              placeholder="Баннер со звуком в первой половине ролика. Сверить географию и просмотры по записи экрана."
              aria-describedby="memo-hint"
              disabled={saving}
              autoFocus
            />
            <span className={ui.hint} id="memo-hint">
              {draft.length} / {MEMO_LIMIT} · Бот покажет памятку только модераторам в новых заявках этого оффера.
            </span>
            <FieldError>{error}</FieldError>
            <div className={styles.actions}>
              {original && !removing && (
                <button type="button" className={ui.linkMuted} onClick={() => { setDraft(''); setError(''); }} disabled={saving}>
                  Очистить
                </button>
              )}
              <button type="button" className={ui.btnGhost} onClick={close} disabled={saving}>Отмена</button>
              <button type="submit" className={removing ? ui.btnDanger : ui.btnPrimary} disabled={!canSave}>
                {saving ? 'Сохраняем…' : removing ? 'Удалить памятку' : 'Сохранить'}
              </button>
            </div>
          </>
        )}
      </form>
    </dialog>
  );
};

const CampaignMemo = ({ campaignId, title, disabled }) => {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  if (!campaignId || !['ADMIN', 'SUPER_ADMIN'].includes(user?.role)) return null;

  return (
    <>
      <button
        type="button"
        className={`${ui.btnSecondary} ${ui.btnSmall}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        disabled={disabled}
      >
        Памятка модератору
      </button>
      {open && <MemoDialog key={campaignId} campaignId={campaignId} title={title} onClose={() => setOpen(false)} />}
    </>
  );
};

export default CampaignMemo;
