import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { formatDate } from '../../shared/dictionaries';
import { formatRubles, formatViews } from '../../shared/money';
import { contentRatesOf } from '../../shared/contentRates';
import { detectPlatform } from '../../shared/video';
import StatsRecordingPicker from '../shared/Placement/StatsRecordingPicker';
import FieldError from '../shared/FieldError/FieldError';
import { isPendingTrial, trialPayout, trialProgress } from './trial.mjs';
import ui from '../../shared/ui.module.css';
import styles from './ModerationTests.module.css';

const STATUS = {
  SENDING: ['Отправляем в Telegram', ui.chipWarning],
  DELIVERED: ['В боте · ждёт решения', ui.chipActive],
  APPROVED: ['Одобрено', ui.chipSuccess],
  REJECTED: ['Отклонено', ui.chipDanger],
  FAILED: ['Ошибка доставки', ui.chipDanger],
  EXPIRED: ['Время вышло', ui.chipOutline],
  SKIPPED: ['Пропущена', ui.chipOutline],
  CANCELLED: ['Отменено', ui.chipOutline],
};

const TestResult = ({ test, busy, onCancel }) => {
  const [label, chip] = STATUS[test.status] || [test.status, ui.chipOutline];
  const payout = trialPayout(test);
  return (
    <li className={styles.result}>
      <div className={styles.row}>
        <a href={test.videoUrl} target="_blank" rel="noreferrer" className={ui.sectionLink}>
          {test.publicId} ↗
        </a>
        <span className={chip}>{label}{payout.reduced && ` · −${test.payoutReductionPercent}%`}</span>
      </div>
      <strong>{test.campaignTitle}</strong>
      <span>@{test.moderatorUsername} · {formatDate(test.createdAt)}</span>
      {test.views == null ? 'Просмотры не удалось получить' : (
        <span>
          Просмотры {formatViews(test.views)}
          {payout.amount != null && ` · ${payout.label} ${formatRubles(payout.amount)}`}
        </span>
      )}
      {test.reason && <span className={styles.reason}>{test.reason}</span>}
      {isPendingTrial(test) && (
        <button type="button" className={ui.linkMuted} onClick={() => onCancel(test.id)} disabled={busy}>
          Отменить заявку
        </button>
      )}
    </li>
  );
};

const ModerationTests = ({ superAdmin, options, optionsError, refreshOptions }) => {
  const [campaigns, setCampaigns] = useState([]);
  const [tests, setTests] = useState(null);
  const [revision, setRevision] = useState(0);
  const [historyError, setHistoryError] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [contentTopic, setContentTopic] = useState('');
  const [moderator, setModerator] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [views, setViews] = useState('');
  const [recording, setRecording] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const refresh = async () => {
    if (await refreshOptions()) setRevision((n) => n + 1);
  };
  const pending = (tests || []).filter(isPendingTrial);
  const waiting = useRef(new Set());

  useEffect(() => {
    // Старый ответ с историей не должен затереть только что отправленный или отменённый тест.
    if (busy) return;
    let current = true;
    let timer;
    let retry = true;
    const load = async () => {
      try {
        const { data } = await apiClient.api.listTrials();
        if (!current) return;
        setTests(data);
        setHistoryError('');
        retry = true;
        // Если менеджер ответил в боте, обновляем его занятость для повторной подачи.
        const { active, finished } = trialProgress(waiting.current, data);
        waiting.current = active;
        if (finished) refreshOptions();
        if (active.size) timer = setTimeout(load, 5000);
      } catch (err) {
        if (!current) return;
        setHistoryError(errorMessage(err, 'Не удалось обновить результаты'));
        if (retry) timer = setTimeout(load, 10000);
        retry = false;
      }
    };
    load();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [revision, refreshOptions, busy]);

  useEffect(() => {
    let current = true;
    apiClient.api.boardCampaigns()
      .then(({ data }) => { if (current) setCampaigns(data); })
      .catch(() => { if (current) toast.error('Не удалось загрузить офферы. Можно отправить тест без оффера.'); });
    return () => { current = false; };
  }, [revision]);

  const managers = options?.moderators || [];
  const occupied = (item) => item.busy || pending.some((test) => test.moderatorUsername === item.username);
  const recipient = managers.find((item) => item.username === moderator);
  const campaign = campaigns.find((item) => item.id === campaignId);
  const rates = contentRatesOf(campaign);
  const count = views.replace(/\s/g, '');
  const invalidViews = count && (!/^\d+$/.test(count) || Number(count) > 10_000_000_000);
  const invalidUrl = videoUrl.trim() && !detectPlatform(videoUrl);
  const canSend = !busy && !uploading && !optionsError && options?.botEnabled && recipient && !occupied(recipient)
    && videoUrl.trim() && !invalidUrl && !invalidViews && (!campaignId || campaign)
    && (!rates.length || rates.some((rate) => rate.name === contentTopic));

  const submit = async (event) => {
    event.preventDefault();
    if (!canSend) return;
    setError('');
    setBusy('sending');
    try {
      const { data } = await apiClient.api.submitTrial({
        campaignId: campaignId || undefined,
        contentTopic: rates.length ? contentTopic : undefined,
        moderatorUsername: moderator,
        videoUrl: videoUrl.trim(),
        views: count ? Number(count) : undefined,
        statsRecordingKey: recording?.key,
      });
      if (isPendingTrial(data)) waiting.current.add(data.id);
      setTests((items) => [data, ...(items || []).filter((item) => item.id !== data.id)]);
      toast.success(`Тестовая заявка ${data.publicId} создана`);
    } catch (err) {
      setError(errorMessage(err, 'Не удалось создать тестовую заявку'));
    } finally {
      await refreshOptions();
      setBusy('');
    }
  };

  const cancel = async (id) => {
    setBusy('cancelling');
    try {
      await apiClient.api.cancelTrial(id);
      waiting.current.delete(id);
      setTests((items) => items.map((item) => item.id === id ? { ...item, status: 'CANCELLED' } : item));
      toast.success('Тестовая заявка отменена');
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось отменить заявку'));
    } finally {
      await refreshOptions();
      setBusy('');
    }
  };

  return (
    <section className={ui.card} id="moderation-tests" aria-label="Тестовая заявка">
      <div className={styles.layout}>
        <form className={styles.form} onSubmit={submit} onChange={() => setError('')}>
          <div>
            <h2 className={styles.heading}>Тестовая заявка</h2>
            <span className={ui.hint}>
              Подайте любой публичный ролик без привязки аккаунта. Ссылку можно использовать повторно.
              Тест не меняет бюджет, баланс и статистику.
            </span>
          </div>
          <div>
            <label className={ui.label} htmlFor="test-url">Ссылка на ролик</label>
            <input id="test-url" className={ui.input} inputMode="url" required maxLength={1024}
              placeholder="TikTok, Instagram Reels или YouTube" value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)} disabled={!!busy} />
            <FieldError>{invalidUrl && 'Вставьте ссылку на публичный ролик TikTok, Instagram или YouTube.'}</FieldError>
          </div>
          <div>
            <label className={ui.label} htmlFor="test-offer">Оффер</label>
            <select id="test-offer" className={ui.input} value={campaignId} disabled={!!busy}
              onChange={(e) => { setCampaignId(e.target.value); setContentTopic(''); }}>
              <option value="">Без оффера · 1 $ за 1 000 просмотров</option>
              {campaignId && !campaign && <option value={campaignId} disabled>Оффер недоступен</option>}
              {campaigns.map((item) => <option key={item.id} value={item.id}>{item.title} · {item.publicId}</option>)}
            </select>
          </div>
          {rates.length > 0 && (
            <div>
              <label className={ui.label} htmlFor="test-topic">Тематика ролика</label>
              <select id="test-topic" className={ui.input} required value={contentTopic} disabled={!!busy}
                onChange={(e) => setContentTopic(e.target.value)}>
                <option value="">Выберите тематику</option>
                {rates.map((rate) => (
                  <option key={rate.name} value={rate.name}>
                    {rate.name} · {formatRubles(rate.ratePerThousandKopecks)} за 1 000
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className={ui.label} htmlFor="test-views">Просмотры · необязательно</label>
            <input id="test-views" className={ui.input} inputMode="numeric" placeholder="Запросить у площадки"
              value={views} onChange={(e) => setViews(e.target.value)} disabled={!!busy} />
            <FieldError>{invalidViews && 'Введите целое число от 0 до 10 000 000 000.'}</FieldError>
            <span className={ui.hint}>Если площадка не отдаст просмотры, карточка придёт без расчёта.</span>
          </div>
          <StatsRecordingPicker optional value={recording} onChange={setRecording}
            onUploadingChange={setUploading} disabled={!!busy} />
          <div>
            <label className={ui.label} htmlFor="test-manager">Кому отправить в Telegram</label>
            <select id="test-manager" className={ui.input} required value={moderator}
              onChange={(e) => setModerator(e.target.value)} disabled={!!busy || !options?.botEnabled}>
              <option value="">{managers.length ? 'Выберите менеджера' : 'Нет подключённых менеджеров'}</option>
              {managers.map((item) => (
                <option key={item.username} value={item.username} disabled={!!occupied(item)}>
                  @{item.username}{occupied(item) ? ' · занят' : ''}
                </option>
              ))}
            </select>
            {options?.botEnabled === false ? <FieldError>Бот модерации ещё не настроен.</FieldError> : (
              <span className={ui.hint}>
                {superAdmin
                  ? 'Чтобы получить тест самому, добавьте свой ник в список менеджеров ниже.'
                  : 'Чтобы получить тест самому, попросите супер-админа добавить ваш ник в список менеджеров.'}
                {' '}После добавления нажмите /start в{' '}
                {options?.botUsername ? (
                  <a href={`https://t.me/${options.botUsername}`} target="_blank" rel="noreferrer">
                    @{options.botUsername}
                  </a>
                ) : 'боте модерации'}. Затем нажмите «Обновить данные». Тест придёт даже во время паузы.
              </span>
            )}
          </div>
          <FieldError>{optionsError || error}</FieldError>
          {busy === 'sending' && !count && (
            <span className={ui.hint} role="status">Запрашиваем просмотры. Это может занять до 45 секунд.</span>
          )}
          <button type="submit" className={ui.btnPrimary} disabled={!canSend}>
            {busy === 'sending' ? 'Подаём заявку…' : uploading ? 'Загружаем запись…' : 'Отправить в бот'}
          </button>
        </form>
        <div>
          <div className={styles.row}>
            <h3 className={styles.heading}>Последние тесты</h3>
            <button type="button" className={ui.linkAccent} onClick={refresh} disabled={!!busy}>
              Обновить данные
            </button>
          </div>
          <FieldError>{historyError}</FieldError>
          {!tests && !historyError && <p className={ui.hint}>Загружаем результаты…</p>}
          {tests?.length === 0 && <p className={ui.hint}>Здесь появятся статус доставки и решение менеджера.</p>}
          <ul className={styles.results} aria-live="polite">
            {tests?.map((item) => <TestResult key={item.id} test={item} busy={!!busy} onCancel={cancel} />)}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default ModerationTests;
