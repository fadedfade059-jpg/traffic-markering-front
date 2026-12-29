import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../apiClient';
import Icon from '../shared/Icon/Icon';
import FitRubles from '../shared/FitRubles/FitRubles';
import Skeleton, { SkeletonPageHead } from '../shared/Skeleton/Skeleton';
import { errorMessage } from '../../shared/auth';
import { formatDate } from '../../shared/dictionaries';
import { formatRubles } from '../../shared/money';
import { inviteLink } from '../../shared/referral';
import { useSession } from '../../shared/session';
import ui from '../../shared/ui.module.css';
import Hero from './Hero';
import PartnerDialog from './PartnerDialog';
import { destination, roles, rowsFor } from './levels.mjs';
import { partnerView } from './partnerEntry.mjs';
import styles from './Referral.module.css';

const tabs = { people: 'Приглашённые', rewards: 'Начисления', wallet: 'Финансы' };
const filters = { all: 'Все', active: 'Активные', waiting: 'Ожидают', paid: 'С доходом' };
const audiences = { ALL: 'Обе роли', CREATOR: 'Креаторы', CUSTOMER: 'Рекламодатели' };

function Switch({ className, label, options, value, onChange }) {
  return (
    <div role="group" className={className} aria-label={label}>
      {Object.entries(options).map(([key, title]) => (
        <button key={key} aria-pressed={key === value} onClick={() => onChange(key)}>{title}</button>
      ))}
    </div>
  );
}

function Entry({ item, people, wallet, open }) {
  const name = people ? item.name : item.referralName;
  const amount = people ? item.earnedKopecks : item.rewardKopecks;
  const labels = roles[item.role];
  return (
    <button className={styles.row} onClick={() => open(people ? { type: 'person', person: item } : { type: 'reward', reward: item })}>
      <span className={styles.person}>
        <span className={styles.avatar} aria-hidden="true">{name?.slice(0, 1)}</span>
        <span>{name}<small>{labels.name}{wallet && ' · № ' + item.publicId}</small></span>
      </span>
      <span>
        {people
          ? <span className={styles.badge} data-active={!!item.activeAt}>{item.activeAt ? labels.done : labels.waiting}</span>
          : (wallet ? 'Партнёрская доля · ' : '') + item.sourceTypeDescription}
      </span>
      <span>{formatDate(people ? item.joinedAt : item.createdAt)}</span>
      <span className={amount ? styles.green : ''}>
        {amount > 0 && '+'}{formatRubles(amount)} <Icon name="chevronRight" size={15} />
      </span>
    </button>
  );
}

function Dashboard({ partner, url, createLink }) {
  const [dialog, open] = useState(null);
  const [tab, setTab] = useState('people');
  const [audience, setAudience] = useState('ALL');
  const [filter, setFilter] = useState('all');
  const [visible, setVisible] = useState(10);
  const board = useRef(null);
  const people = tab === 'people';
  const wallet = tab === 'wallet';
  const list = rowsFor(partner, tab, audience, filter);
  const { hasTab } = useSession();
  const target = destination(partner.ownerRole, hasTab);
  const selected = audience === 'ALL' ? partner : partner.groups.find(g => g.role === audience);
  const stats = [
    ['users', 'Приглашены', partner.invitedCount, 'all'],
    ['check', 'Активные', partner.activeCount, 'active'],
    ['chart', 'Принесли доход', partner.paidCount, 'paid'],
    ['wallet', 'Заработано', <FitRubles kopecks={partner.earnedKopecks} />, 'wallet'],
  ];
  const show = (next, selector = 'all', group = 'ALL', scroll = true) => {
    setTab(next);
    setAudience(group);
    setFilter(selector);
    setVisible(10);
    if (scroll) board.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className={styles.dashboard}>
      <Hero partner={partner} groups={partner.groups} url={url} createLink={createLink} open={open} finances={() => show('wallet')} />
      <section className={styles.stats}>
        {stats.map(([icon, text, count, key]) => (
          <button key={key} onClick={() => key === 'wallet' ? show('wallet') : show('people', key)}>
            <span><Icon name={icon} size={16} />{text}</span>
            <b className={key === 'wallet' ? styles.green : ''}>{count}</b>
          </button>
        ))}
      </section>
      <div className={styles.allDetails}>
        <b>Условия по группам</b>
        <button className={styles.secondary} onClick={() => open({ type: 'rules' })}><Icon name="info" size={17} />Все уровни</button>
        <button className={styles.secondary} onClick={() => open({ type: 'calculator' })}><Icon name="chart" size={17} />Калькулятор</button>
      </div>
      <section className={styles.history} ref={board}>
        <Switch className={styles.tabs} label="Вид истории" options={tabs} value={tab} onChange={next => show(next, 'all', audience, false)} />
        <Switch className={styles.choice} label="Роль приглашённого" options={audiences} value={audience} onChange={group => show(tab, 'all', group, false)} />
        {people ? (
          <Switch className={styles.filters} label="Статус" options={filters} value={filter} onChange={value => show(tab, value, audience, false)} />
        ) : (
          <div className={styles.summary}>
            <strong>{audience === 'ALL' ? 'Партнёрский доход' : selected.labels.title} · {formatRubles(selected.earnedKopecks)}</strong>
            <p>{wallet
              ? partner.ownerName + ' · ' + target.account + '. Показаны зачисления за всё время. Остаток на счёте может отличаться.'
              : 'Нажмите на операцию, чтобы увидеть расчёт по ставке на дату начисления.'}</p>
            {wallet && target.url && <Link to={target.url} className={styles.textLink}>Перейти в финансы <Icon name="arrowRight" size={16} /></Link>}
          </div>
        )}
        {list.length ? (
          <>
            <div className={styles.names}>
              <span>{people ? 'Приглашённый' : 'От кого'}</span>
              <span>{people ? 'Статус' : wallet ? 'Статья и основание' : 'Основание'}</span>
              <span>{people ? 'Регистрация' : 'Дата'}</span>
              <span>{people ? 'Ваш доход' : 'Начислено'}</span>
            </div>
            {list.slice(0, visible).map(item => (
              <Entry key={people ? item.referralId : item.publicId} item={item} people={people} wallet={wallet} open={open} />
            ))}
            {visible < list.length && (
              <button className={styles.secondary} onClick={() => setVisible(n => n + 20)}>Показать ещё · {list.length - visible}</button>
            )}
          </>
        ) : (
          <p className={styles.empty}>
            {people ? partner.invitedCount ? 'Нет участников с выбранным статусом.' : 'Здесь появятся люди, зарегистрировавшиеся по вашей ссылке.'
              : 'Начислений пока нет. Доход появится после подтверждённой операции приглашённого.'}
          </p>
        )}
      </section>
      {partner.invitedCount > partner.activeCount && (
        <aside className={styles.help}>
          <div>
            <b>Ожидают первого действия · {partner.invitedCount - partner.activeCount}</b>
            <p>Поделитесь инструкцией по подаче ролика или первому пополнению.</p>
          </div>
          <button className={styles.secondary} onClick={() => open({ type: 'help' })}>Готовая подсказка <Icon name="arrowRight" size={16} /></button>
        </aside>
      )}
      {dialog && (
        <PartnerDialog key={dialog.type} modal={dialog} partner={partner} url={url} open={open} close={() => open(null)} />
      )}
    </div>
  );
}

function ReferralPage({ api, buildLink }) {
  const [attempt, retry] = useState(0);
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    let alive = true;
    mounted.current = true;
    setError('');
    api.myPartner()
      .then(({ data }) => { if (alive) setView(partnerView(data, buildLink)); })
      .catch(e => { if (alive) setError(errorMessage(e, 'Не удалось загрузить партнёрскую программу')); });
    return () => {
      alive = false;
      mounted.current = false;
    };
  }, [api, buildLink, attempt]);

  // Приглашённый может подтвердить регистрацию, пока партнёр делится ссылкой в другой вкладке.
  const activeCode = view?.partner.code;
  useEffect(() => {
    if (!activeCode) return undefined;
    let alive = true;
    let loading = false;
    const refresh = async () => {
      if (loading || document.visibilityState !== 'visible') return;
      loading = true;
      try {
        const { data } = await api.myPartner();
        if (!alive) return;
        const next = partnerView(data, buildLink);
        if (next.partner.code !== activeCode) {
          setStale(true);
          return;
        }
        setView(next);
        setStale(false);
      } catch {
        if (alive) setStale(true);
      } finally {
        loading = false;
      }
    };
    const timer = setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [api, buildLink, activeCode]);

  const createLink = async () => {
    const { data } = await api.activatePartner();
    if (!mounted.current) throw new Error('Страница закрыта');
    const next = partnerView(data, buildLink);
    if (!next.url) throw new Error('Не удалось создать ссылку. Попробуйте ещё раз.');
    setView(next);
    return next.url;
  };

  if (!error && !view) {
    return (
      <div className={ui.page} aria-busy="true">
        <SkeletonPageHead eyebrow="Партнёрская программа" title="Мои уровни" />
        <Skeleton block height={230} radius="var(--card-radius)" />
      </div>
    );
  }
  if (error) {
    return (
      <div className={ui.empty} role="alert">
        <h1 className={ui.emptyTitle}>Партнёрская программа недоступна</h1>
        <p className={ui.emptyText}>{error}</p>
        <button className={ui.btnSecondary} onClick={() => { setError(''); retry(n => n + 1); }}>Повторить</button>
      </div>
    );
  }
  return (
    <div className={ui.page}>
      {stale && <p className={ui.hint} role="status">Не удалось обновить статистику. Показаны последние загруженные данные.</p>}
      <Dashboard partner={view.partner} url={view.url} createLink={createLink} />
    </div>
  );
}

export default function Referral() {
  const { user } = useSession();
  return <ReferralPage key={user?.id} api={apiClient.api} buildLink={inviteLink} />;
}
