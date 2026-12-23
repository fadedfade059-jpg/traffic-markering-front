import React, { useEffect, useRef, useState } from 'react';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { isMiniApp, webApp } from '../../shared/miniApp';
import Icon from '../shared/Icon/Icon';
import { digestRange, moscowToday, rangeError } from './digestRange.mjs';
import { digestStatusView, digestTimestamp } from './digestStatus.mjs';
import ui from '../../shared/ui.module.css';
import styles from '../shared/ModerationDialog.module.css';
import css from './DailyDigest.module.css';

const displayDate = (day) => day.split('-').reverse().join('.');
const presets = { today: 'Сегодня', yesterday: 'Вчера', week: '7 дней', month: '30 дней' };

// Открываем вкладку в момент клика, пока браузер разрешает это сделать.
// При блокировке остаётся обычная одноразовая ссылка в диалоге.
async function connect() {
  const app = isMiniApp() && webApp();
  let popup;
  if (!app?.openTelegramLink) {
    try {
      popup = window.open('about:blank', '_blank');
      if (popup) popup.opener = null;
    } catch {
      popup?.close();
      popup = null;
    }
  }
  let invite;
  try {
    const { data } = await apiClient.api.startDigest();
    if (new URL(data.url).protocol !== 'https:') throw new Error('Не удалось получить ссылку на бота.');
    invite = data;
  } catch (e) {
    popup?.close();
    throw e;
  }
  try {
    if (app?.openTelegramLink) app.openTelegramLink(invite.url);
    else if (popup && !popup.closed) popup.location.replace(invite.url);
  } catch {
    popup?.close();
  }
  return invite;
}

function DigestPeriod({ range, busy, onChange }) {
  const today = moscowToday();
  const validation = rangeError(range, today);
  return (
    <div className={css.period}>
      <h3>Разовая сводка</h3>
      <div role="group" aria-label="Период сводки" className={css.presets}>
        {Object.entries(presets).map(([key, label]) => {
          const dates = digestRange(key, today);
          const active = dates.from === range.from && dates.to === range.to;
          return (
            <button type="button" className={active ? ui.chipActive : ui.chip}
              key={key} aria-pressed={active} disabled={busy} onClick={() => onChange(digestRange(key))}>
              {label}
            </button>
          );
        })}
      </div>
      <div className={css.dates}>
        {[['from', 'С'], ['to', 'По']].map(([key, label]) => (
          <label key={key}>
            <span className={ui.label}>{label}</span>
            <input type="date" className={ui.input} max={today} value={range[key]} disabled={busy}
              onChange={(e) => onChange({ ...range, [key]: e.target.value })} />
          </label>
        ))}
      </div>
      <p className={ui.hint}>Обе даты включительно по Москве, до 365 дней. За сегодня доступны данные на момент отправки.</p>
      {validation && <p role="alert" className={ui.errorText}>{validation}</p>}
    </div>
  );
}

function useDigestStatus(enabled, inDialog) {
  const [status, setStatus] = useState(null);
  const [statusError, setStatusError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!enabled) {
      if (!inDialog) setStatus(null);
      return;
    }
    let active = true;
    let timer;
    const refresh = async () => {
      try {
        const { data } = await apiClient.api.digestStatus();
        if (!active) return;
        if (!data || typeof data !== 'object' || Array.isArray(data)
          || (data.connected != null && data.connected !== Boolean(data.recipient))) {
          throw new Error('Не удалось проверить подписку');
        }
        setStatusError('');
        setStatus(inDialog ? data : digestStatusView(data));
        if (inDialog && data.expiresAt && !data.pendingId) {
          timer = setTimeout(refresh, 4000);
        } else if (data.expiresAt) {
          const expiresIn = digestTimestamp(data.expiresAt) - Date.now();
          if (expiresIn > 0) timer = setTimeout(refresh, Math.min(expiresIn + 1000, 10 * 60 * 1000));
        }
      } catch (e) {
        if (!active) return;
        setStatus(null);
        setStatusError(errorMessage(e, 'Не удалось проверить подписку'));
      }
    };
    const onFocus = () => { if (!document.hidden) setRevision((n) => n + 1); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    refresh();
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [enabled, inDialog, revision]);

  return { status, setStatus, statusError, reload: () => setRevision((n) => n + 1) };
}

function Subscription({ onClose }) {
  const dialog = useRef(null);
  const [invite, setInvite] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const busy = pendingAction !== null;
  const [error, setError] = useState('');
  const [range, setRange] = useState(() => digestRange('yesterday'));
  const [sent, setSent] = useState('');
  const { status, setStatus, statusError, reload } = useDigestStatus(!busy, true);
  const view = digestStatusView(status);
  const waiting = !!status?.expiresAt && !status.pendingId;
  const currentInvite = invite && waiting && digestTimestamp(invite.expiresAt) === digestTimestamp(status.expiresAt);

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  const change = async (action) => {
    if (busy) return;
    setError('');
    setSent('');
    setPendingAction(action);
    try {
      if (action === 'connect') {
        const data = await connect();
        setInvite(data);
        setStatus({ ...status, pendingRecipient: null, pendingId: null, expiresAt: data.expiresAt });
      } else if (action === 'confirm') {
        const { data } = await apiClient.api.confirmDigest(status.pendingId);
        setStatus(data);
      } else if (action === 'send') {
        if (!status.recipient || rangeError(range)) return;
        await apiClient.api.sendDigest(range);
        const dates = range.from === range.to ? displayDate(range.from)
          : displayDate(range.from) + ' — ' + displayDate(range.to);
        setSent(`Сводка за ${dates} отправлена в Telegram · ${status.recipient}`);
      } else {
        await apiClient.api.disableDigest();
        setStatus(null);
        setInvite(null);
      }
    } catch (e) {
      setError(errorMessage(e, action === 'send' ? 'Не удалось отправить сводку' : 'Не удалось изменить подписку'));
    } finally {
      setPendingAction(null);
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
          {!status && !statusError && <p className={ui.hint}>Проверяем подписку…</p>}
          {status && !status.botUsername && <p className={ui.errorText}>Бот модерации сейчас недоступен.</p>}
          {status?.recipient ? (
            <>
              <strong>{view.title}</strong>
              <p className={styles.subject}>{status.recipient}</p>
              {view.delivery && (
                <div className={css.delivery}>
                  <strong>{view.delivery}</strong>
                  {view.attempts && <div>Попыток отправки — {view.attempts} из 3</div>}
                  {view.retry && <div>{view.retry}</div>}
                  <div>Время указано по расписанию. Разовые отправки здесь не учитываются.</div>
                </div>
              )}
              <p className={ui.hint}>
                В боте <code>/digest</code> покажет сводку за вчера и кнопки выбора периода.
                Для своих дат отправьте <code>/digest 01.12.2026 15.12.2026</code>.
              </p>
            </>
          ) : status?.pendingRecipient ? (
            <>
              <strong>{status.pendingRecipient}</strong>
              <p className={styles.subject}>Подтвердите, только если это ваш аккаунт. В этот чат будет приходить аналитика площадки.</p>
            </>
          ) : waiting ? (
            <p className={ui.hint}>
              Нажмите «Запустить» в Telegram. Если этот аккаунт уже привязан к профилю, сводка подключится автоматически.
              Иначе вернитесь сюда и подтвердите получателя. Ссылка действует 10 минут. Никому её не пересылайте.
            </p>
          ) : status?.botUsername && (
            <p className={ui.hint}>
              Бот @{status.botUsername} пришлёт статистику в личный чат. Нажмите «Подключить сводку», затем «Запустить» в Telegram.
              Если Telegram уже привязан к профилю, подключиться можно и прямо в боте по команде <code>/digest</code>.
            </p>
          )}
        </div>
        {status?.recipient && status.botUsername && (
          <DigestPeriod range={range} busy={busy}
            onChange={(value) => { setRange(value); setSent(''); setError(''); }} />
        )}
        {status?.recipient && sent && <p role="status" className={ui.success}>{sent}</p>}
        {(error || statusError) && <p role="alert" className={ui.errorBanner}>{error || statusError}</p>}
        <div className={styles.actions}>
          {(waiting || error || statusError || status?.recipient) && (
            <button type="button" className={ui.btnGhost} disabled={busy}
              onClick={() => { setError(''); reload(); }}>Обновить</button>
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
          {status?.recipient && status.botUsername && (
            <button type="button" className={ui.btnPrimary} disabled={busy || !!rangeError(range) || !!statusError}
              onClick={() => change('send')}>
              {pendingAction === 'send' ? 'Отправляем…' : 'Отправить в Telegram'}
            </button>
          )}
          {status?.botUsername && !status.recipient && !status.pendingId && (
            currentInvite ? (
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
  const { status, statusError } = useDigestStatus(!open, false);
  return (
    <>
      <div className={css.entry}>
        <button type="button" className={ui.btnSecondary} onClick={() => setOpen(true)} aria-haspopup="dialog">
          <Icon name="bell" size={16} /> Сводка в Telegram
        </button>
        <div className={css.caption} role="status">
          {statusError ? 'Статус подписки недоступен' : status?.title || 'Проверяем подписку…'}
          {status?.delivery && <div>{status.delivery}</div>}
        </div>
      </div>
      {open && <Subscription onClose={() => setOpen(false)} />}
    </>
  );
}
