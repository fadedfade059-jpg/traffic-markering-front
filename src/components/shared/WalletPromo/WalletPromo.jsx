import React, { useEffect, useRef, useState } from 'react';
import { formatRubles } from '../../../shared/money';
import Icon from '../Icon/Icon';
import ui from '../../../shared/ui.module.css';
import s from './WalletPromo.module.css';

const titles = {
  WAITING: 'Промокод принят',
  ACTIVE: 'Скидка на комиссию',
  RESERVED: 'Скидка в заявке',
  USED: 'Промокод использован',
  EXPIRED: 'Срок промокода истёк',
  REVIEW: 'Промокод на проверке',
  DECLINED: 'Промокод отклонён',
};

const moscow = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

function Summary({ promo }) {
  const { state, remainingKopecks, limitKopecks, reservedKopecks, usedKopecks, days, expiresAt } = promo;
  const creator = promo.role === 'CREATOR';
  const until = Number.isFinite(Date.parse(expiresAt)) ? moscow.format(new Date(expiresAt)) + ' МСК' : '';
  const ordinary = creator
    ? 'Можно подать заявку на вывод на обычных условиях.'
    : 'Можно пополнить кошелёк на обычных условиях.';
  return (
    <div className={s.details}>
      {state === 'WAITING' && <>
        <p>Скидка начнёт действовать, когда впервые станет доступен вывод. Комиссия сети сохраняется.</p>
        {days > 0 && <span>Срок после открытия вывода · {days} дн.</span>}
        {limitKopecks != null && <span>Лимит скидки · {formatRubles(limitKopecks)}</span>}
      </>}
      {state === 'ACTIVE' && <>
        {creator ? <p>Скидка действует на комиссию Offer за выводы в пределах остатка. Комиссия сети сохраняется.</p>
          : <p>{limitKopecks === null ? 'Первое успешное пополнение пройдёт без комиссии Offer.' :
            'Скидка покроет комиссию Offer в пределах лимита на первое успешное пополнение. Остаток скидки не переносится.'}</p>}
        {limitKopecks !== null && <strong>Осталось скидки · {formatRubles(remainingKopecks)}</strong>}
      </>}
      {state === 'RESERVED' && <p>{creator ? 'Скидка учтена в заявках на вывод.' :
        'Скидка закреплена за заявкой на пополнение. Если вы отмените заявку, скидка снова станет доступна.'}</p>}
      {state === 'REVIEW' && <p>Пока идёт проверка, скидка не действует. {ordinary}</p>}
      {state === 'DECLINED' && <p>Скидка недоступна. {ordinary}</p>}
      {state === 'EXPIRED' && <p>Для новых заявок действуют обычные условия.</p>}
      {reservedKopecks > 0 && <span>В заявках · {formatRubles(reservedKopecks)}</span>}
      {usedKopecks > 0 && <span>Сэкономлено · {formatRubles(usedKopecks)}</span>}
      {creator && until && (state === 'ACTIVE' || state === 'RESERVED') && <span>До {until}</span>}
    </div>
  );
}

export default function WalletPromo({ offer, disabled, creator = false }) {
  const { promo, enabled, suggestion, loading, message, reload, apply, clearMessage } = offer;
  const [value, setValue] = useState(suggestion);
  const [expanded, setExpanded] = useState(Boolean(suggestion));
  const panel = useRef(null);
  const editable = promo?.state === 'NONE';
  const waiting = disabled || loading;
  const shown = useRef(false);

  useEffect(() => {
    if (!suggestion || !promo || shown.current) return;
    shown.current = true;
    panel.current?.scrollIntoView({ block: 'center' });
  }, [suggestion, promo]);

  if (!enabled) return null;
  return (
    <section ref={panel} className={creator ? `${s.panel} ${s.dark}` : s.panel}
      aria-label="Промокод" aria-busy={loading}>
      {editable && <button className={s.toggle} type="button" aria-expanded={expanded}
        aria-controls="promo-form" onClick={() => setExpanded(open => !open)}>
        <span className={s.icon}><Icon name="ticket" /></span>Есть промокод?
        <Icon name="chevronDown" size={17} />
      </button>}
      <div className={s.content} id="promo-form" hidden={editable && !expanded}>
        <div className={s.copy} role="status">
          {!editable && <div className={s.heading}>
            <span className={s.icon}><Icon name={promo?.state === 'ACTIVE' ? 'check' : 'ticket'} /></span>
            <h2>{titles[promo?.state] || 'Промокод'}</h2>
            {!editable && promo?.code && <span className={s.code}>{promo.code}</span>}
          </div>}
          {editable && <>{creator
            ? 'Новым креаторам доступна скидка на комиссию Offer. Примените код до первого доступа к выводу.'
            : 'Скидка на комиссию Offer за первое пополнение.'}
            <p><strong>На аккаунт можно применить только один промокод.</strong></p>
          </>}
          {promo && !editable && <Summary promo={promo} />}
          {!promo && <p>{loading ? 'Проверяем промокод…' : 'Не удалось проверить промокод. Расчёт по обычному тарифу.'}</p>}
        </div>
        {!promo && !loading && <button className={ui.btnSecondary} type="button" disabled={disabled} onClick={reload}>Проверить ещё раз</button>}
        {editable && (
          <form className={s.form} onSubmit={event => {
            event.preventDefault();
            if (!waiting) apply(value);
          }}>
            <div className={s.entry}>
              <input className={ui.input} type="text" aria-label="Промокод" autoComplete="off"
                autoCapitalize="characters" spellCheck={false} disabled={waiting} value={value}
                aria-invalid={Boolean(message)} aria-describedby={message ? 'promo-error' : undefined}
                onChange={event => { setValue(event.target.value); clearMessage(); }} placeholder="Введите код" />
              <button type="submit" className={ui.btnPrimary} disabled={waiting || !value.trim()}>Применить</button>
            </div>
            {message && <p role="alert" id="promo-error" className={ui.errorText}>{message}</p>}
          </form>
        )}
      </div>
    </section>
  );
}
