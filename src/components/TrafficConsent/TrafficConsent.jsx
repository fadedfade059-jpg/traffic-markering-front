import React, { useEffect, useSyncExternalStore } from 'react';
import apiClient, { jwt_key } from '../../apiClient';
import {
  chooseTrafficConsent,
  forgetVisit,
  needsTrafficConsent,
  subscribeTraffic,
  syncTrafficChoice,
} from '../../shared/trafficSource.mjs';
import ui from '../../shared/ui.module.css';
import styles from './TrafficConsent.module.css';

export default function TrafficConsent() {
  const show = useSyncExternalStore(subscribeTraffic, needsTrafficConsent);
  useEffect(() => {
    const sync = (event) => {
      if (event.key === jwt_key && event.newValue && event.newValue === apiClient.getToken()) forgetVisit();
      else syncTrafficChoice(event);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  if (!show) return null;
  return (
    <aside className={styles.banner} aria-label="Согласие на аналитику">
      <div className={styles.content}>
        <p>
          Разрешите связать переход по ссылке с регистрацией и дальнейшей активностью в Offer,
          чтобы оценить источник? Можно отказаться и пользоваться сайтом как обычно.{' '}
          <a href="/info/consent" target="_blank" rel="noreferrer">Условия</a>
        </p>
        <div className={styles.actions}>
          <button type="button" className={ui.btnSecondary} onClick={() => chooseTrafficConsent(true)}>
            Разрешить аналитику
          </button>
          <button type="button" className={ui.btnSecondary} onClick={() => chooseTrafficConsent(false)}>
            Отказаться
          </button>
        </div>
      </div>
    </aside>
  );
}
