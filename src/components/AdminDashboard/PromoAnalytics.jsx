import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { errorMessage } from '../../shared/auth';
import { operationStatusLabel } from '../../shared/dictionaries';
import { formatRubles, formatViews } from '../../shared/money';
import { payoutDate } from '../../shared/payoutQueue.mjs';
import { useSession } from '../../shared/session';
import Icon from '../shared/Icon/Icon';
import { Retry } from './Desk';
import { afterRewards } from './promoAdmin.mjs';
import ui from '../../shared/ui.module.css';
import css from './PromoCodes.module.css';

const money = n => Number.isSafeInteger(n) ? formatRubles(n) : '—';
const count = n => Number.isSafeInteger(n) && n >= 0 ? formatViews(n) : '—';
const percent = (part, total) => Number.isSafeInteger(part) && Number.isSafeInteger(total) && total > 0
  ? (part / total).toLocaleString('ru-RU', { style: 'percent', maximumFractionDigits: 1 }) : '—';
const roleName = role => ({ CREATOR: 'Креатор', CUSTOMER: 'Рекламодатель' })[role] ?? '—';

function Facts({ title, facts }) {
  return (
    <section>
      <h5>{title}</h5>
      <dl className={css.metrics}>
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </section>
  );
}

function Metrics({ data: m, creator, source }) {
  return (
    <div className={css.role}>
      <h4>{creator ? 'Креаторы' : 'Рекламодатели'}</h4>
      {!m ? <p className={css.note}>Статистика пока недоступна.</p> : <>
        <Facts title="Активации" facts={[
          ['Применили код', count(m.activated)],
          ['С подстановкой из ссылки', count(m.fromLink)],
          ['Регистрации по выбранному источнику', source ? count(m.attributed) : 'Без привязки'],
          ['Пришли через партнёра', count(m.invited)],
          ...(creator ? [
            ['Подали хотя бы один ролик', count(m.submitted)],
            ['Есть одобренный ролик', count(m.approved)],
            ['Вывод стал доступен', count(m.eligible)],
          ] : []),
          [creator ? 'Запросили вывод' : 'Запросили пополнение', count(m.requested)],
          [creator ? 'Завершили вывод' : 'Пополнили баланс', count(m.completed)],
          ['Доля от активаций', percent(m.completed, m.activated)],
          ['Завершили две операции или больше', count(m.repeatUsers)],
          ['Доля повторных среди завершивших', percent(m.repeatUsers, m.completed)],
          ['Воспользовались скидкой', count(m.discountedUsers)],
        ]} />
        <Facts title="Состояние скидки сейчас" facts={[
          ...(creator ? [['Срок ещё не начался', count(m.waiting)]] : []),
          ['Скидка доступна', count(m.active)],
          [creator ? 'Лимит исчерпан' : 'Скидка использована', count(m.exhausted)],
          ...(creator ? [['Истёк срок', count(m.expired)]] : []),
          ['Отклонены после проверки', count(m.declined)],
        ]} />
        <Facts title="Суммы скидок" facts={[
          ['Использовано', money(m.usedKopecks)],
          ['Средняя скидка на получателя', m.discountedUsers > 0 ?
            money(Math.round(m.usedKopecks / m.discountedUsers)) : '—'],
          ['Зарезервировано', money(m.reservedKopecks)],
          ['Снято с резерва при отмене, отказе или истечении', money(m.returnedKopecks)],
          ...(creator ? [['Остаток', money(m.remainingKopecks)], ['С истёкшим сроком', money(m.expiredKopecks)]] : []),
        ]} />
        <Facts title={creator ? 'Подтверждённые выводы' : 'Успешные пополнения'} facts={[
          [creator ? 'Списано с баланса' : 'Поступило на баланс', money(m.volumeKopecks)],
          ['Из них первые операции', money(m.firstVolumeKopecks)],
          ['Удержано комиссий OFFER', money(m.feeKopecks)],
          ['Вознаграждения партнёрам', money(m.referralKopecks)],
          ['Комиссия после вознаграждений', money(afterRewards(m))],
        ]} />
        <Facts title="Попытки за период" facts={[
          ['Повторные', count(m.duplicates)],
          ['Аккаунт не подходит', count(m.ineligible)],
        ]} />
      </>}
    </div>
  );
}

function Reviews({ code, rows, api, onChange }) {
  const [decision, setDecision] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const confirm = async () => {
    if (!decision || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await api.review(code, decision.id, decision.approve);
      toast.success(decision.approve ? 'Скидка разрешена для проверенных реквизитов' : 'Скидка отключена', { id: 'promo-feedback' });
      onChange();
    } catch (e) {
      setDecision(null);
      setError(errorMessage(e, 'Не удалось подтвердить решение. Проверьте текущий статус.'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <div className={css.reviews}>
      <h4>Проверка скидок · {count(rows.length)}</h4>
      {!rows.length ? <p className={css.note}>Нет ожидающих решений.</p> : <>
        <p className={css.note}>Совпали реквизиты вывода. Можно разрешить скидку для проверенных реквизитов до конца срока или отключить её. Решение не меняет заработок и не отправляет деньги.</p>
        {error && <Retry onRetry={onChange}>{error}</Retry>}
        {rows.map(row => (
          <div className={css.review} key={row.id}>
            <strong>{roleName(row.role)} · аккаунт № {row.userId}</strong>
            <div className={css.subtle}>Других участников с теми же реквизитами · {count(row.matches)}</div>
            <div className={css.subtle}>На проверке с {payoutDate(row.createdAt)} · скидка до {payoutDate(row.expiresAt)}</div>
            {decision?.id === row.id ?
              <div className={css.actions}>
                <span>{decision.approve ? 'Разрешить скидку на эти реквизиты?' : 'Отключить скидку для этого аккаунта?'}</span>
                <button type="button" className={decision.approve ? ui.btnPrimary : ui.btnDanger} disabled={busy} onClick={confirm}>Подтвердить</button>
                <button type="button" className={ui.btnSecondary} disabled={busy} onClick={() => setDecision(null)}>Отмена</button>
              </div> :
              <div className={css.actions}>
                {[true, false].map(approve => <button key={String(approve)} type="button"
                  disabled={busy || !!error || !!decision} className={approve ? ui.btnSecondary : ui.btnDanger}
                  onClick={() => setDecision({ id: row.id, approve })}>
                  {approve ? 'Разрешить скидку' : 'Отключить скидку'}
                </button>)}
              </div>}
          </div>
        ))}
      </>}
    </div>
  );
}

function Operations({ rows }) {
  const { hasTab } = useSession();
  const labels = ['Заявка', 'Подана, МСК', 'Роль', 'Статус', 'Сумма', 'Скидка', 'Комиссия OFFER', 'Партнёрам'];
  return (
    <details className={css.operations}>
      <summary>Последние операции · {rows.length}{rows.length === 50 && ' (показаны последние 50)'}</summary>
      {!rows.length ? <p className={css.note}>Пока нет операций.</p> : <div className={ui.tableWrap}>
        <table className={ui.table} aria-label="Последние операции с промокодом">
          <thead><tr>{labels.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{rows.map((row, i) => <tr key={row.publicId ?? i}>
            {[
              row.publicId && hasTab('OPERATIONS') ?
                <Link to={'/app/finance/operations/' + encodeURIComponent(row.publicId)} className={ui.linkAccent}>{row.publicId}</Link>
                : row.publicId ?? '—',
              payoutDate(row.createdAt), roleName(row.role),
              operationStatusLabel(row.role === 'CUSTOMER' ? 'TOP_UP' : 'PAYOUT', row.status) ?? '—',
              money(row.amountKopecks), money(row.discountKopecks), money(row.commissionKopecks), money(row.referralKopecks),
            ].map((value, index) => <td data-label={labels[index]} key={labels[index]}>{value}</td>)}
          </tr>)}</tbody>
        </table>
      </div>}
    </details>
  );
}

export default function PromoAnalytics({ row, api, days }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = () => { setReport(null); setError(''); setRevision(n => n + 1); };
  useEffect(() => {
    let current = true;
    api.report(row.code, days).then(data => { if (current) setReport(data); })
      .catch(e => { if (current) setError(errorMessage(e, 'Не удалось загрузить аналитику промокода')); });
    return () => { current = false; };
  }, [api, row.code, days, revision]);

  if (error) return <Retry onRetry={refresh}>{error}</Retry>;
  if (!report) return <p className={css.note} role="status">Загружаем аналитику промокода…</p>;
  return (
    <div className={css.detail}>
      <div className={css.heading}>
        <h4>Аналитика · {row.code}</h4>
        <button type="button" className={ui.btnSecondary} onClick={refresh}>
          <Icon name="refresh" size={16}/> Обновить отчёт
        </button>
      </div>
      <p className={css.note}>В отчёте участники, которые применили код за выбранный период, и их операции после активации. Повторные попытки и неподходящие аккаунты считаем по дате попытки.</p>
      {row.creators && row.customers && report.creators && report.customers &&
        <dl className={css.facts}>
          <div><dt>Всего активаций</dt><dd>{count(report.creators.activated + report.customers.activated)}</dd></div>
          <div><dt>Скидки по обеим ролям</dt><dd>{money(report.creators.usedKopecks + report.customers.usedKopecks)}</dd></div>
          <div><dt>Скидки в резерве</dt><dd>{money(report.creators.reservedKopecks + report.customers.reservedKopecks)}</dd></div>
          <div><dt>Комиссия до вознаграждений</dt><dd>{money(report.creators.feeKopecks + report.customers.feeKopecks)}</dd></div>
        </dl>}
      <Reviews code={row.code} rows={report.reviews} api={api} onChange={refresh}/>
      <div className={css.columns}>
        {row.creators && <Metrics data={report.creators} source={row.sourceCode} creator/>}
        {row.customers && <Metrics data={report.customers} source={row.sourceCode}/>}
      </div>
      <p className={css.note}>Регистрация по источнику, переход по ссылке с кодом и приглашение партнёра могут совпадать. Комиссия после вознаграждений не учитывает прочие расходы.</p>
      <Operations rows={report.operations}/>
    </div>
  );
}
