import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import FieldError from '../shared/FieldError/FieldError';
import UsdtQuote from '../shared/UsdtQuote/UsdtQuote';
import CommissionSummary, { totalWithCommission } from '../shared/CommissionSummary/CommissionSummary';
import Field from '../shared/Field/Field';
import Icon from '../shared/Icon/Icon';
import WalletSummary from '../shared/WalletSummary/WalletSummary';
import OperationRows from '../shared/OperationRows/OperationRows';
import ProofUploader from '../shared/ProofUploader/ProofUploader';
import { SkeletonPageHead } from '../shared/Skeleton/Skeleton';
import { financeOperationLink } from '../../shared/routes';
import { errorMessage } from '../../shared/auth';
import { formatRubInput, formatRubles, rubToKopecks } from '../../shared/money';
import { formatDate } from '../../shared/dictionaries';
import Desk, { Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import styles from './FinanceCustomer.module.css';

const TRON_RE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;

const FinanceCustomer = () => {
  const { userId } = useParams();
  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [transactionsError, setTransactionsError] = useState('');
  const [amountRub, setAmountRub] = useState('');
  const [txId, setTxId] = useState('');
  const [tronAddress, setTronAddress] = useState('');
  const [proofs, setProofs] = useState([]);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const commissionPercent = Number(wallet?.commissionPercent) || 0;

  const loadWallet = useCallback(async () => {
    try {
      const res = await apiClient.api.financeCustomer(Number(userId));
      setWallet(res.data);
      setPageError('');
    } catch (err) {
      setPageError(errorMessage(err, 'Не удалось загрузить кошелёк'));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadTransactions = useCallback(async () => {
    try {
      const res = await apiClient.api.financeOperations({ userId: Number(userId) });
      setTransactions(Array.isArray(res.data) ? res.data : []);
      setTransactionsError('');
    } catch (err) {
      setTransactionsError(errorMessage(err, 'Не удалось загрузить операции'));
    } finally {
      setTransactionsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    setLoading(true);
    setTransactionsLoading(true);
    loadWallet();
    loadTransactions();
  }, [loadWallet, loadTransactions]);

  const clearError = (name) => {
    setErrors((prev) => (prev[name] ? { ...prev, [name]: '' } : prev));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const amountKopecks = rubToKopecks(amountRub);
    const address = tronAddress.trim();
    const nextErrors = {
      amountRub:
        amountKopecks == null || amountKopecks <= 0
          ? 'Сумма в долларах, больше нуля'
          : amountKopecks > (wallet?.balanceKopecks ?? 0)
            ? `Свободно только ${formatRubles(wallet?.balanceKopecks ?? 0)}`
            : '',
      txId: txId.trim() ? '' : 'Укажите номер транзакции',
      tronAddress: TRON_RE.test(address)
        ? ''
        : 'Адрес TRON (TRC-20) начинается с T и состоит из 34 символов',
      proofs: proofs.length ? '' : 'Приложите хотя бы один скриншот или PDF перевода',
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    const who = wallet?.customerName || wallet?.customerEmail || 'рекламодателя';
    const sentKopecks = totalWithCommission(amountKopecks, commissionPercent, 'deducted');
    if (
      !window.confirm(
        `Вывод ${formatRubles(amountKopecks)} для ${who}, в USDT уходит ${formatRubles(sentKopecks)}. Подтверждаете?`
      )
    ) {
      return;
    }

    setSaving(true);
    setError('');
    try {
      await apiClient.api.withdrawFromWallet(Number(userId), {
        amountKopecks,
        txId: txId.trim(),
        proofKeys: proofs.map((proof) => proof.key),
        tronAddress: address,
        comment: comment.trim() || undefined,
      });
      setAmountRub('');
      setTxId('');
      setTronAddress('');
      setProofs([]);
      setComment('');
      toast.success(
        `С кошелька выведено ${formatRubles(amountKopecks)} — ждём подтверждения рекламодателя`
      );
      await Promise.all([loadWallet(), loadTransactions()]);
    } catch (err) {
      setError(errorMessage(err, 'Не удалось провести операцию'));
    } finally {
      setSaving(false);
    }
  };

  const backLink = (
    <Link to="/app/finance" className={ui.backLink}>
      <Icon name="arrowLeft" size={16} />
      Ко всем рекламодателям
    </Link>
  );

  if (!loading && (pageError || !wallet)) {
    return (
      <Desk>
        {backLink}
        <h1 className={ui.title}>Кошелёк рекламодателя</h1>
        <Retry onRetry={loadWallet}>{pageError || 'Сведения о кошельке недоступны.'}</Retry>
      </Desk>
    );
  }

  const locked = saving || loading;
  const withdrawKopecks = rubToKopecks(amountRub);

  return (
    <Desk>
      {backLink}
      {loading ? (
        <SkeletonPageHead eyebrow="Кошелёк рекламодателя" />
      ) : (
        <header className={ui.pageHead}>
          <div className={ui.pageHeadMain}>
            <span className={ui.eyebrow}>Кошелёк рекламодателя</span>
            <h1 className={ui.title}>{wallet.customerName || wallet.customerEmail || 'Кошелёк'}</h1>
            <p className={ui.subtitle}>
              {wallet.customerEmail}
              {wallet.customerCompany ? ` · ${wallet.customerCompany}` : ''}
              {wallet.updatedAt ? ` · кошелёк обновлён ${formatDate(wallet.updatedAt)}` : ''}
            </p>
          </div>
        </header>
      )}

      <WalletSummary wallet={wallet} loading={loading} />

      <form className={`${ui.card} ${styles.block}`} onSubmit={handleSubmit} noValidate>
        <h2 className={ui.cardTitle}>Вывести рекламодателю</h2>
        <p className={ui.hint}>
          Пополнения рекламодатель заводит сам — они в разделе{' '}
          <Link to="/app/finance/top-ups" className={ui.linkAccent}>
            «Пополнения»
          </Link>
          .
        </p>
        <div className={styles.formGrid}>
          <Field label="Сумма, $ *">
            <input
              type="text"
              inputMode="decimal"
              value={amountRub}
              onChange={(e) => {
                setAmountRub(formatRubInput(e.target.value));
                clearError('amountRub');
              }}
              className={ui.input}
              aria-invalid={errors.amountRub ? 'true' : undefined}
              autoComplete="off"
              disabled={locked}
            />
            <FieldError>{errors.amountRub}</FieldError>
            {withdrawKopecks > 0 && (
              <>
                <CommissionSummary
                  kopecks={withdrawKopecks}
                  percent={commissionPercent}
                  mode="deducted"
                  amountLabel="Спишем с кошелька"
                  totalLabel="Отправить в USDT"
                />
                <UsdtQuote
                  kopecks={totalWithCommission(withdrawKopecks, commissionPercent, 'deducted')}
                  className={styles.quote}
                />
              </>
            )}
          </Field>
          <Field label="Номер транзакции *">
            <input
              type="text"
              value={txId}
              onChange={(e) => {
                setTxId(e.target.value);
                clearError('txId');
              }}
              className={ui.input}
              aria-invalid={errors.txId ? 'true' : undefined}
              maxLength={255}
              autoComplete="off"
              spellCheck={false}
              disabled={locked}
            />
            <FieldError>{errors.txId}</FieldError>
          </Field>
          <Field label="Адрес TRON рекламодателя (USDT TRC-20) *" className={styles.wide}>
            <input
              type="text"
              value={tronAddress}
              onChange={(e) => {
                setTronAddress(e.target.value);
                clearError('tronAddress');
              }}
              className={ui.input}
              aria-invalid={errors.tronAddress ? 'true' : undefined}
              autoComplete="off"
              spellCheck={false}
              disabled={locked}
            />
            <FieldError>{errors.tronAddress}</FieldError>
          </Field>
          <div className={styles.wide}>
            <ProofUploader
              proofs={proofs}
              onChange={(next) => {
                setProofs(next);
                clearError('proofs');
              }}
              disabled={locked}
            />
            <FieldError>{errors.proofs}</FieldError>
          </div>
          <Field label="Основание" className={styles.wide}>
            <input
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className={ui.input}
              maxLength={500}
              autoComplete="off"
              disabled={locked}
            />
            <span className={ui.hint}>
              USDT уже отправлены рекламодателю. Списать можно только из свободного остатка: деньги
              в кампаниях не трогаются.
            </span>
          </Field>
        </div>

        {error && <p className={`${ui.errorText} ${styles.formError}`}>{error}</p>}

        <div className={styles.formActions}>
          <button type="submit" className={ui.btnDanger} disabled={locked}>
            {saving ? 'Проводим…' : 'Вывести'}
          </button>
        </div>
      </form>

      <section className={`${ui.card} ${styles.block}`}>
        <h2 className={ui.cardTitle}>Операции</h2>
        {transactionsError ? (
          <Retry onRetry={loadTransactions}>{transactionsError}</Retry>
        ) : (
          <OperationRows
            rows={transactions}
            loading={transactionsLoading}
            linkFor={financeOperationLink}
            emptyText="Операций по кошельку пока не было."
          />
        )}
      </section>
    </Desk>
  );
};

export default FinanceCustomer;
