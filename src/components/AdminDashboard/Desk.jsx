import React from 'react';
import Icon from '../shared/Icon/Icon';
import ui from '../../shared/ui.module.css';
import styles from './Desk.module.css';

export const metrics = `${ui.grid4} ${styles.metrics}`;

export default function Desk({ className = '', ...props }) {
  return <div className={`${ui.page} ${styles.desk} ${className}`} {...props} />;
}

export function Empty({ title, icon = 'search', children, reset, label = 'Сбросить фильтры' }) {
  return (
    <div className={styles.state} role="status">
      <Icon name={icon} className={styles.symbol} size={22} />
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {reset && <button type="button" className={ui.btnSecondary} onClick={reset}>{label}</button>}
    </div>
  );
}

export function Retry({ onRetry, children }) {
  const [busy, setBusy] = React.useState(false);
  const retry = async () => {
    setBusy(true);
    try {
      await onRetry();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.retry} role="alert">
      <span>{children}</span>
      <button type="button" onClick={retry} className={ui.btnSecondary} disabled={busy}>
        <Icon name="refresh" size={16} /> {busy ? 'Загрузка…' : 'Повторить'}
      </button>
    </div>
  );
}
