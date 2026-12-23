import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import apiClient from '../../apiClient';
import { useSession } from '../../shared/session';
import { errorMessage } from '../../shared/auth';
import { formatRubles } from '../../shared/money';
import { matchesOffer, OFFERS_TAB, previewLink, previewModes, previewTarget } from '../../shared/adminOffers.mjs';
import { exhaustedBudget } from '../../shared/offerAvailability.mjs';
import { useRequest } from '../AppHome/useRequest';
import Icon from '../shared/Icon/Icon';
import Skeleton from '../shared/Skeleton/Skeleton';
import CampaignPage from '../CampaignPage/CampaignPage';
import CampaignOverview, { campaignStatusLabel, CAMPAIGN_CHIP } from '../CampaignEditor/CampaignOverview';
import ui from '../../shared/ui.module.css';
import styles from './AdminOffers.module.css';

const filters = [
  ['ALL', 'Все'], ['ACTIVE', 'Активные'], ['PAUSED', 'На паузе'],
  ['DRAFT', 'Черновики'], ['COMPLETED', 'Завершённые'],
];

const loadOffers = () => apiClient.api.superAdminCampaigns();

const Failure = ({ error, retry }) => (
  <div className={ui.errorBanner} role="alert">
    {errorMessage(error, 'Не удалось загрузить офферы. Попробуйте ещё раз.')}{' '}
    <button className={ui.btnSecondary} type="button" onClick={retry}>Повторить</button>
  </div>
);

const PreviewLinks = ({ id, current }) => (
  <div className={styles.modes}>
    {previewModes.map(({ key, label }) => (
      <Link
        key={key}
        to={previewLink(id, key)}
        replace={Boolean(current)}
        className={current === key ? ui.btnPrimary : ui.btnSecondary}
        aria-current={current === key ? 'page' : undefined}
      >
        {label}
      </Link>
    ))}
  </div>
);

const OfferList = ({ filter, setFilter, search, setSearch, retry }) => {
  const { data, error, loading } = useRequest(true, loadOffers);
  if (loading) return <Skeleton block height={180} radius={16} />;
  if (error || !Array.isArray(data)) return <Failure error={error} retry={retry} />;
  const shown = data.filter((row) => matchesOffer(row, filter, search));

  return (
    <>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <span className={ui.srOnly}>Поиск по офферу, номеру, организации или владельцу</span>
          <input type="search" className={ui.input} value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Оффер, номер, организация или владелец" />
        </label>
        <div className={ui.chips} role="group" aria-label="Статус оффера">
          {filters.map(([key, label]) => (
            <button type="button" key={key} aria-pressed={key === filter} onClick={() => setFilter(key)}
              className={key === filter ? ui.chipActive : ui.chip}>{label}</button>
          ))}
        </div>
      </div>
      <p className={styles.count} role="status">Показано {shown.length} из {data.length}</p>
      {shown.length === 0 ? (
        <section className={ui.empty}>
          <h2 className={ui.emptyTitle}>{data.length ? 'Офферы не найдены' : 'Офферов пока нет'}</h2>
          {data.length > 0 && (
            <button type="button" className={ui.btnSecondary} onClick={() => { setFilter('ALL'); setSearch(''); }}>
              Сбросить фильтры
            </button>
          )}
        </section>
      ) : (
        <ul className={styles.list}>
          {shown.map((row) => (
            <li className={`${ui.card} ${styles.row}`} key={row.id}>
              <div className={styles.info}>
                <div className={ui.chips}>
                  <span className={CAMPAIGN_CHIP[row.status] || ui.chipOutline}>{campaignStatusLabel(row)}</span>
                  {row.publicId && <span className={styles.number}>№ {row.publicId}</span>}
                </div>
                <h2>{row.title || 'Без названия'}</h2>
                <p>{[row.organizationName, row.customerName && 'Владелец ' + row.customerName]
                  .filter(Boolean).join(' · ') || 'Организация не указана'}</p>
              </div>
              <div className={styles.balance}>
                <span>Остаток бюджета</span>
                <strong>{formatRubles(row.remainingKopecks)}</strong>
                {exhaustedBudget(row) && <span className={ui.hintWarn}>Бюджет исчерпан</span>}
              </div>
              <PreviewLinks id={row.id} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

const OfferPreview = ({ id, mode, retry }) => {
  const creator = mode === 'creator';
  const load = useCallback(() => creator
    ? apiClient.api.creatorCampaignPreview(id)
    : apiClient.api.getCampaign(id), [creator, id]);
  const { data: campaign, loading, error } = useRequest(true, load);
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const valid = campaign?.id === id;

  return (
    <>
      <div className={`${ui.page} ${styles.previewHead}`}>
        <Link to={OFFERS_TAB.path} replace className={ui.backLink}>
          <Icon name="arrowLeft" size={16} /> Все офферы
        </Link>
        <div className={styles.previewBar}>
          <div>
            <strong><Icon name="eye" size={18} /> Предпросмотр · только чтение</strong>
            <p>Вы остаётесь в аккаунте супер-администратора.</p>
            {valid && campaign.status !== 'ACTIVE' && (
              <p>{campaignStatusLabel(campaign)}. Оффер не отображается на доске.</p>
            )}
          </div>
          <PreviewLinks id={id} current={mode} />
        </div>
        {loading ? <Skeleton block height={180} radius={16} />
          : (error || !valid) && <Failure error={error} retry={retry} />}
      </div>
      {valid && (creator
        ? <CampaignPage previewCampaign={campaign} />
        : <CampaignOverview campaign={campaign} preview />)}
    </>
  );
};

const AdminOffers = () => {
  const { user, hasTab } = useSession();
  const [params] = useSearchParams();
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((value) => value + 1);
  if (user?.role !== 'SUPER_ADMIN' || !hasTab(OFFERS_TAB.key)) return <Navigate to="/app" replace />;
  const target = previewTarget(params);
  if (target) return <OfferPreview key={`${target.id}/${target.mode}/${attempt}`} {...target} retry={retry} />;

  return (
    <div className={ui.page}>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Супер-администратор</span>
          <h1 className={ui.title}>Все офферы</h1>
          <p className={ui.subtitle}>Выберите, как посмотреть оффер. В предпросмотре нельзя менять кампанию и заявки.</p>
        </div>
        <button type="button" className={ui.btnSecondary} onClick={retry}>
          <Icon name="refresh" size={18} /> Обновить
        </button>
      </header>
      <OfferList key={attempt} filter={filter} setFilter={setFilter} search={search} setSearch={setSearch} retry={retry} />
    </div>
  );
};

export default AdminOffers;
