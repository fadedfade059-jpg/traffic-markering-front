import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { errorMessage } from '../../shared/auth';
import { formatRubles as money, formatViews as number, rubToKopecks, kopecksToRub } from '../../shared/money';
import { action, sendFile, useBrand } from './brandApi';
import { date } from './brand.mjs';
import { Avatar, Refresh, LoadState, Metrics } from './BrandShared';
import BrandUpload from './BrandUpload';
import ui from '../../shared/ui.module.css';
import s from './Brand.module.css';

function Amount({label, name, value, ...props}) {
  return <label className={s.field}>{label}
    <input className={ui.input} type="number" step=".01" min="0.01" name={name}
      defaultValue={kopecksToRub(value) ?? ''} {...props}/>
  </label>;
}

function Settings({state}) {
  const {config} = state.view;
  const submit = e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const bonus = rubToKopecks(form.get('bonus')) || 0;
    const goal = Number(form.get('goal'));
    if (!!bonus !== !!goal) return toast.error('Для бонуса укажите сумму и число одобренных работ. Для отключения обнулите оба поля.');
    state.mutate('settings', {cap: rubToKopecks(form.get('cap')), delay: Number(form.get('delay')), bonus, goal}, 'Условия сохранены');
  };
  return <form className={s.panel} onSubmit={submit}>
    <h3>Оплата готовых роликов</h3>
    <p>Общая ставка за 1 000 просмотров — {money(config.rate)}. Измените её в бюджете кампании. Для отдельных персонажей ставку можно указать в их карточке.</p>
    <div className={s.split}>
      <Amount label="Лимит выплаты за ролик, $" name="cap" value={config.cap} required />
      <label className={s.field}>Через сколько часов открыть расчёт
        <input className={ui.input} type="number" name="delay" min="0" max="167" defaultValue={config.delay} required/>
      </label>
    </div>
    <p className={s.subtle}>Бронь резервирует весь лимит. Одна выдача оплачивается по одной площадке. На подачу даётся семь суток с момента публикации, включая ожидание. У прежних броней сохраняются их условия.</p>
    <h3>Разовый бонус за серию</h3>
    <div className={s.split}>
      <Amount label="Сумма бонуса, $" name="bonus" min="0" value={config.bonus || 0} />
      <label className={s.field}>Сколько работ нужно одобрить
        <input className={ui.input} type="number" min="0" name="goal" defaultValue={config.goal || 0}/>
      </label>
    </div>
    <p className={s.subtle}>Серия общая для всех персонажей оффера. Для работы без бонуса оставьте оба значения нулевыми.</p>
    <div><button type="submit" className={ui.btnPrimary} disabled={state.busy}>Сохранить условия</button></div>
  </form>;
}

function CharacterForm({ state, item, onSaved, onCancel, running, setRunning }) {
  const [images, setImages] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const disabled = running || state.busy;
  const submit = async e => {
    e.preventDefault();
    if (disabled) return;
    const form = new FormData(e.currentTarget);
    const name = form.get('name').trim();
    if (!name) return setError('Укажите имя персонажа.');
    setRunning(true);
    setError('');
    try {
      const avatarKeys = (item?.avatarKeys || []).filter(key => !removed.includes(key));
      if (avatarKeys.length + images.length > 12) return setError('На одного персонажа можно загрузить до 12 аватаров.');
      if (images.some(file => !file.size || file.size > 10 * 1024 * 1024)) return setError('Проверьте размер аватаров. Нужны непустые файлы до 10 МБ.');
      for (const [index, file] of images.entries()) {
        avatarKeys.push(await sendFile(state.view.id, file, pct => setProgress('Аватар ' + (index + 1) + ' из ' + images.length + ' · ' + pct + '%')));
      }
      const result = await state.mutate('character', {
        id: item?.id, name, bio: form.get('bio').trim(), examples: form.get('examples').trim(),
        instructions: form.get('instructions').trim(), enabled: !!form.get('enabled'),
        rate: rubToKopecks(form.get('rate')), avatarKeys,
      }, item ? 'Изменения сохранены' : 'Персонаж добавлен');
      if (result) {
        const created = result.characters.find(c => !state.view.characters.some(old => old.id === c.id));
        onSaved(item?.id || created?.id);
      }
    } catch (e) { setError(errorMessage(e, 'Не удалось загрузить аватары. Попробуйте ещё раз.')); }
    finally { setRunning(false); setProgress(''); }
  };
  return <form onSubmit={submit} className={s.panel}>
    <h3>{item ? 'Карточка персонажа' : 'Новый персонаж'}</h3>
    <div className={s.split}>
      <label className={s.field}>Имя
        <input className={ui.input} name="name" required maxLength={100} defaultValue={item?.name} placeholder="Кира"/>
      </label>
      <Amount name="rate" value={item?.customRate} label="Своя ставка за 1 000 просмотров, $" placeholder={'Общая · ' + money(state.view.config.rate)} />
    </div>
    <label className={s.field}>Описание персонажа
      <textarea className={ui.textarea} rows="2" maxLength={3000} name="bio" defaultValue={item?.bio} placeholder="Кто этот персонаж и чему посвящены ролики"/>
    </label>
    <label className={s.field}>До 12 аватаров · JPEG, PNG или WebP до 10 МБ
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={disabled}
        onChange={e => setImages(Array.from(e.target.files))}/>
    </label>
    {!!item?.avatars?.length && <div className={s.row}>
      {item.avatars.map((url, i) => {
        const key = item.avatarKeys[i];
        return <label key={key} className={s.confirm}>
          <img className={s.avatar} src={url} alt={'Аватар ' + (i + 1)}/>
          <input type="checkbox" checked={removed.includes(key)} onChange={e => setRemoved(e.target.checked ? [...removed, key] : removed.filter(k => k !== key))}/>
          Убрать
        </label>;
      })}
    </div>}
    <label className={s.field}>Варианты ника и описания, примеры видео
      <textarea className={ui.textarea} name="examples" rows="4" maxLength={6000} defaultValue={item?.examples}
        placeholder="@kira.story — Кира, виртуальная ИИ-героиня. Делюсь моментами дня."/>
    </label>
    <label className={s.field}>Правила, подпись, рекламная ссылка и допустимые правки
      <textarea className={ui.textarea} name="instructions" rows="4" maxLength={6000} defaultValue={item?.instructions}
        placeholder="Отметки об ИИ и рекламе, где поставить ссылку, можно ли добавлять субтитры"/>
    </label>
    <label className={s.confirm}><input type="checkbox" name="enabled" defaultChecked={item?.enabled ?? true}/> Показывать в каталоге</label>
    {error && <p role="alert" className={ui.errorBanner}>{error}</p>}
    <div className={s.row}>
      <button className={ui.btnPrimary} type="submit" disabled={disabled}>{progress || (item ? 'Сохранить' : 'Добавить персонажа')}</button>
      <button className={ui.btnSecondary} type="button" disabled={disabled} onClick={onCancel}>Отмена</button>
    </div>
  </form>;
}

function VideoList({state, item, disabled}) {
  const {view} = state;
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setPage(null);
    setError('');
    action(view.id, 'library', {characterId:item.id, offset})
      .then(data => { if (active) setPage(data); })
      .catch(e => { if (active) setError(errorMessage(e, 'Не удалось загрузить медиатеку')); });
    return () => { active = false; };
  }, [view, item.id, offset, retry]);
  const videos = page?.videos || [];
  return <section className={s.panel}>
    <div className={s.between}>
      <h3>Медиатека · {item.name}</h3>
      {offset > 0 && <button type="button" className={ui.btnSecondary} disabled={disabled}
        onClick={() => setOffset(0)}>К новым роликам</button>}
    </div>
    {error ? <div className={ui.errorBanner} role="alert">{error} <button type="button"
      className={ui.btnSecondary} onClick={() => setRetry(retry + 1)}>Повторить</button></div>
      : !page ? <p role="status">Загружаем медиатеку…</p>
        : !videos.length ? <p>Пока нет роликов.</p>
          : <p className={s.subtle}>Показаны ролики {offset + 1}–{offset + videos.length} · сначала новые</p>}
    {videos.map(video => <div key={video.id} className={s.divided}>
      <div className={s.between}>
        <div className={s.grow}>
          <strong>{video.title}</strong>
          <p className={s.subtle} title={video.id}>№ {video.id.slice(0, 8)} · {date(video.createdAt)}
            {typeof video.uses === 'number' && ' · выдач ' + video.uses}</p>
        </div>
        {video.previewUrl && <a className={ui.btnGhost} href={video.previewUrl} target="_blank" rel="noreferrer">Смотреть</a>}
        <button type="button" disabled={disabled} className={ui.btnSecondary}
          onClick={() => state.mutate('toggle', {videoId: video.id, enabled: !video.enabled})}>
          {video.enabled ? 'Снять с выдачи' : 'Вернуть в выдачу'}
        </button>
      </div>
    </div>)}
    {page && (page.hasMore || offset > 0) && <div className={s.row}>
      <button type="button" className={ui.btnSecondary} disabled={disabled || offset === 0}
        onClick={() => setOffset(offset - 30)}>Назад</button>
      <span>Страница {1 + offset / 30}</span>
      <button type="button" className={ui.btnSecondary} disabled={disabled || !page.hasMore}
        onClick={() => setOffset(offset + 30)}>Далее</button>
    </div>}
  </section>;
}

function Analytics({state}) {
  const [period, setPeriod] = useState(0);
  const [filter, setFilter] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const {view} = state;
  useEffect(() => {
    let live = true;
    setError('');
    setReport(null);
    action(view.id, 'stats', {days:period})
      .then(data => {if (live) setReport(data.stats);})
      .catch(e => {if (live) setError(errorMessage(e, 'Не удалось загрузить статистику'));});
    return () => { live = false; };
  }, [period, view]);
  return <section className={s.panel}>
    <div className={s.split}>
      <label className={s.field}>Период
        <select className={ui.input} value={period} onChange={e => setPeriod(Number(e.target.value))}>
          <option value="0">За всё время</option><option value="7">За 7 дней</option><option value="30">За 30 дней</option>
        </select>
      </label>
      <label className={s.field}>Персонаж
        <select className={ui.input} value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Все персонажи</option>
          {view.characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
    </div>
    {error ? <p role="alert" className={ui.errorBanner}>{error}</p>
      : !report ? <p role="status">Загружаем статистику…</p>
        : report.length === 0 && <p>Пока нет данных за этот период.</p>}
    {report?.filter(r => !filter || r.characterId === filter).map(row => {
      const item = view.characters.find(c => c.id === row.characterId);
      const n = value => value == null ? null : number(value);
      return <div key={row.characterId} className={s.stack}>
        <h3>{item?.name}</h3>
        <Metrics entries={[
          ['Креаторы', n(row.creators)], ['Публикации', n(row.posts)], ['Оплачено работ', n(row.paid)], ['Просмотры', n(row.views)],
          ['Среднее', n(row.average)], ['Расходы', row.spent == null ? null : money(row.spent)],
          ['Цена 1 000', row.views > 0 && row.spent != null ? money(Math.round(1000 * row.spent / row.views)) : null],
          ['Переходы', n(row.clicks)],
        ]}/>
        {!!row.leaders?.length && <div>
          <h3>Лучшие креаторы</h3>
          {row.leaders.map((l, i) => <div className={s.between} key={i}>
            <p>{i+1}. {l.name}</p><small>{number(l.posts)} публ. · {number(l.views)} просм.</small>
          </div>)}
        </div>}
      </div>;
    })}
  </section>;
}

export default function BrandManager({campaignId, onBusy}) {
  const state = useBrand(campaignId);
  const {view} = state;
  const [tab, setTab] = useState('Персонажи');
  const [selected, setSelected] = useState('');
  const [editing, setEditing] = useState(false);
  const [running, setRunning] = useState(false);
  const disabled = running || state.busy;
  useEffect(() => {
    onBusy?.(disabled);
    return () => onBusy?.(false);
  }, [disabled, onBusy]);
  if (!view) return <LoadState state={state}/>;
  if (!view.owner) return null;
  const item = view.characters.find(c => c.id === selected);
  const {config} = view;
  const open = id => { setSelected(id || ''); setEditing(false); };
  return <section className={s.stack} aria-label="Бренд-аккаунты">
    <div className={s.panel}>
      <div className={s.between}>
        <h2>Бренд-аккаунты</h2>
        {!running && <Refresh state={state}/>}
      </div>
      <LoadState state={state}/>
      <Metrics entries={[
        ['Бюджет', money(config.budget)], ['В резерве', money(config.reserved)],
        ['Свободно', money(config.free)], ['Лимит за ролик', money(config.cap)],
      ]}/>
      {config.free < config.cap && <p className={s.notice}>Для новой выдачи нужно ещё {money(config.cap - config.free)}. Пополните бюджет или дождитесь освобождения резерва.</p>}
      <div className={s.row}>
        {['Персонажи','Условия','Аналитика'].map(label => <button type="button" key={label} disabled={disabled} aria-pressed={tab === label}
          className={tab === label ? ui.chipActive : ui.chip} onClick={() => {setTab(label); open('');}}>{label}</button>)}
      </div>
    </div>
    {!!view.inspections?.length && <section className={s.panel}>
      <h3>Проверьте публикации · {view.inspections.length}</h3>
      <p className={s.subtle}>Offer не смог проверить выход ролика автоматически. Если в указанных профилях нет публикации за время брони, освободите резерв без штрафа для креатора.</p>
      {view.inspections.map(job => <div key={job.id} className={s.between}>
        <div className={s.grow}>
          <strong>{job.title}</strong><p>{job.usernames}</p>
          <small>{date(job.createdAt)} — {date(job.expiresAt)}</small>
        </div>
        <button type="button" className={ui.btnSecondary} disabled={disabled}
          onClick={() => {
            if (window.confirm('Проверили все профили? Бронь и денежный резерв будут сняты без штрафа.'))
              state.mutate('resolve', {jobId:job.id}, 'Бронь снята');
          }}>Публикации нет, снять бронь</button>
      </div>)}
    </section>}
    {tab === 'Условия' ? <Settings state={state} key={[config.cap,config.delay,config.bonus,config.goal].join('-')}/>
      : tab === 'Аналитика' ? <Analytics state={state}/> : editing
        ? <CharacterForm state={state} item={item} onSaved={open} onCancel={() => setEditing(false)} running={running} setRunning={setRunning}/>
        : item ? <>
          <div className={s.between}>
            <button type="button" className={ui.btnSecondary} disabled={disabled} onClick={() => open('')}>Все персонажи</button>
            <button type="button" className={ui.btnSecondary} disabled={disabled} onClick={() => setEditing(true)}>Изменить персонажа</button>
          </div>
          <BrandUpload key={item.id} state={state} item={item} onRunning={setRunning} running={running}/>
          <VideoList state={state} item={item} disabled={disabled}/>
        </> : <>
          <div className={s.between}>
            <p className={s.subtle}>{view.characters.length ? 'Откройте персонажа, чтобы пополнить или изменить набор роликов.' : 'Добавьте персонажа, затем загрузите его готовые ролики.'}</p>
            <button type="button" className={ui.btnPrimary} disabled={disabled} onClick={() => setEditing(true)}>Добавить персонажа</button>
          </div>
          <div className={s.grid}>
            {view.characters.map(c => <article key={c.id} className={s.panel}>
              <div className={s.row}><Avatar item={c}/><div>
                <h3>{c.name}</h3><small>{!c.enabled ? 'Скрыт · ' : ''}{money(c.rate)} за 1 000</small>
              </div></div>
              <p>Выбрали {c.chosen} · активны {c.active}<br/>Доступно видео · {c.available}</p>
              <small>Пополнение · {date(c.lastUpload)}</small>
              <button type="button" className={ui.btnSecondary + ' ' + s.end} onClick={() => open(c.id)}>Видео и настройки</button>
            </article>)}
          </div>
        </>}
  </section>;
}
