import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Icon from '../shared/Icon/Icon';
import { formatDate } from '../../shared/dictionaries';
import { useSession } from '../../shared/session';
import { formatRubles } from '../../shared/money';
import { destination, exampleShare, percent, plural, preview, roles } from './levels.mjs';
import styles from './Referral.module.css';

const titles = {
  gain: 'Как вырастет доход',
  rules: 'Как это работает',
  calculator: 'Калькулятор дохода',
  person: 'Приглашённый участник',
  reward: 'Партнёрское начисление',
  share: 'Пригласить в Offer',
  preview: 'Ваше приглашение',
  manual: 'Ваша ссылка',
  help: 'Помочь с первым шагом',
};

function Line({ label, children }) {
  return <div className={styles.line}><span>{label}</span><b>{children}</b></div>;
}

function Calculator({ group, commissionPercent }) {
  const [amount, setAmount] = useState('100');
  const [rate, setRate] = useState(group.rateBps);
  const result = preview(amount, commissionPercent, rate);
  return (
    <>
      <p>{group.role === 'CREATOR' ? 'Вывод заработка за ролики' : 'Пополнение кошелька'} · комиссия Offer {percent(Math.round(commissionPercent * 100))}</p>
      <label className={styles.input}>
        Сумма операции в долларах
        <input inputMode="decimal" maxLength={13} value={amount} aria-invalid={!result} onChange={event => setAmount(event.target.value)} />
      </label>
      <div className={styles.choice} role="group" aria-label="Доля комиссии">
        {group.levels.map(level => (
          <button key={level.rateBps} aria-pressed={rate === level.rateBps} onClick={() => setRate(level.rateBps)}>
            {percent(level.rateBps)}
          </button>
        ))}
      </div>
      <div className={styles.output} aria-live="polite">
        {result ? (
          <>
            <Line label="Комиссия Offer">{formatRubles(result.commission)}</Line>
            <Line label={'Ваша доля · ' + percent(rate)}>{formatRubles(result.reward)}</Line>
          </>
        ) : 'Введите положительную сумму с точностью до цента.'}
      </div>
      <p>Пример для одной операции. Сетевая плата и партнёрские бонусы не участвуют в расчёте. Доля округляется вниз до цента.</p>
    </>
  );
}

function Rules({ group, open, partner }) {
  return (
    <>
      <p>Креатор и рекламодатель могут пригласить друг друга по одной ссылке. Роль приглашённого определяет группу и ставку. У групп отдельные уровни за всё время.</p>
      <h3>Когда засчитываем участника</h3>
      <p>{group.labels.rule} Повторные действия одного человека не повышают уровень. Учитываем только новые аккаунты.</p>
      <div className={styles.output}>
        {group.levels.map(level => (
          <Line key={level.rateBps} label={level.threshold ? 'От ' + level.threshold + ' ' + plural(level.threshold, ['активного', 'активных', 'активных']) : 'Со старта'}>
            {percent(level.rateBps)}{level.rateBps === group.rateBps && ' · сейчас'}
          </Line>
        ))}
      </div>
      {group.legacy && <p>За вами сохранена прежняя ставка для рекламодателей.</p>}
      <h3>Когда начисляем деньги</h3>
      <p>{group.labels.earnings} Ставка фиксируется при подтверждении операции. Повышение не меняет прошлые начисления.</p>
      <div className={styles.output}><Line label="Куда поступает доход">{destination(partner.ownerRole).account}</Line></div>
      <button className={styles.primary} onClick={() => open({ type: 'calculator', group })}>Рассчитать доход</button>
    </>
  );
}

function Gain({ group, open, canInvite }) {
  const now = exampleShare(1000, group.rateBps);
  const future = exampleShare(1000, group.next.rateBps);
  return (
    <>
      <h3>{group.labels.title}</h3>
      <p>Активных участников — {group.activeCount} из {group.next.threshold}. {group.labels.rule}</p>
      <div className={styles.output}>
        <Line label="Комиссия Offer в примере">{formatRubles(1000)}</Line>
        <Line label={'Сейчас · ' + percent(group.rateBps)}>{formatRubles(now)}</Line>
        <Line label={'После повышения · ' + percent(group.next.rateBps)}>{formatRubles(future)}</Line>
        <Line label="Прибавка">+{formatRubles(future - now)}</Line>
      </div>
      <p>{group.labels.earnings} Прошлые начисления не пересчитываются.</p>
      <button className={styles.primary} onClick={() => open({ type: 'calculator', group })}>Рассчитать свою сумму</button>
      {canInvite && (
        <button className={styles.secondary} onClick={() => open({ type: 'share', group })}>
          {group.role === 'CREATOR' ? 'Пригласить креатора' : 'Пригласить рекламодателя'}
        </button>
      )}
    </>
  );
}

function Reward({ reward, open, partner }) {
  const person = partner.referrals.find(row => row.referralId === reward.referralId);
  const { hasTab } = useSession();
  const target = destination(partner.ownerRole, hasTab);
  return (
    <>
      <h3>{reward.referralName} · {reward.sourceTypeDescription}</h3>
      <p>{roles[reward.role].name} · {formatDate(reward.createdAt)} · № {reward.publicId}</p>
      <div className={styles.output}>
        <Line label="Комиссия Offer для расчёта">{formatRubles(reward.commissionKopecks)}</Line>
        <Line label="Ставка на дату операции">{percent(reward.rateBps)}</Line>
        <Line label={formatRubles(reward.commissionKopecks) + ' × ' + percent(reward.rateBps)}>+{formatRubles(reward.rewardKopecks)}</Line>
      </div>
      <p>Доля округляется вниз до цента. Плата за сеть и партнёрские бонусы исключены.</p>
      <div className={styles.output}>
        <Line label="Получатель">{partner.ownerName}</Line>
        <Line label="Куда зачислено">{target.account}</Line>
        {reward.sourcePublicId && <Line label="Основание">{reward.sourcePublicId}</Line>}
      </div>
      {target.url && (
        <Link to={target.url + '/' + encodeURIComponent(reward.publicId)} className={styles.primary}>
          Открыть в финансах <Icon name="arrowRight" size={16} />
        </Link>
      )}
      {person && <button className={styles.secondary} onClick={() => open({ type: 'person', person })}>Все действия участника</button>}
    </>
  );
}

function Person({ person, partner, open }) {
  const receipts = partner.rewards.filter(row => row.referralId === person.referralId);
  const labels = roles[person.role];
  return (
    <>
      <h3>{person.name} · {labels.name}</h3>
      <div className={styles.output}>
        <Line label="Регистрация">{formatDate(person.joinedAt)}</Line>
        <Line label={labels.action}>{formatDate(person.activeAt) || 'Ожидается'}</Line>
        <Line label="Ваш доход">{formatRubles(person.earnedKopecks)}</Line>
      </div>
      {!person.activeAt && (
        <button className={styles.secondary} onClick={() => open({ type: 'help', group: partner.groups.find(g => g.role === person.role) })}>
          Помочь сделать первый шаг
        </button>
      )}
      <h3>Начисления</h3>
      {!receipts.length && <p>{labels.earnings}</p>}
      {receipts.map(reward => (
        <button key={reward.publicId} className={styles.receipt} onClick={() => open({ type: 'reward', reward })}>
          <span>{reward.sourceTypeDescription}<small>{formatDate(reward.createdAt)}</small></span>
          <b>+{formatRubles(reward.rewardKopecks)}</b>
          <Icon name="chevronRight" size={16} />
        </button>
      ))}
    </>
  );
}

function Message({ type, group, url, close }) {
  const field = useRef(null);
  const general = 'В Offer можно зарабатывать на коротких роликах или размещать рекламу своего бренда. Выбери подходящую роль при регистрации.';
  const invitation = (group?.labels.invitation || general) + '\n\n' + url +
    '\n\nЯ получу часть комиссии Offer за подтверждённые операции. Для тебя стоимость не меняется.';
  const [content, setContent] = useState(type === 'manual' ? url : type === 'help' ? group.labels.tip : invitation);
  const [fallback, setFallback] = useState(type === 'manual');
  useEffect(() => {
    if (fallback) {
      field.current.focus();
      field.current.select();
    }
  }, [fallback]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      close();
      toast.success('Скопировано');
    } catch {
      setFallback(true);
      field.current?.select();
    }
  };
  return (
    <>
      <p>{type === 'help' ? 'Отправьте подсказку тем, кто уже зарегистрировался.' : 'Ссылка подходит для обеих ролей. Приглашённый сам выберет роль при регистрации.'}</p>
      <textarea className={styles.message} aria-label="Текст для копирования" ref={field} rows={type === 'manual' ? 3 : 8}
        value={content} onChange={event => setContent(event.target.value)} readOnly={type === 'manual'} />
      {fallback && <p role="status">Выделите текст и скопируйте его вручную.</p>}
      {type !== 'manual' && <button disabled={!content.trim()} className={styles.primary} onClick={copy}><Icon name="copy" size={16} />Копировать текст</button>}
    </>
  );
}

export default function PartnerDialog({ modal, partner, url, open, close }) {
  const popup = useRef(null);
  const { type } = modal;
  const [selected, setSelected] = useState(modal.group?.role ?? (type === 'share' ? 'ALL' : 'CREATOR'));
  const current = partner.groups.find(g => g.role === selected);
  const groups = type === 'share' ? [{ role: 'ALL', labels: { title: 'Для всех' } }, ...partner.groups] : partner.groups;

  useEffect(() => {
    const dialog = popup.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog className={styles.dialog} aria-labelledby="partner-dialog-title" ref={popup}
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className={styles.dialogHead}>
        <h2 id="partner-dialog-title">{titles[type]}</h2>
        <button onClick={close} aria-label="Закрыть"><Icon name="close" size={20} /></button>
      </div>
      <div className={styles.content}>
        {['rules', 'calculator', 'share', 'help'].includes(type) && (
          <div className={styles.choice} role="group" aria-label="Группа приглашённых">
            {groups.map(g => <button key={g.role} aria-pressed={selected === g.role} onClick={() => setSelected(g.role)}>{g.labels.title}</button>)}
          </div>
        )}
        {type === 'rules' && <Rules group={current} open={open} partner={partner} />}
        {type === 'calculator' && <Calculator key={selected} group={current} commissionPercent={partner.commissionPercent} />}
        {type === 'gain' && <Gain group={current} open={open} canInvite={Boolean(url)} />}
        {type === 'person' && <Person person={modal.person} partner={partner} open={open} />}
        {type === 'reward' && <Reward reward={modal.reward} partner={partner} open={open} />}
        {['preview', 'manual', 'help', 'share'].includes(type) && <Message key={selected} type={type} group={type === 'preview' ? null : current} url={url} close={close} />}
      </div>
    </dialog>
  );
}
