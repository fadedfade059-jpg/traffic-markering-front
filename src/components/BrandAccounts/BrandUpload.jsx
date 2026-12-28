import React, { useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from '../../shared/auth';
import { action, sendFile } from './brandApi';
import {
  chooseProfile, mergeProfileVideos, mergeVideos, needsFolderChoice, normalizeProfile,
  profileLabel, reattachVideo, reviewFolders, videoDigest,
} from './brand.mjs';
import { PlatformPicker } from './BrandShared';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { canUploadOn, loadQueue, queueKey, registerVideo, saveQueue } from './uploadQueue.mjs';
import { useSession } from '../../shared/session';
import Icon from '../shared/Icon/Icon';
import ui from '../../shared/ui.module.css';
import s from './Brand.module.css';

const labels = {
  waiting: 'В очереди', sending: 'Загрузка', saved: 'Загружен', duplicate: 'Дубль пропущен',
  reattach: 'Выберите файл заново', failed: 'Ошибка', invalid: 'Нужен непустой MP4, MOV или WebM до 500 МБ',
};

const editable = row => !row.storageKey && ['waiting','failed'].includes(row.status);

function DuplicateDetails({row, profiles, byId}) {
  if (!row.id) return <p className={s.subtle}>Ролик остался в медиатеке. Данные исходника недоступны.</p>;
  const actual = byId.get(row.profileId);
  return <div className={s.subtle}>
    <p>Ролик остался в исходном профиле · {actual ? profileLabel(actual, profiles) : row.profileId || 'нет данных'}</p>
    <p>ID ролика · {row.id}</p>
    <p>Площадки исходника · {row.allowedPlatforms == null ? 'Все площадки оффера' :
      row.allowedPlatforms.map(p => PLATFORM_LABELS[p] || p).join(', ') || 'Нет разрешённых площадок'}</p>
  </div>;
}

export function PageButtons({page, pages, change, back, next}) {
  if (pages < 2) return null;
  return <div className={s.row}>
    <button type="button" className={ui.btnSecondary} disabled={!page} onClick={() => change(page - 1)}>{back}</button>
    <span className={s.subtle} aria-live="polite">{page + 1} из {pages}</span>
    <button type="button" className={ui.btnSecondary} disabled={page + 1 >= pages} onClick={() => change(page + 1)}>{next}</button>
  </div>;
}

export function ProfileSearch({label, profiles, byId, value, disabled, onSelect, placeholder, clearText = 'Снять назначение'}) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const current = byId.get(value);
  const term = normalizeProfile(query);
  const matches = !open ? [] : !term ? profiles : profiles.filter(p =>
    normalizeProfile(p.name).includes(term) || p.id.toLowerCase().includes(term));
  const pages = Math.ceil(matches.length / 8);
  const index = Math.max(0, Math.min(page, pages - 1));
  const choose = id => {
    if (disabled || (id && !byId.has(id))) return;
    dialog.current.close();
    onSelect(id);
  };
  return <>
    <button type="button" className={s.profileButton} aria-label={label} aria-haspopup="dialog"
      data-profile-id={value || ''} disabled={disabled}
      onClick={() => {setQuery(''); setPage(0); setOpen(true); dialog.current.showModal();}}>
      <span>{current ? profileLabel(current, profiles) + (current.enabled ? '' : ' · скрыт')
        : value ? 'Профиль недоступен' : placeholder}</span>
      <Icon name="search" size={16}/>
    </button>
    <dialog ref={dialog} className={s.profileDialog} aria-label="Назначить профиль" onClose={() => setOpen(false)}>
      {open && <div className={s.stack}>
        <div className={s.between}>
          <h3 className={s.grow}>{label}</h3>
          <button type="button" className={ui.btnGhost} onClick={() => dialog.current.close()}>Закрыть</button>
        </div>
        <input type="search" autoFocus aria-label="Поиск профиля по имени или ID" className={ui.input}
          placeholder="Название или ID профиля" value={query} onChange={e => {setQuery(e.target.value); setPage(0);}}
          onKeyDown={e => {if (e.key === 'Enter') e.preventDefault();}}/>
        <div className={s.profileMatches}>
          {!matches.length && <p role="status">Нет подходящих профилей</p>}
          {matches.slice(index * 8, index * 8 + 8).map(p =>
            <button type="button" key={p.id} data-assign-id={p.id} disabled={disabled} aria-pressed={p.id === value}
              onClick={() => choose(p.id)} className={s.profileMatch}>
              <span><strong>{p.name}</strong>{p.enabled ? '' : ' · скрыт'}<small>ID {p.id}</small></span>
              <span>{value === p.id ? 'Выбран' : 'Назначить'}</span>
            </button>)}
        </div>
        <PageButtons page={index} pages={pages} change={setPage} back="Предыдущие профили" next="Следующие профили"/>
        <button type="button" className={ui.btnGhost} disabled={disabled} onClick={() => choose('')}>{clearText}</button>
      </div>}
    </dialog>
  </>;
}

function ProfileSelect({label, profiles, byId, value, disabled, onSelect, placeholder = 'Выберите профиль'}) {
  if (profiles.length > 50) return <ProfileSearch label={label} profiles={profiles} byId={byId}
    value={value} disabled={disabled} onSelect={onSelect} placeholder={placeholder}/>;
  return <select aria-label={label} className={ui.input} disabled={disabled}
    value={value || ''} onChange={event => onSelect(event.target.value)}>
    <option value="">{placeholder}</option>
    {profiles.map(c => <option key={c.id} value={c.id}>
      {profileLabel(c, profiles)}{c.enabled ? '' : ' · скрыт'}
    </option>)}
  </select>;
}

function Distribution({rows, profiles, byId, disabled, assign}) {
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const groups = new Map();
  const totals = new Map();
  for (const row of rows) {
    if (!editable(row)) continue;
    if (!groups.has(row.folder)) groups.set(row.folder, {ids: new Set(), count: 0, missing: false});
    const group = groups.get(row.folder);
    group.ids.add(row.profileId);
    group.count++;
    if (needsFolderChoice(row)) group.conflict = true;
    if (!byId.has(row.profileId)) group.missing = true;
    else totals.set(row.profileId, (totals.get(row.profileId) || 0) + 1);
  }
  if (!groups.size) return null;
  const all = Array.from(groups);
  const pending = all.filter(([,g]) => g.missing).length;
  const term = normalizeProfile(query);
  const visible = all.filter(([folder,group]) => (!onlyMissing || group.missing) &&
    (!term || normalizeProfile(folder || 'Отдельные файлы').includes(term)));
  const pages = Math.ceil(visible.length / 20);
  const index = Math.max(0, Math.min(page, pages - 1));
  return <div className={s.box}>
    <h3>Проверьте распределение</h3>
    {(profiles.length > 50 || all.length > 20 || onlyMissing || query) && <div className={s.folderTools}>
      <p className={s.subtle}>Групп · {all.length} · без полного назначения · {pending} · выбрано профилей · {totals.size}</p>
      <div className={s.row}>
        <input className={ui.input} type="search" aria-label="Поиск папки" placeholder="Поиск папки"
          value={query} onChange={e => {setQuery(e.target.value); setPage(0);}}/>
        <label className={s.confirm}>
          <input type="checkbox" checked={onlyMissing} onChange={e => {setOnlyMissing(e.target.checked); setPage(0);}}/>
          Только нераспределённые папки
        </label>
      </div>
      {!visible.length && <p role="status">{onlyMissing && !pending ? 'Все папки распределены' : 'Папки не найдены'}</p>}
    </div>}
    {visible.slice(index * 20, index * 20 + 20).map(([folder, group]) => (
      <div key={folder} className={s.distribution}>
        <div className={s.grow}><strong>{folder || 'Отдельные файлы'}</strong> · {group.count}
          {group.missing && <small className={s.groupMissing}>{group.conflict
            ? 'Спорная папка. Выберите профиль вручную.' : 'Не все файлы распределены'}</small>}
        </div>
        <div className={s.destination}>
          <ProfileSelect label={'Профиль для группы ' + (folder || 'отдельных файлов')}
            value={group.ids.size === 1 ? group.ids.values().next().value : ''}
            placeholder={group.ids.size > 1 ? 'Разные профили' : 'Выберите профиль'}
            profiles={profiles} byId={byId} disabled={disabled}
            onSelect={id => assign(row => row.folder === folder, id)}/>
        </div>
      </div>
    ))}
    <PageButtons page={index} pages={pages} change={setPage} back="Предыдущие папки" next="Следующие папки"/>
    <p className={s.subtle}>Можно изменить профиль для всей группы или для отдельного файла ниже.</p>
    {totals.size <= 50 && <div className={s.row}>
      {profiles.filter(c => totals.has(c.id)).map(c => <span className={ui.chipOutline} key={c.id}>{profileLabel(c, profiles)} · {totals.get(c.id)}</span>)}
    </div>}
  </div>;
}

export default function BrandUpload({ state, item, onRunning, running, onPending, locked = false }) {
  const {user} = useSession();
  const scope = queueKey(user?.id, state.view.id, item?.id);
  const [rows, renderRows] = useState(() => item ? loadQueue(scope) : reviewFolders(loadQueue(scope), state.view.characters));
  const current = useRef(rows);
  const sending = useRef(false);
  const [canRecover, setCanRecover] = useState(true);
  // При параллельной отправке каждый ключ сохраняем до вызова video, не дожидаясь рендера.
  const setRows = (next, persist = true) => {
    current.current = typeof next === 'function' ? next(current.current) : next;
    if (persist) setCanRecover(saveQueue(scope, current.current));
    renderRows(current.current);
  };
  const [checking, setChecking] = useState('');
  const [readError, setReadError] = useState('');
  const [drag, setDrag] = useState(false);
  const [consent, setConsent] = useState(false);
  const platforms = state.view.platforms || [];
  const [rights, setRights] = useState(() => rows.find(r => !r.storageKey &&
    ['waiting','failed','reattach'].includes(r.status))?.allowedPlatforms ?? platforms);
  // При потере ответа video неизменны и целевой профиль, и набор прав исходной партии.
  const allowed = row => row.storageKey && row.allowedPlatforms ? row.allowedPlatforms : rights;
  const valid = row => !needsFolderChoice(row) && (row.storageKey || row.digest) && canUploadOn(allowed(row), platforms);
  const changeRights = values => {
    setRights(values);
    setConsent(false);
    setRows(old => old.map(row => editable(row) || row.status === 'reattach' ? {...row,allowedPlatforms:values} : row));
  };
  const [failedOnly, setFailedOnly] = useState(false);
  const [part, setPart] = useState(1);
  const bulk = !item;
  const profiles = state.view.characters;
  const [destination, setDestination] = useState(profiles.length === 1 ? profiles[0].id : '');
  const picker = useRef(null);
  const folders = useRef(null);
  const byId = useMemo(() => new Map(profiles.map(c => [c.id, c])), [profiles]);
  const missing = bulk ? rows.filter(row => editable(row) && !byId.has(row.profileId)).length : 0;
  const assign = (match, id) => {
    if (running) return;
    setRows(old => old.map(row => editable(row) && match(row) ? chooseProfile(row, id) : row));
    setConsent(false);
  };
  useEffect(() => {
    if (!bulk || running) return;
    const next = reviewFolders(current.current, profiles);
    if (next !== current.current) {
      setRows(next);
      setConsent(false);
    }
  }, [bulk, profiles, running]);
  const live = useRef(true);
  const count = status => rows.filter(r => r.status === status).length;
  const waiting = count('waiting');
  const failed = count('failed');
  const detached = count('reattach');
  useEffect(() => {
    onPending?.(platforms.length > 0 && waiting + failed + detached > 0);
    return () => onPending?.(false);
  }, [waiting, failed, detached, onPending, platforms.length]);
  const saved = count('saved');
  const duplicates = count('duplicate');
  const filtered = failedOnly ? rows.filter(r => ['failed', 'invalid', 'reattach'].includes(r.status)) : rows;
  const disabled = locked || running || state.busy;

  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);
  useEffect(() => {
    if (!running && !waiting && !failed) return;
    const beforeUnload = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [running, waiting, failed]);

  const add = async (files, target) => {
    if (disabled || sending.current || !files.length) return;
    const batch = Array.from(files);
    sending.current = true;
    setConsent(false);
    setReadError('');
    onRunning(true);
    try {
      const digests = new Map();
      let nextUpdate = 0;
      for (const [i,file] of batch.entries()) {
        if (!live.current) return;
        if (Date.now() >= nextUpdate || i === batch.length - 1) {
          setChecking('Сверяем содержимое · ' + (i+1) + ' из ' + batch.length);
          nextUpdate = Date.now() + 100;
        }
        if (file.size && file.size <= 500 * 1024 * 1024) digests.set(file,await videoDigest(file));
      }
      if (!live.current) return;
      if (target) {
        const [file] = batch;
        setRows(old => old.map(r => r.key === target.key
          ? {...reattachVideo(r,file,digests.get(file)),allowedPlatforms:rights} : r));
      } else {
        setRows(old => (bulk ? mergeProfileVideos(old, batch, profiles, destination, digests) : mergeVideos(old, batch, digests))
          .map(row => editable(row) ? {...row,allowedPlatforms:rights} : row));
      }
      setFailedOnly(false);
      setPart(1);
    } catch {
      setReadError('Не удалось сверить файлы. Снова выберите доступные на устройстве ролики.');
    } finally { sending.current = false; setChecking(''); onRunning(false); }
  };

  const start = async batch => {
    if (sending.current || !consent || disabled || !batch.length || batch.some(row => !valid(row) || (bulk && !byId.has(row.profileId)))) return;
    sending.current = true;
    onRunning(true);
    let cursor = 0;
    const send = async () => {
      while (live.current && cursor < batch.length) {
        const next = batch[cursor++];
        const row = {...next,allowedPlatforms:allowed(next)};
        const {key, profileId} = row;
        const change = props => setRows(old => old.map(row => row.key === key ? { ...row, ...props } : row), !('progress' in props) || !!props.status);
        change({ status: 'sending', allowedPlatforms:row.allowedPlatforms, progress: 0, error: '' });
        try {
          const result = await registerVideo(row, bulk ? profileId : item.id,
            (file, progress, allocated) => sendFile(state.view.id, file, progress, allocated),
            args => action(state.view.id, 'video', args), change);
          change({ status: 'saved', progress: 100, id: result.id, storageKey:undefined });
        } catch (e) {
          const message = errorMessage(e, 'Повторите загрузку');
          const original = e.response?.data;
          if (e.response?.status === 409 && original?.code === 'DUPLICATE_VIDEO') {
            // В квитанцию попадают профиль и права уже существующего ролика, не параметры новой партии.
            change({status:'duplicate', id:original.id, profileId:original.characterId,
              allowedPlatforms:original.allowedPlatforms, storageKey:undefined});
          } else if (message.includes('уже загружен')) {
            change({status:'duplicate', id:undefined, profileId:undefined, allowedPlatforms:undefined, storageKey:undefined});
          }
          else if (row.needsFile && !current.current.find(r=>r.key===key)?.storageKey) {
            change({status:'reattach', error:'Хранилище не получило файл. Проверьте права на площадки перед отправкой.'});
            setConsent(false);
          }
          else change({status: 'failed', error: e.response?.data?.message || 'Проверьте соединение и повторите загрузку.'});
        }
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(3, batch.length) }, send));
      if (live.current) await state.reload();
    } finally { sending.current = false; onRunning(false); }
  };

  if (!platforms.length) return <section className={s.panel}>
    <h3>Сначала выберите площадки</h3>
    <p>Пока в оффере нет площадок. Выберите их в настройках кампании, затем вернитесь к загрузке роликов. Профиль можно сохранить уже сейчас.</p>
  </section>;

  return <section className={s.panel}>
    <h3>{bulk ? 'Загрузка по профилям' : 'Загрузить контент · ' + profileLabel(item, profiles)}</h3>
    {bulk ? <>
      <div className={s.split}>
        <div className={s.box}>
          <h3>По папкам</h3>
          <p className={s.subtle}>Для каждого профиля создайте папку с таким же названием. Выберите общую папку и проверьте распределение перед отправкой.</p>
          <button type="button" className={ui.btnSecondary} disabled={disabled}
            onClick={() => folders.current.click()}>Выбрать общую папку</button>
          <input hidden ref={folders} type="file" webkitdirectory="" multiple
            onChange={e => { add(e.target.files); e.target.value = ''; }} />
        </div>
        <div className={s.box}>
          <div className={s.field}>Вручную
            <span className={s.subtle}>Выберите профиль для следующей партии и добавьте файлы ниже. Затем смените профиль и добавьте ещё.</span>
            <ProfileSelect label="Профиль для новых файлов" profiles={profiles} byId={byId} value={destination}
              disabled={disabled} onSelect={setDestination} placeholder="Распределить позже"/>
          </div>
        </div>
      </div>
    </> : <p className={s.subtle}>Добавьте сразу несколько файлов. Каждый ролик можно выдать трём разным креаторам на каждой площадке.</p>}
    <div className={s.box}>
      <h3>Права на публикацию для этой партии</h3>
      <p className={s.subtle}>Отметьте площадки, на которых разрешено публиковать эти ролики. Для другой партии выбор можно изменить. У уже отправленных файлов права сохранятся.</p>
      <PlatformPicker platforms={platforms} selected={rights} disabled={disabled} onChange={changeRights}/>
      {!canUploadOn(rights, platforms) && <p className={s.notice}>Выберите хотя бы одну площадку из текущего оффера.</p>}
    </div>
    <button type="button" className={s.dropzone} data-drag={drag} onClick={() => picker.current.click()}
      disabled={disabled} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}>
      <Icon name="plus" size={24}/>
      <strong>Выберите или перетащите ролики</strong>
      <small>MP4, MOV, WebM · до 500 МБ каждый</small>
    </button>
    <input hidden ref={picker} type="file" multiple accept=".mp4,.mov,.webm,video/mp4,video/webm,video/quicktime"
      onChange={e => { add(e.target.files); e.target.value = ''; }} />
    {checking && <p role="status">{checking}</p>}
    {readError && <p role="alert" className={ui.errorBanner}>{readError}</p>}
    {!!rows.length && <>
      <div className={s.between}>
        <p role="status">Всего {rows.length} · загружено {saved} · дублей {duplicates} · ошибок {failed + count('invalid')}</p>
        <button type="button" disabled={disabled} className={ui.btnGhost} onClick={() => {setRows([]); setConsent(false);}}>Очистить список</button>
      </div>
      {!canRecover && <p role="alert" className={s.notice}>Браузер не смог сохранить очередь. Не закрывайте вкладку до окончания загрузки.</p>}
      {detached > 0 && <p className={s.notice}>Осталось прикрепить файлов · {detached}. Прикрепите каждый файл к своей строке. Для файлов из папок можно снова выбрать папку, если пути однозначны. Проверьте распределение перед повторной отправкой.</p>}
      {bulk && !running && <Distribution rows={rows} profiles={profiles} byId={byId} disabled={disabled} assign={assign}/>}
      {missing > 0 && <p role="status" className={s.notice}>Осталось выбрать профиль для файлов · {missing}</p>}
      {(failedOnly || failed + detached + count('invalid') > 0) && <label className={s.confirm}>
        <input type="checkbox" checked={failedOnly} onChange={e => {setFailedOnly(e.target.checked); setPart(1);}}/> Только ошибки
      </label>}
      <div className={s.queue}>
        {filtered.slice(0, 40 * part).map((row, index) => <div key={row.key} className={s.between}>
          <div className={s.grow}>
            {row.status !== 'duplicate' && row.allowedPlatforms && <div className={s.subtle}>Площадки · {row.allowedPlatforms.map(p=>PLATFORM_LABELS[p] || p).join(', ') || 'не выбраны'}</div>}
            {row.folder && <div className={s.subtle}>{row.folder}</div>}
            <strong>№ {index + 1} · {row.file.name}</strong> · {(row.file.size / 1048576).toFixed(1)} МБ<br/>
            <span className={row.error || row.status === 'invalid' ? ui.danger : ui.muted}>
              {labels[row.status]} {row.status === 'sending' ? row.progress + '%' : row.error}
              {row.status !== 'duplicate' && row.id && ' · № ' + row.id.slice(0, 8)}
            </span>
            {row.status === 'duplicate' && <DuplicateDetails row={row} profiles={profiles} byId={byId}/>}
          </div>
          {bulk && !['invalid','duplicate'].includes(row.status) && (editable(row) && !running
            ? <div className={s.destination}>
                <ProfileSelect label={'Профиль для ' + [row.folder, row.file.name].filter(Boolean).join('/')}
                  profiles={profiles} byId={byId} value={row.profileId} disabled={disabled}
                  onSelect={id => assign(r => r.key === row.key, id)}/>
              </div>
            : <span>{profileLabel(byId.get(row.profileId), profiles)}</span>)}
          {!disabled && row.status === 'reattach' && <label className={ui.btnSecondary}>
            Прикрепить к строке {index + 1}
            <input hidden type="file" accept=".mp4,.mov,.webm,video/mp4,video/webm,video/quicktime"
              onChange={event => { add(event.target.files, row); event.target.value = ''; }}/>
          </label>}
          {bulk && row.storageKey && row.status === 'failed' && needsFolderChoice(row) &&
            <div className={s.grow}>
              <p>Спорная папка. Результат загрузки неизвестен. Повтор возможен только для прежнего профиля.</p>
              <button type="button" className={ui.btnSecondary} disabled={disabled || !byId.has(row.profileId)}
                onClick={() => {
                  setRows(old => old.map(r => r.key === row.key ? chooseProfile(r, row.profileId) : r));
                  setConsent(false);
                }}>Подтвердить профиль · {profileLabel(byId.get(row.profileId), profiles)} · ID {row.profileId}</button>
            </div>}
          {row.status === 'sending' && <progress aria-label={row.file.name} max={100} value={row.progress}/>}
          {!disabled && row.status === 'failed' && <button type="button" disabled={!consent || !valid(row) || (bulk && !byId.has(row.profileId))} className={ui.btnSecondary} onClick={() => start([row])}>Повторить</button>}
          {!disabled && !['saved','duplicate'].includes(row.status) &&
            <button type="button" className={ui.btnGhost} aria-label={'Убрать ' + row.file.name}
              onClick={() => setRows(old => old.filter(r => r.key !== row.key))}><Icon name="close"/></button>}
        </div>)}
        {filtered.length > part * 40 && <button type="button" className={ui.btnSecondary} onClick={() => setPart(p => p + 1)}>Показать ещё</button>}
      </div>
      {(waiting + failed > 0 || running) && <>
        <label className={s.confirm}><input type="checkbox" checked={consent} disabled={disabled} onChange={e => setConsent(e.target.checked)}/>
          Подтверждаю права на материалы и разрешаю их публикацию на указанных площадках с обозначением рекламы и синтетического персонажа, если он используется.</label>
        <div className={s.row}>
          {running ? !checking && <p>Загружаем файлы. Оставьте страницу открытой.</p> : <>
            {!!waiting && <button type="button" disabled={!consent || disabled || !!missing || !canUploadOn(rights,platforms)} className={ui.btnPrimary}
              onClick={() => start(rows.filter(r => r.status === 'waiting'))}>Загрузить {waiting}{!bulk && ' · ' + profileLabel(item, profiles)}</button>}
            {!!failed && <button type="button" disabled={!consent || disabled || !!missing || rows.some(r => r.status === 'failed' && !valid(r))} className={ui.btnSecondary}
              onClick={() => start(rows.filter(r => r.status === 'failed'))}>Повторить неудачные · {failed}</button>}
          </>}
        </div>
      </>}
    </>}
  </section>;
}
