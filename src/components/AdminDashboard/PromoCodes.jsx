import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { formatRubles, formatViews } from '../../shared/money';
import { payoutDate } from '../../shared/payoutQueue.mjs';
import Icon from '../shared/Icon/Icon';
import { Retry } from './Desk';
import { initialPromo, promoApi, promoLink, promoRequest, promoStatus } from './promoAdmin.mjs';
import PromoAnalytics from './PromoAnalytics';
import ui from '../../shared/ui.module.css';
import css from './PromoCodes.module.css';

const api = promoApi(apiClient.instance);

function CreatePromo({ codes, sources, onSaved, onClose }) {
  const dialog = useRef(null);
  const saving = useRef(false);
  const [form, setForm] = useState(initialPromo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const node = dialog.current;
    // Экранная клавиатура может уменьшить только видимую часть страницы.
    const viewport = window.visualViewport;
    const fit = () => {
      if (viewport) node.style.height = viewport.height + 'px';
      const input = document.activeElement;
      if (!node.contains(input) || !input.matches('input, select')) return;
      const box = input.getBoundingClientRect();
      const bounds = node.getBoundingClientRect();
      if (box.top < bounds.top + 8 || box.bottom > bounds.bottom - 8) input.scrollIntoView({ block: 'center' });
    };
    node.showModal();
    fit();
    node.addEventListener('focusin', fit);
    viewport?.addEventListener('resize', fit);
    return () => {
      viewport?.removeEventListener('resize', fit);
      node.removeEventListener('focusin', fit);
      node.close();
    };
  }, []);
  const field = name => ({
    value: form[name], disabled: busy,
    onChange: event => { setForm({ ...form, [name]: event.target.value }); setError(''); },
  });
  const submit = async event => {
    event.preventDefault();
    if (saving.current) return;
    const { body, error: validation } = promoRequest(form, codes, sources);
    if (validation) { setError(validation); return; }
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      onSaved(await api.create(body));
    } catch (e) {
      setError(errorMessage(e, 'Не удалось создать промокод. Обновите список перед повтором.'));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <dialog className={css.drawer} aria-labelledby="create-promo-title" ref={dialog}
      onCancel={event => { event.preventDefault(); if (!saving.current) onClose(); }}>
      <form className={css.form} onSubmit={submit} noValidate>
        <div className={css.heading}>
          <h2 id="create-promo-title">Новый промокод</h2>
          <button type="button" className={ui.btnGhost} onClick={onClose} disabled={busy} aria-label="Закрыть">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className={css.fields}>
          <label>
            <span className={ui.label}>Промокод</span>
            <input className={ui.input} {...field('code')} autoComplete="off" autoCapitalize="characters"
              name="promoCode" spellCheck={false} required minLength={3} />
            <span className={ui.hint}>От 3 до 18 знаков. Латинские буквы, цифры, дефис и подчёркивание.</span>
          </label>
          <label>
            <span className={ui.label}>Источник переходов</span>
            <select className={ui.input} {...field('sourceCode')}>
              <option value="">Без привязки</option>
              {sources.map(source => <option key={source.code} value={source.code} disabled={!source.enabled}>
                {source.name}{!source.enabled && ' · на паузе'}
              </option>)}
            </select>
            <span className={ui.hint}>Метка источника попадёт в ссылку. Партнёрское приглашение учитывается отдельно.</span>
          </label>
          <fieldset className={css.audience} disabled={busy}>
            <legend className={ui.label}>Для кого</legend>
            {[['creators', 'Креаторы'], ['customers', 'Рекламодатели']].map(([key, title]) =>
              <label key={key}>
                <input type="checkbox" checked={form[key]} onChange={event => {
                  setForm({ ...form, [key]: event.target.checked });
                  setError('');
                }} />
                {title}
              </label>)}
          </fieldset>
          <p className={css.terms}>Скидка 100% на комиссию OFFER в пределах лимита. Комиссия сети оплачивается отдельно. Один участник может применить один промокод в одной роли.</p>
          {form.creators && <section>
            <h3>Вывод креатора</h3>
            <div className={css.pair}>
              <label>
                <span className={ui.label}>Срок, суток</span>
                <input className={ui.input} {...field('days')} inputMode="numeric" required />
                <span className={ui.hint}>От 1 до 90</span>
              </label>
              <label>
                <span className={ui.label}>Лимит на человека, $</span>
                <input className={ui.input} {...field('creatorCap')} inputMode="decimal" required />
                <span className={ui.hint}>От 0,01 до 10 000</span>
              </label>
            </div>
            <p className={css.note}>Для тех, кто зарегистрировался после создания кода. Активировать нужно до первой возможности вывода. Срок начинается, когда вывод впервые становится доступен. Лимит общий для всех выводов за этот срок.</p>
          </section>}
          {form.customers && <section>
            <h3>Первое пополнение рекламодателя</h3>
            <label>
              <span className={ui.label}>Лимит на человека, $</span>
              <input className={ui.input} {...field('customerCap')} inputMode="decimal" placeholder="Без лимита" />
              <span className={ui.hint}>От 0,01 до 10 000. Если оставить поле пустым, скидка покроет всю комиссию за первое успешное пополнение.</span>
            </label>
            <p className={css.note}>Доступно до первого пополнения, если нет открытой заявки на пополнение. Ограничения по времени нет.</p>
          </section>}
          <label>
            <span className={ui.label}>Максимум активаций</span>
            <input className={ui.input} {...field('maxUsers')} inputMode="numeric" placeholder="Без ограничения" />
            <span className={ui.hint}>Оставьте пустым или укажите целое число от 1 до 1 000 000.</span>
          </label>
        </div>
        <div className={css.footer}>
          {error && <p className={ui.errorText} role="alert">{error}</p>}
          <button className={ui.btnGhost} type="button" disabled={busy} onClick={onClose}>Отмена</button>
          <button className={ui.btnPrimary} type="submit" disabled={busy}>{busy ? 'Создаём…' : 'Создать промокод'}</button>
        </div>
      </form>
    </dialog>
  );
}

function PromoRow({ row, source, days, revision, disabled, onPause, expanded, onExpand }) {
  const input = useRef(null);
  const link = promoLink(row, window.location.origin);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Ссылка с промокодом скопирована', { id: 'promo-feedback' });
    } catch {
      input.current?.select();
      toast.error('Скопируйте выделенную ссылку вручную', { id: 'promo-feedback' });
    }
  };
  return (
    <li className={css.item}>
      <div className={css.line}>
        <h3 className={css.code}>{row.code}
          <span className={promoStatus(row) === 'Активен' ? ui.chipSuccess : ui.chipWarning}>{promoStatus(row)}</span>
        </h3>
        <span className={css.subtle}>Создан {payoutDate(row.createdAt)}</span>
      </div>
      <dl className={css.facts}>
        <div><dt>Источник</dt><dd>{row.sourceCode ? source?.name || 'Уточняется' : 'Без привязки'}</dd>
          {source?.enabled === false && <span className={ui.hintWarn}>Подсчёт кликов на паузе</span>}
        </div>
        <div><dt>Активации за всё время</dt><dd>{formatViews(row.activations)}
          {row.maxUsers != null && ' из ' + formatViews(row.maxUsers)}</dd></div>
        <div><dt>Скидка на выводы</dt><dd>{row.creators ? formatRubles(row.capKopecks) + ' · ' + row.days + ' сут.' : 'Нет'}</dd></div>
        <div><dt>Скидка на первое пополнение</dt><dd>{!row.customers ? 'Нет' :
          row.customerCapKopecks == null ? 'Без лимита' : formatRubles(row.customerCapKopecks)}</dd></div>
      </dl>
      <div className={css.controls}>
        {link && <div className={css.copy}>
          <input ref={input} value={link} className={ui.input} readOnly aria-label={'Ссылка с промокодом ' + row.code}
            onClick={event => event.target.select()} />
          <button type="button" className={ui.btnSecondary} onClick={copy} aria-label={'Копировать ссылку с промокодом ' + row.code}>
            <Icon name="copy" size={16}/> Копировать
          </button>
        </div>}
        <div className={css.actions}>
          <button type="button" className={ui.btnGhost} disabled={disabled} onClick={onPause}
            aria-label={(row.paused ? 'Возобновить' : 'На паузу') + ' · ' + row.code}>
            {row.paused ? 'Возобновить' : 'На паузу'}
          </button>
          <button type="button" className={ui.btnGhost} aria-expanded={expanded} onClick={onExpand}
            aria-label={'Аналитика промокода ' + row.code}>
            Аналитика <Icon name="chevronDown" size={16} />
          </button>
        </div>
      </div>
      {expanded && <PromoAnalytics api={api} row={row} days={days} key={[days ?? 0, revision].join(':')}/>}
    </li>
  );
}

export default function PromoCodes({ days, sources }) {
  const [codes, setCodes] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);
  const reload = () => setRevision(n => n + 1);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    api.list().then(data => { if (current) setCodes(data); })
      .catch(e => { if (current) setError(errorMessage(e, 'Не удалось загрузить промокоды')); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [revision]);

  const pause = async row => {
    if (loading || writing.current) return;
    writing.current = true;
    setBusy(true);
    try {
      const updated = await api.pause(row.code, !row.paused);
      setCodes(old => old.map(item => item.code === row.code ? updated : item));
      toast.success(updated.paused ? 'Новые активации приостановлены' : 'Пауза снята', { id: 'promo-feedback' });
    } catch (e) {
      setError(errorMessage(e, 'Не удалось подтвердить изменение статуса. Обновите список.'));
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };

  return (
    <section className={ui.card} aria-label="Промокоды">
      <div className={css.heading}>
        <h2 className={ui.cardTitle}>Промокоды</h2>
        <div className={css.actions}>
          <button className={ui.btnSecondary} type="button" onClick={reload} disabled={busy || loading}
            aria-label="Обновить промокоды"><Icon name="refresh" size={16} /> Обновить</button>
          <button className={ui.btnPrimary} type="button" onClick={() => setCreating(true)}
            disabled={!codes || busy || loading || !!error}><Icon name="plus" size={16} /> Создать промокод</button>
        </div>
      </div>
      <p className={css.note}>Скидка до 100% на комиссию OFFER. Лимит скидки указан на человека. Пауза кода останавливает только новые активации. Приостановка источника и кода раздельны.</p>
      {error && <Retry onRetry={reload}>{error}</Retry>}
      {loading && <p className={css.note} role="status">Загружаем промокоды…</p>}
      {!error && !loading && codes?.length === 0 && <p className={css.note}>Промокодов пока нет. Создайте первый для выбранного канала или без привязки.</p>}
      {codes?.length > 0 && error && <p className={css.note}>Список мог измениться. Обновите его перед продолжением.</p>}
      {codes?.length > 0 && <ul className={css.list}>
        {codes.map(row => <PromoRow key={row.code} row={row} days={days} revision={revision} expanded={expanded === row.code}
          source={sources.find(source => source.code === row.sourceCode)} disabled={busy || loading || !!error}
          onPause={() => pause(row)} onExpand={() => setExpanded(expanded === row.code ? null : row.code)} />)}
      </ul>}
      {creating && <CreatePromo codes={codes} sources={sources} onClose={() => setCreating(false)}
        onSaved={created => {
          setCodes(old => [created, ...old.filter(item => item.code !== created.code)]);
          setCreating(false);
          setExpanded(null);
          toast.success('Промокод создан. Ссылка готова для копирования', { id: 'promo-feedback' });
        }} />}
    </section>
  );
}
