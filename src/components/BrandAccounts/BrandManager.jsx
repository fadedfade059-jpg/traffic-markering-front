import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { errorMessage } from '../../shared/auth';
import { formatRubles as money, formatViews as number, rubToKopecks, kopecksToRub } from '../../shared/money';
import { action, sendFile, useBrand } from './brandApi';
import { date, normalizeProfile, profileLabel } from './brand.mjs';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { useSession } from '../../shared/session';
import { loadQueue, queueKey } from './uploadQueue.mjs';
import { Avatar, Refresh, LoadState, Metrics } from './BrandShared';
import BrandUpload, { PageButtons } from './BrandUpload';
import ui from '../../shared/ui.module.css';
import s from './Brand.module.css';

function Amount({label, name, value, ...props}) {
  return <label className={s.field}>{label}
    <input className={ui.input} type="number" step=".01" min="0.01" name={name}
      defaultValue={kopecksToRub(value) ?? ''} {...props}/>
  </label>;
}

function Settings({state, onSaved}) {
  const {config} = state.view;
  const submit = async e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const bonus = rubToKopecks(form.get('bonus')) || 0;
    const goal = Number(form.get('goal'));
    if (!!bonus !== !!goal) return toast.error('Для бонуса укажите сумму и число одобренных работ. Для отключения обнулите оба поля.');
    const saved = await state.mutate('settings', {cap: rubToKopecks(form.get('cap')), delay: Number(form.get('delay')), bonus, goal}, 'Условия сохранены');
    if (saved) onSaved?.();
  };
  return <form className={s.panel} onSubmit={submit}>
    <h3>Оплата готовых роликов</h3>
    <p>Общая ставка за 1 000 просмотров — {money(config.rate)}. Измените её в бюджете кампании. Для отдельных профилей ставку можно указать в их карточке.</p>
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
    <p className={s.subtle}>Серия общая для всех профилей оффера. Для работы без бонуса оставьте оба значения нулевыми.</p>
    <div><button type="submit" className={ui.btnPrimary} disabled={state.busy}>Сохранить условия</button></div>
  </form>;
}

function LegacyAvatars({item, editing = false}) {
  if (!(item?.legacyAvatarCount > 0)) return null;
  return <p className={s.notice} role="status">
    Старые фото недоступны · {item.legacyAvatarCount}. Загрузите их заново в настройках профиля.
    {editing && ' При изменении списка аватаров старые фото будут заменены. Если список не менять, они сохранятся.'}
  </p>;
}

function CharacterForm({ state, item, onSaved, onCancel, running, setRunning }) {
  const {user} = useSession();
  const draftKey = user?.id && !item ? 'offer.brand.character:' + user.id + ':' + state.view.id : null;
  const [draft] = useState(() => {
    try { return draftKey && JSON.parse(sessionStorage.getItem(draftKey)); } catch { return null; }
  });
  const requestId = useRef(draft?.requestId);
  const submitting = useRef(false);
  const edited = useRef(false);
  const uploaded = useRef(new Map());
  const forget = () => {
    if (draftKey) try { sessionStorage.removeItem(draftKey); } catch { /* приватный режим */ }
  };
  useEffect(() => {
    if (!requestId.current || item || state.busy || running || edited.current) return;
    const saved = state.view.characters.find(c => c.requestId === requestId.current);
    if (saved) {
      forget();
      onSaved(saved.id);
    }
  }, [state.view, state.busy, item, running]);
  const [images, setImages] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const disabled = running || state.busy;
  const submit = async e => {
    e.preventDefault();
    if (disabled || submitting.current) return;
    const form = new FormData(e.currentTarget);
    const name = form.get('name').trim();
    if (!name) return setError('Укажите название профиля.');
    submitting.current = true;
    setRunning(true);
    setError('');
    try {
      // После потери ответа сверяем ID до повтора. Если создание прошло, правки применяем к этой записи.
      let existing = item;
      if (!item && requestId.current) {
        const latest = await state.reload();
        if (!latest?.owner) return setError('Не удалось проверить предыдущую попытку. Повторите сохранение после обновления.');
        existing = latest.characters.find(c => c.requestId === requestId.current);
      }
      const avatarKeys = (item?.avatarKeys || (!images.length && existing?.avatarKeys) || []).filter(key => !removed.includes(key));
      if (avatarKeys.length + images.length > 12) return setError('Для одного профиля можно загрузить до 12 аватаров.');
      if (images.some(file => !file.size || file.size > 10 * 1024 * 1024)) return setError('Проверьте размер аватаров. Нужны непустые файлы до 10 МБ.');
      for (const [index, file] of images.entries()) {
        if (!uploaded.current.has(file)) {
          uploaded.current.set(file, await sendFile(state.view.id, file, pct => setProgress('Аватар ' + (index + 1) + ' из ' + images.length + ' · ' + pct + '%')));
        }
        avatarKeys.push(uploaded.current.get(file));
      }
      if (!item) {
        requestId.current ||= crypto.randomUUID();
        if (draftKey) try {
          sessionStorage.setItem(draftKey, JSON.stringify({requestId:requestId.current, name}));
        } catch { /* идентификатор остаётся в памяти вкладки */ }
      }
      edited.current = !!existing;
      const result = await state.mutate('character', {
        requestId:existing ? undefined : requestId.current,
        id: existing?.id, name, bio: form.get('bio').trim(), examples: form.get('examples').trim(),
        instructions: form.get('instructions').trim(), enabled: !!form.get('enabled'),
        rate: rubToKopecks(form.get('rate')),
        // Отсутствие поля сохраняет недоступные старые изображения. Пустой список означает явное удаление.
        ...(!existing || images.length || removed.length ? {avatarKeys} : {}),
      }, item ? 'Изменения сохранены' : 'Профиль добавлен');
      if (result) {
        forget();
        const created = result.characters.find(c => c.requestId === requestId.current)
          || result.characters.find(c => c.name === name && !state.view.characters.some(old => old.id === c.id));
        onSaved(existing?.id || created?.id);
      }
    } catch (e) { setError(errorMessage(e, 'Не удалось загрузить аватары. Попробуйте ещё раз.')); }
    finally { submitting.current = false; setRunning(false); setProgress(''); }
  };
  return <form onSubmit={submit} className={s.panel} onChange={() => {edited.current = true;}}>
    <h3>{item ? 'Настройки профиля' : 'Новый профиль'}</h3>
    {draft && <p className={s.notice}>Восстановлен предыдущий запрос. Проверьте поля и выберите аватары заново. Для нового профиля нажмите «Отмена».</p>}
    <div className={s.split}>
      <label className={s.field}>Название профиля
        <input className={ui.input} name="name" required maxLength={100} defaultValue={item?.name ?? draft?.name} placeholder="Например, Game Studio • Обзоры игр"/>
      </label>
      <Amount name="rate" value={item?.customRate} label="Своя ставка за 1 000 просмотров, $" placeholder={'Общая · ' + money(state.view.config.rate)} />
    </div>
    <label className={s.field}>Описание профиля
      <textarea className={ui.textarea} rows="2" maxLength={3000} name="bio" defaultValue={item?.bio} placeholder="О чём аккаунт и для какой аудитории вы его создаёте"/>
    </label>
    <LegacyAvatars item={item} editing/>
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
    <label className={s.field}>Примеры ника и описания аккаунта
      <textarea className={ui.textarea} name="examples" rows="4" maxLength={6000} defaultValue={item?.examples}
        placeholder="@gamestudio.tips — короткие гайды, обзоры обновлений и советы для игроков"/>
    </label>
    <label className={s.field}>Правила, подпись, рекламная ссылка и допустимые правки
      <textarea className={ui.textarea} name="instructions" rows="4" maxLength={6000} defaultValue={item?.instructions}
        placeholder="Как отметить рекламу, где поставить ссылку, можно ли добавлять субтитры"/>
    </label>
    <label className={s.confirm}><input type="checkbox" name="enabled" defaultChecked={item?.enabled ?? true}/> Показывать в каталоге</label>
    {error && <p role="alert" className={ui.errorBanner}>{error}</p>}
    <div className={s.row}>
      <button className={ui.btnPrimary} type="submit" disabled={disabled}>{progress || (item ? 'Сохранить' : 'Добавить профиль')}</button>
      <button className={ui.btnSecondary} type="button" disabled={disabled} onClick={() => { forget(); onCancel(); }}>Отмена</button>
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
  const [preparing, setPreparing] = useState(false);
  const retrying = useRef(false);
  const sealRequest = useRef(false);
  const [sealing, setSealing] = useState(null);
  const [sealErrors, setSealErrors] = useState({});
  const seal = async video => {
    if (disabled || sealRequest.current || !video.needsSeal) return;
    sealRequest.current = true;
    setSealing(video.id);
    setSealErrors(old => ({...old, [video.id]:null}));
    try {
      await action(view.id, 'seal', {videoId:video.id});
      // Успех подтверждаем только обновлённым ответом медиатеки.
      if (!await state.reload()) setRetry(n => n + 1);
    } catch (e) {
      setSealErrors(old => ({...old, [video.id]:errorMessage(e,'Сверка не завершена. Обновите медиатеку.')}));
      setRetry(n => n + 1);
    } finally { sealRequest.current = false; setSealing(null); }
  };
  return <section className={s.panel}>
    <div className={s.between}>
      <h3>Медиатека · {profileLabel(item, view.characters)}</h3>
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
          <p className={s.subtle}>Площадки · {video.allowedPlatforms == null ? 'Все площадки оффера' :
            video.allowedPlatforms.map(p => PLATFORM_LABELS[p] || p).join(', ') || 'Нет разрешённых площадок'}</p>
          <p className={s.subtle} title={video.id}>№ {video.id.slice(0, 8)} · {date(video.createdAt)}
            {typeof video.uses === 'number' && ' · выдач ' + video.uses}</p>
        </div>
        {video.needsSeal ? <div className={s.stack}>
          <p className={s.notice}>Старый исходник недоступен для выдачи. Сверьте его с ранее загруженным файлом и защитите от изменений.</p>
          {sealErrors[video.id] && <p role="alert" className={ui.errorBanner}>{sealErrors[video.id]}</p>}
          <button type="button" className={ui.btnSecondary} disabled={disabled || !!sealing} onClick={() => seal(video)}>
            {sealing === video.id ? 'Сверяем исходник…' : 'Сверить и защитить'}
          </button>
        </div> : <>
        {!video.previewUrl && video.previewStatus === 'PENDING' && <span>Готовим превью…</span>}
        {video.previewStatus === 'FAILED' && <div className={s.row}>
          <span>Превью недоступно</span>
          {video.canRetryPreview !== false && <button type="button" className={ui.btnSecondary} disabled={disabled || preparing}
            onClick={async () => {
              if (retrying.current) return;
              retrying.current = true;
              setPreparing(true);
              try {
                await action(view.id, 'retryPreview', {videoId:video.id});
                await state.reload();
              } catch (e) { toast.error(errorMessage(e, 'Не удалось повторить подготовку превью')); }
              finally { retrying.current = false; setPreparing(false); }
            }}>Повторить подготовку</button>}
        </div>}
        {video.previewUrl && <a className={ui.btnGhost} href={video.previewUrl} target="_blank" rel="noreferrer">Смотреть</a>}
        <button type="button" disabled={disabled} className={ui.btnSecondary}
          onClick={() => state.mutate('toggle', {videoId: video.id, enabled: !video.enabled})}>
          {video.enabled ? 'Снять с выдачи' : 'Вернуть в выдачу'}
        </button>
        </>}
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
  const [platform, setPlatform] = useState('');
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
  const allPlatforms = [...new Set([...view.platforms, ...(report ?? []).flatMap(r => (r.platforms || []).map(p => p.platform))])];
  return <section className={s.panel}>
    <div className={s.split}>
      <label className={s.field}>Период
        <select className={ui.input} value={period} onChange={e => setPeriod(Number(e.target.value))}>
          <option value="0">За всё время</option><option value="7">За 7 дней</option><option value="30">За 30 дней</option>
        </select>
      </label>
      <label className={s.field}>Площадка
        <select className={ui.input} value={platform} onChange={e => setPlatform(e.target.value)}>
          <option value="">Все площадки</option>
          {platform && !allPlatforms.includes(platform) && <option value={platform}>
            {PLATFORM_LABELS[platform] || platform}{report && ' · нет данных за период'}
          </option>}
          {allPlatforms.map(p => <option key={p} value={p}>
            {PLATFORM_LABELS[p] || p}{!view.platforms.includes(p) && ' · закрыта для новых работ'}
          </option>)}
        </select>
      </label>
      <label className={s.field}>Профиль
        <select className={ui.input} value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Все профили</option>
          {view.characters.map(c => <option key={c.id} value={c.id}>{profileLabel(c, view.characters)}</option>)}
        </select>
      </label>
    </div>
    {error ? <p role="alert" className={ui.errorBanner}>{error}</p>
      : !report ? <p role="status">Загружаем статистику…</p>
        : !report.some(r => !filter || r.characterId === filter) && <p>Пока нет данных за этот период.</p>}
    {report && <p className={s.subtle}>Публикации — по дате выхода, расходы — по дате одобрения. Сумма начислений включает бонус за серию. Просмотры одобренных работ указаны до ограничения выплаты.</p>}
    {report?.filter(r => !filter || r.characterId === filter).map(summary => {
      const row = platform ? summary.platforms?.find(p => p.platform === platform) : summary;
      const item = view.characters.find(c => c.id === summary.characterId);
      if (!row) return <p key={summary.characterId}>{profileLabel(item, view.characters)} · Нет данных по этой площадке.</p>;
      const n = value => value == null ? null : number(value);
      return <div key={summary.characterId} className={s.stack}>
        <h3>{profileLabel(item, view.characters)}</h3>
        <Metrics entries={[
          ...(platform ? [['Профили', n(row.profiles)], ['Активные', n(row.active)],
            ['Свободные места', n(row.availableSlots)], ['Использовано файлов', n(row.usedFiles)],
            ['Не использовано файлов', n(row.unusedFiles)]] : []),
          ['Креаторы', n(row.creators)], ['Публикации', n(row.posts)],
          ['Замеров', row.measured == null || row.posts == null ? null : number(row.measured) + ' из ' + number(row.posts)],
          ['Просмотры', n(row.views)], ['Одобрено работ', n(row.approved)], ['На проверке', n(row.review)],
          ['Накрутка', n(row.fraud)],
          ['Среднее по известным данным', n(row.average)], ['Просмотры одобренных работ', n(row.approvedViews)],
          ['Начислено', row.accrued == null ? null : money(row.accrued)],
          ['Включая бонус за серию', row.seriesBonus == null ? null : money(row.seriesBonus)],
          ['Зачислено', row.credited == null ? null : money(row.credited)],
          ['Переходы', n(row.clicks)],
        ]}/>
        {!!row.topVideos?.length && <div>
          <h3>Лучшие ролики</h3>
          {row.topVideos.map((v,i) => <div className={s.between} key={v.id}>
            <p>{i+1}. {v.title} · № {v.id.slice(0,8)}</p>
            <small>{number(v.posts)} публ. · {v.views == null ? 'Нет данных о просмотрах' : number(v.views) + ' просм.'}</small>
          </div>)}
        </div>}
        {!!row.leaders?.length && <div>
          <h3>Лучшие креаторы</h3>
          {row.leaders.map((l, i) => <div className={s.between} key={i}>
            <p>{i+1}. {l.name}</p><small>{number(l.posts)} публ. · {l.views == null ? 'Нет данных о просмотрах' : number(l.views) + ' просм.'}</small>
          </div>)}
        </div>}
      </div>;
    })}
  </section>;
}

export function BrandReview({campaignId, onBusy, onContent, disabled, materialCount = 0}) {
  const state = useBrand(campaignId);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    onBusy(editing || state.busy);
    return () => onBusy(false);
  }, [editing, state.busy, onBusy]);
  if (!state.view) return <LoadState state={state}/>;
  if (!state.view.owner) return null;
  const {characters, config} = state.view;
  const enabled = characters.filter(c => c.enabled);
  const available = enabled.reduce((total, c) => total + (c.available || 0), 0);
  return <section className={s.panel}>
    <div className={s.between}>
      <h2>Профили и контент</h2>
      <button type="button" className={ui.btnSecondary} onClick={onContent} disabled={disabled || editing || state.busy}>
        Изменить профили и контент
      </button>
    </div>
    <LoadState state={state}/>
    <Metrics entries={[
      ['Профили в каталоге', enabled.length], ['Доступно роликов', available], ['Файлы и ссылки', materialCount],
      ['Лимит за ролик', money(config.cap)], ['До подачи', config.delay ? config.delay + ' ч' : 'Сразу'],
      ['Бонус за серию', config.bonus ? money(config.bonus) + ' за ' + config.goal + ' работ' : 'Выкл.'],
    ]}/>
    {!available && <p className={s.notice}>Сейчас креаторам нечего бронировать. Добавьте контент в открытый профиль. Это можно сделать и после запуска.</p>}
    <div><button type="button" disabled={disabled || state.busy} className={ui.btnSecondary} onClick={() => setEditing(!editing)}>
      {editing ? 'Отменить изменения' : 'Настроить выплаты'}
    </button></div>
    {editing && <Settings state={state} onSaved={() => setEditing(false)}/>}
  </section>;
}

export default function BrandManager({campaignId, onBusy, setup = false, onLater, navigating = false, renderMaterials, renderPlatforms, onProfile}) {
  const state = useBrand(campaignId);
  const {view} = state;
  const [tab, setTab] = useState('Профили и контент');
  const [selected, setSelected] = useState('');
  const [bulk, setBulk] = useState(false);
  const [profileQuery, setProfileQuery] = useState('');
  const [profilePage, setProfilePage] = useState(0);
  const [editing, setEditing] = useState(false);
  const [running, setRunning] = useState(false);
  const [pending, setPending] = useState(false);
  const {user} = useSession();
  const disabled = navigating || running || state.busy;
  useEffect(() => {
    onBusy?.(running || state.busy || (setup && (editing || pending)));
    return () => onBusy?.(false);
  }, [running, state.busy, editing, pending, setup, onBusy]);
  if (!view) return <LoadState state={state}/>;
  if (!view.owner) return null;
  const item = view.characters.find(c => c.id === selected);
  const {config} = view;
  const open = id => {
    if (id) onProfile?.(id);
    setSelected(id || '');
    setEditing(false);
    setBulk(false);
  };
  const overview = !item && !editing && !bulk;
  const many = view.characters.length > 50;
  const needle = many && overview && normalizeProfile(profileQuery);
  const found = needle ? view.characters.filter(c =>
    normalizeProfile(c.name).includes(needle) || c.id.toLowerCase().includes(needle)) : view.characters;
  const pageCount = Math.ceil(found.length / 24);
  const currentPage = Math.max(0, Math.min(profilePage, pageCount - 1));
  const pageItems = many ? found.slice(currentPage * 24, currentPage * 24 + 24) : found;
  const choosePlatforms = setup && !view.platforms?.length && renderPlatforms
    ? renderPlatforms({state, disabled, onRunning:setRunning}) : null;
  const canDefer = !editing && !bulk && !pending && !running &&
    (item ? !item.lastUpload : !view.characters.some(c => c.lastUpload));
  const unfinished = overview && tab === 'Профили и контент' && [null, ...view.characters].filter(profile =>
    loadQueue(queueKey(user?.id, view.id, profile?.id)).some(row => ['reattach','failed'].includes(row.status)));
  const actions = <div className={s.row}>
    {view.characters.length > 0 && <button type="button" className={ui.btnPrimary} disabled={disabled}
      onClick={() => setBulk(true)}>Загрузить по профилям</button>}
    <button type="button" className={view.characters.length ? ui.btnSecondary : ui.btnPrimary}
      disabled={disabled} onClick={() => setEditing(true)}>Добавить профиль</button>
  </div>;
  return <section className={s.stack} aria-label="Бренд-аккаунты">
    {setup ? <>
      {overview && <div className={s.panel}>
        <div className={s.between}>
          <h2>Профили и контент</h2>
          {actions}
        </div>
        <p>Для каждого персонажа создайте профиль. Ролики можно загрузить сразу по папкам, а памятки и ссылки разложить по профилям ниже.</p>
        {!view.characters.length && <div className={s.split}>
          <div className={s.box}><h3>1. Задайте оформление</h3>
            <p className={s.subtle}>Добавьте название, аватары и примеры описания. По ним креатор оформит отдельный аккаунт в соцсети.</p></div>
          <div className={s.box}><h3>2. Загрузите контент</h3>
            <p className={s.subtle}>Назовите папки как профили и выберите общую папку с роликами. Можно распределить файлы вручную или добавить их после запуска.</p></div>
        </div>}
      </div>}
      {canDefer && (
        <div className={s.between}>
          <p className={s.subtle}>Вернуться к загрузке можно в «Моих кампаниях». Креаторы смогут бронировать ролики, когда вы их добавите.</p>
          <button type="button" className={ui.btnSecondary} disabled={disabled} onClick={onLater}>Загрузить позже</button>
        </div>
      )}
      <LoadState state={state}/>
    </> : <div className={s.panel}>
      <div className={s.between}>
        <h2>Бренд-аккаунты</h2>
        {!running && <Refresh state={state}/>}
      </div>
      <LoadState state={state}/>
      <Metrics entries={[
        ['Бюджет', money(config.budget)], ['В резерве', money(config.reserved)],
        ['Свободно', money(config.free)], ['Лимит за ролик', money(config.cap)],
      ]}/>
      {config.free != null && config.free < config.cap && <p className={s.notice}>Для новой выдачи нужно ещё {money(config.cap - config.free)}. Пополните бюджет или дождитесь освобождения резерва.</p>}
      <div className={s.row}>
        {['Профили и контент','Условия','Аналитика'].map(label => <button type="button" key={label} disabled={disabled || pending} aria-pressed={tab === label}
          className={tab === label ? ui.chipActive : ui.chip} onClick={() => {setTab(label); open('');}}>{label}</button>)}
      </div>
    </div>}
    {unfinished?.length > 0 && <div className={s.notice}>
      <p>Остались незавершённые загрузки в этой вкладке.</p>
      <div className={s.row}>{unfinished.map(c => <button key={c?.id || 'bulk'} type="button"
        className={ui.btnSecondary} disabled={disabled} onClick={() => c ? open(c.id) : setBulk(true)}>
        Продолжить · {c ? profileLabel(c, view.characters) : 'По профилям'}
      </button>)}</div>
    </div>}
    {tab === 'Условия' ? <Settings state={state} key={[config.cap,config.delay,config.bonus,config.goal].join('-')}/>
      : tab === 'Аналитика' ? <Analytics state={state}/> : editing
        ? <CharacterForm state={state} item={item} onSaved={open} onCancel={() => setEditing(false)} running={running} setRunning={setRunning}/>
        : bulk ? <>
          <div className={s.between}>
            <button type="button" className={ui.btnSecondary} disabled={disabled || pending} onClick={() => open('')}>Все профили</button>
            {pending && !running && <span className={s.subtle}>Загрузите файлы или очистите список перед выходом.</span>}
          </div>
          {choosePlatforms || <BrandUpload state={state} onRunning={setRunning} running={running} onPending={setPending}/>}
        </> : item ? <>
          <div className={s.between}>
            <button type="button" className={ui.btnSecondary} disabled={disabled || pending} onClick={() => open('')}>Все профили</button>
            {pending && !running ? <span className={s.subtle}>Загрузите файлы или очистите список перед выходом.</span>
              : <div className={s.row}>
                <button type="button" className={ui.btnSecondary} disabled={disabled} onClick={() => setEditing(true)}>Изменить профиль</button>
                <button type="button" className={ui.btnSecondary} disabled={disabled}
                  onClick={() => { setSelected(''); setEditing(true); }}>Добавить ещё профиль</button>
              </div>}
          </div>
          <LegacyAvatars item={item}/>
          {choosePlatforms || <BrandUpload key={item.id} state={state} item={item} onRunning={setRunning} running={running} locked={navigating} onPending={setPending}/>}
          {setup && renderMaterials && <section className={s.panel} aria-label="Инструкции и материалы">
            {renderMaterials(view.characters, disabled || pending)}
          </section>}
          <VideoList state={state} item={item} disabled={disabled}/>
        </> : <>
          {!setup && <div className={s.between}>
            <p className={s.subtle}>{view.characters.length ? 'Выберите профиль, чтобы добавить контент или изменить оформление.' : 'Добавьте профиль, затем загрузите контент для публикации.'}</p>
            {actions}
          </div>}
          {!!view.characters.length && !view.characters.some(c => c.enabled && c.available > 0) &&
            <p className={s.notice}>Нет доступных роликов. Креаторы увидят контент после загрузки в открытый профиль и подготовки материалов.</p>}
          {many && <div className={s.between}>
            <label className={s.grow}>Поиск по профилям
              <input className={ui.input} type="search" value={profileQuery} placeholder="Название или ID"
                onChange={e => { setProfileQuery(e.target.value); setProfilePage(0); }}/>
            </label>
            <span role="status">Найдено {found.length} из {view.characters.length}</span>
            <PageButtons page={currentPage} pages={pageCount} change={setProfilePage}
              back="Предыдущие профили" next="Следующие профили"/>
          </div>}
          <div className={s.grid}>
            {pageItems.map(c => <article key={c.id} className={s.panel}>
              <div className={s.row}><Avatar item={c}/><div>
                <h3>{profileLabel(c, view.characters)}</h3><small>{!c.enabled ? 'Скрыт · ' : ''}{money(c.rate)} за 1 000</small>
              </div></div>
              <LegacyAvatars item={c}/>
              {!setup && <p>Выбрали {c.chosen} · активны {c.active}</p>}
              {(!setup || view.platforms?.length > 0) && <p>Доступно роликов · {c.available}</p>}
              <small>{c.lastUpload ? 'Последняя загрузка · ' + date(c.lastUpload) : 'Контент ещё не загружен'}</small>
              <button type="button" className={ui.btnSecondary + ' ' + s.end} disabled={disabled} onClick={() => open(c.id)}>Контент и настройки</button>
            </article>)}
          </div>
          {setup && renderMaterials && <section className={s.panel} aria-label="Инструкции и материалы">
            {renderMaterials(view.characters, disabled)}
            <p className={s.subtle}>Ролики для публикации загружайте отдельно через «Загрузить по профилям». Только так их можно бронировать.</p>
          </section>}
        </>}
  </section>;
}
