import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../../shared/auth';
import { formatRubles as money, formatViews as count } from '../../shared/money';
import { payoutFee as net } from '../../shared/payout.mjs';
import { PAYOUT_NOTIFICATIONS } from '../../shared/payoutTiming.mjs';
import Icon from '../shared/Icon/Icon';
import { Retry } from './Desk';
import { deadlineBasis, payoutDay, payoutReport, payoutTime } from './payoutInsights.mjs';
import ui from '../../shared/ui.module.css';
import css from './Payouts.module.css';

const QUEUE = '/app/finance/payouts';

function Rows({ title, headers, rows, limit = 4 }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <div className={ui.tableWrap}>
        <table className={ui.table} aria-label={title}>
          <thead><tr>{headers.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>
            {(expanded ? rows : rows.slice(0, limit)).map(({ key, cells }) => (
              <tr key={key}>
                {cells.map((cell, index) => <td data-label={headers[index]} key={headers[index]}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <button type="button" className={css.expand} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Свернуть' : 'Показать ещё ' + count(rows.length - limit)}
        </button>
      )}
    </>
  );
}

function Total({ label, value, highlight }) {
  return (
    <div className={`${ui.card} ${highlight ? css.alert : ''}`}>
      <span>{label}</span>
      <strong>{net(value.netKopecks)}</strong>
      <span>Заявок — {count(value.count)} · до комиссий {money(value.grossKopecks)}</span>
    </div>
  );
}

function ReferralPayouts({ data }) {
  const share = total => Number.isSafeInteger(total.referralKopecks) && total.referralKopecks >= 0 &&
    total.referralKopecks <= total.grossKopecks ? money(total.referralKopecks) : 'Нет разбивки';
  return (
    <section className={ui.card} aria-label="Реферальные вознаграждения">
      <h3>Доход креаторов за приглашения</h3>
      <div className={css.panels}>
        <div>
          <strong>Сейчас в заявках</strong>
          <dl>
            <div><dt>Ждут отправки</dt><dd>{share(data.pending)}</dd></div>
            <div><dt>Отправлены, ждут подтверждения</dt><dd>{share(data.sent)}</dd></div>
          </dl>
        </div>
        <div>
          <strong>За выбранный период</strong>
          <dl>
            <div><dt>Зачислено на кошельки за приглашения</dt>
              <dd>{Number.isSafeInteger(data.referralEarnedKopecks) && data.referralEarnedKopecks >= 0
                ? money(data.referralEarnedKopecks) : 'Нет данных'}</dd></div>
            <div><dt>В подтверждённых заявках по дате подачи</dt><dd>{share(data.submittedConfirmed)}</dd></div>
          </dl>
        </div>
      </div>
      <p className={css.note}>Зачисления считаем по дате поступления. В заявках показана доля за приглашения до комиссий.
        Она уже входит в сумму заявки. Если хотя бы по одной заявке в группе нет полного состава, долю не показываем.</p>
    </section>
  );
}

function Schedule({ report, pending }) {
  if (!pending.count) return null;
  return (
    <section className={ui.card}>
      <div className={css.heading}>
        <h3>Ближайшие сроки отправки</h3>
        <span className={css.note}>В списке {count(report.urgent.length)} из {count(pending.count)} заявок</span>
      </div>
      <p className={css.note}>На перевод даётся 72 часа с подачи заявки. Считаются все календарные дни, включая выходные.</p>
      <Rows title="Ближайшие сроки отправки" limit={3}
        headers={['Заявка', 'В работе', 'Начало отсчёта', 'Срок отправки', 'К переводу']}
        rows={report.urgent.map(row => ({
          key: row.publicId,
          cells: [
            <Link className={css.link} to={QUEUE + '/' + encodeURIComponent(row.publicId)}>№ {row.publicId}</Link>,
            row.claimed ? 'Взята' : 'Свободна',
            deadlineBasis(row),
            row.overdue ? <strong className={css.danger}>Просрочена · {payoutTime(row.dueAt)}</strong> : payoutTime(row.dueAt),
            net(row.netKopecks),
          ],
        }))} />
      <details className={css.details}>
        <summary>Все ожидающие отправки по дням</summary>
        <Rows title="Сроки всех ожидающих отправки заявок по Москве"
          headers={['Дата срока', 'Заявок', 'До комиссий', 'К переводу']}
          rows={report.deadlines.map(({ date, pending: v }) => ({
            key: date, cells: [payoutDay(date), count(v.count), money(v.grossKopecks), net(v.netKopecks)],
          }))} />
      </details>
    </section>
  );
}

function Telegram({ chatLinked, linkedChats }) {
  return (
    <aside className={`${ui.card} ${css.telegram}`}>
      <div>
        <h3>Уведомления в Telegram</h3>
        <p className={css.note}>
          {chatLinked == null ? 'Статус вашего чата неизвестен' : chatLinked ? 'Ваш чат подключён' : 'Ваш чат не подключён'}
          {' · '}Всего чатов выплат — {count(linkedChats)}. Команда <b>/payouts</b> в боте модерации открывает очередь.
        </p>
        <p className={css.note}>{PAYOUT_NOTIFICATIONS}</p>
        <details>
          <summary>Кто может подключиться и как это сделать</summary>
          <p className={css.note}>
            Менеджеры финансов, администраторы и супер-администраторы подключают личный чат каждый в своём кабинете.
            В разделе «Выплаты» нажмите «Подключить Telegram», запустите бота и введите код на сайте.
          </p>
        </details>
      </div>
      <Link to={QUEUE} className={ui.btnSecondary}>Настроить уведомления</Link>
    </aside>
  );
}

function Balances({ data: d, report }) {
  const first = report.firstCrossing;
  return (
    <>
      <div className={css.panels}>
        <section className={ui.card}>
          <h3>На кошельках креаторов</h3>
          <strong>{money(d.walletKopecks)}</strong>
          <p className={css.note}>Включает доход за приглашения. Средства в заявках уже вычтены.</p>
          <dl>
            <div><dt>Могут подать заявку</dt><dd>{count(d.eligibleWallets)} чел.</dd></div>
            <div><dt>Их баланс до комиссий</dt><dd>{money(d.eligibleKopecks)}</dd></div>
            <div><dt>На заблокированных кошельках</dt><dd>{money(d.blockedWalletKopecks)}</dd></div>
          </dl>
          <p className={css.note}>Минимум вывода — {money(d.minimumKopecks)}. Суммы должно хватить и на комиссии.</p>
        </section>
        <section className={ui.card}>
          <h3>Осталось зачислить за ролики</h3>
          <strong>{money(d.uncreditedKopecks)}</strong>
          <p className={css.note}>
            Начисления удерживаются {count(report.holdHours)} часов после одобрения ролика.
            Каждую минуту система проверяет, истёк ли срок и пройдены ли необходимые проверки.
          </p>
          <dl>
            <div><dt>Удержано антифродом</dt><dd>{money(d.frozenKopecks)}</dd></div>
            <div><dt>Остаток без даты зачисления</dt><dd>{money(d.unscheduledKopecks)}</dd></div>
            <div><dt>Ближайшая проверка зачислений</dt><dd>{d.nextCreditAt ? payoutTime(d.nextCreditAt) : 'Нет расписания'}</dd></div>
          </dl>
        </section>
      </div>
      <section className={ui.card}>
        <h3>Прогноз зачислений на кошельки</h3>
        {report.forecast.length ? (
          <>
            <p className={css.note}>{first
              ? <>Первое достижение порога вывода с учётом комиссий ожидается <b>{payoutTime(first.creditAt)}</b>. Новых креаторов с правом на вывод — {count(first.newlyEligible)}.</>
              : 'По текущим замерам новых креаторов с правом на вывод пока не ожидается.'}</p>
            <Rows title="Прогноз по исходным замерам"
              headers={['Дата зачисления', 'Прирост за этот раз', 'Впервые достигнут минимума', 'Их полный баланс до комиссий']}
              rows={report.forecast.map(row => ({
                key: row.creditAt,
                cells: [payoutTime(row.creditAt), money(row.creditKopecks), count(row.newlyEligible), money(row.newBalanceKopecks)],
              }))} />
            <p className={css.note}>
              Расчёт опирается на исходный замер без повторного сбора просмотров. Прогноз зависит от статусов работ, проверок и остатков на кошельках.
              Каждого креатора считаем один раз при первом достижении минимума в прогнозе. Подаст ли он заявку, неизвестно.
            </p>
          </>
        ) : <p className={css.note}>По исходным замерам нет зачислений с известной датой.</p>}
      </section>
    </>
  );
}

function Submitted({ report, total }) {
  return (
    <section className={ui.card}>
      <div className={css.heading}>
        <h2 className={ui.sectionTitle}>Заявки по дате подачи</h2>
        <span className={css.note}>{report.period}</span>
      </div>
      {total.count ? (
        <>
          <p>Подано заявок — <b>{count(total.count)}</b>. До комиссий <b>{money(total.grossKopecks)}</b>, после комиссий <b>{net(total.netKopecks)}</b>.</p>
          <Rows title="Статусы заявок, поданных в выбранный период" limit={6}
            headers={['Статус сейчас', 'Заявок', 'Заявлено до комиссий', 'По заявкам после комиссий']}
            rows={report.submitted.map(row => ({
              key: row.label, cells: [row.label, count(row.count), money(row.grossKopecks), net(row.netKopecks)],
            }))} />
          <p className={css.note}>Итог включает суммы отменённых и отклонённых заявок. Фактическое подтверждение учитывается только в статусе «Подтверждены».</p>
        </>
      ) : <p className={css.note}>За этот период заявок на вывод не поступало.</p>}
    </section>
  );
}

export default function Payouts({ request, days }) {
  const { data, loading, error, retry } = request;
  if (loading) return <p className={ui.subtitle} role="status">Загружаем данные о выплатах…</p>;
  const report = payoutReport(data, days);
  if (error || !report) return <Retry onRetry={retry}>{errorMessage(error, 'Не удалось получить данные о выплатах')}</Retry>;
  return (
    <div className={css.payouts}>
      <div className={css.heading}>
        <div>
          <h2 className={ui.sectionTitle}>Выплаты на {payoutTime(data.asOf)} МСК</h2>
          <p className={css.note}>Все даты по Москве. Период применяется к поданным заявкам и зачислениям за приглашения. Очередь и балансы показаны на текущий момент.</p>
        </div>
        <div className={ui.pageHeadActions}>
          <button type="button" className={ui.btnSecondary} onClick={retry}><Icon name="refresh" size={16} /> Обновить</button>
          <Link to={QUEUE} className={ui.btnSecondary}>Открыть очередь →</Link>
        </div>
      </div>
      <div className={css.totals}>
        <Total label="Ждут отправки" value={data.pending} />
        <Total label="Из них просрочено" value={data.overdue} highlight={data.overdue.count > 0} />
        <Total label="Из них со сроком в ближайшие 24 ч" value={data.dueWithinDay} />
        <Total label="Отправлены, ждут подтверждения" value={data.sent} />
      </div>
      <Schedule report={report} pending={data.pending} />
      <Telegram chatLinked={data.chatLinked} linkedChats={data.linkedChats} />
      <Balances data={data} report={report} />
      <ReferralPayouts data={data} />
      <Submitted report={report} total={data.submitted} />
    </div>
  );
}
