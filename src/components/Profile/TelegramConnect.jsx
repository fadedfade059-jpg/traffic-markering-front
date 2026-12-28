import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import ui from '../../shared/ui.module.css';
import styles from './LoginSettings.module.css';

const http = apiClient.instance;
const telegramLinkApi = {
  status: () => http.get('/api/studio/telegram/link').then((r) => r.data),
  link: () => http.post('/api/studio/telegram/link').then((r) => r.data),
  unlink: () => http.delete('/api/studio/telegram/link'),
};

/**
 * Привязка Telegram для любой роли: через бота приходят уведомления о роликах и вход без почты.
 * Ссылка в бота готовится заранее — это обычная ссылка, браузер не блокирует её как всплывающее окно.
 */
const TelegramConnect = ({ telegramOnly, onLinked }) => {
  const [status, setStatus] = useState(null);
  const [statusFailed, setStatusFailed] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const [linkUrl, setLinkUrl] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      telegramLinkApi
        .status()
        .then((s) => {
          setStatusFailed(false);
          setStatus(s);
          return s;
        })
        .catch(() => {
          setStatusFailed(true);
          return null;
        }),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  // Для финансовых уведомлений требуется подтверждённая привязка.
  const linked = Boolean(status?.linked && (!onLinked || status.linkedAt));
  const needsLink = Boolean(status?.botEnabled && !linked);
  useEffect(() => {
    if (!needsLink) {
      setLinkUrl(null);
      return undefined;
    }
    let timer;
    let cancelled = false;
    const prepare = () =>
      telegramLinkApi
        .link()
        .then((link) => {
          if (cancelled) return;
          setLinkFailed(false);
          setLinkUrl(link.url);
          const left = new Date(link.expiresAt).getTime() - Date.now() - 2 * 60 * 1000;
          timer = setTimeout(prepare, Math.max(left, 30 * 1000));
        })
        .catch(() => {
          if (cancelled) return;
          setLinkFailed(true);
          setLinkUrl(null);
          timer = setTimeout(prepare, 30 * 1000);
        });
    prepare();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [needsLink]);

  // После Start в боте статус подтягивается сам
  useEffect(() => {
    if (!waiting) return undefined;
    const check = () =>
      load().then((s) => {
        if (s?.linked && (!onLinked || s.linkedAt)) {
          setWaiting(false);
          toast.success('Telegram привязан');
        }
      });
    const timer = setInterval(check, 3000);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [waiting, load, onLinked]);

  useEffect(() => {
    if (linked) onLinked?.();
  }, [linked, onLinked]);

  if (onLinked && !status) {
    return statusFailed ? (
      <button type="button" className={ui.btnSecondary} onClick={load}>
        Повторить проверку Telegram
      </button>
    ) : <span className={ui.hint}>Проверяем Telegram…</span>;
  }

  if (onLinked && status && !status.botEnabled) {
    return <span className={ui.hint}>Бот для привязки Telegram не настроен.</span>;
  }
  if (!status || !status.botEnabled) return null;

  const unlink = async () => {
    setBusy(true);
    try {
      await telegramLinkApi.unlink();
      toast.success('Telegram отвязан');
      await load();
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось отвязать Telegram'));
    } finally {
      setBusy(false);
    }
  };

  const connect = (
    <>
      <div className={styles.actions}>
        {linkUrl ? (
          <a
            className={ui.btnPrimary}
            href={linkUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => setWaiting(true)}
          >
            {waiting ? 'Открыть бота ещё раз' : 'Привязать Telegram'}
          </a>
        ) : (
          <button type="button" className={ui.btnPrimary} disabled>
            Привязать Telegram
          </button>
        )}
      </div>
      {waiting && <p className={ui.muted}>Нажмите Start в боте — статус обновится сам.</p>}
    </>
  );

  if (onLinked && linkFailed) {
    return <span className={ui.hint}>Не удалось получить ссылку. Повторим через 30 секунд.</span>;
  }
  if (onLinked) return linked ? null : connect;

  return (
    <div className={styles.telegram}>
      <h3 className={styles.subTitle}>Telegram</h3>
      {status.linked ? (
        <>
          <p className={ui.muted}>
            Привязан{status.telegramUsername ? ` @${status.telegramUsername}` : ''}. Бот присылает уведомления о
            роликах, а войти можно кнопкой «Войти через Telegram» или прямо из бота.
          </p>
          <div className={styles.actions}>
            {status.botUrl && (
              <a className={ui.btnSecondary} href={status.botUrl} target="_blank" rel="noreferrer">
                Открыть бота
              </a>
            )}
            {!telegramOnly && (
              <button type="button" className={ui.btnGhost} disabled={busy} onClick={unlink}>
                Отвязать
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className={ui.muted}>
            Привяжите Telegram — бот будет сообщать о новых роликах и решениях по ним, а входить можно без кода
            из письма.
          </p>
          {connect}
        </>
      )}
    </div>
  );
};

export default TelegramConnect;
