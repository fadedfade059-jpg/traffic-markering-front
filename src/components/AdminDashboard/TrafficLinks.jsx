import React, { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { formatDate } from '../../shared/dictionaries';
import { formatViews } from '../../shared/money';
import { sourceUrl } from '../../shared/trafficSource.mjs';
import Icon from '../shared/Icon/Icon';
import { Empty, Retry } from './Desk';
import { downloadSourceReport } from './videoExport';
import ui from '../../shared/ui.module.css';
import styles from './TrafficLinks.module.css';

function LinkRow({ item, days, disabled, onToggle }) {
  const input = useRef(null);
  const link = sourceUrl(item.code);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Ссылка скопирована');
    } catch {
      input.current?.select();
      toast.error('Скопируйте выделенную ссылку вручную');
    }
  };
  return (
    <li className={styles.row}>
      <div className={styles.info}>
        <strong>{item.name}</strong>
        <span className={ui.hint}>
          {item.enabled ? 'Подсчёт включён' : 'На паузе'} · {formatDate(item.createdAt)}
        </span>
        <div className={styles.copy}>
          <input ref={input} value={link} readOnly aria-label={'Ссылка «' + item.name + '»'}
            onClick={(event) => event.target.select()} />
          <button type="button" className={ui.btnSecondary} onClick={copy} aria-label={'Скопировать ссылку «' + item.name + '»'}>
            <Icon name="copy" size={16} /> Копировать
          </button>
        </div>
      </div>
      <div className={styles.totals}>
        <div>
          <strong>{formatViews(item.periodVisits)}</strong>
          <span>{days ? 'За период' : 'За всё время'}</span>
        </div>
        {days && <div><strong>{formatViews(item.totalVisits)}</strong><span>За всё время</span></div>}
      </div>
      <button type="button" className={ui.btnGhost} disabled={disabled} onClick={() => onToggle(item)}
        aria-label={(item.enabled ? 'Приостановить подсчёт для ' : 'Возобновить подсчёт для ') + item.name}>
        {item.enabled ? 'На паузу' : 'Возобновить'}
      </button>
    </li>
  );
}

export default function TrafficLinks({ days }) {
  const [name, setName] = useState('');
  const [rows, setRows] = useState(null);
  const [asOf, setAsOf] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const sequence = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await apiClient.api.listTrafficLinks(days ? { days } : {});
      if (sequence.current === id) {
        setRows(data);
        setAsOf(new Date().toISOString());
      }
    } catch (e) {
      if (sequence.current === id) setLoadError(errorMessage(e, 'Не удалось загрузить источники'));
    } finally {
      if (sequence.current === id) setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    setRows(null);
    refresh();
    return () => { sequence.current += 1; };
  }, [refresh]);

  const save = async (item) => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (item) {
        const enabled = !item.enabled;
        await apiClient.api.setTrafficLinkEnabled(item.code, { enabled });
        setRows((current) => current?.map((row) => row.code === item.code ? { ...row, enabled } : row));
      } else {
        const { data } = await apiClient.api.createTrafficLink({ name: name.trim() });
        setName('');
        setRows((current) => [data, ...(current || []).filter((row) => row.code !== data.code)]);
        toast.success('Ссылка готова. Скопируйте её ниже');
      }
    } catch (e) {
      setError(errorMessage(e, item ? 'Не удалось изменить источник' : 'Не удалось создать ссылку'));
    } finally {
      setBusy(false);
    }
  };

  const total = rows?.reduce((sum, item) => sum + item.periodVisits, 0);
  return (
    <>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Ссылка на сайт</h2>
        <p className={ui.subtitle}>Создайте отдельную ссылку для каждого канала, блогера или размещения.</p>
        <form className={styles.form} onSubmit={(event) => { event.preventDefault(); if (name.trim()) save(); }}>
          <label className={styles.info}>
            <span className={ui.label}>Название источника</span>
            <input className={ui.input} value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Например, Telegram · декабрь" maxLength={100} required disabled={busy} />
          </label>
          <button className={ui.btnPrimary} type="submit" disabled={busy || loading || !name.trim()}>
            <Icon name="plus" size={16} /> Создать ссылку
          </button>
        </form>
        {error && <p className={ui.errorBanner} role="alert">{error}</p>}
      </section>
      <section className={ui.card}>
        <div className={styles.heading}>
          <h2 className={ui.cardTitle}>Переходы по источникам{rows && !loadError && ' · ' + formatViews(total)}</h2>
          <div className={ui.pageHeadActions}>
            <button type="button" className={ui.btnSecondary} onClick={refresh} disabled={busy || loading}>
              <Icon name="refresh" size={16} /> Обновить
            </button>
            <button type="button" className={ui.btnSecondary} disabled={!rows?.length || busy || loading || !!loadError}
              onClick={() => downloadSourceReport(rows, days, asOf)}>
              <Icon name="download" size={16} /> Скачать JSON
            </button>
          </div>
        </div>
        <p className={ui.subtitle}>
          Считаем открытия сайта. Один человек может перейти несколько раз.
          На паузе ссылка продолжает открываться, счётчик останавливается.
        </p>
        {loadError && <Retry onRetry={refresh}>{loadError}</Retry>}
        {loading && !rows && <p role="status">Загружаем источники…</p>}
        {rows?.length === 0 && <Empty icon="link" title="Пока нет ссылок">Введите название источника выше.</Empty>}
        {rows?.length > 0 && (
          <ul className={styles.list}>
            {rows.map((item) => <LinkRow key={item.code} item={item} days={days}
              disabled={busy || loading} onToggle={save} />)}
          </ul>
        )}
      </section>
    </>
  );
}
