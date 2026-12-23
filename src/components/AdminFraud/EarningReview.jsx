import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatRubles, formatViews } from '../../shared/money';
import { errorMessage } from '../../shared/auth';
import { formatDate } from '../../shared/dictionaries';
import { breakdown, fullRateTotal, matchesPreview, restoreInput, termLabels } from './earningReview.mjs';
import ui from '../../shared/ui.module.css';
import styles from './EarningReview.module.css';
import { canReviewEarning } from './earningReviewAccess.mjs';

export function EarningReviewButton({ user, application, onClick, disabled }) {
  if (!canReviewEarning(user, application)) return null;
  return (
    <button type="button" className={`${ui.btnSecondary} ${ui.btnSmall}`} onClick={onClick} disabled={disabled}>
      Пересчитать выплату
    </button>
  );
}

function range(min, max) {
  const values = [];
  if (min > 0) values.push(`от ${formatViews(min)}`);
  if (max != null) values.push(`до ${formatViews(max)}`);
  return values.length ? values.join(' ') : 'Без ограничений';
}

function Terms({ quote }) {
  const label = termLabels[quote.termsSource];
  if (!label) return null;
  const legacy = quote.termsSource === 'LEGACY';
  const differs = quote.minPaidViews !== quote.currentMinPaidViews || quote.maxPaidViews !== quote.currentMaxPaidViews;
  return (
    <section className={styles.terms}>
      <h3>{label}</h3>
      {legacy && <p>Порог на дату подачи не сохранился. Для старых работ нужна сверка с итогом одобрения.</p>}
      <dl>
        <div><dt>Оплачиваемые просмотры</dt><dd>{range(quote.minPaidViews, quote.maxPaidViews)}</dd></div>
        {(differs || legacy) && (
          <div><dt>Сейчас в оффере</dt><dd>{range(quote.currentMinPaidViews, quote.currentMaxPaidViews)}</dd></div>
        )}
        {quote.ratePerThousandKopecks != null && (
          <div><dt>За 1 000 просмотров</dt><dd>{formatRubles(quote.ratePerThousandKopecks)}</dd></div>
        )}
        {quote.maxRewardPerVideoKopecks != null && (
          <div><dt>Максимум за ролик</dt><dd>{formatRubles(quote.maxRewardPerVideoKopecks)}</dd></div>
        )}
      </dl>
    </section>
  );
}

function Summary({ quote }) {
  const { previousKopecks, totalKopecks, creditedKopecks, creditNowKopecks, previousViews, calculatedViews } = quote;
  const result = breakdown(quote);
  if (!result) return <p role="alert">Суммы не сходятся. Закройте окно и запросите новый расчёт.</p>;
  return (
    <>
      {quote.reason && <p className={styles.reason} role="status">{quote.reason}</p>}
      <dl>
        <div><dt>Просмотры для расчёта</dt><dd>
          {previousViews !== calculatedViews && `${formatViews(previousViews)} → `}{formatViews(calculatedViews)}
        </dd></div>
        <div><dt>Начислено до пересчёта</dt><dd>{formatRubles(previousKopecks)}</dd></div>
        <div><dt>Итого за ролик</dt><dd>{formatRubles(totalKopecks)}</dd></div>
        <div><dt>Доплата из бюджета оффера</dt><dd>{formatRubles(result.delta)}</dd></div>
        <div><dt>Ранее зачислено в кошелёк</dt><dd>{formatRubles(creditedKopecks)}</dd></div>
        <div><dt>Останется в ожидании</dt><dd>{formatRubles(result.pending)}</dd></div>
        <div className={styles.total}><dt>В кошелёк сейчас</dt><dd>{formatRubles(creditNowKopecks)}</dd></div>
      </dl>
    </>
  );
}

export default function EarningReview({ application, quote, busy, onCancel, onConfirm, onRestore }) {
  const ref = useRef(null);
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState('');
  const [evidence, setEvidence] = useState('');
  const [proposal, setProposal] = useState(null);
  const [error, setError] = useState('');
  const [verified, setVerified] = useState(false);
  const result = breakdown(quote);
  const input = restoreInput(amount, evidence, quote);
  const byRate = fullRateTotal(quote);
  const useRate = () => {
    if (byRate == null) return;
    setAmount(`${Math.floor(byRate / 100)}.${String(byRate % 100).padStart(2, '0')}`);
    setEvidence(`Сверка по ставке. ${quote.previousViews} просмотров × ${formatRubles(quote.ratePerThousandKopecks)} за 1 000. Итог ${formatRubles(byRate)}.`);
    setError('');
  };
  const canApply = result?.canApply;
  const restoring = Boolean(editing && onRestore);

  useEffect(() => {
    const element = ref.current;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    ref.current.scrollTop = 0;
    ref.current.querySelector(restoring && !proposal ? 'input' : 'h2')?.focus({ preventScroll: true });
  }, [restoring, proposal]);

  const preview = async () => {
    if (!input || busy) return;
    setError('');
    try {
      const confirmation = await onRestore(input);
      if (!matchesPreview(quote, input, confirmation)) {
        setError('Данные расчёта изменились. Закройте окно и проверьте заявку заново.');
        return;
      }
      setVerified(false);
      setProposal({ ...input, confirmation });
    } catch (err) {
      setError(errorMessage(err, 'Не удалось рассчитать доплату'));
    }
  };

  return createPortal(
    <dialog ref={ref} className={styles.modal} aria-labelledby="earning-title"
      onCancel={(event) => { if (busy) event.preventDefault(); else onCancel(); }}>
      <h2 id="earning-title" tabIndex={-1}>{restoring ? 'Восстановление начисления' : 'Перерасчёт за ролик'}</h2>
      <p>{application.publicId} · {application.creatorName} · {application.campaignTitle}</p>
      {quote.submittedAt && <p className={styles.date}>Подано {formatDate(quote.submittedAt)}</p>}

      {!restoring ? (
        <>
          <Summary quote={quote} />
          <Terms quote={quote} />
          {canApply && (
            <p className={ui.hint}>
              Подтверждение обновит начисление за этот ролик. Перевод USDT на внешний адрес оформляется отдельно.
            </p>
          )}
          {result && !canApply && !quote.reason && (
            <p className={ui.hint}>Сейчас доплаты нет. Сумма до пересчёта отражает текущее начисление за ролик.</p>
          )}
          {onRestore && (
            <button type="button" className={`${ui.btnSecondary} ${styles.restore}`} disabled={busy}
              onClick={() => { setError(''); setEditing(true); }}>
              Сверить сумму по одобрению
            </button>
          )}
          <div className={styles.actions}>
            <button type="button" className={ui.btnSecondary} disabled={busy} onClick={onCancel}>
              {canApply ? 'Отмена' : 'Закрыть'}
            </button>
            {canApply && (
              <button type="button" className={ui.btnPrimary} disabled={busy} onClick={onConfirm}>
                {busy ? 'Сохраняем…' : 'Подтвердить перерасчёт'}
              </button>
            )}
          </div>
        </>
      ) : proposal ? (
        <>
          <Summary quote={proposal.confirmation} />
          <p className={styles.reason}><strong>Основание</strong> · {proposal.evidence}</p>
          <p className={ui.hint}>Из бюджета спишется только разница. Зачисление возможно после проверки и выполнения условий оффера, не раньше чем через 120 часов с одобрения ролика.</p>
          <label className={styles.confirm}>
            <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} disabled={busy} />
            <span>Я сверил номер ролика, условия при подаче и итоговую сумму.</span>
          </label>
          <div className={styles.actions}>
            <button type="button" className={ui.btnSecondary} disabled={busy}
              onClick={() => setProposal(null)}>Изменить</button>
            <button type="button" className={ui.btnPrimary} disabled={busy || !verified}
              onClick={() => onRestore(proposal)}>
              {busy ? 'Сохраняем…' : `Доплатить ${formatRubles(breakdown(proposal.confirmation).delta)}`}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={styles.reason}>
            Сверьте сумму при одобрении. Если она не сохранилась, проверьте ставку и лимиты,
            действовавшие при подаче. В старых работах без собственной ставки могла сохраниться ставка на дату обновления.
          </p>
          {byRate != null && (
            <>
              <p>{formatViews(quote.previousViews)} просмотров × {formatRubles(quote.ratePerThousandKopecks)} за 1 000
                {' = '}<strong>{formatRubles(byRate)}</strong> до лимитов оффера.</p>
              <button type="button" className={ui.btnSecondary} disabled={busy} onClick={useRate}>
                Подставить сумму по ставке
              </button>
            </>
          )}
          <label className={styles.field}>
            <span>Подтверждённый итог за ролик, $</span>
            <input type="text" inputMode="decimal" className={ui.input} disabled={busy} maxLength={18}
              placeholder="0,00" value={amount} onChange={(e) => { setAmount(e.target.value); setError(''); }} />
            <small>Введите полную сумму с точностью до цента. Она должна быть больше текущего начисления
              {' '}{formatRubles(quote.previousKopecks)} и не превышать {formatRubles(quote.restorationLimitKopecks)}.</small>
          </label>
          <label className={styles.field}>
            <span>Основание для восстановления</span>
            <textarea className={ui.textarea} rows={3} disabled={busy} maxLength={500}
              placeholder="Дата и номер сообщения в боте с итогом проверки"
              value={evidence} onChange={(e) => { setEvidence(e.target.value); setError(''); }} />
            <small>От 10 до 500 символов. Не добавляйте личные данные и реквизиты.</small>
          </label>
          {error && <p role="alert" className={ui.errorText}>{error}</p>}
          <div className={styles.actions}>
            <button type="button" className={ui.btnSecondary} disabled={busy} onClick={() => setEditing(false)}>Назад</button>
            <button type="button" className={ui.btnPrimary} disabled={busy || !input} onClick={preview}>
              {busy ? 'Считаем…' : 'Рассчитать доплату'}
            </button>
          </div>
        </>
      )}
    </dialog>, document.body
  );
}
