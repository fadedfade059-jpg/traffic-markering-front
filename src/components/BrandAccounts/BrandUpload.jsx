import React, { useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../shared/auth';
import { action, sendFile } from './brandApi';
import { mergeProfileVideos, mergeVideos } from './brand.mjs';
import Icon from '../shared/Icon/Icon';
import ui from '../../shared/ui.module.css';
import s from './Brand.module.css';

const labels = {
  waiting: 'В очереди', sending: 'Загрузка', saved: 'Загружен', duplicate: 'Дубль пропущен',
  failed: 'Ошибка', invalid: 'Нужен непустой MP4, MOV или WebM до 500 МБ',
};

const editable = row => row.status === 'waiting' || row.status === 'failed';

function ProfileSelect({label, profiles, value, disabled, onSelect, placeholder = 'Выберите профиль'}) {
  return <select aria-label={label} className={ui.input} disabled={disabled}
    value={value || ''} onChange={event => onSelect(event.target.value)}>
    <option value="">{placeholder}</option>
    {profiles.map(c => <option key={c.id} value={c.id}>
      {c.name}{c.enabled ? '' : ' · скрыт'}
    </option>)}
  </select>;
}

function Distribution({rows, profiles, disabled, assign}) {
  const groups = new Map();
  const totals = new Map();
  for (const row of rows) {
    if (!editable(row)) continue;
    if (!groups.has(row.folder)) groups.set(row.folder, {ids: new Set(), count: 0});
    const group = groups.get(row.folder);
    group.ids.add(row.profileId);
    group.count++;
    totals.set(row.profileId, (totals.get(row.profileId) || 0) + 1);
  }
  if (!groups.size) return null;
  return <div className={s.box}>
    <h3>Проверьте распределение</h3>
    {Array.from(groups, ([folder, group]) => (
      <div key={folder} className={s.distribution}>
        <div className={s.grow}><strong>{folder || 'Отдельные файлы'}</strong> · {group.count}</div>
        <div className={s.destination}>
          <ProfileSelect label={'Профиль для группы ' + (folder || 'отдельных файлов')}
            value={group.ids.size === 1 ? group.ids.values().next().value : ''}
            placeholder={group.ids.size > 1 ? 'Разные профили' : 'Выберите профиль'}
            profiles={profiles} disabled={disabled}
            onSelect={id => assign(row => row.folder === folder, id)}/>
        </div>
      </div>
    ))}
    <p className={s.subtle}>Можно изменить профиль для всей группы или для отдельного файла ниже.</p>
    <div className={s.row}>
      {profiles.filter(c => totals.has(c.id)).map(c => <span className={ui.chipOutline} key={c.id}>{c.name} · {totals.get(c.id)}</span>)}
    </div>
  </div>;
}

export default function BrandUpload({ state, item, onRunning, running, onPending }) {
  const [rows, setRows] = useState([]);
  const [drag, setDrag] = useState(false);
  const [consent, setConsent] = useState(false);
  const [failedOnly, setFailedOnly] = useState(false);
  const [part, setPart] = useState(1);
  const bulk = !item;
  const profiles = state.view.characters;
  const [destination, setDestination] = useState(profiles.length === 1 ? profiles[0].id : '');
  const picker = useRef(null);
  const folders = useRef(null);
  const byId = new Map(profiles.map(c => [c.id, c]));
  const missing = bulk ? rows.filter(row => editable(row) && !byId.has(row.profileId)).length : 0;
  const assign = (match, id) => {
    if (running) return;
    setRows(old => old.map(row => editable(row) && match(row) ? {...row, profileId: id} : row));
    setConsent(false);
  };
  const live = useRef(true);
  const count = status => rows.filter(r => r.status === status).length;
  const waiting = count('waiting');
  const failed = count('failed');
  useEffect(() => {
    onPending?.(waiting + failed > 0);
    return () => onPending?.(false);
  }, [waiting, failed, onPending]);
  const saved = count('saved');
  const duplicates = count('duplicate');
  const filtered = failedOnly ? rows.filter(r => ['failed', 'invalid'].includes(r.status)) : rows;
  const disabled = running || state.busy;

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

  const add = files => {
    if (disabled || !files.length) return;
    const batch = Array.from(files);
    setRows(old => bulk ? mergeProfileVideos(old, batch, profiles, destination) : mergeVideos(old, batch));
    setFailedOnly(false);
    setPart(1);
    setConsent(false);
  };

  const start = async batch => {
    if (!consent || disabled || !batch.length || missing) return;
    onRunning(true);
    let cursor = 0;
    const send = async () => {
      while (live.current && cursor < batch.length) {
        const {key, file, profileId} = batch[cursor++];
        const change = props => setRows(old => old.map(row => row.key === key ? { ...row, ...props } : row));
        change({ status: 'sending', progress: 0, error: '' });
        try {
          const storageKey = await sendFile(state.view.id, file, progress => change({progress}));
          const result = await action(state.view.id, 'video', {characterId: bulk ? profileId : item.id, title: file.name.slice(0,255), key: storageKey});
          change({ status: 'saved', progress: 100, id: result.id });
        } catch (e) {
          const message = errorMessage(e, 'Повторите загрузку');
          if (message.includes('уже загружен')) change({status: 'duplicate'});
          else change({status: 'failed', error: e.response?.data?.message || 'Проверьте соединение и повторите загрузку.'});
        }
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(3, batch.length) }, send));
      if (live.current) await state.reload();
    } finally { onRunning(false); }
  };

  return <section className={s.panel}>
    <h3>{bulk ? 'Загрузка по профилям' : 'Загрузить контент · ' + item.name}</h3>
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
          <label className={s.field}>Вручную
            <span className={s.subtle}>Выберите профиль для следующей партии и добавьте файлы ниже. Затем смените профиль и добавьте ещё.</span>
            <ProfileSelect label="Профиль для новых файлов" profiles={profiles} value={destination}
              disabled={disabled} onSelect={setDestination} placeholder="Распределить позже"/>
          </label>
        </div>
      </div>
    </> : <p className={s.subtle}>Добавьте сразу несколько файлов. Каждый ролик можно выдать трём разным креаторам на каждой площадке.</p>}
    <button type="button" className={s.dropzone} data-drag={drag} onClick={() => picker.current.click()}
      disabled={disabled} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}>
      <Icon name="plus" size={24}/>
      <strong>Выберите или перетащите ролики</strong>
      <small>MP4, MOV, WebM · до 500 МБ каждый</small>
    </button>
    <input hidden ref={picker} type="file" multiple accept=".mp4,.mov,.webm,video/mp4,video/webm,video/quicktime"
      onChange={e => { add(e.target.files); e.target.value = ''; }} />
    {!!rows.length && <>
      <div className={s.between}>
        <p role="status">Всего {rows.length} · загружено {saved} · дублей {duplicates} · ошибок {failed + count('invalid')}</p>
        <button type="button" disabled={disabled} className={ui.btnGhost} onClick={() => {setRows([]); setConsent(false);}}>Очистить список</button>
      </div>
      {bulk && !running && <Distribution rows={rows} profiles={profiles} disabled={disabled} assign={assign}/>}
      {missing > 0 && <p role="status" className={s.notice}>Осталось выбрать профиль для файлов · {missing}</p>}
      {(failedOnly || failed + count('invalid') > 0) && <label className={s.confirm}>
        <input type="checkbox" checked={failedOnly} onChange={e => {setFailedOnly(e.target.checked); setPart(1);}}/> Только ошибки
      </label>}
      <div className={s.queue}>
        {filtered.slice(0, 40 * part).map(row => <div key={row.key} className={s.between}>
          <div className={s.grow}>
            {row.folder && <div className={s.subtle}>{row.folder}</div>}
            <strong>{row.file.name}</strong> · {(row.file.size / 1048576).toFixed(1)} МБ<br/>
            <span className={row.error || row.status === 'invalid' ? ui.danger : ui.muted}>
              {labels[row.status]} {row.status === 'sending' ? row.progress + '%' : row.error}
              {row.id && ' · № ' + row.id.slice(0, 8)}
            </span>
          </div>
          {bulk && row.status !== 'invalid' && (editable(row) && !running
            ? <div className={s.destination}>
                <ProfileSelect label={'Профиль для ' + [row.folder, row.file.name].filter(Boolean).join('/')}
                  profiles={profiles} value={row.profileId} disabled={disabled}
                  onSelect={id => assign(r => r.key === row.key, id)}/>
              </div>
            : <span>{byId.get(row.profileId)?.name}</span>)}
          {row.status === 'sending' && <progress aria-label={row.file.name} max={100} value={row.progress}/>}
          {!disabled && row.status === 'failed' && <button type="button" disabled={!consent || !!missing} className={ui.btnSecondary} onClick={() => start([row])}>Повторить</button>}
          {!disabled && !['saved','duplicate'].includes(row.status) &&
            <button type="button" className={ui.btnGhost} aria-label={'Убрать ' + row.file.name}
              onClick={() => setRows(old => old.filter(r => r.key !== row.key))}><Icon name="close"/></button>}
        </div>)}
        {filtered.length > part * 40 && <button type="button" className={ui.btnSecondary} onClick={() => setPart(p => p + 1)}>Показать ещё</button>}
      </div>
      {(waiting + failed > 0 || running) && <>
        <label className={s.confirm}><input type="checkbox" checked={consent} disabled={disabled} onChange={e => setConsent(e.target.checked)}/>
          Подтверждаю права на материалы и разрешаю их публикацию на площадках оффера.</label>
        <div className={s.row}>
          {running ? <p>Загружаем файлы. Оставьте страницу открытой.</p> : <>
            {!!waiting && <button type="button" disabled={!consent || disabled || !!missing} className={ui.btnPrimary}
              onClick={() => start(rows.filter(r => r.status === 'waiting'))}>Загрузить {waiting}{!bulk && ' · ' + item.name}</button>}
            {!!failed && <button type="button" disabled={!consent || disabled || !!missing} className={ui.btnSecondary}
              onClick={() => start(rows.filter(r => r.status === 'failed'))}>Повторить неудачные · {failed}</button>}
          </>}
        </div>
      </>}
    </>}
  </section>;
}
