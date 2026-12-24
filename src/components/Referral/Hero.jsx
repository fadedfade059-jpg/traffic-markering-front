import React, { useEffect, useRef, useState } from 'react';
import Icon from '../shared/Icon/Icon';
import { formatRubles } from '../../shared/money';
import { activeWord, destination, exampleShare, filled, nearest, percent, plural } from './levels.mjs';
import { errorMessage } from '../../shared/auth';
import { copyCreatedLink } from './partnerEntry.mjs';
import styles from './Referral.module.css';

function Ticket() {
  return (
    <svg className={styles.stepsArt} viewBox="0 0 240 216" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g transform="translate(124 111) scale(1.315)" fill="#f4510b">
      <path transform="translate(-47.5 -53.5) rotate(-9)" d="M0-8.6C1.4-3 3-1.6 8.6 0C3 1.5 1.4 3.2 0 8.6C-1.5 3.2-3 1.5-8.6 0C-3-1.6-1.5-3 0-8.6Z"/>
      <g transform="rotate(-9)">
      <path d="M-48-45.3H48C54.4-45.3 59.6-40.1 59.6-33.7V-16C52.3-16 46.5-8.8 46.5 0S52.3 16 59.6 16V33.7C59.6 40.1 54.4 45.3 48 45.3H-48C-54.4 45.3-59.6 40.1-59.6 33.7V16C-52.3 16-46.5 8.8-46.5 0S-52.3-16-59.6-16V-33.7C-59.6-40.1-54.4-45.3-48-45.3Z"/>
      <path d="M-20.9-5.7V22.3M-1.5-14.6V22.3M17.9-23.6V22.3" stroke="#fff9f0" strokeWidth="13.9" strokeLinecap="round" fill="none"/>
      </g></g></svg>
  );
}

function Chain() {
  const id = React.useId();
  return (
    <svg className={styles.mailArt} viewBox="0 0 88 77" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1=".35" y2=".6">
          <stop stopColor="#ffce91"/><stop offset=".18" stopColor="#ff914e"/>
          <stop offset=".65" stopColor="#ff5d10"/><stop offset="1" stopColor="#ec3900"/>
        </linearGradient>
      </defs>
      <g transform="translate(43 37) rotate(-39)" strokeWidth="10" strokeLinecap="round">
        <path d="M-5-13h-23a14 14 0 1 0 0 28h23M6-13h23a14 14 0 1 1 0 28H6M-14 1h29" stroke="#bb3909" transform="translate(0 3)"/>
        <path d="M-5-13h-23a14 14 0 1 0 0 28h23M6-13h23a14 14 0 1 1 0 28H6M-14 1h29" stroke={'url(#' + id + ')'}/>
        <path d="M-9-16h-19q-9 0-13 7M10-16h19q8 0 12 6M-14-2h27" stroke="#ffd398" strokeWidth="1.25"/>
      </g>
    </svg>
  );
}

function NextLevel({ groups, open, finances }) {
  const group = nearest(groups);
  const title = (
    <div className={styles.growCap}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 17 7-6 7 6M5 10l7-6 7 6" />
      </svg>
      {group ? 'Ближайшее повышение' : 'Максимальные ставки'}
    </div>
  );

  if (!group) {
    return (
      <section className={styles.levelHero}>
        <Ticket />
        {title}
        <div className={styles.maxLevels}>
          {groups.map(g => <span key={g.role}><b>{percent(g.rateBps)}</b>{g.labels.title}</span>)}
        </div>
        <h2>Все уровни открыты</h2>
        <p>Вы получаете максимальную долю комиссии Offer в обеих группах.</p>
        <button className={styles.levelExample} onClick={finances}>
          Партнёрские начисления <Icon name="arrowRight" />
        </button>
      </section>
    );
  }
  const { gap, labels, rateBps, next } = group;
  return (
    <section className={styles.levelHero}>
      <Ticket />
      {title}
      <div className={styles.riseRate}>
        <span>{percent(rateBps)}</span>
        <svg className={styles.gainArrow} aria-hidden="true" viewBox="0 0 42 23" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2 11.5h37M29 2l10 9.5L29 21"/></svg>
        <strong>{percent(next.rateBps)}</strong>
      </div>
      <h2>Ещё {gap} {activeWord(gap)} {plural(gap, labels.noun)}</h2>
      <p>{labels.rule}</p>
      <button className={styles.levelExample} onClick={() => open({ type: 'gain', group })}>
        <span>С 10 $ комиссии Offer</span>
        <strong>
          {formatRubles(exampleShare(1000, rateBps))}
          <Icon name="arrowRight" />
          {formatRubles(exampleShare(1000, next.rateBps))}
        </strong>
        <Icon name="chevronRight" />
      </button>
    </section>
  );
}

function Invitation({ url, code, open, createLink }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const timer = useRef(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const copy = async () => {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setCopied(false);
    clearTimeout(timer.current);
    try {
      if (url) {
        await navigator.clipboard.writeText(url);
      } else if (!(await copyCreatedLink(createLink()))) {
        if (mounted.current) setNotice('Ссылка создана. Чтобы скопировать её, нажмите «Копировать ссылку».');
        return;
      }
      if (!mounted.current) return;
      setCopied(true);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch (error) {
      if (!mounted.current) return;
      if (url) open({ type: 'manual' });
      else setNotice(errorMessage(error, 'Не удалось создать ссылку. Попробуйте ещё раз.'));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  return (
    <section className={styles.inviteBlock}>
      <div className={styles.inviteText}>
        <Chain />
        <h2>Реферальная ссылка</h2>
        <p>Одна ссылка для креаторов и рекламодателей.</p>
        {notice && <p className={styles.inviteNotice} role="status">{notice}</p>}
      </div>
      {url ? (
        <>
          <div className={styles.inviteField}>
            <button className={styles.copyPath} onClick={copy} disabled={busy} title="Копировать ссылку" aria-label={'Копировать ссылку ' + url}>
              <Icon name="link" />
              <span className={styles.pathText}>{url.replace(/^https?:\/\//, '').slice(0, -code.length)}<b>{code}</b></span>
            </button>
            <button className={styles.goInvite} onClick={() => open({ type: 'preview' })} aria-label="Посмотреть приглашение" title="Посмотреть приглашение">
              <Icon name="arrowRight" />
            </button>
          </div>
          <div className={styles.inviteButtons}>
            <button className={styles.copyAction} data-copied={copied} onClick={copy} disabled={busy} aria-live="polite">
              <Icon name={copied ? 'check' : 'copy'} /> {busy ? 'Копируем…' : copied ? 'Скопировано' : 'Копировать ссылку'}
            </button>
            <button className={styles.msgAction} onClick={() => open({ type: 'share' })}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 3 3 10.3l7 3.1L13.5 21 21 3Z M10 13.4 21 3" />
              </svg>
              Пригласить
            </button>
          </div>
        </>
      ) : (
        <div className={styles.inviteButtons}>
          <button type="button" className={styles.copyAction} onClick={copy} disabled={busy} aria-live="polite">
            <Icon name="link" /> {busy ? 'Создаём ссылку…' : 'Создать и скопировать'}
          </button>
        </div>
      )}
    </section>
  );
}

function StepMark({ current, passed }) {
  if (passed) return <Icon name="check" size={14} />;
  return (
    <svg viewBox="0 0 24 24" width={current ? 16 : 13} height={current ? 16 : 13}
      fill={current ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden="true">
      <path d={current ? 'M12 2l3.1 6.4 7 1-5 5 1.1 7-6.2-3.3-6.2 3.3 1.1-7-5-5 7-1Z' : 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2m1 0V7a5 5 0 1 1 10 0v3m-5 4v3'} />
    </svg>
  );
}

function Path({ group, open }) {
  const { role, labels, current, levels, gap, next, activeCount, legacy } = group;
  return (
    <section className={styles.pathCard}>
      <div className={styles.spread}>
        <h2 className={styles.kind}>
          <span className={styles.kindIcon} data-role={role}><Icon name={role === 'CREATOR' ? 'user' : 'wallet'} /></span>
          {labels.title}
        </h2>
        <button className={styles.textLink} onClick={() => open({ type: 'calculator', group })}>
          Расчёт <Icon name="chevronRight" size={15} />
        </button>
      </div>
      <ol className={styles.milestones} style={{ '--qty': levels.length }}>
        {levels.map(({ threshold, rateBps }, i) => (
          <li key={rateBps} aria-current={i === current ? 'step' : undefined}
            className={i === current ? styles.here : i < current ? styles.passed : ''}>
            <b>{percent(rateBps)}</b>
            <div className={styles.point}>
              {i < levels.length - 1 && <span className={styles.segment}><i style={{ width: filled(group, i) + '%' }} /></span>}
              <span className={styles.circle}><StepMark current={i === current} passed={i < current} /></span>
            </div>
            <small>{legacy && i === current ? 'Сохранено' : threshold ? threshold + ' ' + activeWord(threshold) : 'Старт'}</small>
          </li>
        ))}
      </ol>
      <div className={styles.pathEnd}>
        <div>
          <b>{next ? 'Ещё ' + gap + ' ' + activeWord(gap) + ' до ' + percent(next.rateBps) : legacy ? 'Ставка сохранена' : 'Высший уровень'}</b>
          <small>{labels.action}</small>
        </div>
        <strong>{activeCount}{next && <em> / {next.threshold}</em>}</strong>
      </div>
    </section>
  );
}

export default function Hero({ partner, groups, url, createLink, open, finances }) {
  return (
    <>
      <div className={styles.headlineV2}>
        <div>
          <div className={styles.vCap}>Партнёрская программа</div>
          <h1>Мои уровни</h1>
        </div>
        <button className={styles.earnBox} onClick={finances} title="История партнёрских начислений">
          <span className={styles.earnIcon}><Icon name="wallet" /></span>
          <span className={styles.earnName}>
            <small>Зачислено за всё время</small>
            <span>{partner.ownerName} · {destination(partner.ownerRole).account}</span>
          </span>
          <b>{formatRubles(partner.earnedKopecks)}</b>
          <Icon name="chevronRight" />
        </button>
      </div>
      <div className={styles.topPair}>
        <NextLevel groups={groups} open={open} finances={finances} />
        <Invitation url={url} code={partner.code} open={open} createLink={createLink} />
      </div>
      <div className={styles.paths}>
        {groups.map(g => <Path key={g.role} group={g} open={open} />)}
      </div>
    </>
  );
}
