import React, { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { FraudBadge, TrustBadge } from '../shared/FraudBadge/FraudBadge';
import AdminListSkeleton from '../AdminFraud/AdminListSkeleton';
import RejectDialog from '../shared/RejectDialog/RejectDialog';
import PlacementReview from '../shared/Placement/PlacementReview';
import { errorMessage } from '../../shared/auth';
import { useSession } from '../../shared/session';
import BrandProof from './BrandProof.jsx';
import { approvalAllowed, canReopenProof, manualCheck, proofKey, sourceUnavailable, uncertainWrite } from './brandProof.mjs';
import BrandReviews from './BrandReviews';
import ModeratorRoster from './ModeratorRoster';
import ModerationTests from './ModerationTests';
import CampaignMemo from './CampaignMemo';
import { formatRubles, formatViews } from '../../shared/money';
import { PLATFORM_LABELS, formatDate } from '../../shared/dictionaries';
import Desk, { Empty, Retry } from '../AdminDashboard/Desk';
import ui from '../../shared/ui.module.css';
import styles from '../AdminFraud/AdminFraud.module.css';

const MODERATION_URL = '/api/admin/moderation/applications';

const AdminModeration = () => {
  const { user } = useSession();
  // При смене аккаунта не переносим открытую форму, результаты тестов и права.
  if (!['ADMIN', 'SUPER_ADMIN'].includes(user?.role)) return null;
  return <ModerationPage key={`${user.id ?? user.username}:${user.role}`} role={user.role} />;
};

const ModerationPage = ({ role }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [testing, setTesting] = useState(false);
  const [trialOptions, setTrialOptions] = useState(null);
  const [optionsError, setOptionsError] = useState('');
  const optionsRequest = useRef(0);
  const queueRequest = useRef(0);
  const writing = useRef(false);
  const [proofNotice,setProofNotice] = useState('');
  const [pendingProof,setPendingProof] = useState(new Map());
  const [lastRead,setLastRead] = useState(0);
  const superAdmin = role === 'SUPER_ADMIN';
  const canTest = superAdmin || (role === 'ADMIN' && trialOptions?.allowed === true);

  const refreshOptions = useCallback(async () => {
    if (!superAdmin && role !== 'ADMIN') return false;
    const request = ++optionsRequest.current;
    try {
      const { data } = await apiClient.api.trialOptions();
      if (request !== optionsRequest.current) return false;
      setTrialOptions(data);
      setOptionsError('');
      const allowed = superAdmin || data?.allowed === true;
      if (!allowed) setTesting(false);
      return allowed;
    } catch (err) {
      if (request !== optionsRequest.current) return false;
      setTrialOptions(null);
      setOptionsError(errorMessage(err, 'Не удалось загрузить менеджеров'));
      if (!superAdmin) setTesting(false);
      return superAdmin;
    }
  }, [role, superAdmin]);

  const load = useCallback(async () => {
    const request = ++queueRequest.current;
    try {
      const res = await apiClient.instance.get(MODERATION_URL);
      if (request !== queueRequest.current) return;
      setLastRead(request);
      setItems(Array.isArray(res.data) ? res.data : []);
      setPageError('');
    } catch (err) {
      if (request === queueRequest.current) setPageError(errorMessage(err, 'Не удалось загрузить очередь модерации'));
    } finally {
      if (request === queueRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    refreshOptions();
    return () => {
      optionsRequest.current += 1;
      queueRequest.current += 1;
    };
  }, [load, refreshOptions]);

  const lockProof = application => {
    const version = queueRequest.current;
    setPendingProof(previous => new Map(previous).set(proofKey(application),version));
  };

  const reopenProof = application => {
    if (writing.current || busyId != null || loading || pageError ||
        !canReopenProof(application,pendingProof,lastRead)) return;
    setPendingProof(previous => {
      const next = new Map(previous);
      next.delete(proofKey(application));
      return next;
    });
    setProofNotice('');
  };

  const confirmProof = async (application, body) => {
    const job = application.brandPreview.brandTaskId;
    if (writing.current || busyId != null || pendingProof.has(proofKey(application))) return;
    writing.current = true;
    setBusyId(application.id);
    setProofNotice('');
    try {
      await apiClient.instance.post('/api/brand/reviews/' + job, body);
      lockProof(application);
    } catch (e) {
      if (uncertainWrite(e)) {
        lockProof(application);
        setProofNotice(proofKey(application));
      } else toast.error(errorMessage(e));
    } finally {
      // Только новый GET с proofConfirmed разрешает отдельное решение модератора.
      setLoading(true);
      await load();
      setBusyId(null);
      writing.current = false;
    }
  };

  const decide = async (application, status, reason) => {
    if (writing.current || busyId != null || (status === 'APPROVED' && !approvalAllowed(application))) return;
    writing.current = true;
    setBusyId(application.id);
    try {
      await apiClient.instance.patch(`${MODERATION_URL}/${application.id}`, { status, reason });
      toast.success(`${application.publicId}: ${status === 'APPROVED' ? 'одобрен' : 'отклонён'}`);
      setRejecting(null);
      if (application.placement && status === 'APPROVED') {
        // У работы «ссылка и промокод» после ролика могут остаться надбавки на проверке
        await load();
      } else {
        // Загрузка, начатая до решения, может вернуть прежнюю очередь.
        queueRequest.current += 1;
        setItems((current) => current.filter((item) => item.id !== application.id));
      }
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось сохранить решение'));
      await load();
    } finally {
      writing.current = false;
      setBusyId(null);
    }
  };

  return (
    <Desk>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Модерация</span>
          <h1 className={ui.title}>Ролики на проверке</h1>
          <p className={ui.subtitle}>
            Начисления начнутся после одобрения. При отказе укажите причину для автора.
            Ссылку и закреплённый промокод проверяйте отдельно от ролика.
          </p>
        </div>
        <div className={ui.pageHeadActions}>
          {canTest && (
            <button
              type="button"
              className={ui.btnPrimary}
              aria-expanded={testing}
              aria-controls={testing ? 'moderation-tests' : undefined}
              onClick={() => setTesting(!testing)}
            >
              {testing ? 'Скрыть тест' : 'Тестовая заявка'}
            </button>
          )}
          <button
            type="button"
            className={ui.btnSecondary}
            onClick={() => {
              setLoading(true);
              load();
              refreshOptions();
            }}
            disabled={loading || busyId != null}
          >
            Обновить
          </button>
        </div>
      </header>

      <BrandReviews />
      {proofNotice && (pageError || items.some(item => proofKey(item) === proofNotice &&
        !item.brandPreview?.proofConfirmed && !item.brandPreview?.legacyProofRequired)) &&
        <p role="alert" className={ui.errorBanner}>Ответ на сверку не получен. Проверьте состояние заявки в обновлённой очереди. Решение об одобрении не отправлено.</p>}

      {!canTest && optionsError && (
        <Retry onRetry={refreshOptions}>Не удалось проверить доступ к тестовой заявке. {optionsError}</Retry>
      )}
      {canTest && testing && (
        <ModerationTests
          superAdmin={superAdmin}
          options={trialOptions}
          optionsError={optionsError}
          refreshOptions={refreshOptions}
        />
      )}

      <section className={ui.card}>
        {pageError ? (
          <Retry onRetry={load}>{pageError}</Retry>
        ) : loading ? (
          <AdminListSkeleton />
        ) : items.length === 0 ? (
          <Empty title="Очередь пуста" icon="check">
            Новые работы появятся здесь. Чтобы проверить очередь ещё раз, нажмите «Обновить».
          </Empty>
        ) : (
          <ul className={styles.list}>
            {items.map((application) => {
              const busy = busyId != null;
              const reduced = ['APPROVED', 'COMPLETED'].includes(application.status)
                && application.payoutReductionPercent > 0;
              return (
                <li key={application.id} className={styles.item}>
                  <div className={styles.itemHead}>
                    <div className={styles.who}>
                      <span className={styles.name}>{application.creatorName}</span>
                      {application.creatorTelegram && (
                        <span className={styles.email}>{application.creatorTelegram}</span>
                      )}
                      <TrustBadge level={application.creatorTrustLevel} />
                    </div>
                    <div className={styles.badges}>
                      <CampaignMemo campaignId={application.campaignId} title={application.campaignTitle} disabled={busy} />
                      <FraudBadge status={application.fraudStatus} score={application.fraudScore} />
                      <span className={ui.chipOutline}>{application.publicId}</span>
                    </div>
                  </div>

                  <p className={styles.meta}>
                    {application.campaignTitle}
                    {' · '}
                    {PLATFORM_LABELS[application.platform] || application.platform}
                    {' · '}
                    {formatRubles(
                      application.placement?.selectedRatePerThousandKopecks ??
                        application.ratePerThousandKopecks ??
                        0
                    )}{' '}
                    за 1 000 просмотров
                    {application.contentTopic ? ` · ${application.contentTopic}` : ''}
                    {application.views != null && ` · ${formatViews(application.views)} просмотров`}
                    {' · подан '}
                    {formatDate(application.updatedAt || application.createdAt)}
                  </p>

                  <a className={styles.videoLink} href={application.videoUrl} target="_blank" rel="noreferrer">
                    {application.videoUrl}
                  </a>

                  {application.brandPreview?.legacyProofRequired ? <p className={styles.meta}>Ожидаем исходную запись от креатора.</p> : application.statsRecordingUrl ? (
                    <div className={styles.statsRecording}>
                      <span className={ui.label}>Статистика от креатора: просмотры, гео, возраст</span>
                      <video
                        className={styles.statsVideo}
                        src={application.statsRecordingUrl}
                        controls
                        preload="none"
                      />
                      <a className={styles.videoLink} href={application.statsRecordingUrl} target="_blank" rel="noreferrer">
                        Открыть запись
                      </a>
                    </div>
                  ) : (
                    <p className={styles.meta}>Запись статистики не приложена</p>
                  )}

                  {application.comment && <p className={styles.review}>{application.comment}</p>}

                  {reduced && (
                    <p className={styles.review}>
                      Выплата снижена на {application.payoutReductionPercent}%. Начислено {formatRubles(application.accruedKopecks)}.
                      {application.payoutReductionReason && ` ${application.payoutReductionReason}`}
                    </p>
                  )}
                  {application.brandPreview && (
                    <div className={ui.card}>
                      <strong>Бренд-аккаунты · при одобрении {formatRubles(application.brandPreview.total)}</strong>
                      <p>Ролик {formatRubles(application.brandPreview.video)} · разовый бонус {formatRubles(application.brandPreview.seriesBonus)}</p>
                      <p>Учтено {formatViews(application.brandPreview.billingViews)} просмотров · лимит за ролик {formatRubles(application.brandPreview.cap)}</p>
                      {!sourceUnavailable(application) && <a href={application.brandPreview.originalUrl} target="_blank" rel="noopener noreferrer">Сверить с исходником</a>}
                    </div>
                  )}
                  {application.status === 'PENDING' && sourceUnavailable(application) &&
                    <p role="status" className={ui.hintWarn}>Одобрение недоступно. Владельцу нужно сверить и защитить исходник в медиатеке. Затем обновите очередь.</p>}
                  {manualCheck(application) && <BrandProof application={application}
                    key={proofKey(application)}
                    busy={busy} uncertain={pendingProof.has(proofKey(application))}
                    reopen={canReopenProof(application,pendingProof,lastRead) ? () => reopenProof(application) : null}
                    confirm={confirmProof}/>}
                  {application.placement && <PlacementReview application={application} onChanged={load} />}

                  {application.status === 'PENDING' && (
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={`${ui.btnPrimary} ${ui.btnSmall}`}
                      onClick={() => decide(application, 'APPROVED')}
                      disabled={busy || !approvalAllowed(application)}
                    >
                      Одобрить
                    </button>
                    <button
                      type="button"
                      className={`${ui.btnDanger} ${ui.btnSmall}`}
                      onClick={() => setRejecting(application)}
                      disabled={busy}
                    >
                      Отклонить
                    </button>
                  </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {superAdmin && <ModeratorRoster />}

      <RejectDialog
        subject={rejecting && `${rejecting.creatorName} · ${rejecting.campaignTitle}`}
        busy={rejecting != null && busyId === rejecting.id}
        onCancel={() => setRejecting(null)}
        onConfirm={(reason) => decide(rejecting, 'REJECTED', reason)}
      />
    </Desk>
  );
};

export default AdminModeration;
