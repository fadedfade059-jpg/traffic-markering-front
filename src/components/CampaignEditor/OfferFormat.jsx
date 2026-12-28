import React from 'react';
import Icon from '../shared/Icon/Icon';
import s from './OfferFormat.module.css';

function FormatArt({brand}) {
  return (
    <svg viewBox="0 0 84 80" className={s.art} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {brand ? <>
        <g transform="rotate(10 52 38)">
          <rect x="33" y="7" width="43" height="59" rx="8" fill="currentColor" fillOpacity=".15" stroke="currentColor" strokeWidth="2"/>
          <path d="M56 19h11m-9 7h9m-6 7h6" stroke="currentColor" strokeWidth="2.6"/>
        </g>
        <g transform="rotate(-8 29 43)">
          <rect x="7" y="14" width="47" height="58" rx="9" fill="var(--color-surface)" stroke="currentColor" strokeWidth="2.5"/>
          <circle cx="30.5" cy="35" r="8" fill="currentColor"/>
          <path d="M16 56c0-7 6.4-12 14.5-12S45 49 45 56" fill="currentColor"/>
          <path d="M21 63h19" stroke="currentColor" strokeWidth="3"/>
        </g>
        <circle cx="61" cy="56" r="15" stroke="var(--color-surface)" strokeWidth="3" fill="currentColor"/>
        <path d="m57 49 11 7-11 7Z" fill="var(--color-surface)"/>
      </> : <>
        <g transform="rotate(-8 38 39)">
          <rect x="7" y="29" width="58" height="39" rx="7" stroke="currentColor" strokeWidth="2.5" fill="currentColor" fillOpacity=".09"/>
          <path d="M7 39h58" stroke="currentColor" strokeWidth="2.5"/>
          <path d="m31 46 12 7-12 7Z" fill="currentColor"/>
          <g transform="rotate(-14 7 28)">
            <rect x="7" y="16" width="58" height="11" rx="3" stroke="currentColor" strokeWidth="2.5" fill="var(--color-surface)"/>
            <path d="m21 17-6 9m20-9-6 9m20-9-6 9m20-9-6 9" stroke="currentColor" strokeWidth="3"/>
          </g>
          <path d="m15 30 6 8m8-8 6 8m8-8 6 8m8-8 6 8" stroke="currentColor" strokeWidth="3"/>
        </g>
      </>}
    </svg>
  );
}

export default function OfferFormat({editor, disabled, onContent, onChange}) {
  const selected = editor.form.brandAccounts;
  return (
    <section className={s.chooser} aria-label="Формат оффера">
      <h2 className={s.heading}>Выберите формат оффера</h2>
      <div className={s.cards} role="group" aria-label="Выберите формат оффера">
        {[false, true].map(brand => (
          <button type="button" key={String(brand)} className={s.choice} data-brand={brand}
            disabled={disabled} aria-pressed={selected === brand}
            onClick={() => {
              if (selected === brand) return;
              editor.setBrandAccounts(brand);
              onChange?.();
            }}>
            <FormatArt brand={brand}/>
            <span className={s.copy}>
              <span className={s.title}>
                {brand ? 'Бренд-аккаунты' : 'Обычный оффер'}
                {brand && <span className={s.label}>Готовый контент</span>}
              </span>
              <span className={s.detail}>{brand
                ? 'Вы даёте готовый контент. Креаторы публикуют его в отдельных аккаунтах вашего бренда.'
                : 'Креаторы сами снимают ролики по вашему брифу и публикуют их у себя.'}</span>
            </span>
            <span className={s.indicator} aria-hidden="true">
              {selected === brand && <Icon name="check" size={14} strokeWidth={3}/>}
            </span>
          </button>
        ))}
      </div>
      {selected && onContent && (
        <div className={s.shortcut}>
          <div className={s.shortcutText}>
            <strong>Начните с профилей или заполните бриф</strong>
            <p>Задайте оформление для каждого профиля. Контент можно загрузить сразу или после запуска.</p>
          </div>
          <button type="button" disabled={disabled} onClick={onContent} className={s.jump}>
            Профили и контент <Icon name="arrowRight" size={18}/>
          </button>
        </div>
      )}
    </section>
  );
}
