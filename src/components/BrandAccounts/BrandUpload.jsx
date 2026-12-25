import React, { useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../shared/auth';
import { action, sendFile } from './brandApi';
import { mergeVideos } from './brand.mjs';
import Icon from '../shared/Icon/Icon';
import ui from '../../shared/ui.module.css';
import s from './Brand.module.css';

const labels = {
  waiting: 'В очереди', sending: 'Загрузка', saved: 'Загружен', duplicate: 'Дубль пропущен',
  failed: 'Ошибка', invalid: 'Нужен непустой MP4, MOV или WebM до 500 МБ',
};

export default function BrandUpload({ state, item, onRunning, running }) {
  const [rows, setRows] = useState([]);
  const [drag, setDrag] = useState(false);
  const [consent, setConsent] = useState(false);
  const [failedOnly, setFailedOnly] = useState(false);
  const [part, setPart] = useState(1);
  const picker = useRef(null);
  const live = useRef(true);
  const count = status => rows.filter(r => r.status === status).length;
  const waiting = count('waiting');
  const failed = count('failed');
  const saved = count('saved');
  const duplicates = count('duplicate');
  const filtered = failedOnly ? rows.filter(r => ['failed', 'invalid'].includes(r.status)) : rows;
  const disabled = running || state.busy;

  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);
  useEffect(() => {
    if (!running) return;
    const beforeUnload = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [running]);

  const add = files => {
    if (disabled || !files.length) return;
    const batch = Array.from(files);
    setRows(old => mergeVideos(old, batch));
    setFailedOnly(false);
    setPart(1);
    setConsent(false);
  };

  const start = async batch => {
    if (!consent || disabled || !batch.length) return;
    onRunning(true);
    let cursor = 0;
    const send = async () => {
      while (live.current && cursor < batch.length) {
        const {key, file} = batch[cursor++];
        const change = props => setRows(old => old.map(row => row.key === key ? { ...row, ...props } : row));
        change({ status: 'sending', progress: 0, error: '' });
        try {
          const storageKey = await sendFile(state.view.id, file, progress => change({progress}));
          const result = await action(state.view.id, 'video', {characterId: item.id, title: file.name.slice(0,255), key: storageKey});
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
    <h3>Загрузить видео · {item.name}</h3>
    <p className={s.subtle}>Добавьте сразу несколько файлов. Каждый ролик можно выдать трём разным креаторам на каждой площадке.</p>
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
      {(failedOnly || failed + count('invalid') > 0) && <label className={s.confirm}>
        <input type="checkbox" checked={failedOnly} onChange={e => {setFailedOnly(e.target.checked); setPart(1);}}/> Только ошибки
      </label>}
      <div className={s.queue}>
        {filtered.slice(0, 40 * part).map(row => <div key={row.key} className={s.between}>
          <div className={s.grow}>
            <strong>{row.file.name}</strong> · {(row.file.size / 1048576).toFixed(1)} МБ<br/>
            <span className={row.error || row.status === 'invalid' ? ui.danger : ui.muted}>
              {labels[row.status]} {row.status === 'sending' ? row.progress + '%' : row.error}
              {row.id && ' · № ' + row.id.slice(0, 8)}
            </span>
          </div>
          {row.status === 'sending' && <progress aria-label={row.file.name} max={100} value={row.progress}/>}
          {!disabled && row.status === 'failed' && <button type="button" disabled={!consent} className={ui.btnSecondary} onClick={() => start([row])}>Повторить</button>}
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
            {!!waiting && <button type="button" disabled={!consent || disabled} className={ui.btnPrimary}
              onClick={() => start(rows.filter(r => r.status === 'waiting'))}>Загрузить {waiting} · {item.name}</button>}
            {!!failed && <button type="button" disabled={!consent || disabled} className={ui.btnSecondary}
              onClick={() => start(rows.filter(r => r.status === 'failed'))}>Повторить неудачные · {failed}</button>}
          </>}
        </div>
      </>}
    </>}
  </section>;
}
