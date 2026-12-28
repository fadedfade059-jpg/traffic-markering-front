import React from 'react';
import apiClient from '../../apiClient';
import useLiveOperations from '../../shared/useLiveOperations';
import { isMiniApp, webApp } from '../../shared/miniApp';
import TrialPayout from './TrialPayout';
import PayoutConnection from './PayoutConnection';
import { payoutChatUrl } from './payoutChat.mjs';
import { Retry } from '../AdminDashboard/Desk';

const request = () => apiClient.api.payoutBot();

async function connect(username) {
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
  let url;
  try {
    const { data } = await apiClient.api.connectPayoutChat();
    url = data?.start && payoutChatUrl(username, data.start);
    if (!url) throw new Error('Не удалось получить ссылку на бота выплат.');
  } catch (error) {
    popup?.close();
    throw error;
  }
  try {
    if (app?.openTelegramLink) app.openTelegramLink(url);
    else if (popup && !popup.closed) popup.location.replace(url);
  } catch {
    popup?.close();
  }
  return url;
}

const PayoutBot = ({ activeTrial, disabled }) => {
  const { data: bot, loading, pageError, load } = useLiveOperations(
    request, 'Не удалось проверить подключение Telegram', () => true
  );

  if (loading) return null;
  if (pageError || !bot) return <Retry onRetry={load}>{pageError || 'Не удалось получить статус бота'}</Retry>;
  return (
    <>
      <PayoutConnection bot={bot} connect={connect} reload={load}
        confirm={(code) => apiClient.api.confirmPayoutChat({ code })}
        disconnect={() => apiClient.api.disconnectPayoutChat()} />
      {bot.trialEnabled && (
        <TrialPayout linked={bot.linked} botAvailable={Boolean(payoutChatUrl(bot.botUsername))}
          active={activeTrial} disabled={disabled} />
      )}
    </>
  );
};

export default PayoutBot;
