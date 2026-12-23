import { campaignOrganization } from '../../shared/campaignOrganization.mjs';
import CreatorRules, { isRuleFact, RulesButton } from '../shared/CreatorRules/CreatorRules';
import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import FieldError from '../shared/FieldError/FieldError';
import SocialIcon from '../shared/SocialIcon/SocialIcon';
import Icon from '../shared/Icon/Icon';
import Skeleton, { SkeletonPageHead } from '../shared/Skeleton/Skeleton';
import { formatRubles, formatViews } from '../../shared/money';
import { CAMPAIGN_STATUS_LABELS, PLATFORM_LABELS } from '../../shared/dictionaries';
import { formatDay, periodState } from '../../shared/dates';
import { campaignAvailability } from '../../shared/offerAvailability.mjs';
import { campaignRequirements } from '../../shared/requirements';
import { isWorldRegion, viewRegionHint } from '../../shared/viewRegion';
import { detectPlatform } from '../../shared/video';
import { isSnapshot, rateRange, workRates } from '../../shared/placement';
import { campaignRateLabel, hasContentRates } from '../../shared/contentRates';
import ContentTopicPicker from '../shared/ContentTopicPicker/ContentTopicPicker';
import SubmitConfirmDialog from '../shared/SubmitConfirmDialog/SubmitConfirmDialog';
import StatsRecordingPicker from '../shared/Placement/StatsRecordingPicker';
import { STATS_RECORDING_REQUIRED } from '../../shared/statsRecording';
import SnapshotApply from './SnapshotApply';
import ui from '../../shared/ui.module.css';
import styles from './ApplyPage.module.css';

const ApplySkeleton = () => (
  <div aria-busy="true">
    <SkeletonPageHead eyebrow="Креатор" title="Ролик по офферу" />
    <div className={styles.columns}>
      <div className={`${ui.card} ${styles.form}`}>
        <div className={styles.field}>
          <span className={ui.label}>Ссылка на ролик *</span>
          <Skeleton block height={48} radius="var(--field-radius)" />
        </div>
        <div className={styles.field}>
          <span className={ui.label}>Комментарий заказчику</span>
          <Skeleton block height={120} radius="var(--field-radius)" />
        </div>
        <div className={styles.actions}>
          <Skeleton width="11rem" height={44} radius="var(--button-radius)" />
          <Skeleton width="7rem" height={44} radius="var(--button-radius)" />
        </div>
      </div>
      <aside className={styles.aside}>
        <section className={ui.card}>
          <span className={ui.eyebrow}>Ставка за результат</span>
          <p className={styles.rate}>
            <Skeleton width="5ch" />
          </p>
          <p className={styles.rateUnit}>за 1 000 подтверждённых просмотров</p>
          <div className={ui.divider} />
          <div className={ui.chips}>
            <Skeleton width="6rem" height={30} radius="999px" />
            <Skeleton width="5rem" height={30} radius="999px" />
          </div>
          <div className={ui.divider} />
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className={ui.kv}>
              <Skeleton width="8rem" />
              <Skeleton width="5rem" />
            </div>
          ))}
        </section>
      </aside>
    </div>
  </div>
);

const emptyForm = {
  videoUrl: '',
  comment: '',
  contentTopic: '',
};

const ApplyPage = () => {
  const { publicId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [campaign, setCampaign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [videoUrlError, setVideoUrlError] = useState('');
  const [topicError, setTopicError] = useState('');
  const [statsRecording, setStatsRecording] = useState(null);
  const [statsError, setStatsError] = useState('');
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [accounts, setAccounts] = useState(null);
  const [workInProgress, setWorkInProgress] = useState(null);

  const authorized = apiClient.hasLiveToken();
  const role = authorized ? apiClient.getJwtMetadata()?.role : null;
  const isCreator = role === 'CREATOR';

  const loadCampaign = useCallback(async () => {
    try {
      const res = await apiClient.api.boardCampaign(publicId);
      setCampaign(res.data?.status === 'DRAFT' ? null : res.data);
      setPageError('');
    } catch (err) {
      setPageError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          'Не удалось загрузить оффер'
      );
    } finally {
      setLoading(false);
    }
  }, [publicId]);

  useEffect(() => {
    if (!isCreator) return;
    loadCampaign();
  }, [isCreator, loadCampaign]);

  useEffect(() => {
    if (!isCreator) return;
    apiClient.api
      .myApplications()
      .then((res) => {
        const rows = Array.isArray(res.data) ? res.data : [];
        setWorkInProgress(
          rows.find((row) => row.campaignPublicId === publicId && row.status === 'IN_PROGRESS') ||
            null
        );
      })
      .catch(() => setWorkInProgress(null));
  }, [isCreator, publicId]);

  useEffect(() => {
    if (!isCreator) return;
    apiClient.instance
      .get('/api/social/accounts')
      .then((res) => setAccounts(Array.isArray(res.data) ? res.data : []))
      .catch(() => setAccounts(null));
  }, [isCreator]);

  if (!authorized) {
    const from = encodeURIComponent(location.pathname);
    return <Navigate to={`/login?from=${from}`} replace />;
  }
  if (!isCreator) {
    return <Navigate to={`/campaigns/${publicId}`} replace />;
  }

  const platform = detectPlatform(form.videoUrl);
  const acceptedPlatforms = Array.isArray(campaign?.platforms) ? campaign.platforms : [];
  const platformAccepted = !platform || acceptedPlatforms.includes(platform);
  const acceptedLabels = acceptedPlatforms
    .map((item) => PLATFORM_LABELS[item] || item)
    .join(', ');
  const hasAccount =
    accounts === null ||
    accounts.some((account) => account.platform === platform && account.status === 'ACTIVE');
  const worldRegion = isWorldRegion(campaign?.viewRegion);
  const regionHint = viewRegionHint(campaign?.viewRegion);

  const setField = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === 'videoUrl') setVideoUrlError('');
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sending || inactive) return;
    const videoUrl = form.videoUrl.trim();
    if (!videoUrl) {
      setVideoUrlError('Укажите ссылку на ролик');
      return;
    }
    if (!platform) {
      setVideoUrlError('Площадка не распознана: принимаются YouTube, TikTok и Instagram');
      return;
    }
    if (!platformAccepted) {
      setVideoUrlError(
        `Заказчик не принимает ролики с ${PLATFORM_LABELS[platform]} — подходят: ${acceptedLabels}`
      );
      return;
    }
    if (hasContentRates(campaign) && !form.contentTopic) {
      setTopicError('Выберите тематику ролика — от неё зависит ставка');
      return;
    }
    if (!statsRecording) {
      setStatsError(STATS_RECORDING_REQUIRED);
      return;
    }

    setFormError('');
    setConfirming(true);
  };

  const send = async () => {
    if (sending || inactive) return;
    const videoUrl = form.videoUrl.trim();
    setSending(true);
    setFormError('');
    try {
      const comment = form.comment.trim() || null;
      const contentTopic = form.contentTopic || null;
      const statsRecordingKey = statsRecording.key;
      if (workInProgress) {
        await apiClient.api.attachVideo(workInProgress.id, {
          videoUrl,
          comment,
          contentTopic,
          statsRecordingKey,
        });
      } else {
        await apiClient.api.apply({
          campaignId: campaign.id,
          videoUrl,
          comment,
          contentTopic,
          statsRecordingKey,
        });
      }
      toast.success('Ролик отправлен — ждём решения заказчика');
      navigate('/app/applications');
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          'Не удалось отправить ролик'
      );
    } finally {
      setSending(false);
      setConfirming(false);
    }
  };

  const period = campaign ? periodState(campaign.startsAt, campaign.endsAt) : 'current';
  const availability = campaignAvailability(campaign);
  const inactive = campaign?.status !== 'ACTIVE' || !availability.open;
  const requirements = campaignRequirements(campaign).filter((fact) => !isRuleFact(fact));
  const customer = campaignOrganization(campaign) || 'Заказчик';
  const campaignPath = `/campaigns/${publicId}`;

  const renderInactiveNotice = () => {
    if (availability.notice) return availability.notice;
    if (campaign.status !== 'ACTIVE') {
      return (
        <>
          Оффер сейчас {CAMPAIGN_STATUS_LABELS[campaign.status] || campaign.status} — новые
          отклики заказчик не принимает.
        </>
      );
    }
    if (period === 'upcoming') {
      return <>Приём откликов откроется {formatDay(campaign.startsAt)}.</>;
    }
    if (period === 'ended') return <>Приём откликов закончился {formatDay(campaign.endsAt)}.</>;
    return availability.label;
  };

  return (
    <div className={ui.page}>
      <Link to={campaignPath} className={ui.backLink}>
        <Icon name="arrowLeft" size={16} /> К офферу
      </Link>

      {loading ? (
        <ApplySkeleton />
      ) : pageError || !campaign ? (
        <section className={ui.empty} role="alert">
          <h1 className={ui.emptyTitle}>Не удалось открыть форму</h1>
          <p className={ui.emptyText}>{pageError || 'Оффер не найден. Проверьте ссылку.'}</p>
          <button type="button" className={ui.btnSecondary} onClick={() => { setLoading(true); loadCampaign(); }}>Повторить</button>
        </section>
      ) : (
        <>
          <header className={ui.pageHead}>
            <div className={ui.pageHeadMain}>
              <span className={ui.eyebrow}>Креатор</span>
              <h1 className={ui.title}>{isSnapshot(campaign) ? 'Работа по офферу' : 'Ролик по офферу'}</h1>
              <p className={`${ui.subtitle} ${styles.offerName}`}>
                {campaign.title} · {customer}
              </p>
            </div>
          </header>

          {inactive && (
            <p className={styles.notice} role="status">
              {renderInactiveNotice()}{' '}
              <Link to="/app/applications" className={ui.linkAccent}>Мои работы</Link>
            </p>
          )}
          <div className={styles.rulesMobile}><RulesButton campaign={campaign} /></div>

          <div className={styles.columns}>
            {isSnapshot(campaign) ? (
              <SnapshotApply
                campaign={campaign}
                workInProgress={workInProgress}
                onWorkChange={setWorkInProgress}
                inactive={inactive}
                accounts={accounts}
              />
            ) : (
            <form className={`${ui.card} ${styles.form}`} onSubmit={handleSubmit} noValidate>
              <div className={styles.field}>
                <label htmlFor="apply-video-url" className={ui.label}>
                  Ссылка на ролик *
                </label>
                <input
                  id="apply-video-url"
                  type="url"
                  name="videoUrl"
                  value={form.videoUrl}
                  onChange={setField}
                  className={ui.input}
                  placeholder="https://"
                  aria-invalid={videoUrlError ? 'true' : undefined}
                  maxLength={1024}
                  disabled={sending || inactive}
                  autoFocus
                />
                <FieldError>{videoUrlError}</FieldError>
                <span className={ui.hint}>
                  {campaign.minPaidViews > 0 && (
                    <strong>Для подачи нужно от {formatViews(campaign.minPaidViews)} просмотров. </strong>
                  )}
                  При отправке мы проверим просмотры на площадке и зафиксируем их для расчёта.
                </span>
                {form.videoUrl.trim() && !platform && !videoUrlError && (
                  <span className={ui.hintWarn}>Площадка по ссылке не распознана.</span>
                )}
                {platform && !platformAccepted && !videoUrlError && (
                  <span className={ui.hintWarn}>
                    Заказчик не принимает ролики с {PLATFORM_LABELS[platform]} — подходят:{' '}
                    {acceptedLabels}.
                  </span>
                )}
                {platform && platformAccepted && hasAccount && (
                  <span className={ui.hintOk}>Площадка: {PLATFORM_LABELS[platform]}</span>
                )}
                {platform && platformAccepted && !hasAccount && (
                  <span className={ui.hintWarn}>
                    {PLATFORM_LABELS[platform]} не привязан в профиле, отклик не примется.{' '}
                    <Link to="/app/profile#socials" className={styles.inlineLink}>
                      Привязать аккаунт
                    </Link>
                  </span>
                )}
              </div>

              <ContentTopicPicker
                campaign={campaign}
                value={form.contentTopic}
                onChange={(contentTopic) => {
                  setForm((prev) => ({ ...prev, contentTopic }));
                  setTopicError('');
                  setFormError('');
                }}
                disabled={sending || inactive}
                error={topicError}
              />

              <div className={styles.field}>
                <StatsRecordingPicker
                  value={statsRecording}
                  onChange={(value) => {
                    setStatsRecording(value);
                    setStatsError('');
                    setFormError('');
                  }}
                  disabled={sending || inactive}
                />
                <FieldError>{statsError}</FieldError>
              </div>

              <div className={styles.field}>
                <label htmlFor="apply-comment" className={ui.label}>
                  Комментарий заказчику
                </label>
                <textarea
                  id="apply-comment"
                  name="comment"
                  value={form.comment}
                  onChange={setField}
                  className={ui.textarea}
                  rows={4}
                  disabled={sending || inactive}
                />
                <span className={ui.hint}>
                  Необязательно. Расскажите, чем ваш ролик подходит под бриф.
                </span>
              </div>

              {formError && <p className={ui.errorText} role="alert">{formError}</p>}

              <div className={styles.actions}>
                <button
                  type="submit"
                  className={ui.btnPrimary}
                  disabled={sending || inactive}
                >
                  {sending ? 'Отправка…' : 'Отправить ролик'}
                </button>
                <Link
                  to={workInProgress ? '/app/applications' : campaignPath}
                  className={ui.btnSecondary}
                >
                  Позже
                </Link>
              </div>
            </form>
            )}
            <SubmitConfirmDialog
              open={confirming}
              busy={sending}
              onCancel={() => setConfirming(false)}
              onConfirm={send}
            >
              Ролик сразу уйдёт на модерацию, а просмотры снимутся с площадки и зафиксируются на
              момент подачи. Просмотры, набранные позже, в оплату не войдут. Если ролик ещё
              набирает просмотры — подайте его позже.
            </SubmitConfirmDialog>

            <aside className={styles.aside}>
              <div className={styles.rulesDesktop}><CreatorRules campaign={campaign} compact /></div>
              <section className={ui.card}>
                <span className={ui.eyebrow}>Ставка за результат</span>
                <p className={styles.rate}>
                  {isSnapshot(campaign) && workInProgress?.placement && !hasContentRates(campaign)
                    ? rateRange(workRates(workInProgress.placement))
                    : campaignRateLabel(campaign)}
                </p>
                <p className={styles.rateUnit}>
                  {isSnapshot(campaign)
                    ? 'за 1 000 просмотров на момент подачи, по варианту участия'
                    : 'за 1 000 просмотров на момент подачи'}
                </p>
                {hasContentRates(campaign) && (
                  <>
                    <div className={ui.divider} />
                    <span className={styles.blockLabel}>Ставки по тематикам</span>
                    {campaign.contentRates.map((rate) => (
                      <div key={rate.name} className={ui.kv}>
                        <span className={ui.kvKey}>{rate.name}</span>
                        <span className={ui.kvValue}>{formatRubles(rate.ratePerThousandKopecks)}</span>
                      </div>
                    ))}
                  </>
                )}

                {acceptedPlatforms.length > 0 && (
                  <>
                    <div className={ui.divider} />
                    <span className={styles.blockLabel}>Принимаются ролики с</span>
                    <div className={ui.chips}>
                      {acceptedPlatforms.map((item) => (
                        <span key={item} className={ui.chip}>
                          <SocialIcon name={item} className={styles.chipIcon} />
                          {PLATFORM_LABELS[item] || item}
                        </span>
                      ))}
                    </div>
                  </>
                )}

                <div className={ui.divider} />
                {requirements.map((row) => (
                  <div key={row.key} className={ui.kv} title={row.hint || undefined}>
                    <span className={ui.kvKey}>{row.label}</span>
                    <span className={ui.kvValue}>{row.value}</span>
                  </div>
                ))}
                <p className={worldRegion ? styles.regionNote : styles.regionNoteAccent}>
                  {regionHint}
                </p>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
};

export default ApplyPage;
