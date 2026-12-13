import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import Icon from '../shared/Icon/Icon';
import { errorMessage } from '../../shared/auth';
import { formatRubInput, formatRubles, rubToKopecks } from '../../shared/money';
import { ROLE_LABELS } from '../../shared/dictionaries';
import ui from '../../shared/ui.module.css';
import styles from './CampaignTransfer.module.css';

const USERS_URL = '/api/superadmin/users';
const transferUrl = (campaignId) => `/api/superadmin/campaigns/${campaignId}/transfer`;
const walletUrl = (userId) => `/api/finance/customers/${userId}`;

/** Получить кампанию может только тот, у кого есть кабинет заказчика. */
const RECIPIENT_ROLES = new Set(['CUSTOMER', 'ADMIN', 'SUPER_ADMIN']);
const SHOWN_LIMIT = 8;

export const canTransferCampaigns = () => apiClient.getJwtMetadata()?.role === 'SUPER_ADMIN';

const matches = (user, query) =>
  [user.email, user.name].filter(Boolean).some((value) => value.toLowerCase().includes(query));

/**
 * Супер-админ передаёт кампанию заказчику: тот становится владельцем (пока нет откликов). Одной операцией
 * на бэке: нынешний бюджет возвращается в кошелёк прежнего владельца, а указанный бюджет резервируется
 * из кошелька получателя — и кампания сразу запускается. Бюджет не указан — кампания ждёт его на паузе.
 * beforeOpen — сохранить несохранённое перед передачей; вернул false — диалог не открываем.
 */
const CampaignTransfer = ({ campaign, beforeOpen, onTransferred, disabled = false }) => {
  const dialogRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [users, setUsers] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [owner, setOwner] = useState({ id: campaign.customerId, name: campaign.customerName });
  const [budgetRub, setBudgetRub] = useState('');
  const [recipientBalance, setRecipientBalance] = useState(null);

  useEffect(() => {
    setOwner({ id: campaign.customerId, name: campaign.customerName });
  }, [campaign.customerId, campaign.customerName]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      searchRef.current?.focus();
    } else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open || users) return undefined;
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
  }, [open, users]);

  const normalizedQuery = query.trim().toLowerCase();
  const candidates = useMemo(() => {
    const recipients = (users || []).filter(
      (user) => RECIPIENT_ROLES.has(user.role) && user.id !== owner.id
    );
    return normalizedQuery ? recipients.filter((user) => matches(user, normalizedQuery)) : recipients;
  }, [users, owner.id, normalizedQuery]);
  // Свободный остаток получателя — чтобы сразу видеть, хватит ли на бюджет
  useEffect(() => {
    setRecipientBalance(null);
    if (!open || selectedId == null) return undefined;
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
  }, [open, selectedId]);

  const shown = candidates.slice(0, SHOWN_LIMIT);
  const selected = candidates.find((user) => user.id === selectedId) || null;
  const currentBudgetKopecks = Number(campaign.budgetKopecks) || 0;
  const canFund = campaign.status !== 'COMPLETED' && campaign.status !== 'DRAFT';
  const newBudgetKopecks = canFund ? rubToKopecks(budgetRub) || 0 : 0;
  const budgetTooBig = recipientBalance != null && newBudgetKopecks > recipientBalance;

  if (!canTransferCampaigns() || (campaign.applicationsCount ?? 0) > 0) return null;

  const openDialog = async () => {
    setOpening(true);
    try {
      if (beforeOpen && !(await beforeOpen())) return;
      setQuery('');
      setSelectedId(null);
      setBudgetRub('');
      setError('');
      setLoadError('');
      setUsers(null);
      setOpen(true);
    } finally {
      setOpening(false);
    }
  };

  const close = (event) => {
    event?.preventDefault();
    if (!busy) setOpen(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!selected) {
      setError('Выберите, кому передать кампанию');
      return;
    }
    if (budgetTooBig) {
      setError('В кошельке получателя не хватает денег на этот бюджет');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const body = { userId: selected.id };
      if (newBudgetKopecks > 0) body.budgetKopecks = newBudgetKopecks;
      const res = await apiClient.instance.post(transferUrl(campaign.id), body);
      setOwner({ id: res.data.customerId, name: res.data.customerName });
      setOpen(false);
      const recipientName = selected.name || selected.email;
      toast.success(
        newBudgetKopecks > 0
          ? `Кампания передана и запущена: ${recipientName}, бюджет ${formatRubles(newBudgetKopecks)}`
          : `Кампания передана: ${recipientName}`
      );
      onTransferred?.(res.data);
    } catch (err) {
      setError(errorMessage(err, 'Не удалось передать кампанию'));
    } finally {
      setBusy(false);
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
        <Icon name="users" size={16} /> {opening ? 'Сохраняем…' : 'Передать заказчику'}
      </button>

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
                «{campaign.title || 'Без названия'}»{owner.name ? ` · сейчас у ${owner.name}` : ''}
              </p>
            </div>
            <button type="button" className={styles.close} onClick={close} disabled={busy} aria-label="Закрыть">
              <Icon name="close" size={18} />
            </button>
          </header>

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
              setError('');
            }}
            placeholder="Почта или имя"
            autoComplete="off"
            disabled={busy}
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
                        setError('');
                      }}
                      disabled={busy}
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
                disabled={busy}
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
            Кампания переедет в «Мои кампании» получателя, ему придёт уведомление. Править её вы
            сможете и после передачи.{' '}
            {currentBudgetKopecks > 0 &&
              `Нынешний бюджет ${formatRubles(currentBudgetKopecks)} вернётся в кошелёк ${
                owner.name ? owner.name : 'нынешнего владельца'
              }. `}
            {canFund
              ? 'Укажете бюджет — он спишется с кошелька получателя, и кампания сразу запустится; не укажете — получатель выставит его сам, до тех пор кампания на паузе. '
              : ''}
            Нет в списке — добавьте его в{' '}
            <Link to="/app/admin/users" className={ui.linkAccent}>
              «Пользователях»
            </Link>{' '}
            с ролью «Заказчик».
          </p>
          {error && <p className={`${ui.errorText} ${styles.note}`}>{error}</p>}

          <div className={styles.actions}>
            <button type="button" className={ui.btnGhost} onClick={close} disabled={busy}>
              Отмена
            </button>
            <button type="submit" className={ui.btnPrimary} disabled={busy || !selected || budgetTooBig}>
              {busy ? 'Передаём…' : newBudgetKopecks > 0 ? 'Передать и запустить' : 'Передать'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
};

export default CampaignTransfer;
