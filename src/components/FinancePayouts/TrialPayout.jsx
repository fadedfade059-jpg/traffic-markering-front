import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { networkTitle, PAYOUT_NETWORKS } from '../../shared/payout.mjs';
import ui from '../../shared/ui.module.css';
import styles from './FinancePayouts.module.css';

const TrialPayout = ({ linked, botAvailable, active, disabled }) => {
  const navigate = useNavigate();
  const [network, setNetwork] = useState('TRC20');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const create = async (event) => {
    event.preventDefault();
    if (busy || disabled || active) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await apiClient.api.trialPayout({ network });
      if (!data?.transaction?.publicId || data.transfer?.trial !== true) {
        throw new Error('Обновите список заявок и проверьте, появился ли тест.');
      }
      navigate(`/app/finance/payouts/${data.transaction.publicId}`);
    } catch (err) {
      setError(errorMessage(err, 'Не удалось создать тестовую заявку'));
    } finally {
      setBusy(false);
    }
  };

  if (active) {
    return (
      <aside className={styles.trial}>
        <div>
          <strong>Тестовая выплата № {active.publicId} · {networkTitle(active.network)}</strong>
          <p>Чтобы проверить другую сеть, завершите эту тестовую выплату или отклоните её до отправки.</p>
        </div>
        <Link className={ui.btnSecondary} to={`/app/finance/payouts/${active.publicId}`}>
          Открыть тестовую заявку
        </Link>
      </aside>
    );
  }

  return (
    <form className={styles.trial} onSubmit={create} aria-label="Тестовая выплата">
      <div>
        <strong>Проверка на 100 $</strong>
        <p>Проверьте комиссии и смену статусов без списания денег. Срок тестовой отправки — 72 часа с подачи заявки.</p>
        <p>
          {botAvailable ? (
            <>
              {linked
                ? 'Чат выплат подключён.'
                : 'Чтобы проверить уведомления, подключите чат выплат выше.'}
              {' '}Ваша тестовая заявка придёт только в ваш Telegram.
            </>
          ) : 'Бот отключён. Заявку можно проверить на сайте.'}
        </p>
      </div>
      <div className={styles.trialActions}>
        <label>
          <span className={ui.label}>Сеть вывода</span>
          <select className={ui.input} disabled={busy || disabled} value={network}
            onChange={(event) => { setNetwork(event.target.value); setError(''); }}>
            {PAYOUT_NETWORKS.map((value) => <option key={value} value={value}>{networkTitle(value)}</option>)}
          </select>
        </label>
        <button type="submit" className={ui.btnPrimary} disabled={busy || disabled}>
          {busy ? 'Создаём…' : 'Тестовая выплата'}
        </button>
      </div>
      {error && <span role="alert" className={ui.errorText}>{error}</span>}
    </form>
  );
};

export default TrialPayout;
