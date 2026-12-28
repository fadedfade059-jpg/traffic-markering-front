import React, { useRef } from 'react';
import { cleanRules, MAX_RULES, MAX_RULE_LENGTH, ruleError } from '../../shared/creatorRules.mjs';
import { parseIntInput } from '../../shared/money';
import { RulesButton } from '../shared/CreatorRules/CreatorRules';
import Icon from '../shared/Icon/Icon';
import ui from '../../shared/ui.module.css';
import styles from './CreatorRulesEditor.module.css';

export const previewRules = (form) => ({
  creatorRules: cleanRules(form.creatorRules),
  minPaidViews: parseIntInput(form.minPaidViews),
  maxPaidViews: parseIntInput(form.maxPaidViews),
  minVideoSeconds: parseIntInput(form.minVideoSeconds),
});

export default function CreatorRulesEditor({ editor }) {
  const { form, setCreatorRules } = editor;
  const rules = form.creatorRules || [];
  const preview = previewRules(form);
  const error = ruleError(rules) || editor.errors.creatorRules;
  const rows = useRef(null);
  const add = () => {
    setCreatorRules([...rules, '']);
    requestAnimationFrame(() => rows.current?.lastElementChild?.querySelector('textarea')?.focus());
  };

  return (
    <section className={styles.box} aria-label="Правила для креаторов">
      <div className={styles.bar}>
        <h3 className={styles.title}><Icon name="rules" /> Правила для креаторов</h3>
        <RulesButton campaign={preview} label="Предпросмотр" returnLabel="Вернуться к редактированию" />
      </div>
      <p className={ui.hint}>
        Один пункт — одно условие. Креаторы увидят список перед описанием и при подаче ролика.
        Выделяйте важное **двумя звёздочками**. Длину и пороги просмотров берём из настроек.
      </p>
      <ol ref={rows} className={styles.rows}>
        {rules.map((rule, index) => (
          <li key={index} className={styles.row}>
            <span className={styles.number}>{index + 1}</span>
            <div>
              <textarea name="creatorRules" rows={2} disabled={editor.saving} className={ui.textarea}
                aria-label={'Правило ' + (index + 1)}
                placeholder="Разместите баннер в первой половине ролика"
                value={rule} aria-invalid={rule.trim().length > MAX_RULE_LENGTH}
                onChange={(e) => setCreatorRules(rules.map((old, i) => i === index ? e.target.value : old))} />
              <span className={styles.counter}>{rule.trim().length} / {MAX_RULE_LENGTH}</span>
            </div>
            <button type="button" className={styles.remove} disabled={editor.saving} aria-label={'Удалить правило ' + (index + 1)}
              onClick={() => setCreatorRules(rules.filter((_, i) => i !== index))}>
              <Icon name="close" size={18} />
            </button>
          </li>
        ))}
      </ol>
      {error && <span role="alert" className={ui.errorText}>{error}</span>}
      <div className={styles.bar}>
        <button type="button" className={ui.btnSecondary} disabled={editor.saving || rules.length >= MAX_RULES} onClick={add}>
          + Добавить правило
        </button>
        <span className={ui.hint}>{rules.length} / {MAX_RULES}</span>
      </div>
    </section>
  );
}
