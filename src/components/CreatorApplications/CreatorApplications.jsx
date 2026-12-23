import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { formatRubles } from '../../shared/money';
import WorkCard, { WorkCardSkeleton } from '../shared/WorkCard/WorkCard';
import Skeleton from '../shared/Skeleton/Skeleton';
import Icon from '../shared/Icon/Icon';
import { plural } from '../AppHome/homeStats';
import { isAwaitingVideo, videoReminder } from '../../shared/workReminder';
import { workPriority } from '../../shared/workRevision.mjs';
import { errorMessage } from '../../shared/auth';
import useCreatorApplications from './useCreatorApplications';
import ui from '../../shared/ui.module.css';
import styles from './CreatorApplications.module.css';

const isApproved = (application) =>
  application.status === 'APPROVED' || application.status === 'COMPLETED';
const isActiveWork = (application) =>
  application.status === 'IN_PROGRESS' ||
  application.status === 'PENDING' ||
  application.status === 'APPROVED';
const isFinishedWork = (application) =>
  application.status === 'COMPLETED' || application.status === 'REJECTED';

const SKELETON_WORKS = 3;

const TABS = [
  { id: 'active', label: 'В работе', match: isActiveWork },
  { id: 'finished', label: 'Завершённые', match: isFinishedWork },
  { id: 'all', label: 'Все', match: () => true },
];

const EMPTY_TITLE = {
  active: 'Пока нет работ в процессе',
  finished: 'Завершённых работ пока нет',
  all: 'Работ пока нет',
};

const CreatorApplications = () => {
  const { data: applications, error, loading, reload: loadApplications, applyRevision } = useCreatorApplications();
  const [refreshing, setRefreshing] = useState(false);
  const pageError = error && errorMessage(error, 'Не удалось загрузить работы');
  const [busyId, setBusyId] = useState(null);
  const [tab, setTab] = useState('active');

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadApplications();
    } finally {
      setRefreshing(false);
    }
  };

  const handleWithdraw = async (application) => {
    const awaitingVideo = isAwaitingVideo(application);
    const question = awaitingVideo
      ? `Отказаться от оффера «${application.campaignTitle}»?`
      : `Отозвать отклик на «${application.campaignTitle}»?`;
    if (!window.confirm(question)) return;
    setBusyId(application.id);
    try {
      await apiClient.api.deleteApplication(application.id);
      toast.success(awaitingVideo ? 'Оффер убран из работ' : 'Отклик отозван');
      await loadApplications();
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message || 'Не удалось отозвать отклик'
      );
    } finally {
      setBusyId(null);
    }
  };

  const approvedCount = applications.filter(isApproved).length;
  const earnedKopecks = applications.reduce(
    (sum, application) => sum + (application.accruedKopecks || 0),
    0
  );
  const activeTab = TABS.find((item) => item.id === tab) || TABS[0];
  const shown = applications.filter(activeTab.match).sort(workPriority);
  const awaiting = applications
    .filter(isAwaitingVideo)
    .filter((application) => videoReminder(application).tone !== 'closed');
  const urgent = awaiting.filter((application) => videoReminder(application).tone === 'urgent');

  return (
    <div className={ui.page}>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Креатор</span>
          <h1 className={ui.title}>Мои работы</h1>
          <p className={ui.subtitle}>
            Отклики на офферы, этапы по каждой работе и начисления за просмотры.
          </p>
        </div>
        <div className={`${ui.pageHeadActions} ${styles.headActions}`}>
          <button
            type="button"
            className={ui.btnSecondary}
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Обновить список работ"
          >
            <Icon name="refresh" size={16} className={refreshing ? styles.spinning : ''} />
            Обновить
          </button>
          <Link to="/app/board" className={ui.btnPrimary}>
            Найти новый оффер
          </Link>
        </div>
      </header>

      <div className={ui.grid3}>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Всего работ</span>
          <span className={ui.statValue}>
            {loading ? <Skeleton width="2ch" /> : applications.length}
          </span>
          <span className={ui.statNote}>откликов на офферы</span>
        </div>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Одобрено</span>
          <span className={ui.statValue}>{loading ? <Skeleton width="2ch" /> : approvedCount}</span>
          <span className={ui.statNote}>включая завершённые работы</span>
        </div>
        <div className={ui.stat}>
          <span className={ui.statLabel}>Заработано</span>
          <span className={`${ui.statValue} ${ui.statUp}`}>
            {loading ? <Skeleton width="6ch" /> : formatRubles(earnedKopecks)}
          </span>
          <span className={ui.statNote}>начислено за просмотры</span>
        </div>
      </div>

      {pageError && <p className={`${ui.errorBanner} ${styles.banner}`}>{pageError}</p>}

      {awaiting.length > 0 && (
        <div className={styles.attention} role="status">
          <span className={styles.attentionCount}>{awaiting.length}</span>
          <span>
            {plural(awaiting.length, ['оффер ждёт', 'оффера ждут', 'офферов ждут'])} ссылку на
            ролик. Опубликуйте ролик и прикрепите ссылку в карточке — без неё бренд не увидит
            работу и просмотры не считаются.
            {urgent.length > 0 &&
              ` По ${urgent.length} ${plural(urgent.length, ['офферу', 'офферам', 'офферам'])} приём роликов заканчивается в ближайшие дни.`}
          </span>
        </div>
      )}

      <div className={`${ui.chips} ${styles.tabs}`} role="tablist" aria-label="Фильтр работ">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? ui.chipActive : ui.chip}
            onClick={() => setTab(item.id)}
          >
            {item.label}{' '}
            {loading ? <Skeleton width="1ch" /> : applications.filter(item.match).length}
          </button>
        ))}
      </div>

      {loading ? (
        <div className={styles.list} aria-busy="true">
          {Array.from({ length: SKELETON_WORKS }, (_, index) => (
            <WorkCardSkeleton key={index} />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className={ui.empty}>
          <p className={ui.emptyTitle}>{EMPTY_TITLE[tab]}</p>
          <p className={ui.emptyText}>
            Выберите оффер, снимите ролик и приложите ссылку. Для расчёта учитываем
            просмотры, которые были у ролика при подаче.
          </p>
          <Link to="/app/board" className={ui.btnPrimary}>
            К офферам
          </Link>
        </div>
      ) : (
        <div className={styles.list}>
          {shown.map((application) => (
            <WorkCard
              key={application.id}
              application={application}
              onWithdraw={handleWithdraw}
              onChanged={loadApplications}
              onRevised={applyRevision}
              busy={busyId === application.id}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default CreatorApplications;
