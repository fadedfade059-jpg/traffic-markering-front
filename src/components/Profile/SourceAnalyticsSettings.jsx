import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../apiClient';
import { forgetVisit } from '../../shared/trafficSource.mjs';
import ui from '../../shared/ui.module.css';

export default function SourceAnalyticsSettings() {
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiClient.api.sourceAnalyticsEnabled()
      .then(({ data }) => {
        if (!cancelled) setStatus(data === true ? 'enabled' : 'off');
      })
      .catch(() => {
        if (!cancelled) setStatus('unavailable');
      });
    return () => { cancelled = true; };
  }, [attempt]);

  const revoke = async () => {
    setStatus('saving');
    try {
      await apiClient.api.revokeSourceAnalytics();
      forgetVisit();
      setStatus('revoked');
    } catch {
      setStatus('failed');
    }
  };

  if (status === 'loading' || status === 'off') return null;
  return (
    <section className={ui.page} aria-labelledby="source-analytics-title">
      <div className={ui.card}>
        <h2 className={ui.cardTitle} id="source-analytics-title">Аналитика источника регистрации</h2>
        {status === 'unavailable' ? (
          <>
            <p className={ui.hint}>Не удалось проверить настройки аналитики.</p>
            <button type="button" className={ui.btnSecondary} onClick={() => {
              setStatus('loading');
              setAttempt((value) => value + 1);
            }}>Повторить</button>
          </>
        ) : status === 'revoked' ? (
          <p role="status">Связь аккаунта с источником удалена.</p>
        ) : (
          <>
            <p className={ui.subtitle}>
              Вы разрешили учитывать регистрацию и действия в Offer в статистике ссылки.
              Если отозвать <Link to="/info/consent">согласие</Link>, мы удалим связь аккаунта с источником.
              Ваши работы и доступ к сервису сохранятся.
            </p>
            {status === 'failed' && <p className={ui.errorText} role="alert">Не удалось отозвать согласие. Повторите попытку.</p>}
            <button type="button" className={ui.btnSecondary} disabled={status === 'saving'} onClick={revoke}>
              {status === 'saving' ? 'Удаляем связь…' : 'Отозвать согласие на аналитику'}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
