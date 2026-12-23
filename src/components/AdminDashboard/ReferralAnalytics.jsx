import React from 'react';
import { errorMessage } from '../../shared/auth';
import { formatPercent, formatRubles, formatViews } from '../../shared/money';
import ui from '../../shared/ui.module.css';
import styles from './AdminDashboard.module.css';
import { Retry, metrics } from './Desk';
import { referralReport } from './referralReport.mjs';
import { referralInsights, share } from './acquisitionInsights.mjs';
import { downloadReport } from './videoExport';
import insights from './AcquisitionInsights.module.css';

const roles = { CREATOR: 'Креатор', CUSTOMER: 'Рекламодатель', ADMIN: 'Админ', SUPER_ADMIN: 'Супер-админ' };
const operations = { TOP_UP: 'Пополнение', WITHDRAWAL: 'Вывод рекламодателя', PAYOUT: 'Выплата за видео' };
const peopleLabels = ['Регистрации', 'Первое действие', 'Принесли доход', 'Начисления'];
const moneyLabels = ['Комиссия', 'Партнёрам', 'Остаток Offer'];
const people = (row) => [row.registered, row.activated, row.rewardedPeople, row.rewards].map(formatViews);
const money = (row) => row ? [row.commissionKopecks, row.rewardKopecks, row.netKopecks].map(formatRubles) : [];
const values = (row, finance) => [...people(row), ...(finance ? money(row.money ?? {}) : [])];
const date = (value) => new Date(value).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
const rate = (bps) => bps == null ? 'Архив' : (bps / 100).toLocaleString('ru-RU') + '%';
const portion = (value) => value == null ? '—' : value > 0 && value < 0.01 ? '<0,01%' : formatPercent(value);

function RewardInsights({ data }) {
  if (!data.total.rewards) return null;
  const { perPerson, repeatRewards, unattributed, unattributedPercent, partnerPercent } = referralInsights(data);
  return (
    <div className={insights.rewards}>
      <h3>Начисления за период</h3>
      <dl>
        <div>
          <dt>В среднем на человека</dt>
          <dd>{perPerson == null ? '—' : perPerson.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}</dd>
        </div>
        <div>
          <dt>Повторные начисления</dt>
          <dd>{formatViews(repeatRewards)}</dd>
        </div>
        <div>
          <dt>Без источника</dt>
          <dd>{formatViews(unattributed)}{unattributedPercent != null && <span> · {portion(unattributedPercent)}</span>}</dd>
        </div>
        {data.total.money && (
          <div>
            <dt>Доля партнёров в комиссии</dt>
            <dd>{portion(partnerPercent)}</dd>
          </div>
        )}
      </dl>
      <p>Среднее считаем по приглашённым, принёсшим доход партнёрам. Повторные начисления — все после первого от каждого такого человека в выбранном периоде.</p>
    </div>
  );
}

function Breakdown({ title, labels, rows, children }) {
  return (
    <section className={ui.card}>
      <h3 className={ui.cardTitle}>{title}</h3>
      <p className={styles.footnote}>{children}</p>
      {rows.length ? (
        <div className={ui.tableWrap}>
          <table className={ui.table} aria-label={title}>
            <thead>
              <tr>{labels.map((label, index) => (
                <th scope="col" key={label} className={index ? ui.right : undefined}>{label}</th>
              ))}</tr>
            </thead>
            <tbody>{rows.map((row, i) => (
              <tr key={i}>{row.map((cell, j) => (
                <td key={labels[j]} className={j ? ui.right : undefined} data-label={labels[j]}>{cell}</td>
              ))}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className={ui.message}>За выбранный период нет событий.</p>}
    </section>
  );
}

export default function ReferralAnalytics({ request }) {
  const { data, loading, error, retry } = request;
  if (loading) return <p role="status">Загружаем данные о приглашениях…</p>;
  if (error || !data) return <Retry onRetry={retry}>{errorMessage(error, 'Не удалось получить данные о приглашениях')}</Retry>;
  const { total, from, to } = data;
  const labels = [...peopleLabels, ...(total.money ? moneyLabels : [])];
  const download = () => downloadReport(referralReport(data), 'offer-referrals-' + to.slice(0, 10) + '.json');

  return (
    <div className={styles.sections}>
      <div>
        <div className={ui.sectionHead}>
          <div>
            <h2 className={ui.sectionTitle}>Партнёрская программа</h2>
            <p className={ui.subtitle}>{from ? date(from) + ' — ' : 'Всё время по '}{date(to)} · местное время</p>
          </div>
          <button type="button" className={ui.btnSecondary} onClick={download}>Скачать JSON</button>
        </div>
        <div className={metrics}>
          {people(total).map((value, i) => (
            <div className={ui.stat} key={peopleLabels[i]}>
              <span className={ui.statLabel}>{peopleLabels[i]}</span>
              <span className={ui.statValue}>{value}</span>
            </div>
          ))}
        </div>
        <p className={styles.footnote}>
          Считаем каждое событие по его дате. Регистрация учитывается после подтверждения.
          Первое действие креатора — одобренный ролик с положительным начислением, рекламодателя — подтверждённое пополнение.
          Один приглашённый может принести несколько начислений. Первых действий бывает больше, чем новых регистраций.
        </p>
        {total.money && (
          <p className={ui.subtitle}>
            База начислений {formatRubles(total.money.commissionKopecks)} · Партнёрам {formatRubles(total.money.rewardKopecks)} ·
            Остаток Offer {formatRubles(total.money.netKopecks)}. Учитывается только комиссия, с которой начислена доля.
            Сетевые сборы исключены. Общий доход в «Финансах и аудитории» уже учитывает эти расходы.
          </p>
        )}
        <RewardInsights data={data} />
      </div>
      <Breakdown title="Кто кого пригласил" labels={['Партнёр → приглашённый', ...labels]}
        rows={data.roles.map((row) => [
          (roles[row.ownerRole] || 'Партнёр') + ' → ' + (roles[row.referralRole] || 'Участник'), ...values(row.counts, total.money),
        ])}>
        У каждого пользователя одна привязка. Видны роли на момент участия в программе.
      </Breakdown>
      {total.money && (
        <Breakdown title="За что начислена доля" labels={['Операция и ставка', 'Начисления', ...moneyLabels]}
          rows={data.rates.map((row) => [
            (operations[row.operation] || 'Операция') + ' · ' + rate(row.rateBps), formatViews(row.rewards), ...money(row.money),
          ])}>
          Используется ставка каждой операции. Повышение уровня сохраняет прежние суммы.
        </Breakdown>
      )}
      <Breakdown title="Источники приглашённых" labels={['Источник', ...labels, 'Доля начислений']}
        rows={data.sources.map((row) => [
          row.source || 'Без источника', ...values(row.counts, total.money), portion(share(row.counts.rewards, total.rewards)),
        ])}>
        Здесь период ограничивает даты событий, во вкладке «Источники» — дату клика.
        Доля показывает, какая часть всех начислений по количеству пришлась на источник.
        Если согласие отозвано или срок привязки истёк, начисления сохраняются в строке «Без источника».
      </Breakdown>
      {total.money && (
        <Breakdown title="Доля с выплат за видео" labels={['Оффер', ...moneyLabels]}
          rows={data.offers.map((row) => [
            row.publicId ? (row.title || 'Без названия') + ' · ' + row.publicId : 'Без разбивки', ...money(row.money),
          ])}>
          Суммы распределены по заработку с каждого оффера в составе выплаты. Дата отчёта здесь относится
          к партнёрскому начислению. В «Видео и аккаунтах» ролики учитываются по дате подачи.
        </Breakdown>
      )}
    </div>
  );
}
