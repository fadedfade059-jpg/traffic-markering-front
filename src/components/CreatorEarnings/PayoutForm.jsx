import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import FieldError from '../shared/FieldError/FieldError';
import UsdtQuote from '../shared/UsdtQuote/UsdtQuote';
import { errorMessage } from '../../shared/auth';
import { PAYOUT_TIMING } from '../../shared/payoutTiming.mjs';
import { formatPercent, formatRubInput, formatRubles, kopecksToRub } from '../../shared/money';
import {
  networkTitle, parsePayoutAmount, payoutAddressError, payoutFee, payoutOptions, payoutQuote,
} from '../../shared/payout.mjs';
import ui from '../../shared/ui.module.css';
import styles from './CreatorEarnings.module.css';

const networkIcons = {
  TRC20: (
    <>
      <circle cx="20" cy="20" r="20" fill="#e40923" />
      <path d="M8 9l19 3 5 5-11 15zM8 9l15 11 4-8m-6 20 2-12 9-3" stroke="white" strokeWidth="1.6" strokeLinejoin="round" fill="none" />
    </>
  ),
  BEP20: (
    <>
      <circle cx="20" cy="20" r="20" fill="#efb82a" />
      <path d="M11 15l9-9 9 9-3.5 3.5L20 13l-5.5 5.5zM11 25l3.5-3.5L20 27l5.5-5.5L29 25l-9 9zM6 20l3.5-3.5L13 20l-3.5 3.5zm10.5 0 3.5-3.5 3.5 3.5-3.5 3.5zM27 20l3.5-3.5L34 20l-3.5 3.5z" fill="white" />
    </>
  ),
  TON: (
    <>
      <circle cx="20" cy="20" r="20" fill="#159ee5" />
      <path d="M20 31 9.5 14Q8 11 12 11h16q4 0 2.5 3zM20 31V11" stroke="white" strokeWidth="2.5" strokeLinejoin="round" fill="none" />
    </>
  ),
};

const PayoutForm = ({ wallet, promo, onConflict, onClose }) => {
  const navigate = useNavigate();
  const heading = useRef(null);
  const submitting = useRef(false);
  const [network, setNetwork] = useState('');
  const [address, setAddress] = useState('');
  const [amount, setAmount] = useState(() => formatRubInput(kopecksToRub(wallet.balanceKopecks)));
  const [saving, setSaving] = useState(false);
  const [addressError, setAddressError] = useState('');
  const [error, setError] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);

  const options = payoutOptions(wallet);
  const selected = options.find((option) => option.network === network);
  const amountKopecks = parsePayoutAmount(amount);
  const quote = needsRefresh ? { error: true } : payoutQuote(wallet, network, amountKopecks, promo);
  const disabled = saving || needsRefresh;

  useEffect(() => {
    heading.current.focus({ preventScroll: true });
    heading.current.scrollIntoView({ block: 'start' });
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting.current || disabled || !selected || quote.error) return;
    const walletAddress = address.trim();
    const invalid = payoutAddressError(network, walletAddress);
    setAddressError(invalid);
    if (invalid) return;

    submitting.current = true;
    setSaving(true);
    setError('');
    try {
      const res = await apiClient.api.requestPayout({
        network,
        walletAddress,
        amountKopecks,
        expectedTransferKopecks: quote.transferKopecks,
      });
      const publicId = res.data?.transaction?.publicId;
      if (!publicId) throw new Error();
      toast.success(`Заявка отправлена. К получению ${payoutFee(res.data.transfer?.transferKopecks ?? quote.transferKopecks)}.`);
      navigate(`/app/earnings/${publicId}`);
    } catch (err) {
      // При потере ответа заявка уже могла сохраниться. Сначала сверяем историю.
      const status = err.response?.status;
      const uncertain = !status || status >= 500;
      setNeedsRefresh(uncertain || status === 409);
      if (status === 409) onConflict();
      setError(uncertain
        ? 'Не удалось получить ответ. Проверьте историю операций перед повторной подачей.'
        : errorMessage(err, 'Не удалось создать заявку.'));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <form className={`${ui.card} ${styles.payoutForm}`} onSubmit={handleSubmit} noValidate aria-labelledby="payout-title">
      <h2 className={ui.cardTitle} id="payout-title" tabIndex={-1} ref={heading}>Вывод USDT</h2>
      <p className={styles.payoutNote}>Зачисленные вознаграждения за приглашения уже входят в общий баланс. Для них нет отдельного вывода и пятидневного холда.</p>
      <div className={styles.formGrid}>
        <div>
          <fieldset className={styles.networks} disabled={disabled}>
            <legend className={ui.label}>Сеть и комиссия за вывод</legend>
            {options.map((option) => (
              <label key={option.network} className={styles.network}>
                <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
                  {networkIcons[option.network]}
                </svg>
                <span>
                  {option.name}
                  <small>{option.standard || 'USDT в TON'}</small>
                </span>
                <span className={styles.fee}>{payoutFee(option.networkFeeKopecks)}</span>
                <input
                  type="radio"
                  name="payout-network"
                  value={option.network}
                  checked={network === option.network}
                  onChange={() => {
                    setNetwork(option.network);
                    setAddress('');
                    setAddressError('');
                    setError('');
                  }}
                />
              </label>
            ))}
          </fieldset>
          <label className={ui.label} htmlFor="payout-address">
            Адрес кошелька {selected && networkTitle(network)}
          </label>
          <textarea
            key={network}
            id="payout-address"
            rows={2}
            value={address}
            onChange={(e) => {
              setAddress(e.target.value.trim());
              setAddressError('');
              setError('');
            }}
            className={`${ui.input} ${styles.address}`}
            aria-invalid={Boolean(addressError)}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder={selected?.placeholder || 'Сначала выберите сеть'}
            disabled={disabled || !selected}
          />
          <FieldError>{addressError}</FieldError>
          <span className={ui.hint}>
            {network === 'TON'
              ? 'Укажите кошелёк для USDT в TON, которому не нужен комментарий (memo).'
              : 'Проверьте, что кошелёк принимает USDT именно в выбранной сети.'}
          </span>
        </div>

        <div>
          <label className={ui.label} htmlFor="payout-amount">Списать с баланса, $</label>
          <input
            id="payout-amount"
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError('');
            }}
            className={ui.input}
            aria-invalid={Boolean(selected && quote.error)}
            autoComplete="off"
            disabled={disabled}
          />
          <span className={ui.hint}>
            От {formatRubles(wallet.minPayoutKopecks)} до {formatRubles(wallet.balanceKopecks)}.
          </span>
          <FieldError>{selected && !needsRefresh && quote.error}</FieldError>
          <div className={ui.kv}>
            <span className={ui.kvKey}>Комиссия платформы · {formatPercent(wallet.commissionPercent)}</span>
            <span className={ui.kvValue}>{quote.error ? '—' : `− ${formatRubles(quote.commissionKopecks + (quote.discountKopecks ?? 0))}`}</span>
          </div>
          {quote.discountKopecks > 0 && (
            <div className={ui.kv}>
              <span className={ui.kvKey}>Скидка по промокоду</span>
              <span className={ui.kvValue}>+ {formatRubles(quote.discountKopecks)}</span>
            </div>
          )}
          <div className={ui.kv}>
            <span className={ui.kvKey}>За вывод</span>
            <span className={ui.kvValue}>{selected ? `− ${payoutFee(selected.networkFeeKopecks)}` : '—'}</span>
          </div>
          <UsdtQuote kopecks={quote.transferKopecks} label="Получите на кошелёк" />
          <span className={ui.hint}>{PAYOUT_TIMING}</span>
          {error && <p className={ui.errorText} role="alert">{error}</p>}
          <div className={styles.formActions}>
            {!needsRefresh && (
              <button type="submit" className={ui.btnPrimary} disabled={disabled || Boolean(quote.error) || !address.trim()}>
                {saving ? 'Отправляем…' : 'Отправить заявку'}
              </button>
            )}
            <button type="button" className={ui.btnSecondary} onClick={onClose} disabled={saving}>
              {needsRefresh ? 'Обновить баланс и историю' : 'Отмена'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};

export default PayoutForm;
