import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { formatRubles as money, formatViews as number } from '../../shared/money';
import { canPay, canPublish, canConfirm, reconfirmation, date, profileLabel, jobStatus, needsOriginalProof } from './brand.mjs';
import ProofPicker from '../shared/Placement/ProofPicker';
import { STATS_ACCEPT, STATS_RECORDING_LABEL, statsRecordingTypeError } from '../../shared/statsRecording';
import { action, sendRecording } from './brandApi';
import { errorMessage } from '../../shared/auth';
import Icon from '../shared/Icon/Icon';
import { Metrics } from './BrandShared';
import ui from '../../shared/ui.module.css';
import s from './Brand.module.css';

const proofHint = 'Нужна исходная запись из проверяемого архива аналитики. На записи должны быть видны ID публикации, число просмотров, дата и точное время замера с секундами. Экранных часов с точностью до минуты недостаточно. Поздняя запись и время с сервера не подходят.';
const uploadHint = proofHint + ' Через сайт можно приложить запись MP4, MOV или WebM размером до 200 МБ включительно.';

function OriginalProof({job,state}) {
  const [recording,setRecording] = useState(null);
  const [uploading,setUploading] = useState(false);
  const [notice,setNotice] = useState('');
  const target = {jobId:job.id,platform:job.selectedPlatform};
  const videoKey = job.links.find(l => l.platform === target.platform)?.videoKey;
  const valid = !!target.platform && Number.isSafeInteger(job.views) && job.views >= 0 && Number.isFinite(Date.parse(job.capturedAt));
  const disabled = !valid || state.busy || !!state.error;
  const replace = async () => {
    if (disabled || uploading || !recording) return;
    setNotice('');
    const result = await state.mutate('replaceRecording', {...target,recordingKey:recording.key});
    if (!result) setNotice('Отправку не удалось подтвердить. Проверьте обновлённое задание перед новой попыткой.');
  };
  return <section className={s.panel} aria-label="Исходная запись">
    <h2>Приложите исходную запись повторно</h2>
    <p>Заявка остаётся в очереди. Резерв сохранён, начисления нет. Площадка, время и просмотры уже зафиксированы.</p>
    {videoKey && <p>ID публикации · {videoKey}</p>}
    {typeof job.proofIssue === 'string' && <p className={s.notice}>{job.proofIssue}</p>}
    <Metrics entries={[
      ['Площадка', PLATFORM_LABELS[target.platform] || target.platform],
      ['Время замера · местное', date(job.capturedAt)], ['Просмотры', number(job.views)],
    ]}/>
    {!valid ? <p role="alert">Нет данных для сверки. Обновите задание.</p> : <>
      <ProofPicker value={recording} onChange={setRecording}
        onUploadingChange={active => {setUploading(active); if (active) setRecording(null);}}
        disabled={disabled} label={STATS_RECORDING_LABEL} hint={uploadHint} accept={STATS_ACCEPT}
        validate={file => !file.size ? 'Пустая запись' : statsRecordingTypeError(file)}
        upload={(file,progress) => sendRecording(state.view.id,target,file,progress,true)}/>
      {notice && <p role="alert">{notice}</p>}
      <button type="button" className={ui.btnPrimary} disabled={disabled || uploading || !recording}
        onClick={replace}>Передать исходную запись на сверку</button>
    </>}
  </section>;
}

function Publication({ job, platform, state }) {
  const [url, setUrl] = useState('');
  const submit = e => {
    e.preventDefault();
    state.mutate('publish', { jobId: job.id, platform, url: url.trim() }, 'Ссылка принята. Следите за статусом проверки в задании.');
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
  const [recording, setRecording] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const chosen = selection?.platform === link.platform;
  const quote = chosen ? selection.quote : link.quote;
  const confirmable = canConfirm(job, link, quote, now);
  const open = canPay(job, link, now);
  const expired = now >= Date.parse(link.deadline);
  const review = job.status === 'REVIEW' && !job.reconnectRequired && !job.eligibilityHold && link.platform === job.selectedPlatform;
  const target = {jobId:job.id, platform:link.platform};
  const getQuote = async (refresh = false) => {
    if (checking || (!refresh && (state.busy || selection))) return;
    setError(refresh ? 'Сумма изменилась. Проверьте обновлённый расчёт и подтвердите заново.' : '');
    if (!refresh && canConfirm(job, link, link.quote, Date.now())) {
      select({platform:link.platform, quote:link.quote});
      return;
    }
    if (!refresh && !canPay(job, link, Date.now())) return;
    select({platform:link.platform});
    setChecking(true);
    try {
      const result = await action(state.view.id, 'quote', target);
      if (result.state === 'PENDING') {
        setError('Замер выполняется. Обновите расчёт.');
        select(null);
        return;
      }
      if (!canConfirm(job, link, result, Date.now())) throw new Error('Время подтверждения истекло. Запросите расчёт ещё раз.');
      select({platform:link.platform, quote:result});
    } catch (e) {
      setError(errorMessage(e, 'Не удалось рассчитать выплату. Обновите задание.'));
      select(null);
      await state.reload();
    } finally { setChecking(false); }
  };
  const submit = e => {
    e.preventDefault();
    if (uploading || state.busy || (!review && (!chosen || !canConfirm(job,link,quote,Date.now())))) return;
    if (review && !recording) return;
    const values = review
      ? {recordingKey:recording.key, claimedViews:job.claimedViews ?? Number(new FormData(e.currentTarget).get('views'))}
      : {quoteId:quote.quoteId};
    state.mutate('pay', {...target, ...values}, null, e => {
      if (review || !e.response?.data?.message?.includes('Сумма изменилась')) return false;
      select(null);
      getQuote(true);
      return true;
    });
  };
  return <section className={s.panel}>
    <div className={s.between}>
      <h3>{PLATFORM_LABELS[link.platform]}</h3>
      {link.platform === job.selectedPlatform && <span className={ui.chipSuccess}>Выбранная публикация</span>}
      <a className={ui.btnSecondary} href={link.url} target="_blank" rel="noreferrer">Публикация <Icon name="external" size={16}/></a>
    </div>
    <Metrics entries={[
      ...(link.videoKey ? [['ID публикации',link.videoKey]] : []), ['Опубликовано', date(link.publishedAt)], ...(job.revised || job.eligibilityHold || needsOriginalProof(job) ? [] : [['Расчёт с', date(link.opensAt)], ['Подать до', date(link.deadline)]]),
    ]}/>
    {!job.awaitingMatch && !job.selectedPlatform && !job.revised && link.verified === false && ['RESERVED','INSPECTION','PUBLISHED'].includes(job.status) &&
      <p className={s.notice}>Сверяем пост с исходником. Место на площадке и денежный резерв сохранены. Запросите замер до окончания срока. Начисление возможно только после подтверждения.</p>}
    {!job.awaitingMatch && !job.selectedPlatform && !job.revised && (job.status === 'PUBLISHED' || (['RESERVED','INSPECTION'].includes(job.status) && link.verified === false)) && <>
      {!open && !confirmable && <p className={s.subtle}>{expired ? 'Срок подачи этой ссылки истёк.' : 'Расчёт откроется ' + date(link.opensAt) + '.'}</p>}
      {error && <p role="alert" className={ui.errorBanner}>{error}</p>}
      {!chosen && (open || confirmable) && <div>
        {!confirmable && <p className={s.notice}>Если площадка не вернёт статистику, потребуется доказательство. {proofHint}</p>}
        <button type="button" className={ui.btnPrimary} disabled={state.busy || !!selection} onClick={() => getQuote()}>
          {confirmable ? 'Продолжить расчёт' : 'Рассчитать выплату'}
        </button>
      </div>}
      {chosen && checking && <p role="status">Запрашиваем статистику…</p>}
      {chosen && !checking && !confirmable && <div className={s.notice}>
        Срок подтверждения расчёта истёк. <button className={ui.btnSecondary} type="button" onClick={() => select(null)}>К публикациям</button>
      </div>}
    </>}
    {((chosen && confirmable) || review) && <form className={s.stack} onSubmit={submit}>
      {review ? <>
        <p className={s.notice}>Площадка не ответила. Выбранная ссылка и время запроса{job.capturedAt ? ' · ' + date(job.capturedAt) : ''} сохранены. Для ручной проверки приложите запись статистики на момент запроса.</p>
        {job.proofIssue && <p className={s.notice}>{job.proofIssue}</p>}
        {job.claimedViews != null && <p>Заявлено, не проверено. Число просмотров сохранено. Замените только архивную запись.</p>}
        <label className={s.field}>Просмотры на записи
          {job.claimedViews != null ? <input type="number" className={ui.input} value={job.claimedViews} readOnly/>
            : <input type="number" className={ui.input} min="0" name="views" required />}
        </label>
        <ProofPicker value={recording} onChange={setRecording}
          onUploadingChange={active => {setUploading(active); if (active) setRecording(null);}} disabled={state.busy}
          label={STATS_RECORDING_LABEL} hint={uploadHint} accept={STATS_ACCEPT}
          validate={file => !file.size ? 'Пустая запись' : statsRecordingTypeError(file)}
          upload={(file, progress) => sendRecording(state.view.id, target, file, progress)}/>
      </> : <>
        {quote.unavailable ? <p className={s.notice}>Статистика недоступна. Подтвердите запрос, чтобы сохранить резерв до ручной проверки. Понадобится запись статистики на момент запроса. Поздние просмотры не учитываются.</p>
          : <Metrics entries={[[ 'Просмотры', number(quote.views) ], [ 'До комиссии', money(quote.amount) ]]}/>}
        <p>Запрос от {date(quote.capturedAt)} · подтвердите до {date(quote.expiresAt)}.</p>
        <p className={s.notice}>Финальный выбор · {PLATFORM_LABELS[link.platform]}. Убедитесь, что все опубликованные ссылки добавлены.
          После подачи изменить площадку или добавить ссылку нельзя.</p>
      </>}
      <div className={s.row}>
        <button type="submit" className={ui.btnPrimary} disabled={state.busy || uploading || (review && !recording)}>
          {review ? 'Отправить на проверку' : quote.unavailable ? 'Сохранить запрос для проверки' : 'Зафиксировать и подать'}
        </button>
        {!review && <button type="button" className={ui.btnSecondary} disabled={state.busy} onClick={() => select(null)}>Отмена</button>}
      </div>
    </form>}
  </section>;
}

export default function BrandJob({job, state, now, open}) {
  const [selection, select] = useState(null);
  const item = state.view.characters.find(c => c.id === job.characterId);
  const platforms = job.platforms.filter(p => canPublish(job,p,now));
  const late = now >= Date.parse(job.expiresAt);
  const revised = job.status === 'PUBLISHED' && !job.awaitingMatch && job.revised;
  const confirmation = reconfirmation(job);
  const hold = job.status === 'REVIEW' && job.eligibilityHold;
  const originalProof = needsOriginalProof(job);
  const reconnect = async () => {
    if (!job.reconnectRequired || !job.selectedPlatform || state.busy || state.error) return;
    if (await state.mutate('reconnect',{jobId:job.id,platform:job.selectedPlatform})) await state.reload();
  };
  const pending = !revised && (job.status === 'RESERVED' || job.status === 'PUBLISHED');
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
        <h2>{profileLabel(item, state.view.characters)} · {job.title}</h2><span className={ui.chipOutline}>{jobStatus(job)}</span>
      </div>
      <small title={job.videoId}>Ролик № {job.videoId.slice(0,8)}</small>
      <Metrics entries={[
        ['За 1 000', money(job.rate)], ['Максимум', money(job.cap)], ['Ожидание', job.delay + ' ч'],
      ]}/>
      {job.minViews > 0 && <p>Оплата от {number(job.minViews)} просмотров.</p>}
      {job.maxViews > 0 && <p>Учитываем до {number(job.maxViews)} просмотров.</p>}
      {job.bonus > 0 && <p>Условия серии на момент брони · {money(job.bonus)} за {number(job.goal)} одобренных работ.</p>}
      {pending && (job.instructions ?? item?.instructions) && <p className={s.text}>{job.instructions ?? item?.instructions}</p>}
      {pending && <p className={s.subtle}>Укажите, что это реклама. Если в ролике синтетический персонаж, явно обозначьте это.</p>}
      <div className={s.row}>
        {job.downloadUrl && pending && <a className={ui.btnPrimary} href={job.downloadUrl} target="_blank" rel="noreferrer" download>
          <Icon name="download" size={16}/> Скачать видео
        </a>}
        {item?.enabled && <button className={ui.btnSecondary} type="button" onClick={() => open({character:item.id})}>К профилю бренда</button>}
      </div>
      {job.awaitingMatch && <p className={s.notice}>
        {job.views == null ? 'Запрос сохранён. Ждём сверки с исходником, начисления нет.' : 'Замер сохранён. Ждём сверки с исходником, начисления нет.'}
        {job.capturedAt && ' Время запроса · ' + date(job.capturedAt)}. Денежный резерв сохранён.
      </p>}
      {job.reviewReason && <p className={s.notice}>Комментарий модератора · {job.reviewReason}</p>}
      {!originalProof && after[job.status] && <p className={s.note}>{after[job.status]}</p>}
      {!originalProof && !hold && !revised && job.views != null && <p>Зафиксировано просмотров · <strong>{number(job.views)}</strong></p>}
      {job.status === 'APPROVED' && job.earned != null && <p>Начислено <strong>{money(job.earned)}</strong>
        {job.bonusPaid > 0 && ' · в том числе бонус ' + money(job.bonusPaid)}</p>}
    </section>
    {job.reconnectRequired && <section className={s.panel}>
      <h2>Восстановите связь с аккаунтом</h2>
      <p>Подключите в настройках тот же аккаунт {PLATFORM_LABELS[job.selectedPlatform] || job.selectedPlatform} и подтвердите владение.
        Аккаунт должен быть активен, а его постоянный ID должен совпасть с исходным. Одного совпадения имени недостаточно.</p>
      <p>Вернитесь в это задание и проверьте связь. Это доступно и после закрытия оффера. Затем модератор отдельно проверит условия выплаты.</p>
      <div className={s.row}>
        <Link className={ui.btnSecondary} to="/app/profile#socials">Настройки аккаунтов</Link>
        <button className={ui.btnPrimary} type="button" disabled={state.busy || !!state.error || !job.selectedPlatform}
          onClick={reconnect}>Проверить связь с аккаунтом</button>
      </div>
    </section>}
    {hold && <section className={s.panel} aria-label="Проверка условий выплаты">
      <h2>Выплата приостановлена</h2>
      <p>{hold === 'BLOCKED' ? 'Проверка на накрутку временно заблокировала выплату.'
        : hold === 'BELOW_MIN' ? 'После применения лимита учитывается меньше просмотров, чем требовалось при бронировании.'
        : hold === 'OWNERSHIP' ? (job.reconnectRequired ? 'Подтвердите владение аккаунтом выбранной публикации.' : 'Связь восстановлена. Модератор перепроверит условия выплаты.')
        : 'Нужна дополнительная проверка условий выплаты.'}</p>
      <Metrics entries={[
        ['Площадка', PLATFORM_LABELS[job.selectedPlatform] || job.selectedPlatform],
        ['Время запроса · местное', date(job.capturedAt)],
        job.views == null ? ['Заявлено, не проверено', job.claimedViews == null ? 'Нет замера' : number(job.claimedViews)] : ['Просмотры', number(job.views)],
      ]}/>
      <p>Денежный резерв сохранён, начисления нет. {job.reconnectRequired ? 'Сначала восстановите связь.' : 'Ждём решения модератора.'} Повторно подавать работу не нужно.</p>
    </section>}
    {originalProof && <OriginalProof job={job} state={state}/>}
    {revised && <section className={s.panel} aria-label="Новая сумма">
      <h2>Сумма изменилась после сверки</h2>
      <p>Пока мы сверяли публикацию с исходником, изменился лимит выплаты по уровню доверия. Вы подали работу в срок. Площадка и исходный замер сохранены.</p>
      <Metrics entries={[
        ['Площадка', PLATFORM_LABELS[job.selectedPlatform] || job.selectedPlatform],
        ['Время замера · местное', date(job.capturedAt)], ['Просмотры', number(job.views)],
        ['Новая сумма до комиссии', money(revised.amount)],
      ]}/>
      {confirmation ? <button type="button" className={ui.btnPrimary} disabled={state.busy || !!state.error}
        onClick={() => state.mutate('reconfirm', confirmation)}>Подтвердить новую сумму</button>
        : <p className={s.notice}>Не хватает данных для подтверждения. Обновите задание.</p>}
    </section>}
    {!!platforms.length && <section className={s.panel}>
      <h2>{late || job.status === 'INSPECTION' ? 'Проверяем, вышел ли ролик во время брони' : 'Подтвердите публикацию до ' + date(job.expiresAt)}</h2>
      {late && job.status === 'PUBLISHED' && <p className={s.notice}>Остались места на проверке. Приложите ссылки только на публикации, вышедшие до {date(job.expiresAt)}. Срок расчёта идёт с момента выхода каждого поста.</p>}
      {job.status === 'INSPECTION' && <p className={s.notice}>Если ролик вышел в срок, приложите ссылку. До завершения проверки в резерве остаются сумма и место ролика на площадке. До подтверждения задание занимает одно из трёх мест креатора.</p>}
      <p className={s.subtle}>Вставьте прямую ссылку на ролик из привязанного аккаунта в соцсети. {job.status === 'RESERVED' && 'Первое подтверждение освободит место креатора. Деньги останутся в резерве. '}Для оплаты отдельно выберите одну публикацию ниже.</p>
      {platforms.map(platform => <Publication key={platform} job={job} platform={platform} state={state}/>)}
    </section>}
    {job.status === 'RESERVED' && !platforms.length && now >= Date.parse(job.expiresAt) && !job.links.length && <p className={s.notice}>Срок брони истёк. Обновите задание, чтобы увидеть результат проверки.</p>}
    {job.status === 'PUBLISHED' && !job.awaitingMatch && !job.selectedPlatform && !job.revised && <p className={s.note}>Расчёт по одной ссылке. Просмотры разных площадок не складываются. Если не подать работу за 168 часов с фактического выхода публикации, оплаты не будет. Все сроки указаны по местному времени.</p>}
    {job.links.map(link => <Pay key={[link.platform,job.status,job.eligibilityHold,job.reconnectRequired,job.claimedViews].join(':')} link={link} job={job} state={state} now={now} selection={selection} select={select}/>)}
  </>;
}
