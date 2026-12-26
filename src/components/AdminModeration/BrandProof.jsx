import React, { useState } from 'react';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { formatViews } from '../../shared/money';
import { proofComplete, insufficientProof, proofRequest, reviewTime } from './brandProof.mjs';
import ui from '../../shared/ui.module.css';

export default function BrandProof({application, busy, uncertain, confirm, reopen}) {
  const p = application.brandPreview;
  const [error,setError] = useState('');
  if (p?.legacyProofRequired) return <p role="status" className={ui.hintWarn}>
    Одобрение заблокировано до получения исходной записи. Заявка в очереди, резерв сохранён.
    {typeof p.proofIssue === 'string' && ' ' + p.proofIssue}
  </p>;
  if (!proofComplete(application)) return <p role="alert" className={ui.errorBanner}>
    Не хватает данных ручного замера. Обновите очередь перед проверкой.
  </p>;
  const submit = event => {
    event.preventDefault();
    if (busy || uncertain) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const result = event.nativeEvent.submitter?.value === 'INSUFFICIENT_PROOF'
      ? insufficientProof(application,fields.reason) : proofRequest(application,fields);
    setError(result.error || '');
    if (result.body) confirm(application, result.body);
  };
  return <section className={ui.card} style={{overflowWrap:'anywhere'}}>
    <strong>Ручной замер · MANUAL</strong>
    <p>{PLATFORM_LABELS[p.platform] || p.platform} · ID публикации {p.videoKey}</p>
    <p>Публикация · {reviewTime(p.publishedAt)}</p>
    <p>Замер · {reviewTime(p.capturedAt)}</p>
    <p>Просмотры в заявке до ограничения выплаты · {formatViews(p.views)}</p>
    {p.proofConfirmed === true ? <p role="status">Запись сверена. Решение по заявке принимается отдельно.</p>
      : uncertain ? <div>
        <p role="alert">Подтверждения на сервере пока нет. Повторной отправки не было.</p>
        {reopen ? <>
          <p>Очередь обновлена. Версия записи не изменилась · {p.proofVersion}. Сверьте файл ещё раз перед новым решением.</p>
          <button type="button" className={ui.btnSecondary} disabled={busy} onClick={reopen}>Открыть новую сверку записи</button>
        </> : <p>Обновите очередь для проверки статуса и версии записи.</p>}
      </div>
      : application.status === 'PENDING' && <form onSubmit={submit} className={ui.card}>
        <p>Нужен проверяемый архив статистики с ID публикации, числом просмотров, датой и временем до секунды. Экранных часов с точностью до минуты недостаточно. Если секунды не видны или источник не подтверждён, запросите исходную запись. Заявка останется в очереди с резервом, без отказа. Таймер сервера не подтверждает данные.</p>
        {!application.statsRecordingUrl || !p.proofVersion ? <p role="alert">Запись или её версия недоступна. Сверка и одобрение заблокированы.</p> : <>
        <p>Перенесите из записи время и просмотры на момент запроса.</p>
        <label className={ui.label}>Время на записи, UTC, до секунды
          <input className={ui.input} style={{minWidth:0,maxWidth:'100%'}} type="text" placeholder="ГГГГ-ММ-ДД ЧЧ:ММ:СС" name="observedAt" required disabled={busy}/>
        </label>
        <label className={ui.label}>Просмотры на записи
          <input className={ui.input} type="text" inputMode="numeric" name="observedViews" required disabled={busy}/>
        </label>
        <label><input type="checkbox" name="originalSource" required disabled={busy}/> На записи видны источник статистики, ID ролика и время с секундами</label>
        </>}
        <label className={ui.label}>Основание сверки
          <textarea className={ui.textarea} name="reason" maxLength={1000} required disabled={busy}/>
        </label>
        {error && <p role="alert" className={ui.errorBanner}>{error}</p>}
        {application.statsRecordingUrl && p.proofVersion && <button type="submit" className={ui.btnSecondary} disabled={busy}>Подтвердить сверку записи</button>}
        {p.proofVersion && <button type="submit" value="INSUFFICIENT_PROOF" formNoValidate className={ui.btnSecondary} disabled={busy}>Запросить исходную запись</button>}
      </form>}
  </section>;
}
