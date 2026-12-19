import React, { useState } from 'react';
import apiClient from '../../apiClient';
import useLiveOperations from '../../shared/useLiveOperations';
import TelegramConnect from '../Profile/TelegramConnect';
import TrialPayout from './TrialPayout';
import { Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import styles from './FinancePayouts.module.css';

const request = () => apiClient.api.payoutBot();

const PayoutBot = ({ activeTrial, disabled }) => {
  const [connecting, setConnecting] = useState(false);
  const { data: bot, loading, pageError, load } = useLiveOperations(
    request, 'Не удалось проверить подключение Telegram', () => true
  );

  if (loading) return null;
  if (pageError) return <Retry onRetry={load}>{pageError}</Retry>;
  const username = bot?.botUsername?.replace(/^@/, '');
  const botAvailable = Boolean(username && /^\w+$/.test(username));

  return (
    <>
      {!botAvailable ? (
        <p className={ui.hint}>Уведомления отключены. Бот модерации не настроен.</p>
      ) : (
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
      )}
      {bot?.trialEnabled && (
        <TrialPayout linked={bot.linked} botAvailable={botAvailable} active={activeTrial} disabled={disabled} />
      )}
    </>
  );
};

export default PayoutBot;
