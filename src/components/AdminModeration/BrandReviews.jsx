import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { uncertainWrite, reviewDecision, reviewTime } from './brandProof.mjs';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import ui from '../../shared/ui.module.css';

const path = '/api/brand/reviews';
const cardId = item => JSON.stringify([item.id,item.kind,item.platform,item.videoKey]);
const missingSource = item => !item.originalUrl || item.needsSeal;
const kinds = {
  COMPARE: 'Сверка с исходником',
  ABSENCE: 'Проверка отсутствия публикации',
  MEASUREMENT: 'Нет замера просмотров',
  ELIGIBILITY: 'Проверка условий выплаты',
  EVIDENCE: 'Ожидаем исходную запись',
};

function EligibilityActions({busy,item}) {
  const manual = item.views == null && item.claimedViews != null;
  const needsProof = item.eligibilityHold === 'BELOW_MIN' && item.views == null;
  const missingProof = needsProof && (!manual || !item.manualProofUrl || !item.proofVersion);
  const [checked,setChecked] = useState(false);
  return <>
    <button disabled={busy} className={ui.btnSecondary} value="REASSESS">Перепроверить условия выплаты</button>
    {manual && item.proofVersion && <button className={ui.btnSecondary} disabled={busy}
      value="RETURN_PROOF">Запросить исходную запись без отказа</button>}
    {missingProof ? <p>Без архивной записи отказ по просмотрам недоступен.</p> : needsProof && <>
      <p>До отказа проверьте ID публикации, источник и статистику на момент запроса в самом архиве. Время с сервера для сверки не подходит.</p>
      <label>Время в архиве, UTC, до секунды
        <input className={ui.input} name="observedAt" placeholder="ГГГГ-ММ-ДД ЧЧ:ММ:СС" disabled={busy}/>
      </label>
      <label>Просмотры в архиве
        <input className={ui.input} name="observedViews" inputMode="numeric" disabled={busy}/>
      </label>
      <label><input type="checkbox" name="originalSource" disabled={busy}/> Архив подтверждает источник, ID ролика и время с секундами</label>
    </>}
    {item.eligibilityHold !== 'OWNERSHIP' && <>
    <p><label><input name="confirmed" type="checkbox" checked={checked} disabled={busy || missingProof}
      onChange={event => setChecked(event.target.checked)}/> Подтверждаю отказ по указанному основанию</label></p>
    <button disabled={busy || !checked || missingProof} className={ui.btnDanger} value="DECLINE_ELIGIBILITY">Отказать в выплате</button>
    </>}
  </>;
}

export default function BrandReviews() {
  const [offset, setOffset] = useState(0);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const request = useRef(false);
  const [locks,setLocks] = useState(new Map());
  const [notice,setNotice] = useState('');

  useEffect(() => {
    let current = true;
    setError('');
    setItems([]);
    setBusy(true);
    apiClient.instance.get(path, { params: { offset } }).then(({ data }) => {
      if (!current) return;
      if (!data.length && offset) setOffset(Math.max(0, offset - 30));
      else setItems(data);
    }).catch(e => {
      if (current) setError(errorMessage(e));
    }).finally(() => { if (current) setBusy(false); });
    return () => { current = false; };
  }, [offset, refresh]);

  const lock = (item,unknown) => {
    setLocks(previous => new Map(previous).set(cardId(item),{reviewId:item.reviewId,unknown}));
  };
  const recover = item => {
    if (busy || request.current || !(item.reviewId >= locks.get(cardId(item))?.reviewId)) return;
    setLocks(previous => { const next = new Map(previous); next.delete(cardId(item)); return next; });
    setNotice('');
  };

  const decide = async (event, item) => {
    event.preventDefault();
    if (request.current || busy || locks.has(cardId(item))) return;
    const decision = event.nativeEvent.submitter?.value;
    const fields = new FormData(event.currentTarget);
    const body = reviewDecision(item,decision,fields.get('reason'),fields.has('confirmed'),Object.fromEntries(fields));
    if (!body) return toast.error(decision === 'DECLINE_ELIGIBILITY' && item.views == null && item.eligibilityHold === 'BELOW_MIN'
      ? 'Проверьте основание отказа, источник, секунды UTC и число просмотров в архиве.'
      : 'Проверьте основание решения и обновите данные проверки.');
    request.current = true;
    setNotice('');
    setBusy(true);
    try {
      const { data } = await apiClient.instance.post(path + '/' + item.id, body);
      if (['UNRESOLVED','HELD'].includes(data.outcome) || ['REQUEST_PROOF','RETURN_PROOF'].includes(decision)) lock(item,false);
      if (data.outcome === 'UNRESOLVED') toast('Источник не подтвердил отсутствие поста. Место сохранено.');
      else if (data.outcome === 'HELD') toast('Ограничение сохраняется. Резерв не снят.');
      else if (data.outcome === 'RESTORED') toast.success(item.views != null
        ? 'Условия выполнены. Креатору нужно подтвердить сумму.'
        : 'Ограничение снято. Следующий шаг — сверка или запрос записи. Начисления нет.');
      else toast.success('Решение записано');
    } catch (e) {
      if (uncertainWrite(e)) {
        lock(item,true);
        setNotice('Ответ не получен. Неизвестно, записано ли решение. Повторной отправки не было. Сверьте обновлённую очередь.');
      } else {
        if (e.response?.status === 409) lock(item,false);
        toast.error(errorMessage(e));
      }
    } finally {
      // Снимаем устаревшие формы до сверки. Ошибка GET разрешает только чтение.
      setItems([]);
      setRefresh(n => n + 1);
      request.current = false;
    }
  };

  return (
    <section className={ui.card} aria-busy={busy}>
      <h2>Проверки бренд-аккаунтов</h2>
      <button className={ui.btnSecondary} disabled={busy} onClick={() => setRefresh(n => n + 1)}>Обновить проверки</button>
      {notice && <p role="alert" className={ui.errorBanner}>{notice}</p>}
      {error ? <p role="alert">{error}</p> : !busy && !items.length && <p>Ожидающих проверок нет.</p>}
      {!error && items.map(item => {
        const previous = locks.get(cardId(item));
        return (
        <form key={[item.id, item.platform, item.kind, item.videoKey, refresh].join(':')}
          onSubmit={event => decide(event, item)} className={ui.card} style={{ overflowWrap: 'anywhere' }}>
          <strong>{kinds[item.kind]} · {item.title}</strong>
          <p>{PLATFORM_LABELS[item.platform] || item.platform} · @{item.username}</p>
          {item.publishedAt && <p>Дата поста {reviewTime(item.publishedAt)}</p>}
          {item.capturedAt && <p>Время запроса {reviewTime(item.capturedAt)}</p>}
          {item.reason && <p>Последняя запись · {item.reason}</p>}
          <p>{!missingSource(item) && <a href={item.originalUrl} target="_blank" rel="noopener noreferrer">Исходник</a>}
            {item.url && <>{!missingSource(item) && ' · '}<a href={item.url} target="_blank" rel="noopener noreferrer">Публикация</a></>}</p>
          {item.kind === 'COMPARE' && missingSource(item) &&
            <p role="status" className={ui.hintWarn}>Сравнение недоступно. Владельцу нужно сверить и защитить исходник. Затем обновите проверки.</p>}
          {item.kind === 'MEASUREMENT' && <p>Резерв сохранён. Нужна запись статистики на момент запроса. Текущие цифры использовать нельзя.</p>}
          {item.kind === 'ELIGIBILITY' && <>
            <p>Креатор № {item.creatorId} · публикация {item.videoKey} · расчёт {item.quoteId}</p>
            {item.views == null && item.claimedViews != null && <p>
              Заявлено, не проверено · {item.claimedViews} просмотров.{' '}
              {item.manualProofUrl && <a href={item.manualProofUrl} target="_blank" rel="noopener noreferrer">Открыть архив статистики</a>}
            </p>}
            <p>Просмотры · {item.views ?? 'нет данных'} · минимум при бронировании · {item.minViews ?? 'нет данных'}</p>
            <p>{item.eligibilityHold === 'BLOCKED' ? 'Проверка на накрутку заблокировала выплату.'
              : item.eligibilityHold === 'OWNERSHIP' ? 'Потеряна связь с аккаунтом. После восстановления креатором перепроверьте условия.'
              : 'После применения лимита не достигнут порог просмотров.'} Проверка на сервере обязательна. Резерв сохранён.</p>
          </>}
          {item.kind === 'EVIDENCE' ? <p>Заявка остаётся в очереди с резервом до получения записи от креатора.</p>
          : !Number.isSafeInteger(item.reviewId) || item.reviewId < 0 || !kinds[item.kind]
            ? <p role="alert">Нет актуальной версии проверки. Обновите очередь.</p>
          : previous ? <div>
            {previous.unknown && <p role="status">Результат не подтверждён. Повторная отправка этой проверки заблокирована.</p>}
            <p>{item.reviewId > previous.reviewId ? 'Появилась новая запись проверки.' :
              item.reviewId === previous.reviewId ? 'Новой записи решения пока нет.' : 'Версия устарела. Обновите проверки.'} Текущая версия · {item.reviewId}</p>
            <button type="button" className={ui.btnSecondary} disabled={busy || item.reviewId < previous.reviewId}
              onClick={() => recover(item)}>Сверил данные · открыть новое решение</button>
          </div> : <>
          <label>Основание решения
            <textarea name="reason" required maxLength={1000} style={{ display: 'block', width: '100%', minHeight: 65 }} />
          </label>
          {item.kind === 'ELIGIBILITY' ? <EligibilityActions busy={busy} item={item}/> : item.kind === 'COMPARE' ? <>
            <button disabled={busy || missingSource(item)} className={ui.btnPrimary} value="MATCH">Исходник совпадает</button>{' '}
            <button disabled={busy || missingSource(item)} className={ui.btnDanger} value="MISMATCH">Другой ролик</button>
          </> : item.kind === 'ABSENCE'
            ? <button disabled={busy} className={ui.btnSecondary} value="RECHECK">Проверить заново на площадке</button>
            : <button disabled={busy} className={ui.btnSecondary} value="REQUEST_PROOF">Записать, какое доказательство нужно</button>}
          </>}
        </form>
      );})}
      {offset > 0 && <button className={ui.btnSecondary} disabled={busy} onClick={() => setOffset(offset - 30)}>Назад</button>}
      {items.length === 30 && <button className={ui.btnSecondary} disabled={busy} onClick={() => setOffset(offset + 30)}>Далее</button>}
    </section>
  );
}
