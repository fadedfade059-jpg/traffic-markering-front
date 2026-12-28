import React, { useRef, useState } from 'react';
import { VIDEO_PLATFORMS } from '../../shared/video';
import { PlatformPicker } from '../BrandAccounts/BrandShared';
import ui from '../../shared/ui.module.css';
import s from '../BrandAccounts/Brand.module.css';

export default function DraftPlatforms({ editor, state, disabled, onRunning }) {
  const active = useRef(false);
  const [working, setWorking] = useState(false);
  const [retryRead, setRetryRead] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const selected = editor.form.platforms;
  const busy = disabled || working || editor.busy || state.busy;
  const editable = editor.campaign.status === 'DRAFT' && editor.form.brandAccounts &&
    editor.campaign.id === state.view?.id && state.view?.owner && !state.view.platforms?.length;

  if (!editable) return null;

  const choose = next => {
    if (busy || active.current) return;
    const platform = VIDEO_PLATFORMS.find(p => selected.includes(p) !== next.includes(p));
    if (!platform) return;
    editor.togglePlatform(platform);
    setRetryRead(false);
    setSaveFailed(false);
  };

  const save = async () => {
    if (busy || active.current || !selected.length) return;
    active.current = true;
    setWorking(true);
    setSaveFailed(false);
    onRunning?.(true);
    let reading = retryRead;
    try {
      if (!reading) {
        const saved = await editor.save({ fields: ['platforms'], requireFilled: true });
        if (!saved) {
          setSaveFailed(true);
          return;
        }
        reading = true;
      }
      const updated = await state.reload();
      if (!updated?.platforms?.length) setRetryRead(true);
    } catch {
      if (reading) setRetryRead(true);
      else setSaveFailed(true);
    } finally {
      active.current = false;
      setWorking(false);
      onRunning?.(false);
    }
  };

  return <section className={s.panel}>
    <h3>Сначала выберите площадки</h3>
    <p className={s.subtle}>Выбор сохранится и на шаге «Площадки». Перед загрузкой каждой партии вы отдельно подтвердите права на публикацию.</p>
    <div role="group" aria-label="Площадки">
      <PlatformPicker platforms={VIDEO_PLATFORMS} selected={selected} disabled={busy} onChange={choose}/>
    </div>
    {saveFailed && <p role="alert" className={s.notice}>Не удалось подтвердить сохранение. Проверьте черновик и повторите попытку.</p>}
    {retryRead && <p role="alert" className={s.notice}>Пока не удалось получить список площадок. Проверьте его ещё раз без повторного сохранения.</p>}
    <div className={s.row}>
      <button type="button" className={ui.btnSecondary} disabled={busy || !selected.length} onClick={save}>
        {working ? 'Проверяем площадки…' : retryRead ? 'Проверить площадки ещё раз' : 'Сохранить площадки и продолжить'}
      </button>
    </div>
  </section>;
}
