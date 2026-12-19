import React, { useState } from 'react';
import apiClient from '../../apiClient';
import useLiveOperations from '../../shared/useLiveOperations';
import TelegramConnect from '../Profile/TelegramConnect';
import { Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import styles from './FinancePayouts.module.css';

const request = () => apiClient.api.payoutBot();

const PayoutBot = () => {
  const [connecting, setConnecting] = useState(false);
  const { data: bot, loading, pageError, load } = useLiveOperations(
    request, 'Не удалось проверить подключение Telegram', () => true
  );

  if (loading) return null;
  if (pageError) return <Retry onRetry={load}>{pageError}</Retry>;
  const username = bot?.botUsername?.replace(/^@/, '');
  if (!username || !/^\w+$/.test(username)) {
    return <p className={ui.hint}>Уведомления отключены. Бот модерации не настроен.</p>;
  }

  return (
    <aside className={styles.bot}>
      <div>
        <strong>Выплаты в Telegram</strong>
        <p>
          {bot.linked
            ? 'Откройте бота модерации и нажмите «Запустить», чтобы получать заявки и напоминания.'
            : 'Привяжите свой аккаунт Telegram. Затем запустите бота модерации для заявок и напоминаний.'}
        </p>
      </div>
      {bot.linked ? (
        <a
          className={ui.btnSecondary}
          href={`https://t.me/${username}?start=payouts`}
          target="_blank"
          rel="noreferrer"
        >
          Открыть бота
        </a>
      ) : connecting ? (
        <TelegramConnect onLinked={load} />
      ) : (
        <button type="button" className={ui.btnSecondary} onClick={() => setConnecting(true)}>
          Настроить Telegram
        </button>
      )}
    </aside>
  );
};

export default PayoutBot;
