import CreatorRules from '../shared/CreatorRules/CreatorRules';
import { previewRules } from './CreatorRulesEditor';
import React from 'react';
import CoverImage from '../shared/CoverImage/CoverImage';
import apiClient from '../../apiClient';
import { campaignOrganization } from '../../shared/campaignOrganization.mjs';
import { formatRubles, rubToKopecks } from '../../shared/money';
import { viewRegionLabel } from '../../shared/viewRegion';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { formatCompactViews } from './campaignForm';
import ui from '../../shared/ui.module.css';
import styles from './CampaignEditor.module.css';
import layout from './CampaignOverview.module.css';

const CampaignPreview = ({ editor, hideOnMobile = false }) => {
  const { form, campaign } = editor;
  const customerName = campaignOrganization({
    organizationName: form.organizationName,
    customerCompany: campaign?.customerCompany,
    customerName: campaign ? campaign.customerName : apiClient.getJwtMetadata()?.name,
  });
  const rateKopecks = rubToKopecks(form.rateRub);
  // «Ссылка и промокод»: на доске креаторы видят ставку со всеми надбавками
  const bonusKopecks =
    form.paymentModel === 'SNAPSHOT'
      ? (form.promoUrl.trim() ? rubToKopecks(form.linkBonusRub) || 0 : 0) +
        (form.promoCode.trim() ? rubToKopecks(form.promoBonusRub) || 0 : 0)
      : 0;
  const budgetKopecks = rubToKopecks(form.budgetRub);
  const reachViews = rateKopecks > 0 && budgetKopecks != null
    ? Math.floor((budgetKopecks / rateKopecks) * 1000)
    : null;

  return (
    <aside className={`${styles.preview} ${layout.preview} ${hideOnMobile ? styles.desktopOnly : ''}`}>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Предпросмотр оффера</h2>
        {editor.photoPreview && (
          <div className={styles.previewCover}>
            <CoverImage src={editor.photoPreview} alt={form.title.trim() || 'Обложка оффера'} />
          </div>
        )}
        <div className={ui.chips}>
          {form.brandAccounts && <span className={ui.chipSuccess}>Готовый контент</span>}
          {form.platforms.length > 0 ? (
            form.platforms.map((platform) => (
              <span key={platform} className={ui.chipActive}>
                {PLATFORM_LABELS[platform] || platform}
              </span>
            ))
          ) : (
            <span className={ui.chipOutline}>Площадки не выбраны</span>
          )}
        </div>
        <p className={styles.previewTitle}>{form.title.trim() || 'Название кампании'}</p>
        <p className={styles.previewMeta}>
          {customerName || 'Бренд'}
          {form.viewRegion ? ` · ${viewRegionLabel(form.viewRegion)}` : ''}
        </p>
        <p className={styles.previewRate}>
          {rateKopecks > 0 ? (
            <>
              {bonusKopecks > 0 || form.contentRates.length > 1 ? 'до ' : ''}
              {formatRubles(rateKopecks + bonusKopecks)}{' '}
              <span className={styles.previewRateUnit}>за 1 000 просмотров</span>
            </>
          ) : (
            <span className={styles.previewRateUnit}>Укажите ставку за 1 000 просмотров</span>
          )}
        </p>
        <div className={ui.divider} />
        <div className={`${ui.kv} ${layout.pair}`}>
          <span className={ui.kvKey}>Бюджет</span>
          <span className={ui.kvValue}>{formatRubles(budgetKopecks)}</span>
        </div>
        <div className={`${ui.kv} ${layout.pair}`}>
          <span className={ui.kvKey}>Оценка просмотров</span>
          <span className={ui.kvValue}>
            {reachViews == null ? '—' : reachViews === 0 ? '0' : `≈ ${formatCompactViews(reachViews)}`}
          </span>
        </div>
        <p className={styles.previewNote}>
          {reachViews == null
            ? 'Для оценки просмотров укажите бюджет и ставку.'
            : 'Оценка по базовой ставке без надбавок. Фактическое число просмотров может отличаться.'}
        </p>
      </section>
      <CreatorRules campaign={previewRules(form)} compact />
    </aside>
  );
};

export default CampaignPreview;
