import React, { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import TransferCard, { TransferCardSkeleton } from '../shared/TransferCard/TransferCard';
import { SkeletonPageHead } from '../shared/Skeleton/Skeleton';
import ProofUploader from '../shared/ProofUploader/ProofUploader';
import FieldError from '../shared/FieldError/FieldError';
import Field from '../shared/Field/Field';
import Icon from '../shared/Icon/Icon';
import { useSession } from '../../shared/session';
import useLiveOperations from '../../shared/useLiveOperations';
import { networkTitle, payoutFee } from '../../shared/payout.mjs';
import { isClaimed, payoutActions, payoutHashError } from '../../shared/payoutQueue.mjs';
import Desk, { Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import styles from './FinancePayout.module.css';

const SendForm = ({ transfer, payoutId, disabled, update }) => {
  const [txId, setTxId] = useState('');
  const [comment, setComment] = useState('');
  const [proofs, setProofs] = useState([]);
  const [errors, setErrors] = useState({});
  const amount = payoutFee(transfer.transferKopecks);
  const network = networkTitle(transfer.network);

  const markSent = () => {
    const nextErrors = {
      txId: payoutHashError(txId),
      proofs: proofs.length ? '' : 'Приложите хотя бы один скриншот или PDF отправки',
    };
    setErrors(nextErrors);
    if (nextErrors.txId || nextErrors.proofs) return;
    if (!window.confirm(
      `Вы уже перевели ${amount} в сети ${network} по заявке ${payoutId}? Креатор увидит подтверждение.`
    )) return;
    update(
      () => apiClient.api.markPayoutSent(payoutId, {
        claimedAt: transfer.claimedAt,
        txId: txId.trim(),
        comment: comment.trim() || undefined,
        proofKeys: proofs.map((proof) => proof.key),
      }),
      'Заявка отмечена отправленной',
      'Не удалось отметить заявку. Проверьте статус перед повторной попыткой'
    );
  };

  return (
    <>
      <h2 className={ui.cardTitle}>Подтверждение перевода</h2>
      {!disabled && (
        <p className={styles.formText}>
          Проверьте историю кошелька. Если перевода ещё не было, отправьте <strong>{amount}</strong> в
          сети <strong>{network}</strong> на адрес выше. Комиссии уже вычтены. Затем приложите документ
          и отметьте отправку здесь или в боте.
        </p>
      )}
      <Field label="Хеш транзакции *">
        <input
          type="text"
          value={txId}
          onChange={(e) => {
            setTxId(e.target.value);
            setErrors((prev) => ({ ...prev, txId: '' }));
          }}
          className={ui.input}
          aria-invalid={errors.txId ? 'true' : undefined}
          maxLength={255}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
        />
        <FieldError>{errors.txId}</FieldError>
      </Field>
      <div>
        <ProofUploader
          proofs={proofs}
          onChange={(next) => {
            setProofs(next);
            setErrors((prev) => ({ ...prev, proofs: '' }));
          }}
          disabled={disabled}
          label="Скриншоты или PDF отправки *"
        />
        <FieldError>{errors.proofs}</FieldError>
      </div>
      <Field label="Ссылка или комментарий">
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className={ui.textarea}
          rows={3}
          maxLength={2000}
          disabled={disabled}
        />
      </Field>
      <button type="button" className={ui.btnPrimary} onClick={markSent} disabled={disabled}>
        Отметить отправленной
      </button>
    </>
  );
};

const PayoutDetail = ({ payoutId, userId }) => {
  const request = useCallback(() => apiClient.api.financePayout(payoutId), [payoutId]);
  const { data: detail, load, loading, pageError, busy, update } = useLiveOperations(
    request, 'Не удалось загрузить заявку'
  );

  const claim = () => update(
    () => apiClient.api.claimPayout(payoutId),
    'Заявка закреплена за вами',
    'Не удалось взять заявку'
  );

  const trial = detail?.transfer?.trial === true;

  const release = () => {
    if (!window.confirm(trial
      ? 'Вернуть тестовую заявку в очередь?'
      : 'Проверьте историю кошелька. Вы уверены, что перевод не отправлен и не обрабатывается? Заявку сможет взять другой финансист.'
    )) return;
    update(
      () => apiClient.api.releasePayout(payoutId, { claimedAt: detail.transfer.claimedAt }),
      'Заявка возвращена в очередь',
      'Не удалось вернуть заявку в очередь'
    );
  };

  const reject = () => {
    const reason = window.prompt(trial
      ? 'Укажите причину отклонения тестовой заявки.'
      : 'Причина отклонения будет видна креатору. Деньги вернутся на его баланс.');
    if (reason == null) return;
    if (!reason.trim()) {
      toast.error('Без причины отклонить нельзя');
      return;
    }
    update(
      () => apiClient.api.rejectPayout(payoutId, { reason: reason.trim() }),
      trial ? 'Тестовая заявка отклонена' : 'Заявка отклонена, деньги возвращены креатору',
      'Не удалось отклонить заявку'
    );
  };

  const sendTrial = () => update(
    () => apiClient.api.trialPayoutSent(payoutId, { claimedAt: detail.transfer.claimedAt }),
    'Тестовая отправка отмечена',
    'Не удалось отметить тестовую отправку'
  );

  const confirmTrial = () => update(
    () => apiClient.api.confirmTrialPayout(payoutId),
    'Тестовая выплата завершена',
    'Не удалось завершить тестовую выплату'
  );

  const backLink = (
    <Link to="/app/finance/payouts" className={ui.backLink}>
      <Icon name="arrowLeft" size={16} />
      Ко всем заявкам
    </Link>
  );

  if (loading) {
    return (
      <Desk className={styles.narrow} aria-busy="true">
        {backLink}
        <SkeletonPageHead eyebrow="Финансы" title="Заявка на выплату" subtitle={false} />
        <TransferCardSkeleton />
      </Desk>
    );
  }

  if (detail?.transaction?.type !== 'PAYOUT' || detail.transaction.publicId !== payoutId) {
    return (
      <Desk className={styles.narrow}>
        {backLink}
        <h1 className={ui.title}>Заявка на выплату</h1>
        <Retry onRetry={load}>{pageError || 'Сведения об этой выплате недоступны.'}</Retry>
      </Desk>
    );
  }

  const { transaction, transfer } = detail;
  const actions = payoutActions(detail, userId);
  const disabled = busy || Boolean(pageError);
  const heldByOther = isClaimed(transfer) && !actions.release;

  return (
    <Desk className={styles.narrow}>
      {backLink}
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Финансы</span>
          <h1 className={ui.title}>{trial ? 'Тестовая выплата' : 'Заявка на выплату'} · {payoutId}</h1>
          {trial && (
            <p className={ui.subtitle}>
              Проверка без списания денег. Переводить USDT и загружать чек не нужно.
            </p>
          )}
        </div>
        <button type="button" className={ui.btnSecondary} onClick={load} disabled={busy}>
          <Icon name="refresh" size={16} /> Обновить
        </button>
      </header>
      {pageError && (
        <Retry onRetry={load}>Данные могли устареть. Перед переводом обновите заявку. {pageError}</Retry>
      )}
      <TransferCard detail={detail} showOwner showPayoutAddress={actions.send && !disabled}>
        {transaction.status === 'PENDING' && (
          <div className={styles.sendForm}>
            {actions.claim && (
              <p className={styles.formText}>
                {trial
                  ? 'Возьмите заявку в работу здесь или в боте по команде /payouts. После этого можно проверить отправку.'
                  : 'Возьмите заявку в работу, чтобы увидеть реквизиты. После этого только вы сможете отметить перевод на сайте или в боте.'}
              </p>
            )}
            {heldByOther && (
              <p className={styles.formText}>Заявка уже в работе. Не переводите деньги повторно.</p>
            )}
            {!heldByOther && !actions.claim && !actions.send && (
              <p className={ui.errorText}>Проверьте сумму, сеть и адрес. Перевод недоступен.</p>
            )}
            {actions.send && trial && (
              <p className={styles.formText}>
                Отметьте тестовую отправку в боте или на сайте. Затем подтвердите получение за креатора.
              </p>
            )}
            {actions.send && !trial && (
              <SendForm
                key={transfer.claimedAt}
                transfer={transfer}
                payoutId={payoutId}
                disabled={disabled}
                update={update}
              />
            )}
            <div className={styles.actions}>
              {actions.claim && (
                <button type="button" className={ui.btnPrimary} onClick={claim} disabled={disabled}>
                  Взять в работу
                </button>
              )}
              {actions.send && trial && (
                <button type="button" className={ui.btnPrimary} onClick={sendTrial} disabled={disabled}>
                  Отметить тестовую отправку
                </button>
              )}
              {actions.release && (
                <button type="button" className={ui.btnSecondary} onClick={release} disabled={disabled}>
                  Вернуть в очередь
                </button>
              )}
              {actions.reject && (
                <button type="button" className={ui.btnDanger} onClick={reject} disabled={disabled}>
                  Отклонить
                </button>
              )}
            </div>
          </div>
        )}
        {trial && transaction.status === 'SENT' && (
          <div className={styles.sendForm}>
            <p className={styles.formText}>
              Тестовая отправка отмечена. Завершите проверку, подтвердив получение за креатора.
            </p>
            <div className={styles.actions}>
              <button type="button" className={ui.btnPrimary} onClick={confirmTrial} disabled={disabled}>
                Подтвердить получение
              </button>
            </div>
          </div>
        )}
        {trial && ['CONFIRMED', 'REJECTED'].includes(transaction.status) && (
          <p className={styles.formText}>Проверка завершена. В списке выплат можно создать новый тест.</p>
        )}
        {!trial && transaction.status === 'SENT' && (
          <p className={styles.formText}>
            Деньги уже отправлены. Ждём подтверждения от креатора.
          </p>
        )}
      </TransferCard>
    </Desk>
  );
};

const FinancePayout = () => {
  const { payoutId } = useParams();
  const { user } = useSession();
  return <PayoutDetail key={`${user?.id}:${payoutId}`} payoutId={payoutId} userId={user?.id} />;
};

export default FinancePayout;
