import React, { useState } from 'react';
import { errorMessage } from '../../shared/auth';
import { PAYOUT_NOTIFICATIONS } from '../../shared/payoutTiming.mjs';
import { normalizeChatCode, validChatCode, payoutChatUrl } from './payoutChat.mjs';
import ui from '../../shared/ui.module.css';
import styles from './FinancePayouts.module.css';

export default function PayoutConnection({ bot, connect, confirm, disconnect, reload }) {
  const [invite, setInvite] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const url = payoutChatUrl(bot.botUsername);
  const pending = Boolean(invite || bot.awaitingCode);
  if (!url) return <p className={ui.hint}>Уведомления отключены. Бот модерации не настроен.</p>;

  const act = async (action) => {
    if (busy) return;
    setBusy(true);
    setProblem('');
    try {
      if (action === 'start') {
        setInvite(await connect(bot.botUsername));
        await reload();
      } else {
        if (action === 'confirm') await confirm(code);
        else await disconnect();
        setInvite('');
        await reload();
      }
      setCode('');
    } catch (err) {
      setProblem(errorMessage(err, 'Проверьте подключение и запросите новую ссылку.'));
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className={styles.bot} aria-label="Выплаты в Telegram">
      <div>
        <strong>Выплаты в Telegram</strong>
        <p>{bot.linked
          ? 'Чат выплат подключён. Команда /payouts открывает очередь заявок.'
          : pending
            ? 'Нажмите «Запустить» в личном чате бота модерации и введите здесь 8 цифр. Код действует 10 минут с момента создания ссылки. Никому его не сообщайте.'
            : 'Можно подключить Telegram, через который вы входите в другую учётку Offer.'}</p>
        <p>{PAYOUT_NOTIFICATIONS}</p>
        <p>Подключение выплат не меняет вход в Offer.</p>
      </div>
      {bot.linked ? (
        <div className={styles.chatActions}>
          <a className={ui.btnSecondary} href={url} target="_blank" rel="noopener noreferrer">Открыть бота</a>
          <button type="button" className={ui.btnSecondary} disabled={busy}
            onClick={() => {
              if (window.confirm('Отключить выплаты в этом чате? Доступ к очереди и уведомления прекратятся.')) act('disconnect');
            }}>Отключить</button>
        </div>
      ) : pending ? (
        <form className={styles.chatActions} onSubmit={(event) => {
          event.preventDefault();
          if (validChatCode(code)) act('confirm');
        }}>
          {invite && !bot.awaitingCode && <a className={ui.btnSecondary} href={invite} target="_blank"
            rel="noopener noreferrer">Открыть бота</a>}
          <input className={ui.input} type="text" inputMode="numeric" autoComplete="one-time-code"
            placeholder="Код из Telegram" aria-label="Код из Telegram" disabled={busy}
            value={code} onChange={(event) => {
              setCode(normalizeChatCode(event.target.value));
              setProblem('');
            }} />
          <button type="submit" className={ui.btnPrimary} disabled={busy || !validChatCode(code)}>Подтвердить</button>
          <button type="button" className={ui.btnSecondary} disabled={busy} onClick={() => act('start')}>
            Новая ссылка
          </button>
        </form>
      ) : (
        <button type="button" className={ui.btnSecondary} disabled={busy} onClick={() => act('start')}>
          Подключить Telegram
        </button>
      )}
      {problem && <span role="alert" className={ui.errorText}>{problem}</span>}
    </aside>
  );
}
