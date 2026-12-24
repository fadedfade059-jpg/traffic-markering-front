import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { formatRubles } from '../../shared/money';
import { networkTitle, payoutFee } from '../../shared/payout.mjs';
import { netPayout, payoutDate } from '../../shared/payoutQueue.mjs';
import FitRubles from '../shared/FitRubles/FitRubles';
import Icon from '../shared/Icon/Icon';
import Skeleton from '../shared/Skeleton/Skeleton';
import { cents, chartParts, isPartialCredit, reductionOf, walletSummary } from './walletSummary.mjs';
import s from './CreatorWallet.module.css';

const money = value => formatRubles(cents(value));
const Money = ({value}) => cents(value) == null ? '—' : <FitRubles kopecks={value}/>;
const Empty = ({children}) => <p className={s.empty}>{children}</p>;
const date = value => payoutDate(value);

// Декоративный знак OFFER. Три столбца ничего не кодируют.
const Mark = () => (
  <svg className={s.art} viewBox="0 0 160 146" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="wallet-glass" x1="0" x2="1" y1="0.4" y2="0.6">
        <stop stopColor="#ffba76"/><stop offset=".18" stopColor="#ff873b"/>
        <stop offset=".62" stopColor="#ff5c0e"/><stop offset="1" stopColor="#ec3800"/>
      </linearGradient>
      <linearGradient id="wallet-side" x2=".12" y2="1">
        <stop stopColor="#ff904c"/><stop offset=".6" stopColor="#b43507"/><stop offset="1" stopColor="#722206"/>
      </linearGradient>
    </defs>
    <g transform="translate(22 3) rotate(12 60 72)">
      {[[3,73],[41,14],[79,45]].map(([x,y]) =>
        <g key={x}>
          <rect x={x + 8} y={y + 6} width="32" height={126-y} rx="16" fill="url(#wallet-side)"/>
          <rect x={x} y={y} width="32" height={126-y} rx="16" fill="url(#wallet-glass)"/>
          <path d={'M' + (x+4) + ' ' + (y+15) + ' q1 -10 12 -11'} fill="none" stroke="#ffe0ad" strokeWidth="2.1" strokeLinecap="round"/>
        </g>
      )}
    </g>
  </svg>
);

const BalanceChart = ({available, held, reserved, canShow, selected, setSelected}) => {
  const parts = chartParts(available,held,reserved);
  const current = parts[selected]?.value > 0 ? selected : 0;
  const titles = ['Баланс','В холде','В заявках'];
  const colors = ['#ff712e','#ffc471','#b3baff'];
  const select = i => setSelected(current === i ? 0 : i);
  return (
    <div className={s.chart}>
      <div className={s.wheel}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="51" fill="none" stroke="#424744" strokeWidth="10"/>
          {parts.filter(part => part.fraction > 0).map(({i,start,fraction}) => {
            const width = fraction * 100;
            const gap = width === 100 ? 0 : Math.min(width * .15,1.2);
            return <circle key={i} cx="60" cy="60" r="51" fill="none" stroke={colors[i]}
              pathLength="100" strokeWidth={current === i ? 11 : 9} transform="rotate(-90 60 60)"
              strokeDasharray={String(width-gap) + ' 100'} strokeDashoffset={-100*start-gap/2}
              onClick={() => select(i)}/>;
          })}
        </svg>
        <div className={s.center} aria-live="polite">
          <span>{current ? titles[current] : canShow ? 'Можно вывести' : 'На балансе'}</span>
          <b><Money value={current ? parts[current].value : available}/></b>
          {current > 0 && <small>{new Intl.NumberFormat('ru-RU',{style:'percent',maximumFractionDigits:1}).format(parts[current].fraction)} от общей суммы</small>}
        </div>
      </div>
      <div className={s.keys} role="group" aria-label="Состав средств">
        {parts.map(({i,value}) => <button key={i} type="button" disabled={value===0 && i!==0}
          aria-pressed={i===current} aria-label={'Сектор ' + titles[i] + ' ' + money(value)}
          onClick={() => select(i)}><i style={{background:colors[i]}}/>{titles[i]}</button>)}
      </div>
    </div>
  );
};

const HeldVideo = ({item}) => {
  const reduction = reductionOf(item);
  return (
  <details className={s.video}>
    <summary>
      <span className={s.thumb} data-platform={item.platform}><Icon name="play" size={24}/></span>
      <span className={s.videoInfo}>
        <span className={s.line}>
          <strong>{item.platform === 'INSTAGRAM' ? 'Reels' : PLATFORM_LABELS[item.platform] || 'Ролик'}</strong>
          <b>+{money(item.amountKopecks)}</b>
        </span>
        <span className={s.name}>{item.campaignTitle}</span>
        {reduction && <span className={s.cut}>Выплата снижена на {reduction.percent}%</span>}
        {reduction && <span className={s.reason}>
          {reduction.reason ? 'Причина · ' + reduction.reason : 'Причина не указана'}
        </span>}
        <span className={s.note}>{item.release == null ? 'На проверке · срок уточняется' :
          item.percent >= 100 ? 'Холд завершён · ждём зачисления' : 'До ' + date(item.availableFrom)}</span>
        {item.percent !== null && <span className={s.meter}><i style={{width: item.percent + '%'}}/></span>}
      </span>
      <Icon name="chevronDown" size={16}/>
    </summary>
    <div className={s.explain}>
      {item.publicId && <strong>Ролик № {item.publicId}</strong>}
      {date(item.approvedAt) !== '—' && <span>Одобрен {date(item.approvedAt)}</span>}
      {reduction && <strong>Снижение уже учтено в сумме за ролик.</strong>}
      {isPartialCredit(item) && <span>Начислено {money(item.accruedKopecks)} · уже зачислено {money(item.creditedKopecks)} · в холде {money(item.amountKopecks)}</span>}
      {item.release ? 'Удержание заканчивается ' + date(item.availableFrom) + '. Для зачисления должны быть пройдены все проверки.' :
        'Пока нет точной даты зачисления. Проверьте условия ролика в «Моих работах».'}
    </div>
  </details>
  );
};

const Deadline = ({row}) => row.status === 'SENT' ? 'Проверьте поступление и подтвердите получение' :
  row.due ? (row.late ? 'Срок истёк ' : 'Отправим до ') + date(row.dueAt) : 'Срок отправки уточняется';

const PanelTotal = ({held, value, count}) => {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={s.panelTotal}>
      <div className={s.line}>
        <div className={s.figure}>
          <strong><Money value={value}/></strong>
          <span>{held ? (count ? 'за ' + count + ' видео' : 'в холде') : 'в заявках'}</span>
        </div>
        <button type="button" aria-expanded={expanded} aria-controls="wallet-rule"
          onClick={() => setExpanded(open => !open)}>
          {held ? 'Холд 5 суток' : 'Срок 72 часа'} <Icon name="info" size={17}/>
        </button>
      </div>
      <p className={s.note} id="wallet-rule" hidden={!expanded}>
        {held ? 'Холд длится 5 суток с одобрения ролика. Суммы, замороженные антифродом, сюда не входят.' :
          'Эти суммы уже вычтены из баланса. Срок отправки — 72 часа с подачи, включая выходные.'}
      </p>
    </div>
  );
};

const RequestPreview = ({reserved, requests, ready, onOpen}) => {
  // Сводка и операции загружаются отдельно. Срок конкретной заявки показываем только при совпадении.
  const one = ready && requests.length === 1 && requests[0].amountKopecks === -reserved ? requests[0] : null;
  return (
    <button className={s.active} type="button" onClick={onOpen} aria-controls="wallet-items"
      data-late={one?.late || undefined}>
      <span className={s.direction}><Icon name="arrowRight" size={21}/></span>
      <span>
        <strong>{one ? one.statusLabel : 'В заявках'} · {money(reserved)}</strong>
        <span className={s.note}>{!one ? 'Посмотреть заявки на вывод' :
          one.late ? 'Плановая отправка до ' + date(one.dueAt) : <Deadline row={one}/>}</span>
      </span>
      <Icon name="arrowRight" size={18}/>
    </button>
  );
};

const Receipt = ({row, paid}) => {
  const net = netPayout(row);
  return (
    <div className={s.receipt}>
      <div className={s.line}>
        <strong>№ {row.publicId}</strong>
        <span className={s.badge} data-state={paid ? 'ok' : row.late ? 'late' : ''}>
          {paid ? 'Получено' : row.statusLabel}
        </span>
      </div>
      <span className={s.note}>Заявка от {date(row.createdAt)}</span>
      {!paid && <strong className={row.late ? s.late : s.deadline}><Deadline row={row}/></strong>}
      <div className={s.check}>
        <div className={s.line}>Списано с баланса<strong>{money(Number.isSafeInteger(row.amountKopecks) ? -row.amountKopecks : null)}</strong></div>
        <div className={s.line}>Из них за приглашения<strong>{row.referralPart == null ? 'Нет разбивки' : money(row.referralPart)}</strong></div>
        {row.network && <div className={s.line}>Сеть<strong>{networkTitle(row.network)}</strong></div>}
        <div className={s.line}>{paid ? 'Получено' : 'После комиссий'}<b>{payoutFee(net)}</b></div>
      </div>
      {row.publicId && <Link className={s.link} to={'/app/earnings/' + encodeURIComponent(row.publicId)}>
        {row.status === 'SENT' ? 'Проверить перевод' : 'Чек и комиссии'} <Icon name="arrowRight" size={16}/>
      </Link>}
    </div>
  );
};

const CreatorWallet = ({wallet, rows, loading, rowsLoading, rowsError, canPayout, minimum, onOpen, busy, promo}) => {
  const [selected, setSelected] = useState(null);
  const [sector, setSector] = useState(0);
  const {available, held, reserved, split, requests, holds, paid, paidNet} = walletSummary(wallet, rows);
  const tab = selected ?? (held > 0 ? 0 : reserved > 0 ? 1 : paid.length ? 2 : 0);
  const tabs = [['В холде', held, 'clock'], ['Заявки', reserved, 'arrowRight'], ['Выплачено', wallet?.paidOutKopecks, 'check']];
  const requestsButton = React.useRef(null);
  const canShow = canPayout && available != null;
  const [limit, setLimit] = useState(4);
  const items = [holds, requests, paid][tab];
  const change = id => { setSelected(id); setLimit(4); };
  if (loading) return <Skeleton block height={280} radius={22}/>;
  return (
    <div className={s.grid} data-wallet="" aria-busy={busy || undefined}>
      <div className={promo ? `${s.left} ${s.withPromo}` : s.left}>
        <section className={s.card} aria-label="Баланс">
          <Mark/>
          <BalanceChart available={available} held={held} reserved={reserved} canShow={canShow}
            selected={sector} setSelected={setSector}/>
          <span className={s.label}>{canShow ? 'Можно вывести' : 'На балансе'}</span>
          <div className={s.total}><Money value={available}/></div>
          <div className={s.bar} aria-hidden="true">
            {split !== null && split > 0 && <span style={{flex: split}}/>}
            {split !== null && split < 100 && <i style={{flex: 100 - split}}/>}
          </div>
          <div className={s.legend}>
            <span>Баланс <strong>{money(available)}</strong></span>
            <span>В холде <strong>{money(held)}</strong></span>
          </div>
          <div className={s.hint}>{canShow ? <><span className={s.mobileHint}>Минимум {money(minimum)} · Комиссии при оформлении</span>
            <span className={s.desktopHint}>{sector ? 'К выводу доступно только с баланса · ' + money(available) :
              'Нажмите на сектор, чтобы увидеть сумму'}</span></> :
            available == null ? 'Баланс уточняется' : available < minimum ?
              'До минимума осталось ' + money(minimum - available) + ' · Вывод от ' + money(minimum) :
              'Вывод временно недоступен. Обратитесь в поддержку.'}</div>
          {promo}
          <button type="button" className={s.withdraw} onClick={onOpen} disabled={!canShow || busy}>
            Вывести <Icon name="arrowRight" size={19}/>
          </button>
        </section>
      </div>
      <div className={s.right}>
        <div className={s.tabs} role="group" aria-label="Состояние средств">
          {tabs.map(([title,,icon], i) => <button key={title} type="button" aria-pressed={tab === i}
            ref={i === 1 ? requestsButton : undefined}
            aria-controls="wallet-items" onClick={() => change(i)}>
            <Icon name={icon} size={17}/>{title}
          </button>)}
        </div>
        <div className={s.list} id="wallet-items">
          {tab === 0 && <>
            <PanelTotal key="holds" held value={held} count={holds.length}/>
            {!holds.length && <Empty>{held === 0 ? 'Пока нет средств в холде. Здесь появятся начисления за одобренные ролики.' :
              'Разбивка по роликам пока недоступна.'}</Empty>}
            {holds.slice(0,limit).map((item,i) => <HeldVideo key={item.publicId || i} item={item}/>)}
          </>}
          {tab === 1 && <PanelTotal key="requests" value={reserved}/>}
          {tab > 0 && (rowsLoading ? <Skeleton block height={110} radius={16}/> : rowsError ? <Empty>{rowsError}</Empty> : <>
            {tab === 2 && <div className={s.received}><span>Получено после комиссий</span>
              <b>{payoutFee(paidNet)}</b>
              <small>С баланса списано {money(wallet?.paidOutKopecks)} с учётом комиссий.</small>
              {paidNet > 0 && <p className={s.celebrate}>Похвастайся своим друзьям своим доходом!</p>}
            </div>}
            {cents(wallet?.referralEarnedKopecks) > 0 && (
              <details className={s.rewards}>
                <summary>За приглашения за всё время · {money(wallet.referralEarnedKopecks)}</summary>
                <p className={s.note}>Вознаграждения зачисляются на общий баланс без холда. Часть этих денег уже могла попасть в заявки или выплаты.</p>
              </details>
            )}
            {items.length === 0 && <Empty>{tabs[tab][1] === 0 ?
              (tab === 1 ? 'Открытых заявок нет.' : 'Пока нет подтверждённых выплат.') : 'Данные по заявкам обновляются.'}</Empty>}
            {items.slice(0,limit).map(row => <Receipt key={row.publicId} row={row} paid={tab === 2}/>)}
          </>)}
          {items.length > limit && !(tab > 0 && (rowsError || rowsLoading)) &&
            <button type="button" className={s.more} onClick={() => setLimit(n => n + 6)}>Показать ещё</button>}
          {tab === 0 && reserved > 0 && <RequestPreview reserved={reserved} requests={requests}
            ready={!rowsLoading && !rowsError} onOpen={() => { change(1); requestsButton.current?.focus(); }}/>}
        </div>
      </div>
    </div>
  );
};

export default CreatorWallet;
