import React, { useEffect, useRef, useState } from 'react';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import Icon from '../shared/Icon/Icon';
import ui from '../../shared/ui.module.css';
import styles from '../shared/ModerationDialog.module.css';

const timestamp = (value) => typeof value === 'number' ? Math.round(value * 1000) : Date.parse(value);

function Subscription({ onClose }) {
  const dialog = useRef(null);
  const [status, setStatus] = useState(null);
  const [invite, setInvite] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const waiting = !!status?.expiresAt && !status.pendingId;

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (busy) return;
    let active = true;
    let timer;
    const refresh = async () => {
      try {
        const { data } = await apiClient.api.digestStatus();
        if (!active) return;
        setStatus(data);
        setInvite((current) => current && !data.pendingId && data.expiresAt
          && timestamp(current.expiresAt) === timestamp(data.expiresAt) ? current : null);
        if (data.expiresAt && !data.pendingId) timer = setTimeout(refresh, 4000);
      } catch (e) {
        if (active) setError(errorMessage(e, 'Не удалось проверить подписку'));
      }
    };
    refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [busy, revision]);

  const change = async (action) => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (action === 'connect') {
        const { data } = await apiClient.api.startDigest();
        setInvite(data);
        setStatus({ ...status, pendingRecipient: null, pendingId: null, expiresAt: data.expiresAt });
      } else if (action === 'confirm') {
        const { data } = await apiClient.api.confirmDigest(status.pendingId);
        setStatus(data);
      } else {
        await apiClient.api.disableDigest();
        setStatus({ botUsername: status.botUsername });
        setInvite(null);
      }
    } catch (e) {
      setError(errorMessage(e, 'Не удалось изменить подписку'));
    } finally {
      setBusy(false);
    }
  };

  const close = (e) => {
    e.preventDefault();
    if (!busy) onClose();
  };

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="digest-title"
      onCancel={close} onClick={(event) => event.target === dialog.current && close(event)}>
      <div className={styles.body}>
        <header className={styles.head}>
          <div>
            <h2 className={styles.title} id="digest-title">Сводка в Telegram</h2>
            <p className={styles.subject}>Ежедневно в 10:00 по Москве за предыдущий день</p>
          </div>
          <button type="button" className={styles.close} disabled={busy} onClick={close} aria-label="Закрыть">
            <Icon name="close" size={18} />
          </button>
        </header>
        <div aria-live="polite">
          {!status && !error && <p className={ui.hint}>Проверяем подписку…</p>}
          {status && !status.botUsername && <p className={ui.errorText}>Бот модерации пока не подключён.</p>}
          {status?.recipient ? (
            <>
              <strong>Подключено</strong>
              <p className={styles.subject}>{status.recipient}</p>
              <p className={ui.hint}>Отправьте боту команду <code>/digest</code>, чтобы сразу увидеть сводку за вчера.</p>
            </>
          ) : status?.pendingRecipient ? (
            <>
              <strong>{status.pendingRecipient}</strong>
              <p className={styles.subject}>Подтвердите, только если это ваш аккаунт. В этот чат будет приходить аналитика площадки.</p>
            </>
          ) : waiting ? (
            <p className={ui.hint}>
              Откройте бота, нажмите «Запустить» и вернитесь сюда для подтверждения.
              Ссылка действует 10 минут. Никому её не пересылайте.
            </p>
          ) : status?.botUsername && (
            <p className={ui.hint}>
              Бот @{status.botUsername} пришлёт в личный чат статистику по роликам, просмотрам,
              привязкам аккаунтов и переходам. Получателя нужно подтвердить на сайте.
            </p>
          )}
          {error && <p role="alert" className={ui.errorBanner}>{error}</p>}
        </div>
        <div className={styles.actions}>
          {(waiting || error) && (
            <button type="button" className={ui.btnGhost} disabled={busy}
              onClick={() => { setError(''); setRevision((n) => n + 1); }}>Обновить</button>
          )}
          {(status?.recipient || status?.expiresAt) && (
            <button type="button" className={ui.btnGhost} disabled={busy} onClick={() => change('off')}>
              {status.recipient ? 'Отключить' : 'Отменить привязку'}
            </button>
          )}
          {status?.pendingId && (
            <button type="button" className={ui.btnPrimary} disabled={busy} onClick={() => change('confirm')}>
              Подтвердить получателя
            </button>
          )}
          {status?.botUsername && !status.recipient && !status.pendingId && (
            invite ? (
              <a href={invite.url} className={ui.btnPrimary} rel="noopener noreferrer" target="_blank">Открыть бота</a>
            ) : (
              <button type="button" className={ui.btnPrimary} disabled={busy} onClick={() => change('connect')}>
                {waiting ? 'Получить новую ссылку' : 'Подключить сводку'}
              </button>
            )
          )}
        </div>
      </div>
    </dialog>
  );
}

export default function DailyDigest() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={ui.btnSecondary} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="bell" size={16} /> Сводка в Telegram
      </button>
      {open && <Subscription onClose={() => setOpen(false)} />}
    </>
  );
}
