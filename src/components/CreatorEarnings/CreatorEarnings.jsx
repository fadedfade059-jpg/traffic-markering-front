import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import FieldError from '../shared/FieldError/FieldError';
import ManagerLink from '../shared/ManagerLink/ManagerLink';
import UsdtQuote from '../shared/UsdtQuote/UsdtQuote';
import CommissionSummary, { totalWithCommission } from '../shared/CommissionSummary/CommissionSummary';
import OperationRows from '../shared/OperationRows/OperationRows';
import { errorMessage } from '../../shared/auth';
import {
  formatPercent,
  formatRubInput,
  formatRubles,
  kopecksToRub,
  rubToKopecks,
} from '../../shared/money';
import { pluralize } from '../../shared/requirements';
import FitRubles from '../shared/FitRubles/FitRubles';
import Skeleton from '../shared/Skeleton/Skeleton';
import ui from '../../shared/ui.module.css';
import styles from './CreatorEarnings.module.css';

/** Минимум вывода из кошелька приходит с бэка (EARNINGS_MIN_PAYOUT_USD); 10 $ — пока кошелёк не загрузился */
const DEFAULT_MIN_PAYOUT_KOPECKS = 10_00;
const minPayoutOf = (wallet) => wallet?.minPayoutKopecks ?? DEFAULT_MIN_PAYOUT_KOPECKS;

const TRON_RE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;

const FILTERS = [
  { value: 'all', label: 'Все' },
  { value: 'earnings', label: 'Начисления', match: (row) => row.type === 'EARNING' },
  { value: 'payouts', label: 'Выводы', match: (row) => row.type === 'PAYOUT' },
];

const CreatorEarnings = () => {
  const navigate = useNavigate();
  const [wallet, setWallet] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rowsLoading, setRowsLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [rowsError, setRowsError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [amountRub, setAmountRub] = useState('');
  const [address, setAddress] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState('all');

  const loadWallet = useCallback(async () => {
    try {
      const res = await apiClient.api.myEarnings();
      setWallet(res.data);
      setPageError('');
    } catch (err) {
      setPageError(errorMessage(err, 'Не удалось загрузить заработок'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRows = useCallback(async () => {
    try {
      const res = await apiClient.api.myOperations();
      setRows(Array.isArray(res.data) ? res.data : []);
      setRowsError('');
    } catch (err) {
      setRowsError(errorMessage(err, 'Не удалось загрузить операции'));
    } finally {
      setRowsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallet();
    loadRows();
  }, [loadWallet, loadRows]);

  const openForm = () => {
    setAmountRub(formatRubInput(String(kopecksToRub(wallet?.balanceKopecks ?? 0))));
    setErrors({});
    setError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const amountKopecks = rubToKopecks(amountRub);
    const tronAddress = address.trim();
    const max = wallet?.balanceKopecks ?? 0;
    const min = minPayoutOf(wallet);
    const nextErrors = {
      amountRub:
        amountKopecks == null || amountKopecks <= 0
          ? 'Сумма в долларах, больше нуля'
          : amountKopecks < min
            ? `Вывод — от ${formatRubles(min)}`
            : amountKopecks > max
            ? `Доступно только ${formatRubles(max)}`
            : '',
      address: TRON_RE.test(tronAddress)
        ? ''
        : 'Адрес TRON (TRC-20) начинается с T и состоит из 34 символов',
    };
    setErrors(nextErrors);
    if (nextErrors.amountRub || nextErrors.address) return;

    setSaving(true);
    setError('');
    try {
      const res = await apiClient.api.requestPayout({ amountKopecks, tronAddress });
      toast.success(`Заявка на ${formatRubles(amountKopecks)} отправлена финансисту`);
      navigate(`/app/earnings/${res.data.transaction.publicId}`);
    } catch (err) {
      setError(errorMessage(err, 'Не удалось создать заявку'));
    } finally {
      setSaving(false);
    }
  };

  if (pageError && !wallet) {
    return (
      <div className={ui.page}>
        <p className={ui.errorBanner}>{pageError}</p>
      </div>
    );
  }

  const balance = wallet?.balanceKopecks ?? 0;
  const commissionPercent = Number(wallet?.commissionPercent) || 0;
  const payoutKopecks = rubToKopecks(amountRub);
  const minPayoutKopecks = minPayoutOf(wallet);
  const canPayout = Boolean(wallet?.payoutAvailable) && balance >= minPayoutKopecks;
  const activeFilter = FILTERS.find((item) => item.value === filter) || FILTERS[0];
  const visibleRows = activeFilter.match ? rows.filter(activeFilter.match) : rows;
  const confirmedPayouts = rows.filter(
    (row) => row.type === 'PAYOUT' && row.status === 'CONFIRMED'
  ).length;

  const amount = (kopecks, className) =>
    loading ? (
      <span className={className}>
        <Skeleton width="7ch" />
      </span>
    ) : (
      <FitRubles className={className} kopecks={kopecks ?? 0} />
    );

  return (
    <div className={ui.page}>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Креатор</span>
          <h1 className={ui.title}>Мой заработок</h1>
          <p className={ui.subtitle}>После одобрения ролика деньги остаются в холде 7 дней. Затем они пополняют общий баланс.</p>
        </div>
        <div className={ui.pageHeadActions}>
          <button
            type="button"
            className={ui.btnPrimary}
            onClick={openForm}
            disabled={!canPayout || formOpen}
          >
            Вывести средства
          </button>
        </div>
      </header>

      <div className={styles.top} aria-busy={loading || undefined}>
        <section className={styles.balance}>
          <span className={styles.balanceLabel}>Доступно к выводу</span>
          {amount(balance, styles.balanceValue)}
          <div className={styles.balanceRow}>
            <span className={styles.balanceNote}>
              {loading ? (
                <Skeleton width="min(22rem, 90%)" />
              ) : canPayout ? (
                'Можно подать заявку в любое время. Выплата в USDT по сети TRC-20.'
              ) : (
                balance < minPayoutKopecks
                  ? `До вывода осталось ${formatRubles(minPayoutKopecks - balance)}. Минимум — ${formatRubles(minPayoutKopecks)} со всех офферов.`
                  : 'Вывод временно недоступен, напишите в поддержку'
              )}
            </span>
            {canPayout && (
              <button type="button" className={ui.btnOnAccent} onClick={openForm} disabled={formOpen}>
                Вывести
              </button>
            )}
          </div>
        </section>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Ждёт зачисления</span>
          {amount(wallet?.pendingKopecks, ui.statValue)}
          <span className={ui.statNote}>Включает деньги в холде. Суммы на проверке антифрода здесь не показаны.</span>
        </div>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Выплачено за всё время</span>
          {amount(wallet?.paidOutKopecks, ui.statValue)}
          <span className={`${ui.statNote} ${confirmedPayouts ? ui.statUp : ''}`}>
            {loading || rowsLoading ? (
              <Skeleton width="70%" />
            ) : confirmedPayouts ? (
              `${confirmedPayouts} ${pluralize(confirmedPayouts, ['успешная выплата', 'успешные выплаты', 'успешных выплат'])}`
            ) : (
              `в заявках ${formatRubles(wallet?.reservedKopecks ?? 0)}`
            )}
          </span>
        </div>
      </div>

      <section className={ui.card} aria-labelledby="path-title" style={{marginBottom:20}}>
        <h2 className={styles.infoTitle} id="path-title">Когда можно вывести деньги</h2>
        <ol style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 212px),1fr))",gap:18,padding:0,margin:"18px 0 0",listStyle:"none"}}>
          {[[ "Подача", "В течение 7 дней после публикации отправьте ссылку. Просмотры фиксируем один раз по API площадки в момент подачи." ],[ "Проверка", "До 7 дней с подачи заявки. Проверяем соответствие брифу. Запись экрана нужна только для проверки географии." ],[ "Холд", "После одобрения ролика сумма за него остаётся в холде ещё 7 дней. До окончания холда вывести её нельзя." ],[ "Вывод", "Доход по всем офферам складывается. Когда на балансе будет от " + formatRubles(minPayoutKopecks) + ", подайте заявку на вывод в любое время." ]].map(([title,detail],i)=><li key={title} style={{fontSize:15,lineHeight:1.55}}><strong style={{display:"flex",alignItems:"center",gap:9,marginBottom:7,fontSize:17}}><span aria-hidden="true" style={{background:"var(--color-accent-soft)",fontSize:14,borderRadius:10,padding:"4px 10px"}}>{i+1}</span>{title}</strong>{detail}</li>)}
        </ol>
      </section>
      {formOpen && (
        <section className={`${ui.card} ${styles.payoutForm}`}>
          <form onSubmit={handleSubmit} noValidate>
            <h2 className={ui.cardTitle}>Заявка на вывод</h2>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={ui.label} htmlFor="payout-amount">
                  Сумма, $
                </label>
                <input
                  id="payout-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountRub}
                  onChange={(e) => {
                    setAmountRub(formatRubInput(e.target.value));
                    setErrors((prev) => ({ ...prev, amountRub: '' }));
                    setError('');
                  }}
                  className={ui.input}
                  aria-invalid={errors.amountRub ? 'true' : undefined}
                  autoComplete="off"
                  disabled={saving}
                />
                <FieldError>{errors.amountRub}</FieldError>
                <span className={ui.hint}>
                  От {formatRubles(minPayoutKopecks)} до {formatRubles(balance)}.
                </span>
                {payoutKopecks > 0 && (
                  <>
                    <CommissionSummary
                      kopecks={payoutKopecks}
                      percent={commissionPercent}
                      mode="deducted"
                    />
                    <UsdtQuote
                      kopecks={totalWithCommission(payoutKopecks, commissionPercent, 'deducted')}
                      label="Получите"
                      className={styles.quote}
                    />
                  </>
                )}
              </div>
              <div className={`${styles.field} ${styles.fieldWide}`}>
                <label className={ui.label} htmlFor="payout-address">
                  Адрес кошелька TRON (USDT TRC-20)
                </label>
                <input
                  id="payout-address"
                  type="text"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setErrors((prev) => ({ ...prev, address: '' }));
                    setError('');
                  }}
                  className={ui.input}
                  aria-invalid={errors.address ? 'true' : undefined}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="T…"
                  disabled={saving}
                />
                <FieldError>{errors.address}</FieldError>
                <span className={ui.hint}>
                  Проверьте адрес дважды: перевод в сети TRON отменить нельзя.
                </span>
              </div>
            </div>
            {error && <p className={ui.errorText}>{error}</p>}
            <div className={styles.formActions}>
              <button type="submit" className={ui.btnPrimary} disabled={saving}>
                {saving ? 'Отправляем…' : 'Отправить заявку'}
              </button>
              <button
                type="button"
                className={ui.btnSecondary}
                onClick={() => setFormOpen(false)}
                disabled={saving}
              >
                Отмена
              </button>
            </div>
          </form>
        </section>
      )}

      <div className={ui.sectionHead}>
        <h2 className={ui.sectionTitle}>История операций</h2>
      </div>
      <div className={styles.filters}>
        <div className={ui.chips} role="group" aria-label="Тип операции">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={filter === item.value ? ui.chipActive : ui.chip}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <section className={ui.card}>
        <OperationRows
          rows={visibleRows}
          loading={rowsLoading}
          error={rowsError}
          linkFor={(row) => `/app/earnings/${row.publicId}`}
          emptyText={
            filter === 'all'
              ? 'Пока нет операций. Здесь появятся начисления после холда и заявки на вывод.'
              : 'Операций такого типа пока нет.'
          }
        />
      </section>

      <div style={{marginTop:20}}>

        <section className={ui.card}>
          <p className={styles.infoTitle}>Вывод средств</p>
          <p className={styles.infoText}>
            Вывод в USDT на кошелёк TRON (TRC-20). Заявку проводит{' '}
            <ManagerLink>менеджер финансов</ManagerLink>, после перевода
            вы подтверждаете получение в истории операций.
            {commissionPercent > 0 &&
              ` Платформа удерживает комиссию ${formatPercent(commissionPercent)} из суммы вывода.`}
          </p>
        </section>
      </div>
    </div>
  );
};

export default CreatorEarnings;
