import React from 'react';
import Icon from '../shared/Icon/Icon';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import ui from '../../shared/ui.module.css';
import s from './Brand.module.css';

export function Metrics({ entries }) {
  return <dl className={s.metrics}>
    {entries.map(([key, value]) => <div key={key} className={s.metric}><dt>{key}</dt><dd>{value ?? 'Нет данных'}</dd></div>)}
  </dl>;
}

export function Avatar({ item }) {
  return item.avatars?.[0]
    ? <img loading="lazy" src={item.avatars[0]} alt="" className={s.avatar} />
    : <span aria-hidden="true" className={s.avatar}>{item.name.slice(0, 1)}</span>;
}

export function Refresh({ state }) {
  return <button type="button" className={ui.btnSecondary} onClick={state.reload} disabled={state.busy}>
    <Icon name="refresh" size={16}/> Обновить
  </button>;
}

export function LoadState({ state }) {
  return state.error ? <div role="alert" className={ui.errorBanner}>{state.error} <Refresh state={state}/></div>
    : !state.view ? <p className={ui.message} role="status">Загружаем бренд-аккаунты…</p> : null;
}

export function PlatformPicker({ platforms, selected, onChange, disabled }) {
  return <div className={s.row}>
    {platforms.map(platform => <label key={platform} className={s.platform}>
      <input type="checkbox" checked={selected.includes(platform)} disabled={disabled || (selected.length >= 3 && !selected.includes(platform))}
        onChange={e => onChange(e.target.checked ? [...selected, platform] : selected.filter(p => p !== platform))} />
      {PLATFORM_LABELS[platform] || platform}
    </label>)}
  </div>;
}
