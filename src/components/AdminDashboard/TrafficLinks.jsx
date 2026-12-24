import React, { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { useSession } from '../../shared/session';
import { errorMessage } from '../../shared/auth';
import { formatDate } from '../../shared/dictionaries';
import { formatPercent, formatViews } from '../../shared/money';
import { sourceUrl } from '../../shared/trafficSource.mjs';
import Icon from '../shared/Icon/Icon';
import { Empty, Retry } from './Desk';
import PromoCodes from './PromoCodes';
import { downloadSourceReport } from './videoExport';
import { percent, registrationStats, sourceTotals } from './sourceReport.mjs';
import { share, sourceSteps } from './acquisitionInsights.mjs';
import ui from '../../shared/ui.module.css';
import styles from './TrafficLinks.module.css';
import insights from './AcquisitionInsights.module.css';

const SORTS = {
  recent: 'Сначала новые ссылки',
  periodVisits: 'По кликам',
  registrations: 'По регистрациям',
  conversionPercent: 'По конверсии в регистрацию',
  creatorRegistrations: 'По числу креаторов',
  advertiserRegistrations: 'По числу рекламодателей',
  creatorsWithApprovedVideos: 'По креаторам с одобрением',
  advertisersWithActiveCampaigns: 'По рекламодателям с активным оффером',
};

function orderedLinks(rows, sort) {
  if (sort === 'recent') return rows;
  const value = (row) => row[sort] ?? row.funnel?.[sort] ?? registrationStats(row)?.[sort] ?? -1;
  return [...rows].sort((a, b) => value(b) - value(a));
}

function rate(value) {
  if (value == null) return '—';
  return value > 0 && value < 0.01 ? '<0,01%' : formatPercent(value);
}

function Registrations({ label, count, conversion, share }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <strong>{formatViews(count)}</strong>
        {conversion != null && <span>{rate(conversion)} кликов</span>}
        {share != null && <span>{rate(share)} регистраций</span>}
      </dd>
    </div>
  );
}

function Overview({ item, days, children }) {
  const stats = registrationStats(item);
  return (
    <div className={styles.overview}>
      <div className={styles.info}>{children}</div>
      <dl className={styles.totals}>
        <div>
          <dt>Клики</dt>
          <dd>
            <strong>{formatViews(item.periodVisits)}</strong>
            {days && <span>{formatViews(item.totalVisits)} за всё время</span>}
          </dd>
        </div>
        <Registrations label="Регистрации" count={stats?.registrations} conversion={stats?.conversionPercent} />
        <Registrations label="Креаторы" count={item.funnel?.creatorRegistrations}
          conversion={stats?.creatorConversionPercent} share={stats?.creatorSharePercent} />
        <Registrations label="Рекламодатели" count={item.funnel?.advertiserRegistrations}
          conversion={stats?.advertiserConversionPercent} share={stats?.advertiserSharePercent} />
      </dl>
    </div>
  );
}

function ActivityGroup({ title, registered, telegram, people, volumes }) {
  return (
    <div>
      <h4>{title} · {formatViews(registered)}</h4>
      {telegram != null && (
        <dl>
          <div><dt>Регистрации через Telegram</dt><dd>{formatViews(telegram)}</dd></div>
          <div><dt>Регистрации по почте</dt><dd>{formatViews(registered - telegram)}</dd></div>
        </dl>
      )}
      <dl>
        {people.map(([label, count]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{formatViews(count)}{registered > 0 && count != null && <span> · {rate(percent(count, registered))}</span>}</dd>
          </div>
        ))}
      </dl>
      <dl>
        {volumes.map(([label, count]) => (
          <div key={label}><dt>{label}</dt><dd>{formatViews(count)}</dd></div>
        ))}
      </dl>
    </div>
  );
}

function Activity({ funnel: f }) {
  return (
    <div className={styles.activity}>
      <p>Действия после регистрации на сегодня. Проценты считаем от регистраций в каждой роли.</p>
      <ActivityGroup title="Креаторы" registered={f.creatorRegistrations} telegram={f.telegramCreators} people={[
        ['По приглашению партнёра', f.invitedCreators],
        ['По приглашению с первым оплачиваемым роликом', f.activatedCreators],
        ['С привязанной соцсетью', f.creatorsWithAccounts],
        ['Взяли оффер', f.creatorsWithApplications],
        ['Прислали видео', f.creatorsWithVideos],
        ['С одобренным видео', f.creatorsWithApprovedVideos],
        ['Вернулись спустя 24 ч и позже', f.returnedCreators],
      ]} volumes={[
        ['Прислано видео', f.submittedVideos],
        ['Из них одобрено', f.approvedVideos],
        ['Просмотры всех видео', f.videoViews],
      ]} />
      <ActivityGroup title="Рекламодатели" registered={f.advertiserRegistrations} telegram={f.telegramAdvertisers} people={[
        ['По приглашению партнёра', f.invitedAdvertisers],
        ['По приглашению с первым пополнением', f.activatedAdvertisers],
        ['С оффером', f.advertisersWithCampaigns],
        ['С активным оффером', f.advertisersWithActiveCampaigns],
        ['Вернулись спустя 24 ч и позже', f.returnedAdvertisers],
      ]} volumes={[
        ['Офферы с учётом черновиков', f.campaigns],
        ['Из них активны', f.activeCampaigns],
        ['Получено видео по офферам', f.campaignVideos],
        ['Просмотры полученных видео', f.campaignViews],
      ]} />
      <p>Офферы и полученные по ним видео относим к текущему владельцу, в том числе после передачи оффера.</p>
    </div>
  );
}

function Step({ item }) {
  return (
    <div className={insights.step} style={{ '--progress': item.conversion + '%' }}>
      <dt>{item.label}</dt>
      <dd>
        {formatViews(item.reached)} из {formatViews(item.base)}
        <strong>{rate(item.conversion)}</strong>
      </dd>
    </div>
  );
}

function SourceSteps({ rows, total }) {
  const [code, setCode] = useState('');
  const selected = rows.find((row) => row.code === code);
  const groups = sourceSteps((selected ?? total).funnel);
  if (!rows.some((row) => row.funnel?.creatorRegistrations > 0 || row.funnel?.advertiserRegistrations > 0)) return null;
  return (
    <section className={insights.steps}>
      <div className={styles.heading}>
        <h3>После регистрации</h3>
        {rows.length > 1 && (
          <select className={ui.input} aria-label="Источник для сравнения этапов" value={selected?.code ?? ''}
            onChange={(event) => setCode(event.target.value)}>
            <option value="">Все источники</option>
            {rows.map((row) => <option key={row.code} value={row.code}>{row.name}</option>)}
          </select>
        )}
      </div>
      {groups.length > 0 ? (
        <>
          <div className={insights.groups}>
            {groups.map(({ title, steps, invited }) => {
              const largest = steps.reduce((max, step) => step.gap > (max?.gap ?? 0) ? step : max, null);
              return (
                <div key={title}>
                  <h4>{title}</h4>
                  {steps.length > 0 && <dl>{steps.map((step) => <Step key={step.label} item={step} />)}</dl>}
                  {largest && <p className={insights.gap}>{largest.gapLabel} · <strong>{formatViews(largest.gap)}</strong></p>}
                  {invited && (
                    <p className={insights.invited}>
                      {invited.label} · {formatViews(invited.reached)} из {formatViews(invited.base)} · <strong>{rate(invited.conversion)}</strong>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <p>Период задаёт дату клика. Для каждой роли отмечаем, на каком этапе сейчас больше всего людей без следующего результата.
            Видео могут ждать проверки. Офферы учитываем у текущего владельца, включая черновики и переданные кампании.</p>
        </>
      ) : <p>Недостаточно данных для сравнения этапов.</p>}
    </section>
  );
}

function Contribution({ item, total }) {
  const clicks = share(item.periodVisits, total.periodVisits);
  const registrations = share(registrationStats(item)?.registrations, registrationStats(total)?.registrations);
  if (clicks == null && registrations == null) return null;
  return (
    <span>
      {clicks != null && rate(clicks) + ' кликов'}
      {clicks != null && registrations != null && ' · '}
      {registrations != null && rate(registrations) + ' регистраций'}
      {' по всем ссылкам'}
    </span>
  );
}

function LinkRow({ item, total, days, disabled, onToggle }) {
  const [expanded, setExpanded] = useState(false);
  const [showBot, setShowBot] = useState(false);
  const input = useRef(null);
  const website = sourceUrl(item.code);
  const link = showBot && item.telegramUrl ? item.telegramUrl : website;
  const copy = async (bot) => {
    setShowBot(bot);
    try {
      await navigator.clipboard.writeText(bot ? item.telegramUrl : website);
      toast.success(bot ? 'Ссылка на бота скопирована' : 'Ссылка на сайт скопирована');
    } catch {
      // Если браузер запретил копирование, выделяем уже обновлённый адрес.
      requestAnimationFrame(() => input.current?.select());
      toast.error('Скопируйте выделенную ссылку вручную');
    }
  };
  return (
    <li className={styles.row}>
      <Overview item={item} days={days}>
        <strong>{item.name}</strong>
        <span>{item.enabled ? 'Подсчёт включён' : 'На паузе'} · {formatDate(item.createdAt)}</span>
        {total && <Contribution item={item} total={total} />}
      </Overview>
      <div className={styles.copy}>
        <input ref={input} value={link} readOnly aria-label={(link === website ? 'Ссылка на сайт «' : 'Ссылка на бота «') + item.name + '»'}
          onClick={(event) => event.target.select()} />
        <button type="button" className={ui.btnSecondary} onClick={() => copy(false)}
          aria-label={'Скопировать ссылку на сайт «' + item.name + '»'}>
          <Icon name="copy" size={16} /> {item.telegramUrl ? 'Ссылка на сайт' : 'Копировать'}
        </button>
        {item.telegramUrl && (
          <button type="button" className={ui.btnSecondary} onClick={() => copy(true)}
            aria-label={'Скопировать ссылку на бота «' + item.name + '»'}>
            <Icon name="copy" size={16} /> Ссылка на бота
          </button>
        )}
        <button type="button" className={ui.btnGhost} disabled={disabled} onClick={() => onToggle(item)}
          aria-label={(item.enabled ? 'Приостановить подсчёт для ' : 'Возобновить подсчёт для ') + item.name}>
          {item.enabled ? 'На паузу' : 'Возобновить'}
        </button>
        {item.funnel && (
          <button type="button" className={ui.btnGhost} aria-expanded={expanded}
            aria-label={'Активность по ссылке «' + item.name + '»'} onClick={() => setExpanded(!expanded)}>
            Активность <Icon name="chevronDown" size={16} />
          </button>
        )}
      </div>
      {!item.funnel && <p className={ui.hint}>Доступны только клики. Статистика регистраций пока недоступна.</p>}
      {expanded && item.funnel && <Activity funnel={item.funnel} />}
    </li>
  );
}

export default function TrafficLinks({ days }) {
  const { user } = useSession();
  const [name, setName] = useState('');
  const [sort, setSort] = useState('recent');
  const [rows, setRows] = useState(null);
  const [asOf, setAsOf] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const sequence = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await apiClient.api.listTrafficLinks(days ? { days } : {});
      if (sequence.current === id) {
        setRows(data);
        setAsOf(new Date().toISOString());
      }
    } catch (e) {
      if (sequence.current === id) setLoadError(errorMessage(e, 'Не удалось загрузить источники'));
    } finally {
      if (sequence.current === id) setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    setRows(null);
    setAsOf(null);
  }, [days]);

  useEffect(() => {
    // При смене периода во время сохранения загружаем статистику только после ответа на POST/PATCH.
    if (!busy) refresh();
    return () => { sequence.current += 1; };
  }, [refresh, busy]);

  const save = async (item) => {
    if (busy || loading) return;
    setError('');
    setBusy(true);
    try {
      if (item) {
        const enabled = !item.enabled;
        await apiClient.api.setTrafficLinkEnabled(item.code, { enabled });
        setRows((current) => current?.map((row) => row.code === item.code ? { ...row, enabled } : row));
      } else {
        const { data } = await apiClient.api.createTrafficLink({ name: name.trim() });
        setName('');
        setSort('recent');
        setRows((current) => current && [data, ...current.filter((row) => row.code !== data.code)]);
        toast.success('Ссылка готова. Скопируйте её ниже');
      }
    } catch (e) {
      setError(errorMessage(e, item ? 'Не удалось изменить источник' : 'Не удалось создать ссылку'));
    } finally {
      setBusy(false);
    }
  };

  const total = rows && sourceTotals(rows);
  return (
    <>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Новый источник</h2>
        <p className={ui.subtitle}>Создайте отдельную ссылку для каждого канала, блогера или размещения.</p>
        {rows?.some((row) => row.telegramUrl) && (
          <p className={ui.hint}>
            В Telegram переход засчитывается после нажатия «Старт». Обе ссылки ведут в общую статистику источника.
          </p>
        )}
        <form className={styles.form} onSubmit={(event) => { event.preventDefault(); if (name.trim()) save(); }}>
          <label className={styles.info}>
            <span className={ui.label}>Название источника</span>
            <input className={ui.input} value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Например, Telegram · декабрь" maxLength={100} required disabled={busy} />
          </label>
          <button className={ui.btnPrimary} type="submit" disabled={busy || loading || !name.trim()}>
            <Icon name="plus" size={16} /> Создать ссылку
          </button>
        </form>
        {error && <p className={ui.errorBanner} role="alert">{error}</p>}
      </section>
      {user?.role === 'SUPER_ADMIN' && <PromoCodes days={days} sources={loadError ? [] : rows ?? []} />}
      <section className={ui.card}>
        <div className={styles.heading}>
          <h2 className={ui.cardTitle}>Переходы по источникам{rows && !loadError && ' · ' + formatViews(total.periodVisits)}</h2>
          <div className={ui.pageHeadActions}>
            <button type="button" className={ui.btnSecondary} onClick={refresh} disabled={busy || loading}>
              <Icon name="refresh" size={16} /> Обновить
            </button>
            <button type="button" className={ui.btnSecondary} disabled={!rows?.length || !asOf || busy || loading || !!loadError}
              onClick={() => downloadSourceReport(rows, days, asOf)}>
              <Icon name="download" size={16} /> Скачать JSON
            </button>
          </div>
        </div>
        <div className={styles.heading}>
          <details className={styles.help}>
            <summary>Как считаем клики и регистрации</summary>
            <p>Считаем все клики за выбранный период, включая повторные и анонимные. На паузе ссылки открываются без учёта новых кликов.</p>
            <p>Период выбирает клики. Регистрацию учитываем с согласия пользователя, если он подтвердил аккаунт
              в течение 30 дней после клика. Поэтому у недавних кликов конверсия ещё может вырасти.</p>
            <p>На сайте берём последний переход в том же браузере.
              Привязка действует до 12 месяцев со дня клика или до отзыва согласия.</p>
            <p>До запуска учёта регистраций сохранились только клики. Поэтому за старые периоды конверсия может быть занижена.</p>
          </details>
          {rows?.length > 1 && (
            <select className={ui.input} aria-label="Сортировка источников" value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          )}
        </div>
        {loadError && <Retry onRetry={refresh}>{loadError}</Retry>}
        {loading && !rows && <p role="status">Загружаем источники…</p>}
        {rows?.length === 0 && <Empty icon="link" title="Пока нет ссылок">Введите название источника выше.</Empty>}
        {rows?.length > 1 && (
          <div className={styles.summary}>
            <Overview item={total} days={days}><strong>Все источники</strong></Overview>
          </div>
        )}
        {rows?.length > 0 && !loadError && <SourceSteps rows={rows} total={total} />}
        {rows?.length > 0 && (
          <ul className={styles.list}>
            {orderedLinks(rows, sort).map((item) => <LinkRow key={item.code} item={item} days={days}
              total={rows.length > 1 && !loadError ? total : null}
              disabled={busy || loading} onToggle={save} />)}
          </ul>
        )}
      </section>
    </>
  );
}
