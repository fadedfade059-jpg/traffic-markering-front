import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cleanRules, ruleParts } from '../../../shared/creatorRules.mjs';
import { campaignRequirements, pluralize } from '../../../shared/requirements';
import ui from '../../../shared/ui.module.css';
import Icon from '../Icon/Icon';
import styles from './CreatorRules.module.css';

const titles = { views: 'Минимум для оплаты', length: 'Длина ролика', maxViews: 'Лимит за ролик' };
export const isRuleFact = ({ key }) => Object.hasOwn(titles, key);
const countLabel = (n) => n + ' ' + pluralize(n, ['пункт', 'пункта', 'пунктов']);

export const hasRules = (campaign) =>
  cleanRules(campaign?.creatorRules).length > 0 || campaignRequirements(campaign).some(isRuleFact);

export default function CreatorRules({ campaign, compact = false, onClose }) {
  const [expanded, setExpanded] = useState(true);
  const rules = cleanRules(campaign?.creatorRules);
  const facts = campaignRequirements(campaign).filter(isRuleFact);
  if (!rules.length && !facts.length) return null;
  const title = (
    <>
      <span className={styles.mark}><Icon name="rules" size={22} /></span>
      <span className={styles.heading}>
        Правила оффера
        {!expanded && <small>{[rules.length ? countLabel(rules.length) : '', ...facts.map((f) => f.short)].filter(Boolean).join(' · ')}</small>}
      </span>
    </>
  );

  return (
    <section className={styles.panel} data-compact={compact} aria-label="Правила оффера">
      {onClose ? (
        <div className={styles.head}>
          {title}
          <button type="button" className={styles.close} aria-label="Закрыть" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
      ) : (
        <h2 className={styles.top}>
          <button type="button" className={styles.head} aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}>
            {title}<Icon name="chevronDown" className={styles.toggle} />
          </button>
        </h2>
      )}
      {expanded && (
        <div className={styles.content}>
          {facts.length > 0 && (
            <dl className={styles.facts}>
              {facts.map((fact) => (
                <div key={fact.key} title={fact.hint}>
                  <dt>{titles[fact.key]}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {rules.length > 0 && (
            <ol className={styles.list}>
              {rules.map((rule, index) => (
                <li key={index}>
                  <span className={styles.number} aria-hidden="true">{index + 1}</span>
                  <span>{ruleParts(rule).map((part, i) => i % 2 ? <strong key={i}>{part}</strong> : part)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}

function RulesDialog({ campaign, onDismiss, returnLabel }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return createPortal(
    <dialog aria-label="Правила оффера" className={styles.dialog} ref={ref}
      onCancel={onDismiss} onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}>
      <CreatorRules campaign={campaign} onClose={onDismiss} />
      <div className={styles.footer}>
        <button type="button" className={ui.btnPrimary + ' ' + ui.btnBlock} onClick={onDismiss}>
          {returnLabel}
        </button>
      </div>
    </dialog>, document.body
  );
}

export function RulesButton({ campaign, label = 'Правила оффера', returnLabel = 'Вернуться к заявке' }) {
  const [open, setOpen] = useState(false);
  if (!hasRules(campaign)) return null;
  return (
    <>
      <button type="button" className={styles.openButton} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="rules" size={18} /> {label} <Icon name="chevronRight" size={16} />
      </button>
      {open && <RulesDialog campaign={campaign} onDismiss={() => setOpen(false)} returnLabel={returnLabel} />}
    </>
  );
}
