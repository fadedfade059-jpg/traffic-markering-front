import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../../shared/auth';
import { formatRubles as money, formatViews as number } from '../../shared/money';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { brandList, action, useBrand } from './brandApi';
import { date, profileLabel, reservationBlock, jobStatus } from './brand.mjs';
import { Avatar, Refresh, LoadState, Metrics, PlatformPicker } from './BrandShared';
import BrandJob from './BrandJob';
import Icon from '../shared/Icon/Icon';
import ui from '../../shared/ui.module.css';
import s from './Brand.module.css';

export function BrandLinks() {
  const [list, setList] = useState([]);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setError('');
    brandList().then(rows => { if (live) setList(rows); })
      .catch(e => { if (live) setError(errorMessage(e, 'Ошибка получения бренд-аккаунтов')); });
    return () => { live = false; };
  }, [retry]);
  if (error) return <p className={ui.errorBanner}>Бренд-аккаунты · {error} <button type="button" className={ui.btnSecondary}
    onClick={() => setRetry(retry + 1)}>Повторить</button></p>;
  if (!list.length) return null;
  return <section className={s.panel}>
    <h2>Бренд-аккаунты</h2>
    <p className={s.subtle}>Брони и публикации до подачи на оплату хранятся внутри каждого оффера.</p>
    <div className={s.row}>
      {list.map(row => <Link className={ui.btnSecondary} key={row.id} to={'?brand=' + row.id + '&jobs=1'}>
        {row.title} <Icon name="arrowRight" size={16}/>
      </Link>)}
    </div>
  </section>;
}

function ProfileHeader({item, profiles}) {
  return <div className={s.row}>
    <Avatar item={item}/>
    <div className={s.grow}><h3>{profileLabel(item, profiles)}</h3><p className={s.subtle}>{money(item.rate)} за 1 000 просмотров</p></div>
  </div>;
}

function Catalog({view, open}) {
  const items = view.characters.filter(c => c.enabled).sort((a,b) => b.available - a.available);
  const needsBinding = item => item.lastUpload && !view.profiles.some(p =>
    p.characterId === item.id && view.platforms.includes(p.platform));
  return <>
    <div>
      <h2 className={ui.sectionTitle}>Выберите профиль</h2>
      <p>Профиль бренда — это шаблон от рекламодателя для продвижения бренда, игры, продукта или персонажа. Для каждого профиля нужен отдельный аккаунт в соцсети.</p>
      <p className={s.subtle}>«Выбрали» показывает, сколько креаторов привязали аккаунт. «Активны» — сколько из них публиковали ролики за последние семь дней.</p>
    </div>
    {!items.length && <p className={s.panel}>Рекламодатель ещё не добавил профили. Ранее взятые ролики доступны в «Моих заданиях».</p>}
    {!!items.length && items.every(item => item.available === 0 && !needsBinding(item)) && <p className={s.notice}>
      Сейчас нет доступных роликов. Можно посмотреть оформление аккаунтов или вернуться к ранее взятым заданиям.
    </p>}
    <div className={s.grid}>
      {items.map(item => {
        const mine = view.profiles.filter(p => p.characterId === item.id);
        return <article className={s.panel} key={item.id}>
          <ProfileHeader item={item} profiles={view.characters}/>
          {item.bio && <p className={s.text}>{item.bio}</p>}
          <Metrics entries={[[ 'Выбрали', number(item.chosen) ],[ 'Активны', number(item.active) ]]}/>
          <div className={s.end}>
            {needsBinding(item) ? <strong>Привяжите свой аккаунт, чтобы проверить доступность роликов.</strong>
              : <strong>Доступно видео · {number(item.available)}</strong>}
            <p className={s.subtle}>{item.lastUpload ? 'Пополнение · ' + date(item.lastUpload) : 'Рекламодатель ещё не добавил ролики'}</p>
            {!!mine.length && <small>{mine.map(p => PLATFORM_LABELS[p.platform]).join(' · ')}</small>}
          </div>
          <button type="button" className={mine.length ? ui.btnPrimary : ui.btnSecondary} onClick={() => open({character:item.id})}>
            {mine.length && item.available > 0 ? 'Выбрать видео' : 'Посмотреть профиль'}
          </button>
        </article>;
      })}
    </div>
  </>;
}

function SocialAccounts({item, state, profiles}) {
  const {view, busy, mutate} = state;
  const accounts = view.accounts.filter(a => view.platforms.includes(a.platform)
    && !view.profiles.some(p => p.accountId === a.id)
    && !profiles.some(p => p.platform === a.platform));
  const archive = profile => {
    if (window.confirm('Отправить привязку аккаунта ' + profile.username + ' в архив? История, оплата и сроки уже выданных работ сохранятся.')) {
      mutate('archive', {profileId:profile.id}, 'Привязка аккаунта в архиве');
    }
  };
  return <section className={s.panel}>
    <h3>Ваши аккаунты в соцсетях</h3>
    {profiles.map(p => <div key={p.id} className={s.between}>
      <strong>{PLATFORM_LABELS[p.platform]} · {p.username}</strong>
      <button type="button" className={ui.btnGhost} disabled={busy} onClick={() => archive(p)}>В архив</button>
    </div>)}
    {item.enabled && profiles.length < view.platforms.length && <>
      <p>Оформите отдельный аккаунт в соцсети по шаблону «{item.name}». Подтвердите владение в настройках Offer, затем вернитесь сюда и привяжите аккаунт. Он останется вашим.</p>
      <small>Площадки оффера · {view.platforms.map(p => PLATFORM_LABELS[p]).join(', ')}</small>
      {accounts.map(a => <div className={s.between} key={a.id}>
        <p>{PLATFORM_LABELS[a.platform]} · {a.username}</p>
        <button type="button" className={ui.btnSecondary} disabled={busy} onClick={() => {
          if (window.confirm('Привязать аккаунт ' + a.username + ' к профилю бренда «' + item.name + '»? Для другого профиля нужен отдельный аккаунт.'))
            mutate('bind', {characterId:item.id, accountId:a.id}, 'Аккаунт привязан');
        }}>Привязать</button>
      </div>)}
      <div className={s.row}>
        <Link className={ui.btnSecondary} to="/app/profile#socials" target="_blank" rel="noopener">Подключить аккаунт <Icon name="external" size={15}/></Link>
        <Refresh state={state}/>
      </div>
    </>}
  </section>;
}

function Options({item, profiles, state, open, block}) {
  const {view} = state;
  const [selected, setSelected] = useState([profiles[0].platform]);
  const [options, setOptions] = useState(null);
  const [offset, setOffset] = useState(0);
  const [available, setAvailable] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const {config} = view;
  useEffect(() => {
    let live = true;
    setOptions(null);
    setError('');
    if (!selected.length || block) return;
    action(view.id, 'options', {characterId:item.id, platforms:selected, offset}).then(data => {
      if (live) {
        setOptions(data.options.slice(0,3));
        setAvailable(data.available);
        setHasMore(Boolean(data.hasMore));
      }
    }).catch(e => { if (live) setError(errorMessage(e, 'Не удалось получить видео')); });
    return () => { live = false; };
  }, [view, selected, block, item.id, retry, offset]);
  const reserve = async video => {
    const next = await state.mutate('reserve', {characterId:item.id, platforms:selected, videoId:video.id});
    const job = next?.jobs.find(j => j.videoId === video.id && j.status === 'RESERVED');
    if (job) open({job:job.id});
    else if (next) open({jobs:1});
  };
  return <section className={s.panel}>
    <h2>Где планируете публикацию?</h2>
    <PlatformPicker platforms={profiles.map(p => p.platform)} selected={selected} disabled={state.busy}
      onChange={values => {setOptions(null); setOffset(0); setSelected(values);}}/>
    <p>За 1 000 просмотров — <strong>{money(item.rate)}</strong>, максимум <strong>{money(config.cap)}</strong> за ролик.
      {config.minViews > 0 && ' Оплата от ' + number(config.minViews) + ' просмотров.'}
      {config.maxViews > 0 && ' Учитываем до ' + number(config.maxViews) + ' просмотров.'}
      {' '}Прикрепите ссылки в течение 24 часов с момента брони. Расчёт {config.delay ? 'через ' + config.delay + ' ч' : 'сразу'} после публикации, до истечения семи суток.</p>
    <p className={s.subtle}>Можно выбрать до трёх площадок. Оплату получите по одной ссылке на выбор. До бронирования доступен короткий фрагмент без звука. После бронирования вы получите исходный файл.</p>
    {!block && options && available != null && <p>Доступно для выбранных площадок · {number(available)}</p>}
    {block ? <p className={s.notice}>{block}</p> : !selected.length ? <p>Выберите хотя бы одну площадку.</p> : error
      ? <div role="alert" className={ui.errorBanner}>{error} <button type="button" className={ui.btnSecondary} onClick={() => setRetry(retry + 1)}>Повторить</button></div>
      : !options ? <p role="status">Подбираем варианты…</p>
        : !options.length ? <p className={s.note}>Для выбранных площадок сейчас нет свободных роликов. Можно изменить выбор или дождаться пополнения.</p>
          : <div className={s.grid}>
            {options.map(video => <article key={video.id} className={s.stack}>
              {video.previewUrl
                ? <video className={s.video} controls playsInline muted preload="metadata" src={video.previewUrl} aria-label={video.title}/>
                : <div className={s.note}>{video.previewStatus === 'FAILED' ? 'Превью недоступно.' : 'Готовим превью…'} <button type="button" className={ui.btnGhost}
                    disabled={state.busy} onClick={() => setRetry(retry + 1)}>Обновить</button></div>}
              <strong>{video.title}</strong>
              <button type="button" disabled={state.busy} className={ui.btnPrimary + ' ' + s.end} onClick={() => reserve(video)}>Забронировать на 24 ч</button>
            </article>)}
          </div>}
    {!block && options && (offset > 0 || hasMore) && <div className={s.row}>
      {offset > 0 && <button type="button" className={ui.btnSecondary} disabled={state.busy}
        onClick={() => setOffset(offset - 3)}>Предыдущие</button>}
      {hasMore && <button type="button" className={ui.btnSecondary} disabled={state.busy}
        onClick={() => setOffset(offset + 3)}>Ещё варианты</button>}
    </div>}
  </section>;
}

function BrandProfile({item, state, open, block}) {
  const profiles = state.view.profiles.filter(p => p.characterId === item.id && state.view.platforms.includes(p.platform));
  return <>
    <section className={s.panel}>
      <ProfileHeader item={item} profiles={state.view.characters}/>
      {item.bio && <p className={s.text}>{item.bio}</p>}
      <details open={!profiles.length}>
        <summary>Как оформить аккаунт в соцсети</summary>
        <div className={s.stack}>
          {!!item.avatars?.length && <div className={s.row}>
            {item.avatars.map((url,i) => <a key={url} className={s.row} href={url} download target="_blank" rel="noreferrer">
              <img src={url} className={s.avatar} alt={'Аватар ' + (i + 1)}/><Icon name="download" size={16}/>
            </a>)}
          </div>}
          {item.examples && <p className={s.text}>{item.examples}</p>}
          <p className={s.subtle}>Можно оформить аккаунт по-своему в рамках правил бренда. Предварительное согласование не требуется. Сохраните рекламную маркировку. Если для создания материалов использовали ИИ, укажите это по правилам площадки.</p>
        </div>
      </details>
      {item.instructions && <div className={s.note}><strong>Условия бренда</strong><p className={s.text}>{item.instructions}</p></div>}
    </section>
    {!item.enabled && <p className={s.notice}>Профиль скрыт. Ранее выданные ролики остаются в «Моих заданиях».</p>}
    <SocialAccounts state={state} item={item} profiles={profiles}/>
    {!!profiles.length && item.enabled && <Options key={profiles.map(p => p.id).join('-')} item={item} profiles={profiles} state={state} open={open} block={block}/>}
  </>;
}

function Jobs({view, open}) {
  const priority = { RESERVED: 3, INSPECTION: 2, REVIEW: 2, PUBLISHED: 1 };
  const jobs = [...view.jobs].sort((a,b) => (priority[b.status] || 0) - (priority[a.status] || 0));
  return <section className={s.panel}>
    <h2>Мои задания · {jobs.length}</h2>
    {!jobs.length && <p>Здесь появятся ролики, которые вы забронируете. Если вы работали с другим оффером, откройте его в «Моих работах».</p>}
    {jobs.map(job => <div className={s.divided} key={job.id}>
      <div className={s.between}>
        <div className={s.grow}>
          <strong>{profileLabel(view.characters.find(c => c.id === job.characterId), view.characters)} · {job.title}</strong>
          <p className={s.subtle}>{job.awaitingMatch ? 'Запрос сохранён · ждём сверки с исходником' : jobStatus(job)} {!job.awaitingMatch && job.status === 'RESERVED' && 'до ' + date(job.expiresAt)}</p>
          {job.links.some(l => l.verified === false) && ['RESERVED','INSPECTION','PUBLISHED'].includes(job.status) && <p>Сверяем пост с исходником</p>}
          {job.status === 'PUBLISHED' && !job.selectedPlatform && !job.revised && job.links.map(link => <p key={link.platform}>{PLATFORM_LABELS[link.platform]} · до {date(link.deadline)}</p>)}
        </div>
        <button type="button" className={ui.btnSecondary} onClick={() => open({job:job.id})}>
          {job.awaitingMatch ? 'Открыть' : job.revised ? 'Проверить сумму' : ['RESERVED','INSPECTION'].includes(job.status) && !job.links.length ? 'Я опубликовал' : job.status === 'PUBLISHED' ? 'К расчёту' : 'Открыть'}
        </button>
      </div>
    </div>)}
  </section>;
}

export default function BrandCreator({campaignId}) {
  const state = useBrand(campaignId);
  const {view, reload, busy} = state;
  const [params, setParams] = useSearchParams();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), params.has('job') ? 1000 : 30000);
    const refresh = () => { if (!document.hidden && !busy) reload(); };
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', refresh); };
  }, [reload,busy,params]);
  const open = target => {
    setParams({brand:campaignId, ...target});
    window.scrollTo(0, 0);
  };
  const item = view?.characters.find(c => c.id === params.get('character'));
  const job = view?.jobs.find(j => j.id === params.get('job'));
  const jobs = !!job || params.has('jobs');
  const block = view && reservationBlock(view, now);
  return <div className={ui.page}>
    <Link to="/app/applications" className={ui.backLink}><Icon name="arrowLeft" size={16}/> Мои работы</Link>
    <LoadState state={state}/>
    {view?.owner && <p className={s.notice}>Управляйте профилями бренда в «Моих кампаниях».</p>}
    {view && !view.owner && <div className={s.stack}>
      <header className={s.between}>
        <div>
          <p className={ui.eyebrow}>Бренд-аккаунты</p>
          <h1 className={ui.title}>{view.title}</h1>
        </div>
        <Refresh state={state}/>
      </header>
      <div className={s.row}>
        <button type="button" className={!jobs ? ui.btnPrimary : ui.btnSecondary} onClick={() => open({})}>Профили бренда</button>
        <button type="button" className={jobs ? ui.btnPrimary : ui.btnSecondary} onClick={() => open({jobs:1})}>Мои задания · {view.jobs.length}</button>
      </div>
      <section className={s.panel}>
        <div className={s.between}>
          <strong>Без подтверждения · {view.pending} из 3</strong>
          {view.jobs.some(j => !j.awaitingMatch && ['RESERVED','INSPECTION'].includes(j.status) && j.platforms.length > j.links.length) && <button type="button" className={ui.linkAccent} onClick={() => open({jobs:1})}>Прикрепить ссылку</button>}
        </div>
        <div className={ui.track}><div className={ui.fill} style={{width: Math.min(100, 100 * view.pending / 3) + '%'}}/></div>
        <p className={s.subtle}>Общий лимит для всех офферов с бренд-аккаунтами на сайте и в боте. Одна бронь на несколько площадок занимает одно место. Первая подтверждённая ссылка освобождает место креатора, деньги остаются в резерве. Дневного лимита нет.</p>
        {block && <p className={s.notice}>{block} <Link to="/app/applications">Все офферы в работе</Link></p>}
        {!job && view.config.bonus > 0 && <p className={s.note}>Разовый бонус <strong>{money(view.config.bonus)}</strong> · {view.config.awarded
          ? 'уже начислен' : 'одобрено ' + Math.min(view.config.approved ?? 0, view.config.goal) + ' из ' + view.config.goal + ' работ в этом оффере'}</p>}
      </section>
      {job ? <BrandJob key={job.id} job={job} state={state} now={now} open={open}/>
        : jobs ? <Jobs view={view} open={open}/>
          : item ? <BrandProfile key={item.id} item={item} state={state} open={open} block={block}/>
            : <Catalog view={view} open={open}/>}
    </div>}
  </div>;
}
