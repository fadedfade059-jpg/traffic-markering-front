import React, { useState } from 'react';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { formatRubles as money, formatViews as number } from '../../shared/money';
import { canPay, canPublish, date, estimatedAmount, statuses } from './brand.mjs';
import StatsRecordingPicker from '../shared/Placement/StatsRecordingPicker';
import Icon from '../shared/Icon/Icon';
import { Metrics } from './BrandShared';
import ui from '../../shared/ui.module.css';
import s from './Brand.module.css';

function Publication({ job, platform, state }) {
  const [url, setUrl] = useState('');
  const submit = e => {
    e.preventDefault();
    state.mutate('publish', { jobId: job.id, platform, url: url.trim() }, 'Ссылка принята. Выберите публикацию для расчёта до окончания её срока.');
  };
  return <form className={s.stack} onSubmit={submit}>
    <label className={s.field}>{PLATFORM_LABELS[platform]}
      <input className={ui.input} type="url" required placeholder="Ссылка на публикацию" value={url}
        onChange={e => setUrl(e.target.value.trim())} />
    </label>
    <div><button type="submit" className={ui.btnSecondary} disabled={state.busy || !url}>Я опубликовал</button></div>
  </form>;
}

function Pay({job, link, state, now, selection, select}) {
  const confirmed = selection === link.platform;
  const [recording, setRecording] = useState(null);
  const [uploading, setUploading] = useState(false);
  const open = canPay(job, link, now);
  const expired = now >= Date.parse(link.deadline);
  const review = job.status === 'REVIEW' && link.platform === job.selectedPlatform;
  const amount = estimatedAmount(job, link.views);
  const submit = e => {
    e.preventDefault();
    if (uploading || state.busy || (!review && !canPay(job,link,Date.now()))) return;
    const form = new FormData(e.currentTarget);
    state.mutate('pay', {
      jobId:job.id, platform:link.platform, recordingKey:recording?.key,
      ...(review ? {claimedViews:Number(form.get('views'))} : {}),
    });
  };
  return <section className={s.panel}>
    <div className={s.between}>
      <h3>{PLATFORM_LABELS[link.platform]}</h3>
      {link.platform === job.selectedPlatform && <span className={ui.chipSuccess}>Выбрано для оплаты</span>}
      <a className={ui.btnSecondary} href={link.url} target="_blank" rel="noreferrer">Публикация <Icon name="external" size={16}/></a>
    </div>
    <Metrics entries={[
      ['Опубликовано', date(link.publishedAt)], ['Расчёт с', date(link.opensAt)], ['Подать до', date(link.deadline)],
    ]}/>
    {job.status === 'PUBLISHED' && <>
      {link.views != null && <p>Предварительно · <strong>{number(link.views)}</strong> просмотров · <strong>{money(amount)}</strong> до комиссии</p>}
      {!open && <p className={s.subtle}>{expired ? 'Срок подачи этой ссылки истёк.' : 'Расчёт откроется ' + date(link.opensAt) + '.'}</p>}
      {open && !confirmed && <div>
        <button type="button" className={ui.btnPrimary} disabled={state.busy || !!selection} onClick={() => select(link.platform)}>Выбрать для оплаты</button>
      </div>}
    </>}
    {((open && confirmed) || review) && <form className={s.stack} onSubmit={submit}>
      {review ? <>
        <p className={s.notice}>Площадка не ответила. Время вашего запроса и выбранная ссылка сохранены. Для ручной проверки приложите запись статистики на момент запроса.</p>
        <label className={s.field}>Просмотры на записи
          <input type="number" className={ui.input} min="0" name="views" required />
        </label>
      </> : <p className={s.notice}>
        Финальный выбор · {PLATFORM_LABELS[link.platform]}. Убедитесь, что все опубликованные ссылки добавлены.
        После подачи изменить площадку или добавить ссылку нельзя. Учитываются просмотры только этой публикации на момент запроса.
      </p>}
      <StatsRecordingPicker optional={!review} value={recording} onChange={setRecording}
        onUploadingChange={setUploading} disabled={state.busy}/>
      <div className={s.row}>
        <button type="submit" className={ui.btnPrimary} disabled={state.busy || uploading || (review && !recording)}>
          {review ? 'Отправить на проверку' : 'Зафиксировать и подать'}
        </button>
        {!review && <button type="button" className={ui.btnSecondary} disabled={state.busy || uploading} onClick={() => select('')}>Отмена</button>}
      </div>
    </form>}
  </section>;
}

export default function BrandJob({job, state, now, open}) {
  const [selected, select] = useState('');
  const selection = job.links.some(link => link.platform === selected && canPay(job, link, now)) ? selected : '';
  const item = state.view.characters.find(c => c.id === job.characterId);
  const platforms = job.platforms.filter(p => canPublish(job,p,now));
  const pending = job.status === 'RESERVED' || job.status === 'PUBLISHED';
  const after = {
    SUBMITTED: 'Проверяем работу. Начисление поступит в холд после одобрения.',
    APPROVED: 'Работа одобрена. История начислений доступна в кошельке.',
    REJECTED: 'Работа отклонена. Подробности смотрите в «Моих работах».',
    EXPIRED: 'Срок брони истёк без подтверждённых публикаций.',
    CLOSED: 'Сроки всех публикаций истекли без подачи. Выплата не начисляется.',
  };
  return <>
    <section className={s.panel}>
      <div className={s.between}>
        <h2>{item?.name} · {job.title}</h2><span className={ui.chipOutline}>{statuses[job.status]}</span>
      </div>
      <small title={job.videoId}>Ролик № {job.videoId.slice(0,8)}</small>
      <Metrics entries={[
        ['За 1 000', money(job.rate)], ['Максимум', money(job.cap)], ['Ожидание', job.delay + ' ч'],
      ]}/>
      {pending && item?.instructions && <p className={s.text}>{item.instructions}</p>}
      <div className={s.row}>
        {job.downloadUrl && pending && <a className={ui.btnPrimary} href={job.downloadUrl} target="_blank" rel="noreferrer" download>
          <Icon name="download" size={16}/> Скачать видео
        </a>}
        {item?.enabled && <button className={ui.btnSecondary} type="button" onClick={() => open({character:item.id})}>К профилю бренда</button>}
      </div>
      {after[job.status] && <p className={s.note}>{after[job.status]}</p>}
      {job.views != null && <p>Зафиксировано просмотров · <strong>{number(job.views)}</strong></p>}
      {job.status === 'APPROVED' && job.earned != null && <p>Начислено <strong>{money(job.earned)}</strong>
        {job.bonusPaid > 0 && ' · в том числе бонус ' + money(job.bonusPaid)}</p>}
    </section>
    {!!platforms.length && <section className={s.panel}>
      <h2>{job.status === 'INSPECTION' ? 'Проверяем, вышел ли ролик во время брони' : 'Подтвердите публикацию до ' + date(job.expiresAt)}</h2>
      {job.status === 'INSPECTION' && <p className={s.notice}>Если ролик вышел в срок, приложите ссылку. До завершения проверки в резерве остаются сумма и место ролика на площадке. Новые ролики брать можно.</p>}
      <p className={s.subtle}>Вставьте прямую ссылку на ролик из привязанного аккаунта в соцсети. {job.status === 'RESERVED' && 'Проверка первой ссылки освободит одно место. '}Для оплаты отдельно выберите одну публикацию ниже.</p>
      {platforms.map(platform => <Publication key={platform} job={job} platform={platform} state={state}/>)}
    </section>}
    {job.status === 'RESERVED' && !platforms.length && <p className={s.notice}>Срок брони истёк. Обновите задание, чтобы увидеть результат проверки.</p>}
    {job.status === 'PUBLISHED' && <p className={s.note}>Расчёт по одной ссылке. Просмотры разных площадок не складываются. Если не подать работу за семь суток с выхода публикации, оплаты не будет. Все сроки указаны по местному времени.</p>}
    {job.links.map(link => <Pay key={link.platform} link={link} job={job} state={state} now={now} selection={selection} select={select}/>)}
  </>;
}
