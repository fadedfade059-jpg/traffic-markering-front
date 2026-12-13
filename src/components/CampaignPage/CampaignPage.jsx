import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import MaterialList from '../shared/MaterialList/MaterialList';
import SegmentComparison from '../shared/SegmentComparison/SegmentComparison';
import SocialIcon from '../shared/SocialIcon/SocialIcon';
import Icon from '../shared/Icon/Icon';
import CoverImage from '../shared/CoverImage/CoverImage';
import Skeleton, { SkeletonText } from '../shared/Skeleton/Skeleton';
import { budgetProgress, campaignAvailability } from '../shared/CampaignCard/CampaignCard';
import { formatRubles, formatViews } from '../../shared/money';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { formatDay } from '../../shared/dates';
import { campaignRequirements, formatSeconds } from '../../shared/requirements';
import { DEFAULT_VIEW_REGION, isWorldRegion, viewRegionHint, viewRegionLabel } from '../../shared/viewRegion';
import PlacementRates from '../shared/Placement/PlacementRates';
import { campaignRates, fullRate, isSnapshot, rateVariants } from '../../shared/placement';
import ui from '../../shared/ui.module.css';
import styles from './CampaignPage.module.css';
import { campaignRateLabel, hasContentRates } from '../../shared/contentRates';

const SKELETON_TERMS = ['Осталось в бюджете', 'Срок приёма работ', 'Откликов'];

const CampaignPageSkeleton = ({ boardPath }) => (
  <div className={ui.page} aria-busy="true">
    <Link to={boardPath} className={ui.backLink}>
      <Icon name="arrowLeft" size={16} /> К офферам
    </Link>

    <header className={ui.pageHead}>
      <div className={ui.pageHeadMain}>
        <h1 className={ui.title}>
          <Skeleton width="16ch" />
        </h1>
        <p className={styles.crumbs}>
          <Skeleton width="14rem" />
        </p>
      </div>
    </header>

    <section className={styles.hero}>
      <div className={styles.heroBody}>
        <span className={styles.heroKicker}>
          <Skeleton width="12rem" />
        </span>
        <h2 className={styles.heroTitle}>
          <Skeleton width="min(22ch, 90%)" />
        </h2>
        <p className={styles.heroText}>
          <Skeleton width="min(26rem, 80%)" />
        </p>
      </div>
    </section>

    <div className={styles.columns}>
      <section className={ui.card}>
        <div className={ui.chips}>
          <Skeleton width="6rem" height={30} radius="999px" />
          <Skeleton width="5rem" height={30} radius="999px" />
          <Skeleton width="11rem" height={30} radius="999px" />
        </div>
        <h2 className={styles.blockTitle}>О кампании</h2>
        <p className={styles.description}>
          <SkeletonText lines={4} />
        </p>
        <div className={ui.divider} />
        <h2 className={styles.blockTitle}>Что нужно сделать</h2>
        <p className={styles.description}>
          <SkeletonText lines={3} lastWidth="45%" />
        </p>
      </section>

      <aside className={styles.aside}>
        <section className={ui.card}>
          <span className={ui.eyebrow}>Ставка за результат</span>
          <p className={styles.rate}>
            <Skeleton width="5ch" />
          </p>
          <p className={styles.rateUnit}>за 1 000 подтверждённых просмотров</p>
          <div className={ui.divider} />
          {SKELETON_TERMS.map((label) => (
            <div key={label} className={ui.kv}>
              <span className={ui.kvKey}>{label}</span>
              <span className={ui.kvValue}>
                <Skeleton width="6ch" />
              </span>
            </div>
          ))}
          <div className={styles.budgetTrack}>
            <Skeleton block height={6} radius={3} />
          </div>
          <Skeleton block height={52} radius="var(--button-radius)" />
        </section>
      </aside>
    </div>
  </div>
);

const CampaignPage = () => {
  const { publicId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const boardSearch = typeof location.state?.boardSearch === 'string' ? location.state.boardSearch : '';
  useEffect(() => { window.scrollTo(0, 0); }, [publicId]);

  const [campaign, setCampaign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [workInProgress, setWorkInProgress] = useState(null);
  const [taking, setTaking] = useState(false);
  const [variantKey, setVariantKey] = useState(null);

  const authorized = apiClient.hasLiveToken();
  const role = authorized ? apiClient.getJwtMetadata()?.role : null;
  const isCreator = role === 'CREATOR';

  const boardPath = (authorized ? '/app/board' : '/') + (boardSearch ? '?' + boardSearch : '') + '#offers';
  const loadCampaign = useCallback(async () => {
    try {
      const res = await apiClient.api.boardCampaign(publicId);
      setCampaign(res.data);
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
    loadCampaign();
  }, [loadCampaign]);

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

  const handleTake = async () => {
    setTaking(true);
    try {
      if (isSnapshot(campaign)) {
        const variants = rateVariants(campaignRates(campaign));
        const variant = variants.find((item) => item.key === variantKey) || variants[0];
        await apiClient.api.apply({
          campaignId: campaign.id,
          withLink: Boolean(variant?.withLink),
          withPromo: Boolean(variant?.withPromo),
        });
        toast.success('Оффер в работе — ссылка и промокод ждут вас на странице подачи');
        navigate(`/campaigns/${publicId}/apply`);
        return;
      }
      await apiClient.api.apply({ campaignId: campaign.id });
      toast.success('Оффер в работе — снимите ролик и пришлите ссылку в «Моих работах»');
      navigate('/app/applications');
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message || 'Не удалось взять оффер в работу'
      );
    } finally {
      setTaking(false);
    }
  };

  if (loading) {
    return <CampaignPageSkeleton boardPath={boardPath} />;
  }

  if (pageError || !campaign) {
    return (
      <div className={ui.page}>
        <Link to={boardPath} className={ui.backLink}>
          <Icon name="arrowLeft" size={16} /> К офферам
        </Link>
        {pageError ? (
          <div className={ui.errorBanner} role="alert">{pageError}{' '}<button className={ui.btnSecondary} onClick={() => {setLoading(true); loadCampaign();}}>Повторить</button></div>
        ) : (
          <p className={ui.message}>Оффер не найден.</p>
        )}
      </div>
    );
  }

  const customer = campaign.customerCompany || campaign.customerName || 'Заказчик';
  const platforms = Array.isArray(campaign.platforms) ? campaign.platforms : [];
  const region = campaign.viewRegion || DEFAULT_VIEW_REGION;
  const materials = Array.isArray(campaign.materials) ? campaign.materials : [];
  const requirements = campaignRequirements(campaign);
  const availability = campaignAvailability(campaign);
  const { percent } = budgetProgress(campaign);
  const applyPath = `/campaigns/${publicId}/apply`;

  // Гостю бэк не отдаёт общий бюджет, число откликов и ссылки на файлы материалов
  const budgetKnown = campaign.budgetKopecks != null;
  const materialsLocked = !authorized && materials.some((material) => !material.url);

  const snapshot = isSnapshot(campaign);
  const rates = campaignRates(campaign);
  const variants = snapshot ? rateVariants(rates) : [];
  const selectedVariant = variants.find((item) => item.key === variantKey) || variants[0];
  const retentionDays = campaign.placementRetentionDays;

  const snapshotSteps = [
    {
      title: 'Выбрать вариант и взять оффер',
      text: 'Без ссылки в профиле или закрепа можно участвовать по меньшей ставке — вариант видно заранее. После взятия оффера вы получите общую рекламную ссылку, промокод и готовый текст комментария.',
    },
    {
      title: 'Опубликовать новый ролик и разместить элементы',
      text: [
        campaign.minVideoSeconds ? `Длина от ${formatSeconds(campaign.minVideoSeconds)}.` : '',
        rates.link > 0 ? 'Ссылку — в ссылки профиля или канала, не текстом в описании.' : '',
        rates.promo > 0 ? 'Комментарий с промокодом — под роликом, от вашего аккаунта, закрепить.' : '',
      ]
        .filter(Boolean)
        .join(' '),
    },
    {
      title: 'Подать работу, когда ролик наберёт просмотры',
      text: `Нажмите «Рассчитать»: просмотры зафиксируются на момент подачи, рост после неё работу не меняет. ${
        retentionDays ? `Держите ссылку и закреп ${retentionDays} дн. после подачи — тогда засчитаются надбавки.` : ''
      } ${viewRegionHint(region)}.`,
    },
  ];

  const steps = snapshot ? snapshotSteps : [
    {
      title: 'Снять ролик по брифу',
      text: [
        campaign.minVideoSeconds ? `Длина от ${formatSeconds(campaign.minVideoSeconds)}.` : '',
        platforms.length
          ? `Площадки: ${platforms.map((p) => PLATFORM_LABELS[p] || p).join(', ')}.`
          : '',
        'Покажите продукт естественно, в своём стиле.',
      ]
        .filter(Boolean)
        .join(' '),
    },
    {
      title: 'Опубликовать и прислать ссылку',
      text: 'Возьмите оффер в работу — он появится в «Моих работах». Когда ролик выйдет в подключённом аккаунте, пришлите на него ссылку, и бренд увидит заявку.',
    },
    {
      title: 'Дождаться проверки',
      text: `Для оплаты учитываются просмотры на момент подачи заявки. ${viewRegionHint(region).replace(/^./, (c) => c.toUpperCase())}.`,
    },
  ];

  const renderCta = (large = false) => {
    const size = large ? `${ui.btnPrimary} ${ui.btnLarge} ${ui.btnBlock}` : ui.btnPrimary;
    if (!authorized) {
      const from = encodeURIComponent(`/campaigns/${publicId}`);
      return (
        <Link to={`/login?from=${from}`} className={size}>
          Войти и откликнуться
        </Link>
      );
    }
    if (!isCreator) {
      return (
        <Link to="/app" className={large ? `${ui.btnSecondary} ${ui.btnLarge} ${ui.btnBlock}` : ui.btnSecondary}>
          В личный кабинет
        </Link>
      );
    }
    if (!availability.open) {
      return (
        <span className={`${size} ${styles.ctaDisabled}`} aria-disabled="true">
          {availability.label}
        </span>
      );
    }
    if (workInProgress) {
      return (
        <Link to={applyPath} className={size}>
          {isSnapshot(campaign) ? 'Подать работу' : 'Прикрепить ролик'}
        </Link>
      );
    }
    return (
      <button type="button" className={size} onClick={handleTake} disabled={taking}>
        {taking ? 'Берём в работу…' : 'Взять в работу'}
      </button>
    );
  };

  const ctaNote = !authorized
    ? 'Откликаются креаторы. Для регистрации пароль не нужен.'
    : !isCreator
      ? `Вы вошли как ${role === 'CUSTOMER' ? 'рекламодатель' : 'администратор'}. Отклики оставляют креаторы.`
      : workInProgress
        ? 'Оффер уже у вас в работе. Перед отправкой ссылки сверьтесь с условиями оффера.'
        : 'Ссылку на ролик пришлёте позже — оффер сохранится в «Моих работах».';

  return (
    <div className={ui.page + ' ' + styles.detail}>
      <Link to={boardPath} className={ui.backLink}>
        <Icon name="arrowLeft" size={16} /> К офферам
      </Link>

      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <h1 className={ui.title}>{campaign.title}</h1>
          <p className={styles.crumbs}>
            Офферы{customer === 'Заказчик' ? '' : ' / ' + customer}
            {!isWorldRegion(region) ? ` / ${viewRegionLabel(region)}` : ''}
          </p>
        </div>
        <div className={ui.pageHeadActions}>{renderCta()}</div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroBody}>
          <span className={styles.heroKicker} data-open={availability.open}>{availability.label}</span>
          <h2 className={styles.heroTitle}>
            {hasContentRates(campaign)
              ? campaignRateLabel(campaign)
              : snapshot && fullRate(rates) > rates.base
              ? `До ${formatRubles(fullRate(rates))}`
              : formatRubles(campaign.ratePerThousandKopecks)}
            <span className={styles.heroTitleUnit}>за 1&nbsp;000&nbsp;просмотров</span>
          </h2>
          <p className={styles.heroText}>
            {snapshot ? 'Просмотры фиксируются при подаче работы.' : 'Подайте заявку в течение 7 дней после публикации. Просмотры фиксируются один раз при подаче. Проверка занимает до 7 дней.'}
            {hasContentRates(campaign) && ' Ставка зависит от тематики.'}
          </p>
        </div>
        {campaign.photoUrl && (
          <div className={styles.heroMedia}>
            <CoverImage src={campaign.photoUrl} alt={campaign.title} />
          </div>
        )}
      </section>

      <h2 className={styles.factTitle}>Условия в настройках оффера</h2>
      <div className={styles.facts}>
        {campaign.minPaidViews > 0 && <div>Минимум для оплаты<strong>{formatViews(campaign.minPaidViews)} просм.</strong></div>}
        {campaign.maxPaidViews > 0 && <div>Лимит за ролик<strong>{formatViews(campaign.maxPaidViews)} просм.</strong></div>}
        {campaign.minVideoSeconds > 0 && <div>Длина ролика<strong>от {formatSeconds(campaign.minVideoSeconds)}</strong></div>}
      </div>
      {region === 'CIS' && <p className={styles.region}><b>Регион оплаты — {viewRegionLabel(region)}.</b> Для проверки географии нужна запись экрана со статистикой аудитории. Участвовать можно на любой площадке из списка оффера.</p>}
      <div className={styles.columns}>
        <section className={ui.card}>
          <div className={ui.chips}>
            {platforms.map((platform) => (
              <span key={platform} className={ui.chip}>
                <SocialIcon name={platform} className={styles.chipIcon} />
                {PLATFORM_LABELS[platform] || platform}
              </span>
            ))}
            {!isWorldRegion(region) && <span className={ui.chip}>{viewRegionLabel(region)}</span>}
            <span className={availability.open ? ui.chipSuccess : ui.chipOutline}>
              {availability.label}
            </span>
          </div>

          <h2 className={styles.blockTitle}>Бриф рекламодателя</h2>
          {displayedBrief(campaign).trim().split(/\n\s*\n/).map((part, i) => {
            const [heading, ...lines] = part.trim().split('\n');
            return lines.length && heading.length < 82 && !/^[-•\d]/.test(heading) ? (
              <details key={i} className={styles.fold} open={i === 0}>
                <summary>{heading}</summary>
                <p className={styles.description}>{lines.join('\n')}</p>
              </details>
            ) : <p key={i} className={styles.description}>{part}</p>;
          })}

          <div className={ui.divider} />

          <h2 className={styles.blockTitle}>Как сдать работу</h2>
          <ol className={ui.steps}>
            {steps.map((step, index) => (
              <li key={step.title} className={ui.step}>
                <span className={ui.stepNum}>{index + 1}</span>
                <div>
                  <p className={ui.stepTitle}>{step.title}</p>
                  <p className={ui.stepText}>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className={ui.divider} />

          <h2 className={styles.blockTitle}>Материалы и требования</h2>
          {materials.length > 0 ? (
            <>
              <MaterialList materials={materials} className={styles.materials} />
              {materialsLocked && (
                <p className={ui.hint}>
                  Файлы и ссылки откроются после{' '}
                  <Link to={`/login?from=${encodeURIComponent(`/campaigns/${publicId}`)}`}>входа</Link>.
                </p>
              )}
            </>
          ) : (
            <p className={ui.message}>Бренд не прикладывал материалы. Ориентируйтесь на описание.</p>
          )}
          {requirements.length > 0 && (
            <dl className={styles.requirements}>
              {requirements.map((row) => (
                <div key={row.key} className={styles.requirement}>
                  <dt>{row.label}</dt>
                  <dd>
                    {row.value}
                    {row.hint && <span className={styles.requirementHint}>{row.hint}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <aside className={styles.aside}>
          <section className={ui.card}>
            <span className={ui.eyebrow}>Расчёт оплаты</span>
            <p className={styles.rate}>
              {hasContentRates(campaign)
                ? campaignRateLabel(campaign)
                : formatRubles(snapshot && selectedVariant ? selectedVariant.rate : campaign.ratePerThousandKopecks)}
            </p>
            <p className={styles.rateUnit}>
              за 1 000 {snapshot ? 'просмотров на момент подачи' : 'подтверждённых просмотров'}
            </p>
            {hasContentRates(campaign) && (
              <>
                <div className={ui.divider} />
                <span className={ui.eyebrow}>
                  {snapshot ? 'Базовая ставка по тематике ролика' : 'Ставка по тематике ролика'}
                </span>
                {campaign.contentRates.map((rate) => (
                  <div key={rate.name} className={ui.kv}>
                    <span className={ui.kvKey}>{rate.name}</span>
                    <span className={ui.kvValue}>{formatRubles(rate.ratePerThousandKopecks)}</span>
                  </div>
                ))}
                <p className={styles.rateUnit}>Тематику ролика выберете при подаче.</p>
              </>
            )}
            {snapshot && variants.length > 1 && (
              <>
                <div className={ui.divider} />
                <PlacementRates
                  rates={rates}
                  selected={selectedVariant?.key}
                  onSelect={
                    isCreator && availability.open && !workInProgress
                      ? (variant) => setVariantKey(variant.key)
                      : undefined
                  }
                />
                <p className={styles.ctaNote}>
                  Нет возможности поставить ссылку или закрепить комментарий — выберите вариант без этого:
                  ставка меньше, участие не запрещено. Ставки до комиссии платформы.
                </p>
              </>
            )}
            <div className={ui.divider} />
            <div className={ui.kv}>
              <span className={ui.kvKey}>Осталось в бюджете</span>
              <span className={ui.kvValue}>{formatRubles(campaign.remainingKopecks)}</span>
            </div>
            {campaign.minPaidViews ? (
              <div className={ui.kv}>
                <span className={ui.kvKey}>Оплата от</span>
                <span className={ui.kvValue}>{formatViews(campaign.minPaidViews)} просмотров</span>
              </div>
            ) : null}
            {campaign.maxPaidViews ? (
              <div className={ui.kv}>
                <span className={ui.kvKey}>Оплата до</span>
                <span className={ui.kvValue}>{formatViews(campaign.maxPaidViews)} просмотров за ролик</span>
              </div>
            ) : null}
            {campaign.maxVideosPerCreator ? (
              <div className={ui.kv}>
                <span className={ui.kvKey}>Роликов от креатора</span>
                <span className={ui.kvValue}>до {campaign.maxVideosPerCreator}</span>
              </div>
            ) : null}
            {campaign.endsAt && (
              <div className={ui.kv}>
                <span className={ui.kvKey}>Срок приёма работ</span>
                <span className={ui.kvValue}>{formatDay(campaign.endsAt)}</span>
              </div>
            )}
            {campaign.applicationsCount != null && (
              <div className={ui.kv}>
                <span className={ui.kvKey}>Откликов</span>
                <span className={ui.kvValue}>{campaign.applicationsCount}</span>
              </div>
            )}
            {budgetKnown && (
              <div className={styles.budgetTrack}>
                <div className={ui.track} aria-hidden="true">
                  <div className={ui.fill} style={{ width: `${percent}%` }} />
                </div>
                <span className={styles.budgetNote}>Выплачено {percent}% бюджета</span>
              </div>
            )}
            <div className={styles.asideCta}>{renderCta(true)}</div>
            <p className={styles.ctaNote}>{ctaNote}</p>
          </section>

          <SegmentComparison publicId={publicId} />
        </aside>
      </div>

      <section className={styles.bottomCta}>
        <div>
          <p className={styles.bottomTitle}>Всё готово к первой публикации?</p>
          <p className={styles.bottomText}>Изучите бриф и отправьте заявку на участие.</p>
        </div>
        {renderCta()}
      </section>
    </div>
  );
};

export default CampaignPage;

function displayedBrief(campaign) {
  const text = campaign.description || '';
  if (campaign.publicId === 'ZANLSBBA') {
    const minimum = Number(campaign.minPaidViews);
    const formatted = Number.isSafeInteger(minimum) && minimum > 0
      ? minimum.toLocaleString('ru-RU')
      : null;
    return text
      .replace('\u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u044B \u2014 \u0432\u0441\u0435\u0433\u043E 6.5 \u0441\u0435\u043A\u0443\u043D\u0434.', '\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 \u0432\u0441\u0442\u0430\u0432\u043A\u0443 \u0446\u0435\u043B\u0438\u043A\u043E\u043C. \u0414\u043B\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0437\u0430\u0432\u0438\u0441\u0438\u0442 \u043E\u0442 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430.')
      .replace('\u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u2014 5 \u0441\u0435\u043A\u0443\u043D\u0434 \u0441\u043E \u0437\u0432\u0443\u043A\u043E\u043C.', '\u0412\u043E\u0441\u043F\u0440\u043E\u0438\u0437\u0432\u0435\u0434\u0438 \u0444\u0430\u0439\u043B \u043F\u043E\u043B\u043D\u043E\u0441\u0442\u044C\u044E, \u0441\u043E \u0437\u0432\u0443\u043A\u043E\u043C \u0438 \u0431\u0435\u0437 \u043E\u0431\u0440\u0435\u0437\u043A\u0438.')
      .replace('\u041C\u0438\u043D\u0438\u043C\u0430\u043B\u044C\u043D\u043E\u0435 \u043A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u043E \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u043E\u0432 \u2014 1 500.', formatted
        ? '\u041C\u0438\u043D\u0438\u043C\u0430\u043B\u044C\u043D\u043E\u0435 \u043A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u043E \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u043E\u0432 \u2014 ' + formatted + '.'
        : '\u041F\u0440\u043E\u0432\u0435\u0440\u044C \u043C\u0438\u043D\u0438\u043C\u0430\u043B\u044C\u043D\u043E\u0435 \u0447\u0438\u0441\u043B\u043E \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u043E\u0432 \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 \u043E\u0444\u0444\u0435\u0440\u0430.');
  }
  if (campaign.publicId === 'KSEF93Y1') {
    return text.replace(
      '\u0420\u0430\u0437\u043C\u0435\u0449\u0430\u0439 \u0431\u0430\u043D\u043D\u0435\u0440 \u043D\u0430 15\u201320-\u0439 \u0441\u0435\u043A\u0443\u043D\u0434\u0435, \u043D\u043E \u043D\u0435 \u043F\u043E\u0437\u0434\u043D\u0435\u0435 \u0441\u0435\u0440\u0435\u0434\u0438\u043D\u044B \u0440\u043E\u043B\u0438\u043A\u0430. \u0414\u043B\u044F \u0432\u0438\u0434\u0435\u043E \u043A\u043E\u0440\u043E\u0447\u0435 20 \u0441\u0435\u043A\u0443\u043D\u0434 \u2014 \u043F\u043E\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0435.',
      '\u0415\u0441\u043B\u0438 \u0440\u043E\u043B\u0438\u043A \u043A\u043E\u0440\u043E\u0447\u0435 30 \u0441\u0435\u043A\u0443\u043D\u0434, \u043F\u043E\u0441\u0442\u0430\u0432\u044C \u0431\u0430\u043D\u043D\u0435\u0440 \u0432 \u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0435. \u0412 \u0440\u043E\u043B\u0438\u043A\u0430\u0445 \u043E\u0442 30 \u0441\u0435\u043A\u0443\u043D\u0434 \u0440\u0430\u0437\u043C\u0435\u0441\u0442\u0438 \u0435\u0433\u043E \u043D\u0430 15\u201320-\u0439 \u0441\u0435\u043A\u0443\u043D\u0434\u0435, \u043D\u043E \u043D\u0435 \u043F\u043E\u0437\u0436\u0435 \u0441\u0435\u0440\u0435\u0434\u0438\u043D\u044B \u0440\u043E\u043B\u0438\u043A\u0430.'
    );
  }
  return text;
}
