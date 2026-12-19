import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { formatRubles, formatViews } from '../../shared/money';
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

export default function EarningReview({ application, quote, busy, onCancel, onConfirm }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    element.showModal();
    return () => element.close();
  }, []);
  const { previousKopecks, totalKopecks, creditedKopecks, creditNowKopecks, previousViews, calculatedViews } = quote;
  const delta = totalKopecks - previousKopecks;
  const pending = totalKopecks - creditedKopecks - creditNowKopecks;
  const canApply = delta > 0 || creditNowKopecks > 0;
  return createPortal(
    <dialog ref={ref} className={styles.modal} aria-labelledby="earning-title"
      onCancel={(event) => { if (busy) event.preventDefault(); else onCancel(); }}>
      <h2 id="earning-title">Перерасчёт за ролик</h2>
      <p>{application.publicId} · {application.creatorName} · {application.campaignTitle}</p>
      <dl>
        <div><dt>Просмотры для расчёта</dt><dd>
          {previousViews !== calculatedViews && `${formatViews(previousViews)} → `}{formatViews(calculatedViews)}
        </dd></div>
        <div><dt>Было начислено</dt><dd>{formatRubles(previousKopecks)}</dd></div>
        <div><dt>Итого за ролик</dt><dd>{formatRubles(totalKopecks)}</dd></div>
        <div><dt>Доплата из бюджета оффера</dt><dd>{formatRubles(delta)}</dd></div>
        <div><dt>Ранее зачислено в кошелёк</dt><dd>{formatRubles(creditedKopecks)}</dd></div>
        <div><dt>Останется в ожидании</dt><dd>{formatRubles(pending)}</dd></div>
        <div className={styles.total}><dt>В кошелёк сейчас</dt><dd>{formatRubles(creditNowKopecks)}</dd></div>
      </dl>
      <p className={ui.hint}>
        {canApply ? 'Подтверждение обновит начисление за этот ролик. Перевод USDT на внешний адрес оформляется отдельно.'
          : 'Сейчас доступной доплаты нет. Проверьте срок удержания, условия и остаток бюджета оффера.'}
      </p>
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
    </dialog>, document.body
  );
}
