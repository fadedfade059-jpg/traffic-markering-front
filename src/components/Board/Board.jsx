import { campaignOrganization } from '../../shared/campaignOrganization.mjs';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Ticket from './Ticket';
import apiClient from '../../apiClient';
import CampaignCard, {
  CampaignCardSkeleton,
  campaignAvailability,
} from '../shared/CampaignCard/CampaignCard';
import Skeleton from '../shared/Skeleton/Skeleton';
import PublicLayout from '../shared/PublicLayout/PublicLayout';
import Icon from '../shared/Icon/Icon';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { VIDEO_PLATFORMS } from '../../shared/video';
import { formatRubles } from '../../shared/money';
import RatingTeaser from '../CreatorRating/RatingTeaser';
import ui from '../../shared/ui.module.css';
import styles from './Board.module.css';

const SKELETON_CARDS = 4;

const SORTS = [
  { value: 'new', label: 'Сначала новые' },
  { value: 'rate', label: 'Выше ставка' },
  { value: 'budget', label: 'Больше остаток' },
];

const SCOPES = [
  { id: 'new', label: 'Новые офферы' },
  { id: 'applied', label: 'Вы откликнулись' },
];

const latestApplicationByCampaign = (applications) => {
  const byCampaign = new Map();
  applications.forEach((application) => {
    if (application.campaignPublicId && !byCampaign.has(application.campaignPublicId)) {
      byCampaign.set(application.campaignPublicId, application);
    }
  });
  return byCampaign;
};

const createdTime = (campaign) => {
  const value = campaign.createdAt;
  if (!value) return 0;
  return typeof value === 'number' ? value * 1000 : new Date(value).getTime() || 0;
};

const remaining = (campaign) =>
  campaign.remainingKopecks ??
  Math.max(0, (Number(campaign.budgetKopecks) || 0) - (Number(campaign.spentKopecks) || 0));

const sortCampaigns = (rows, sort) => {
  const list = [...rows];
  if (sort === 'rate') {
    list.sort((a, b) => (b.ratePerThousandKopecks || 0) - (a.ratePerThousandKopecks || 0));
  } else if (sort === 'budget') {
    list.sort((a, b) => remaining(b) - remaining(a));
  } else {
    list.sort((a, b) => createdTime(b) - createdTime(a));
  }
  return list;
};

const Board = ({ embedded = false }) => {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const platform = VIDEO_PLATFORMS.includes(params.get('platform')) ? params.get('platform') : '';
  const sort = SORTS.find((item) => item.value === params.get('sort'))?.value || 'new';
  const query = params.get('q') || '';
  const changeFilter = (values) => {
    const next = new URLSearchParams(params);
    Object.entries(values).forEach(([key, value]) => {
      if (!value || (key !== 'q' && value === 'new')) next.delete(key);
      else next.set(key, value);
    });
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const [applications, setApplications] = useState([]);
  const scope = params.get('scope') === 'applied' ? 'applied' : 'new';

  useEffect(() => {
    if (window.location.hash === '#offers') document.getElementById('offers')?.scrollIntoView();
  }, [embedded]);

  const isCreator = embedded && apiClient.getJwtMetadata()?.role === 'CREATOR';

  const loadCampaigns = useCallback(async () => {
    try {
      const [res, mine] = await Promise.all([
        apiClient.api.boardCampaigns(),
        isCreator ? apiClient.api.myApplications().catch(() => null) : null,
      ]);
      setCampaigns(Array.isArray(res.data) ? res.data : []);
      if (mine) setApplications(Array.isArray(mine.data) ? mine.data : []);
      setError('');
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          'Не удалось загрузить офферы'
      );
    } finally {
      setLoading(false);
    }
  }, [isCreator]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadCampaigns();
    } finally {
      setRefreshing(false);
    }
  };

  const applied = useMemo(() => latestApplicationByCampaign(applications), [applications]);

  const scoped = useMemo(
    () =>
      isCreator
        ? campaigns.filter((row) => applied.has(row.publicId) === (scope === 'applied'))
        : campaigns,
    [campaigns, applied, isCreator, scope]
  );

  const visible = useMemo(() => {
    const filtered = platform
      ? scoped.filter((row) => Array.isArray(row.platforms) && row.platforms.includes(platform))
      : scoped;
    const needle = query.trim().toLocaleLowerCase('ru');
    const matches = needle ? filtered.filter((row) =>
      [row.title, campaignOrganization(row), row.brandAccounts ? 'Бренд-аккаунты Готовый контент' : '', ...(row.contentRates || []).map((r) => r.name)]
        .some((value) => value?.toLocaleLowerCase('ru').includes(needle))) : filtered;
    return sortCampaigns(matches, sort);
  }, [scoped, platform, sort, query]);

  const appliedCount = campaigns.filter((row) => applied.has(row.publicId)).length;
  const scopeCounts = { new: campaigns.length - appliedCount, applied: appliedCount };

  const emptyState = () => {
    if (campaigns.length === 0) {
      return {
        title: 'Активных офферов пока нет',
        text: 'Загляните позже за новыми кампаниями.',
      };
    }
    if (scoped.length === 0 && scope === 'applied') {
      return {
        title: 'Вы ещё не откликались',
        text: 'Возьмите оффер в работу — он появится здесь, а этапы по нему будут в «Моих работах».',
      };
    }
    if (scoped.length === 0) {
      return {
        title: 'Новых офферов нет',
        text: 'Вы уже откликнулись на все активные офферы. Загляните позже.',
      };
    }
    return {
      title: 'Под фильтр ничего не подошло',
      text: 'Измените запрос или выберите другую площадку.',
    };
  };
  const empty = emptyState();

  const openCount = campaigns.filter((row) => campaignAvailability(row).open).length;
  const totalRemaining = campaigns.reduce((sum, row) => sum + remaining(row), 0);

  const body = (
    <>
      {!embedded ? (
        <section className={styles.intro}>
          <div className={styles.copy}>
            <h1>Маркетплейс<br /><span>просмотров</span></h1>
            <p>Авторы публикуют короткие видео с рекламой. Бренды платят за подтверждённые просмотры.</p>
            <div className={styles.paths}>
              <a className={ui.btnPrimary} href="#offers">Выбрать оффер <span aria-hidden="true"><Icon name="arrowDown" size={16} /></span></a>
              <Link className={ui.btnSecondary} to="/adv">Я рекламодатель</Link>
            </div>
          </div>
          <Ticket />
        </section>
      ) : <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Креатор</span>
          <h1 className={ui.title}>Доска офферов</h1>
          <p className={ui.subtitle}>Сравните условия и выберите задание для следующего ролика.</p>
        </div>
        {embedded && (
          <div className={ui.pageHeadActions}>
            <button
              type="button"
              className={ui.btnSecondary}
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Обновить офферы"
            >
              <Icon name="refresh" size={18} className={refreshing ? styles.spinning : ''} />
              Обновить
            </button>
          </div>
        )}
      </header>}

      <div className={styles.catalog} id="offers">
        <h2>{embedded ? 'Все офферы' : 'Открытые офферы'}{!loading && !error && <span>{openCount}</span>}</h2>
        {!loading && !error && (
          <span className={styles.total}>Остаток бюджетов <b>{formatRubles(totalRemaining)}</b></span>
        )}
      </div>

      {/* Рейтинг закрыт для гостей: на публичной доске его не показываем */}
      {embedded && <RatingTeaser />}

      {isCreator && (
        <div className={styles.scopes} role="tablist" aria-label="Офферы">
          {SCOPES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={scope === item.id}
              className={scope === item.id ? styles.scopeActive : styles.scope}
              onClick={() => changeFilter({scope: item.id})}
            >
              {item.label}
              <span className={styles.scopeCount}>
                {loading ? <Skeleton width="1ch" /> : scopeCounts[item.id]}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className={styles.toolbar}>
        <label className={styles.search}>
          <span className={ui.srOnly}>Поиск по названию оффера, организации или тематике</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="M15 15L21 21" /></svg>
          <input type="search" value={query} placeholder="Оффер, организация или тема" onChange={(e) => changeFilter({q: e.target.value})} />
        </label>
        <div className={ui.chips} role="group" aria-label="Площадка">
          <button
            type="button"
            className={platform ? ui.chip : ui.chipActive}
            aria-pressed={!platform} onClick={() => changeFilter({platform: ''})}
          >
            Все офферы
          </button>
          {VIDEO_PLATFORMS.map((item) => (
            <button
              key={item}
              type="button"
              className={platform === item ? ui.chipActive : ui.chip}
              aria-pressed={platform === item} onClick={() => changeFilter({platform: platform === item ? '' : item})}
            >
              {PLATFORM_LABELS[item]}
            </button>
          ))}
        </div>
        <label className={styles.sort}>
          <span className={styles.sortLabel}>Сортировка</span>
          <select
            className={styles.sortSelect}
            aria-label="Сортировка" value={sort}
            onChange={(e) => changeFilter({sort: e.target.value})}
          >
            {SORTS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <div role="alert" className={ui.errorBanner}>{error}{' '}
        <button type="button" className={ui.btnSecondary} disabled={refreshing} onClick={handleRefresh}>Повторить</button>
      </div>}

      {loading ? (
        <div className={styles.grid} aria-busy="true">
          {Array.from({ length: SKELETON_CARDS }, (_, index) => (
            <CampaignCardSkeleton key={index} index={index} />
          ))}
        </div>
      ) : visible.length === 0 && error ? null : visible.length === 0 ? (
        <div className={ui.empty} role="status">
          <p className={ui.emptyTitle}>{empty.title}</p>
          <p className={ui.emptyText}>{empty.text}</p>
          {(query || platform) && <button className={ui.btnSecondary} onClick={() => changeFilter({q: '', platform: ''})}>Сбросить фильтры</button>}
        </div>
      ) : (
        <div className={styles.grid}>
          {visible.map((campaign, index) => (
            <CampaignCard
              key={campaign.id || campaign.publicId}
              campaign={campaign}
              application={applied.get(campaign.publicId)}
              index={index}
              boardSearch={params.toString()}
            />
          ))}
        </div>
      )}
    </>
  );

  if (embedded) {
    return <div className={ui.page}>{body}</div>;
  }

  return (
    <PublicLayout>
      <div className={styles.publicWrap}>
        {body}
        <section className={styles.how} aria-labelledby="how-title">
          <h2 id="how-title">Как это работает</h2>
          <ol>
            <li><b>Выберите оффер</b>Сверьте ставку по своей тематике, площадку и регион просмотров.</li>
            <li><b>Опубликуйте ролик</b>Добавьте материалы бренда и дождитесь минимума просмотров из настроек оффера. Количество просмотров фиксируется при подаче заявки.</li>
            <li><b>Получите оплату</b>Сумма зависит от ставки и засчитанных просмотров. Начисления приходят раз в сутки на общий баланс. Вывод от 10 $.</li>
          </ol>
          <Link to="/creator">Условия для авторов <Icon name="arrowRight" size={16} /></Link>
        </section>
        <section className={styles.invite}>
          <div>
            <h2>Хотите запустить рекламу?</h2>
            <p>Задайте ставку, бюджет и условия. Вы решаете, какие ролики одобрить.</p>
          </div>
          <Link to="/register?role=CUSTOMER" className={ui.btnPrimary}>Создать кампанию</Link>
        </section>
      </div>
    </PublicLayout>
  );
};

export default Board;
