import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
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

export function TrafficConsentSync() {
  useEffect(() => {
    const sync = (event) => {
      if (event.key === jwt_key && event.newValue && event.newValue === apiClient.getToken()) forgetVisit();
      else syncTrafficChoice(event);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  return null;
}

export default function TrafficConsent({ inline = false }) {
  const show = useSyncExternalStore(subscribeTraffic, needsTrafficConsent);
  const { pathname } = useLocation();
  const prompt = useRef(null);
  useLayoutEffect(() => {
    if (inline && show && prompt.current?.getBoundingClientRect().top < 0) {
      prompt.current.scrollIntoView({ block: 'nearest' });
    }
  }, [inline, show, pathname]);

  if (!show || (!inline && /^\/(login|register|auth\/telegram)\/?$/i.test(pathname))) return null;
  return (
    <aside ref={prompt} className={inline ? styles.inline : styles.banner} aria-label="Согласие на аналитику">
      <div className={styles.content}>
        <p>
          Можно связать вашу регистрацию и дальнейшие действия в Offer с этой ссылкой?
          Это поможет оценить источник. Продолжить можно и без согласия.{' '}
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
