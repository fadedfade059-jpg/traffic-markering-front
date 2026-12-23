import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import Icon from '../shared/Icon/Icon';
import { errorMessage } from '../../shared/auth';
import { formatRubInput, formatRubles, rubToKopecks } from '../../shared/money';
import { CAMPAIGN_STATUS_LABELS, ROLE_LABELS } from '../../shared/dictionaries';
import {
  canReceiveCampaign, isTransferAdmin, matchesTransferResult, transferOptions, transferRequest, validTransferSummary,
} from './transferCampaign.mjs';
import ui from '../../shared/ui.module.css';
import styles from './CampaignTransfer.module.css';

const USERS_URL = '/api/superadmin/users';
const walletUrl = (userId) => `/api/finance/customers/${userId}`;

const SHOWN_LIMIT = 8;

export const canTransferCampaigns = () => isTransferAdmin(apiClient.getJwtMetadata()?.role);

const matches = (user, query) =>
  [user.email, user.name].filter(Boolean).some((value) => value.toLowerCase().includes(query));

const TransferSummary = ({ campaign }) => (
  <section className={styles.summary} aria-label="Что сохранится при передаче">
    <dl>
      <div><dt>Общий лимит</dt><dd>{formatRubles(campaign.budgetKopecks)}</dd></div>
      <div><dt>Потрачено</dt><dd>{formatRubles(campaign.spentKopecks)}</dd></div>
      <div><dt>Остаток бюджета</dt><dd>{formatRubles(campaign.remainingKopecks)}</dd></div>
      <div><dt>Отклики</dt><dd>{campaign.applicationsCount}</dd></div>
      <div><dt>Статус</dt><dd>{campaign.statusDescription || CAMPAIGN_STATUS_LABELS[campaign.status]}</dd></div>
    </dl>
    <p>Все отклики, начисления и статус сохранятся. При передаче баланс обоих кошельков останется прежним.</p>
    {campaign.budgetKopecks > 0 && (
      <p>
        Лимит {formatRubles(campaign.budgetKopecks)} закрепится за кампанией. Уменьшить его или
        вывести остаток на личный кошелёк нельзя.
      </p>
    )}
  </section>
);

// Данные в окне и в запросе взяты из одного ответа. При конфликте открываем
// новое окно с актуальными суммами и просим подтвердить их ещё раз.
const TransferDialog = ({ campaign, onClose, onTransferred }) => {
  const dialogRef = useRef(null);
  const searchRef = useRef(null);
  const submitting = useRef(false);
  const options = transferOptions(campaign);
  const [preserve, setPreserve] = useState(options.preserve);
  const [confirmed, setConfirmed] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [users, setUsers] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [budgetRub, setBudgetRub] = useState('');
  const [recipientBalance, setRecipientBalance] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    searchRef.current?.focus();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    let active = true;
    apiClient.instance
      .get(USERS_URL)
      .then((res) => {
        if (active) setUsers(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (active) setLoadError(errorMessage(err, 'Не удалось загрузить пользователей'));
      });
    return () => {
      active = false;
    };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const candidates = useMemo(() => {
    const recipients = (users || []).filter(
      (user) => canReceiveCampaign(user, campaign.customerId, preserve)
    );
    return normalizedQuery ? recipients.filter((user) => matches(user, normalizedQuery)) : recipients;
  }, [users, campaign.customerId, preserve, normalizedQuery]);
  const canFund = !preserve && options.canFund;
  const locked = busy || needsRefresh;
  const invalidSummary = preserve ? !validTransferSummary(campaign) : !options.legacy;

  useEffect(() => {
    setRecipientBalance(null);
    if (!canFund || selectedId == null) return undefined;
    let active = true;
    apiClient.instance
      .get(walletUrl(selectedId))
      .then((res) => {
        if (active) setRecipientBalance(Number(res.data?.balanceKopecks) || 0);
      })
      .catch(() => {
        // Остаток только подсказка: не загрузился — бэк всё равно проверит при передаче
      });
    return () => {
      active = false;
    };
  }, [canFund, selectedId]);

  const shown = candidates.slice(0, SHOWN_LIMIT);
  const selected = candidates.find((user) => user.id === selectedId) || null;
  const currentBudgetKopecks = Number(campaign.budgetKopecks) || 0;
  const newBudgetKopecks = canFund ? rubToKopecks(budgetRub) || 0 : 0;
  const budgetTooBig = recipientBalance != null && newBudgetKopecks > recipientBalance;

  const chooseMode = (next) => {
    setPreserve(next);
    setConfirmed(false);
    setSelectedId(null);
    setBudgetRub('');
    setError('');
  };

  const close = (event) => {
    event?.preventDefault();
    if (!submitting.current) onClose();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (locked || submitting.current || !canTransferCampaigns() || budgetTooBig || (preserve && !confirmed)) return;
    const request = transferRequest(campaign, selected, preserve, newBudgetKopecks);
    if (!request) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const res = await apiClient.instance.post(request.url, request.body);
      if (!matchesTransferResult(campaign, selected, preserve, res.data)) {
        setNeedsRefresh(true);
        setError('Не удалось подтвердить результат передачи. Обновите страницу и проверьте владельца и бюджет.');
        return;
      }
      onClose();
      const recipientName = selected.name || selected.email;
      toast.success(
        newBudgetKopecks > 0
          ? `Кампания передана и запущена: ${recipientName}, бюджет ${formatRubles(newBudgetKopecks)}`
          : `Кампания передана: ${recipientName}`
      );
      onTransferred?.(res.data);
    } catch (err) {
      const status = err.response?.status;
      if (status === 409 || !status || status >= 500) {
        setNeedsRefresh(true);
        setError(status === 409
          ? errorMessage(err, 'Данные кампании изменились. Закройте окно и откройте его снова.')
          : 'Результат передачи неизвестен. Обновите страницу и проверьте владельца кампании.');
      } else {
        setError(errorMessage(err, 'Не удалось передать кампанию'));
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        onCancel={close}
        onClick={(event) => event.target === dialogRef.current && close(event)}
        aria-labelledby="campaign-transfer-title"
      >
        <form className={styles.body} onSubmit={submit} noValidate>
          <header className={styles.head}>
            <div>
              <h2 id="campaign-transfer-title" className={styles.title}>
                Передать кампанию
              </h2>
              <p className={styles.subject}>
                «{campaign.title || 'Без названия'}»{campaign.customerName ? ` · сейчас у ${campaign.customerName}` : ''}
              </p>
            </div>
            <button type="button" className={styles.close} onClick={close} disabled={busy} aria-label="Закрыть">
              <Icon name="close" size={18} />
            </button>
          </header>

          {options.preserve && options.legacy && (
            <fieldset className={styles.modes} disabled={locked}>
              <legend className={ui.label}>Бюджет кампании</legend>
              <label>
                <input type="radio" name="transferMode" checked={preserve} onChange={() => chooseMode(true)} />
                Сохранить текущий бюджет
              </label>
              <label>
                <input type="radio" name="transferMode" checked={!preserve} onChange={() => chooseMode(false)} />
                Вернуть бюджет прежнему владельцу
              </label>
            </fieldset>
          )}
          <label className={ui.label} htmlFor="campaign-transfer-search">
            Заказчик
          </label>
          <input
            ref={searchRef}
            id="campaign-transfer-search"
            type="search"
            className={ui.input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedId(null);
              setConfirmed(false);
              setError('');
            }}
            placeholder="Почта или имя"
            autoComplete="off"
            disabled={locked}
          />

          {loadError ? (
            <p className={`${ui.errorText} ${styles.note}`}>{loadError}</p>
          ) : users === null ? (
            <p className={`${ui.hint} ${styles.note}`}>Загружаем пользователей…</p>
          ) : shown.length === 0 ? (
            <p className={`${ui.hint} ${styles.note}`}>Никого не нашли.</p>
          ) : (
            <ul className={styles.list} role="radiogroup" aria-label="Кому передать">
              {shown.map((user) => {
                const active = user.id === selectedId;
                return (
                  <li key={user.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.option} ${active ? styles.optionActive : ''}`}
                      onClick={() => {
                        setSelectedId(user.id);
                        setConfirmed(false);
                        setError('');
                      }}
                      disabled={locked}
                    >
                      <span className={styles.optionName}>{user.name || user.email}</span>
                      <span className={styles.optionMeta}>
                        {user.email}
                        {user.role !== 'CUSTOMER' ? ` · ${ROLE_LABELS[user.role] || user.role}` : ''}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {candidates.length > shown.length && (
            <p className={`${ui.hint} ${styles.note}`}>
              Показаны первые {SHOWN_LIMIT} из {candidates.length} — уточните поиск.
            </p>
          )}

          {invalidSummary ? (
            <p className={ui.errorText} role="alert">Не удалось сверить данные кампании. Обновите страницу.</p>
          ) : (
            preserve && <TransferSummary campaign={campaign} />
          )}

          {canFund && (
            <>
              <label className={`${ui.label} ${styles.budgetLabel}`} htmlFor="campaign-transfer-budget">
                Бюджет из кошелька получателя, $
              </label>
              <input
                id="campaign-transfer-budget"
                type="text"
                inputMode="decimal"
                className={ui.input}
                value={budgetRub}
                onChange={(event) => {
                  setBudgetRub(formatRubInput(event.target.value));
                  setError('');
                }}
                placeholder="Не указан — кампания на паузе"
                aria-invalid={budgetTooBig ? 'true' : undefined}
                autoComplete="off"
                disabled={locked}
              />
              {selected && recipientBalance != null && (
                <p className={`${budgetTooBig ? ui.errorText : ui.hint} ${styles.note}`}>
                  В кошельке получателя свободно {formatRubles(recipientBalance)}
                  {budgetTooBig ? ' — на этот бюджет не хватает' : ''}
                </p>
              )}
            </>
          )}

          <p className={`${ui.hint} ${styles.note}`}>
            Кампания появится в разделе «Мои кампании» заказчика.{' '}
            {!preserve && currentBudgetKopecks > 0 &&
              `Нынешний бюджет ${formatRubles(currentBudgetKopecks)} вернётся в кошелёк ${
                campaign.customerName || 'нынешнего владельца'
              }. `}
            {canFund && 'Если указать новый бюджет, он спишется с кошелька получателя и кампания запустится. Без бюджета она останется на паузе. '}
            {!selected && !busy && (
              <>Если заказчика нет в списке, добавьте его в{' '}
                <Link to="/app/admin/users" className={ui.linkAccent}>«Пользователях»</Link> с ролью «Заказчик».
              </>
            )}
          </p>
          {preserve && selected && !invalidSummary && (
            <label className={styles.confirm}>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                disabled={locked}
              />
              <span>Передаю кампанию заказчику <strong>{selected.name || selected.email}</strong>
                {selected.name && selected.email && ` (${selected.email})`} со всем бюджетом и историей</span>
            </label>
          )}
          {error && <p role="alert" className={`${ui.errorText} ${styles.note}`}>{error}</p>}

          <div className={styles.actions}>
            <button type="button" className={ui.btnGhost} onClick={close} disabled={busy}>
              Отмена
            </button>
            <button type="submit" className={ui.btnPrimary}
              disabled={locked || !selected || budgetTooBig || invalidSummary || (preserve && !confirmed)}>
              {busy ? 'Передаём…' : newBudgetKopecks > 0 ? 'Передать и запустить' : 'Передать'}
            </button>
          </div>
        </form>
      </dialog>
  );
};

const CampaignTransfer = ({ campaign, beforeOpen, onTransferred, disabled = false }) => {
  const [preview, setPreview] = useState(null);
  const [opening, setOpening] = useState(false);
  if (!canTransferCampaigns()) return null;

  const openDialog = async () => {
    setOpening(true);
    try {
      const latest = beforeOpen ? await beforeOpen() : (await apiClient.api.getCampaign(campaign.id)).data;
      if (!latest) return;
      if (latest.id !== campaign.id) {
        toast.error('Не удалось сверить условия передачи. Обновите страницу.');
        return;
      }
      setPreview(latest);
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось обновить кампанию'));
    } finally {
      setOpening(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={`${ui.btnSecondary} ${ui.btnSmall}`}
        onClick={openDialog}
        disabled={disabled || opening}
      >
        <Icon name="users" size={16} /> {opening ? 'Подготовка…' : 'Передать заказчику'}
      </button>
      {preview && <TransferDialog campaign={preview} onClose={() => setPreview(null)} onTransferred={onTransferred} />}
    </>
  );
};

export default CampaignTransfer;
