import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../apiClient';
import Icon from '../shared/Icon/Icon';
import { errorMessage } from '../../shared/auth';
import { CampaignOverviewSkeleton } from './CampaignSkeletons';
import ui from '../../shared/ui.module.css';

const BackLink = () => (
  <Link to="/app/campaigns" className={ui.backLink}>
    <Icon name="arrowLeft" size={16} /> Мои кампании
  </Link>
);

const CampaignLoader = ({ campaignId, skeleton = <CampaignOverviewSkeleton />, children }) => {
  const [campaign, setCampaign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const reload = useCallback(async () => {
    try {
      const res = await apiClient.api.getCampaign(campaignId);
      setCampaign(res.data);
      setPageError('');
    } catch (err) {
      setPageError(errorMessage(err, 'Не удалось загрузить кампанию'));
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (loading) {
    return (
      <div className={ui.page} aria-busy="true">
        <BackLink />
        {skeleton}
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className={ui.page}>
        <BackLink />
        <section className={ui.empty} role="alert">
          <h1 className={ui.emptyTitle}>Кампания недоступна</h1>
          <p className={ui.emptyText}>{pageError || 'Проверьте ссылку или вернитесь к списку кампаний.'}</p>
          <button type="button" className={ui.btnSecondary} onClick={() => { setLoading(true); reload(); }}>Повторить</button>
        </section>
      </div>
    );
  }

  return children({ campaign, setCampaign, reload });
};

export default CampaignLoader;
