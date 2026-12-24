import React, { useCallback, useEffect, useRef, useState } from 'react';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { formatDate } from '../../shared/dictionaries';
import { payoutAddressError } from '../../shared/payout.mjs';
import { useCooldown } from '../../shared/useCooldown';
import useCountdown, { formatCountdown } from '../../shared/useCountdown';
import { Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import s from './FinanceTopUps.module.css';

const Address = ({ value }) => <code className={s.address}>{value || 'Не задан'}</code>;
const validVersion = data => Number.isSafeInteger(data?.version) && data.version >= 0;

export default function TopUpAddress() {
  const [current, setCurrent] = useState(null);
  const [editing, setEditing] = useState(false);
  const [candidate, setCandidate] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const revision = useRef(0);
  const remaining = useCountdown(challenge?.expiresAt);
  const cooldown = useCooldown();
  const address = candidate.trim();

  const load = useCallback(async () => {
    const id = ++revision.current;
    try {
      const { data } = await apiClient.api.topUpAddress({ timeout: 10000 });
      if (id !== revision.current) return;
      if (!validVersion(data)) throw new Error();
      setCurrent(data);
    } catch {
      if (id !== revision.current) return;
      setCurrent(null);
      setError('Не удалось загрузить текущий адрес для пополнений.');
    }
  }, []);

  useEffect(() => {
    load();
    return () => { revision.current++; };
  }, [load]);

  const reset = () => {
    setCandidate('');
    setEditing(false);
    setChallenge(null);
    setCode('');
    setError('');
    setNotice('');
  };

  const submit = async (event, resend = false) => {
    event.preventDefault();
    if (lock.current || !current) return;
    const confirming = challenge && !resend;
    if (confirming && (remaining <= 0 || !/^[0-9]{8}$/.test(code))) return;
    if (!confirming) {
      if (cooldown.active) return;
      const invalid = payoutAddressError('TRC20', address);
      if (invalid) return setError(invalid);
      if (address === current.address) return setError('Этот адрес уже установлен.');
    }
    lock.current = true;
    setBusy(true);
    setError('');
    const id = ++revision.current;
    try {
      if (!confirming) {
        const payload = { address, expectedVersion: current.version };
        const { data } = await apiClient.api.requestTopUpAddress(payload, { timeout: 20000 });
        if (revision.current !== id) return;
        if (!data?.challengeId || !Number.isFinite(Date.parse(data.expiresAt))) throw new Error();
        setChallenge({ ...payload, challengeId: data.challengeId, expiresAt: data.expiresAt });
        setCode('');
        cooldown.start(60);
      } else {
        // Отправляем неизменные реквизиты из шага запроса письма. Код живёт только в форме.
        const { address: confirmed, expectedVersion, challengeId } = challenge;
        const { data } = await apiClient.api.confirmTopUpAddress(
          { address: confirmed, expectedVersion, challengeId, code }, { timeout: 15000 });
        if (revision.current !== id) return;
        if (!validVersion(data) || data.address !== confirmed || data.version <= expectedVersion) throw new Error();
        setCurrent(data);
        reset();
        setNotice('Адрес изменён для новых заявок.');
      }
    } catch (err) {
      if (revision.current !== id) return;
      const status = err.response?.status;
      const uncertain = !status || status >= 500;
      if (status === 409 || (confirming && uncertain)) {
        reset();
        setError(uncertain ? 'Ответ не получен. Проверьте текущий адрес и историю изменений.' :
          errorMessage(err, 'Запрос устарел. Проверьте текущий адрес и запросите новый код.'));
        await load();
      } else {
        if (status === 429 || uncertain) cooldown.start(60);
        setError(errorMessage(err, 'Запрос не выполнен. Попробуйте позже.'));
        setCode('');
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  if (!current) return error ? <Retry onRetry={load}>{error}</Retry> :
    <p className={ui.hint} role="status">Загружаем адрес для новых пополнений…</p>;

  const requestText = cooldown.active ? 'Повтор через ' + cooldown.secondsLeft + ' с' :
    challenge ? 'Запросить новый код' : 'Получить код на почту';

  return (
    <section className={ui.card + ' ' + s.settings} aria-labelledby="top-up-address" aria-busy={busy}>
      <div className={s.head}>
        <div>
          <h2 className={ui.cardTitle} id="top-up-address">Адрес для новых пополнений</h2>
          <p>USDT · TRC-20{current.updatedAt && ' · обновлён ' + formatDate(current.updatedAt)}</p>
        </div>
        {!editing && <button type="button" className={ui.btnSecondary} disabled={busy}
          onClick={() => { reset(); setEditing(true); }}>Изменить адрес</button>}
      </div>
      <div className={s.addresses}>
        <div><span>Текущий адрес</span><Address value={current.address} /></div>
        {challenge && <div><span>Новый адрес</span><Address value={challenge.address} /></div>}
      </div>
      <p>Изменения затронут только новые заявки. Для ранее созданных действует адрес в каждой заявке.</p>
      {editing && <form onSubmit={submit} className={s.form}>
        {!challenge ? <label className={ui.label}>
          Новый адрес TRON
          <input type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus
            className={ui.input} disabled={busy} value={candidate}
            onChange={event => { setCandidate(event.target.value); setError(''); }} />
        </label> : <>
          <p>Сверьте оба адреса полностью. Код подтверждения отправлен на вашу почту.</p>
          <label className={ui.label}>
            Код из письма
            <input className={ui.input} autoFocus type="text" inputMode="numeric" autoComplete="one-time-code"
              disabled={busy || remaining <= 0} placeholder="8 цифр" value={code}
              onChange={event => { setCode(event.target.value.trim()); setError(''); }} />
          </label>
          <span>{remaining > 0 ? 'Код действует ещё ' + formatCountdown(remaining) : 'Срок кода истёк. Запросите новый код.'}</span>
        </>}
        <div className={s.actions}>
          {challenge && <button className={ui.btnPrimary} type="submit"
            disabled={busy || remaining <= 0 || !/^[0-9]{8}$/.test(code)}>Подтвердить смену адреса</button>}
          {challenge ? <button className={ui.btnSecondary} type="button" disabled={busy || cooldown.active}
            onClick={event => submit(event,true)}>{requestText}</button> :
            <button type="submit" className={ui.btnPrimary} disabled={busy || cooldown.active || !address}>{requestText}</button>}
          <button className={ui.btnSecondary} type="button" disabled={busy} onClick={reset}>Отмена</button>
        </div>
      </form>}
      {error && <p className={ui.errorText} role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {current.history?.length > 0 && <details>
        <summary>История изменений</summary>
        <ol>
          {current.history.map(item => (
            <li key={item.version}>
              <strong>{formatDate(item.changedAt)} · {item.changedByName}</strong>
              <div className={s.addresses}>
                <div><span>Было</span><Address value={item.previousAddress} /></div>
                <div><span>Стало</span><Address value={item.address} /></div>
              </div>
            </li>
          ))}
        </ol>
      </details>}
    </section>
  );
}
