import { cleanRules } from '../../shared/creatorRules.mjs';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import Icon from '../shared/Icon/Icon';
import { errorMessage } from '../../shared/auth';
import { formatRubles, rubToKopecks } from '../../shared/money';
import { describePeriod, endOfDayIso, startOfDayIso } from '../../shared/dates';
import { viewRegionLabel } from '../../shared/viewRegion';
import { pluralize } from '../../shared/requirements';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import CampaignPreview from './CampaignPreview';
import CampaignTransfer, { canTransferCampaigns } from './CampaignTransfer';
import CampaignMemo from '../AdminModeration/CampaignMemo';
import { waitsForBudget } from '../AppHome/homeStats';
import DraftPlatforms from './DraftPlatforms';
import { MaterialFields, RequiredNote, STEP_FIELDS } from './CampaignSections';
import BrandManager, { BrandReview } from '../BrandAccounts/BrandManager';
import OfferFormat from './OfferFormat';
import {
  getCampaignSteps,
  compareToTopicAverage,
  fieldLabel,
  firstIncompleteStep,
  formFromCampaign,
  missingFields,
  missingLabels,
} from './campaignForm';
import useCampaignForm from './useCampaignForm';
import ui from '../../shared/ui.module.css';
import styles from './CampaignEditor.module.css';

const TIME_FORMATTER = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });

const orDash = (value) => value || '—';

const moneyOrDash = (value) => {
  const kopecks = rubToKopecks(value);
  return kopecks == null ? '—' : formatRubles(kopecks);
};

const reviewRows = (form, topic) => ({
  brief: [
    ...(form.brandAccounts ? [['Формат', 'Бренд-аккаунты · готовый контент']] : []),
    ['Название', orDash(form.title.trim())],
    ['Организация', form.organizationName.trim() || 'Из профиля заказчика'],
    form.contentRates.length > 0
      ? ['Тематики', form.contentRates.map((rate) => rate.name.trim()).join(', ')]
      : ['Тематика', orDash(topic?.description)],
    ['Описание', form.description.trim() ? 'заполнено' : '—'],
    ['Правила оффера', String(cleanRules(form.creatorRules).length)],
    ['Обложка', form.photoKey ? 'загружена' : '—'],
    ...(!form.brandAccounts ? [[
      'Материалы',
      form.materials.length
        ? `${form.materials.length} ${pluralize(form.materials.length, ['материал', 'материала', 'материалов'])}`
        : 'нет',
    ]] : []),
  ],
  terms: [
    ['Площадки', orDash(form.platforms.map((p) => PLATFORM_LABELS[p] || p).join(', '))],
    ['Регион просмотров', viewRegionLabel(form.viewRegion)],
    [
      'Приём работ',
      describePeriod(startOfDayIso(form.startsOn), endOfDayIso(form.endsOn)) || 'сразу, без срока',
    ],
    ['Длина ролика', form.minVideoSeconds ? `от ${form.minVideoSeconds} сек` : 'любая'],
  ],
  budget: [
    form.contentRates.length > 0
      ? [
          'Ставки за 1 000 просмотров по тематикам',
          form.contentRates
            .map((rate) => `${rate.name.trim() || '—'}: ${moneyOrDash(rate.rateRub)}`)
            .join(' · '),
        ]
      : ['Ставка за 1 000 просмотров', moneyOrDash(form.rateRub)],
    ...(form.paymentModel === 'SNAPSHOT' ? [
      ...(form.promoUrl.trim() || form.linkBonusRub ? [['Надбавка за ссылку на 1 000 просмотров', moneyOrDash(form.linkBonusRub)]] : []),
      ...(form.promoCode.trim() || form.promoBonusRub ? [['Надбавка за промокод на 1 000 просмотров', moneyOrDash(form.promoBonusRub)]] : []),
    ] : []),
    ['Общий бюджет', moneyOrDash(form.budgetRub)],
    ['Оплата', form.minPaidViews ? `от ${form.minPaidViews} просмотров` : 'с первого просмотра'],
    ['Потолок за ролик', form.maxPaidViews ? `${form.maxPaidViews} просмотров` : 'без потолка'],
  ],
});

const LaunchReview = ({ form, topic, onEdit, disabled }) => {
  const steps = getCampaignSteps(form);
  const rows = reviewRows(form, topic);
  const rateKopecks = rubToKopecks(form.rateRub);
  // При нескольких тематиках ставки сравниваются со средней в самих строках ставок
  const rateBelowTopic =
    form.contentRates.length === 0 &&
    compareToTopicAverage(rateKopecks, topic?.averageRatePerThousandKopecks) === 'below';
  const missing = missingLabels(form);
  return (
    <div className={styles.review}>
      {steps.filter((item) => item.fields.length && item.id !== 'content').map((item) => {
        const stepMissing = missingLabels(form, item.fields);
        return (
          <section key={item.id} className={styles.reviewBlock}>
            <div className={styles.reviewHead}>
              <h3 className={styles.reviewTitle}>{item.title}</h3>
              <span className={stepMissing.length ? ui.chipWarning : ui.chipSuccess}>
                {stepMissing.length ? `Не заполнено: ${stepMissing.join(', ')}` : 'Заполнено'}
              </span>
              <button
                type="button"
                className={`${ui.linkAccent} ${styles.reviewEdit}`}
                onClick={() => onEdit(steps.indexOf(item))}
                disabled={disabled}
              >
                Изменить
              </button>
            </div>
            {rows[item.id].map(([key, value]) => (
              <div key={key} className={ui.kv}>
                <span className={ui.kvKey}>{key}</span>
                <span className={ui.kvValue}>{value}</span>
              </div>
            ))}
          </section>
        );
      })}
      {rateBelowTopic && (
        <p className={ui.hintWarn}>
          Ставка {formatRubles(rateKopecks)} ниже средней по тематике «{topic.description}» —{' '}
          {formatRubles(topic.averageRatePerThousandKopecks)} за 1 000 просмотров. Запустить можно,
          но креаторы могут не откликнуться — лучше поднять ставку.
        </p>
      )}
      {missing.length > 0 ? (
        <p className={ui.hintWarn}>Чтобы запустить кампанию, заполните: {missing.join(', ')}.</p>
      ) : (
        !(rubToKopecks(form.budgetRub) > 0) ? (
          <p className={ui.hintWarn}>Бюджет пока не выделен. Проверьте сумму и условия запуска.</p>
        ) : rubToKopecks(form.minPayoutRub) > rubToKopecks(form.budgetRub) ? (
          <p className={ui.hintWarn}>Порог вывода выше бюджета кампании. Проверьте суммы перед запуском.</p>
        ) : (
          <p className={ui.hintOk}>Обязательные поля заполнены. Проверьте ставки и бюджет перед запуском.</p>
        )
      )}
    </div>
  );
};

const submitLabel = ({ next, saving, returnToReview }) => {
  if (!next) return saving ? 'Запуск…' : 'Запустить кампанию';
  if (saving) return 'Сохраняем…';
  return returnToReview ? 'Вернуться к проверке' : `Далее: ${next.title.toLowerCase()}`;
};

const initialStep = (campaign, requestedId) => {
  const form = formFromCampaign(campaign);
  const steps = getCampaignSteps(form);
  const limit = firstIncompleteStep(form);
  const requested = steps.findIndex((item) => item.id === requestedId);
  return requested >= 0 && (requested <= limit || requestedId === 'content') ? requested : limit;
};

const CampaignWizard = ({ campaign: initialCampaign, onLaunched, onTransferred }) => {
  const editor = useCampaignForm(initialCampaign);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [step, setStep] = useState(() => initialStep(initialCampaign, searchParams.get('step')));
  const [visited, setVisited] = useState(step);
  const [returnToReview, setReturnToReview] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [brandBusy, setBrandBusy] = useState(false);

  const steps = getCampaignSteps(editor.form);
  const launchStep = steps.length - 1;
  const contentStep = steps.findIndex((item) => item.id === 'content');
  const current = steps[step];
  const isContent = current.id === 'content';
  const next = steps[step + 1];
  const reachable = firstIncompleteStep(editor.form);
  const needsBrief = isContent && reachable === 0;
  const missing = next ? missingLabels(editor.form, current.fields) : missingLabels(editor.form);
  const StepFields = STEP_FIELDS[current.id];
  const busy = editor.busy || deleting || brandBusy;

  useEffect(() => {
    if (searchParams.get('step') === current.id) return;
    setSearchParams({ step: current.id }, { replace: true });
  }, [current.id, searchParams, setSearchParams]);

  const goTo = async (index, fromReview = false) => {
    if (index === step || busy) return;
    const forward = index > step && index !== contentStep;
    const saved = await editor.save({ fields: current.fields, requireFilled: forward });
    if (!saved) return;
    if (index === contentStep && !saved.brandAccounts) {
      toast.error('Формат не сохранился. Выберите «Бренд-аккаунты» ещё раз.');
      return;
    }
    const target = forward ? Math.min(index, firstIncompleteStep(formFromCampaign(saved))) : index;
    setStep(target);
    setVisited((prev) => Math.max(prev, target));
    setReturnToReview((prev) => target !== launchStep && (fromReview || prev));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveDraft = async () => {
    const saved = await editor.save({ fields: current.fields });
    if (saved) toast.success('Черновик сохранён');
  };

  const leave = async () => {
    const saved = await editor.save({ fields: current.fields });
    if (saved) navigate('/app/campaigns');
  };

  const openWallet = async () => {
    if (busy) return;
    const result = await editor.saveValidFields();
    if (!result) return;
    if (result.skippedFields.length > 0) {
      toast(
        `Кампания сохранена в черновик, кроме: ${result.skippedFields.map(fieldLabel).join(', ')}. ` +
          'Заполните, когда вернётесь'
      );
    } else {
      toast.success('Кампания сохранена в черновик. Вернуться к ней можно из «Мои кампании»');
    }
    navigate('/app/wallet');
  };

  const launch = async () => {
    const saved = await editor.save({ requireFilled: true, status: 'ACTIVE' });
    if (!saved) return;
    toast.success(
      waitsForBudget(saved)
        ? 'Кампания готова и стоит на паузе без бюджета — запустится сама, как только бюджет появится'
        : 'Кампания запущена'
    );
    setSearchParams({}, { replace: true });
    onLaunched(saved);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy) return;
    if (needsBrief) goTo(0);
    else if (!next) launch();
    else goTo(returnToReview ? launchStep : step + 1);
  };

  const handleDelete = async () => {
    if (!window.confirm('Удалить черновик? Всё, что вы заполнили, пропадёт.')) return;
    setDeleting(true);
    try {
      await apiClient.api.deleteCampaign(editor.campaign.id);
      toast.success('Черновик удалён');
      navigate('/app/campaigns', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось удалить черновик'));
      setDeleting(false);
    }
  };

  const saveState = editor.saving
    ? 'Сохраняем…'
    : editor.dirty
      ? 'Есть несохранённые изменения'
      : editor.savedAt
        ? `Черновик сохранён в ${TIME_FORMATTER.format(editor.savedAt)}`
        : 'Черновик сохранён';

  return (
    <div className={ui.page}>
      <button
        type="button"
        className={`${ui.backLink} ${styles.backButton}`}
        onClick={leave}
        disabled={busy}
      >
        <Icon name="arrowLeft" size={16} /> Мои кампании
      </button>

      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>{editor.form.brandAccounts ? 'Бренд-аккаунты · Готовый контент' : 'Рекламодатель'}</span>
          <h1 className={ui.title}>{editor.campaign.title || 'Новая кампания'}</h1>
          <p className={styles.crumbs}>
            <span>
              Шаг {step + 1} из {steps.length} · {current.title}
            </span>
            <span className={editor.dirty ? styles.saveStateDirty : styles.saveState}>{saveState}</span>
            {canTransferCampaigns() && editor.campaign.customerName && (
              <span>владелец {editor.campaign.customerName}</span>
            )}
          </p>
        </div>
        <div className={ui.pageHeadActions}>
          {step > 0 && (
            <button type="button" className={ui.btnSecondary} onClick={() => goTo(0)} disabled={busy}>
              Формат и бриф
            </button>
          )}
          <CampaignMemo campaignId={editor.campaign.id} title={editor.form.title} disabled={busy} />
          <CampaignTransfer
            campaign={editor.campaign}
            beforeOpen={async () => Boolean(await editor.save({ fields: current.fields }))}
            onTransferred={onTransferred}
            disabled={busy}
          />
          <button
            type="button"
            className={`${ui.btnGhost} ${ui.btnSmall}`}
            onClick={handleDelete}
            disabled={busy}
          >
            <Icon name="trash" size={16} /> {deleting ? 'Удаление…' : 'Удалить черновик'}
          </button>
        </div>
      </header>

      {step === 0 && editor.campaign.status === 'DRAFT' && (
        <OfferFormat editor={editor} disabled={busy} onContent={() => goTo(contentStep)}
          onChange={() => { setVisited(0); setReturnToReview(false); }} />
      )}

      <ol className={editor.form.brandAccounts ? `${styles.stepper} ${styles.brandSteps}` : styles.stepper} aria-label="Шаги создания кампании">
        {steps.map((item, index) => {
          const active = index === step;
          const complete = index < launchStep && item.fields.length > 0 && missingFields(editor.form, item.fields).length === 0;
          const done = !active && index <= visited && complete;
          const open = !active && (index === contentStep || index <= visited || index <= reachable);
          return (
            <li key={item.id} className={styles.stepperItem}>
              <button
                type="button"
                className={[
                  styles.stepperButton,
                  active ? styles.stepperActive : '',
                  done ? styles.stepperDone : '',
                  !active && !open ? styles.stepperLocked : '',
                ].join(' ')}
                onClick={() => goTo(index)}
                disabled={!open || busy}
                aria-current={active ? 'step' : undefined}
              >
                <span className={styles.stepperNum}>
                  {done ? <Icon name="check" size={14} /> : index + 1}
                </span>
                <span className={styles.stepperTitle}>{item.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className={styles.stepperProgress} aria-hidden="true">
        <div className={ui.track}>
          <div className={ui.fill} style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>

      {isContent && (
        <BrandManager setup campaignId={editor.campaign.id} onBusy={setBrandBusy}
          onProfile={editor.setMaterialFolder}
          renderMaterials={(profiles, disabled) => <MaterialFields editor={editor} profiles={profiles} disabled={disabled}/>}
          renderPlatforms={props => <DraftPlatforms {...props} editor={editor}/>}
          onLater={() => goTo(needsBrief ? 0 : returnToReview ? launchStep : step + 1)}
          navigating={editor.busy || deleting} />
      )}
      {!next && editor.campaign.brandAccounts && (
        <BrandReview campaignId={editor.campaign.id} materialCount={editor.form.materials.length} onBusy={setBrandBusy}
          onContent={() => goTo(contentStep, true)} disabled={editor.busy || deleting} />
      )}
      <form className={isContent ? styles.contentActions : styles.editor} onSubmit={handleSubmit} noValidate>
        <div className={styles.formColumn}>
          {!isContent && <section className={ui.card}>
            <h2 className={styles.formTitle}>{current.heading}</h2>
            {StepFields ? (
              <>
                <StepFields editor={editor} onOpenWallet={openWallet} />
                <RequiredNote form={editor.form} fields={current.fields} />
              </>
            ) : (
              <LaunchReview
                form={editor.form}
                topic={editor.topic}
                onEdit={(index) => goTo(index, true)}
                disabled={busy}
              />
            )}
          </section>}
          {editor.error && <p role="alert" className={`${ui.errorText} ${styles.formError}`}>{editor.error}</p>}

          <div className={styles.actions}>
            <div className={styles.actionsGroup}>
              {step > 0 && !needsBrief && (
                <button
                  type="button"
                  className={`${ui.btnSecondary} ${ui.btnLarge}`}
                  onClick={() => goTo(step - 1)}
                  disabled={busy}
                >
                  <Icon name="arrowLeft" size={16} /> Назад
                </button>
              )}
              <button
                type="button"
                className={`${ui.btnGhost} ${ui.btnLarge}`}
                onClick={saveDraft}
                disabled={busy}
              >
                Сохранить черновик
              </button>
            </div>
            <button
              type="submit"
              className={`${ui.btnPrimary} ${ui.btnLarge}`}
              disabled={busy || missing.length > 0}
              title={missing.length > 0 ? `Заполните: ${missing.join(', ')}` : undefined}
            >
              {needsBrief ? 'Вернуться к брифу' : submitLabel({ next, saving: editor.saving, returnToReview })}
            </button>
          </div>
        </div>

        {!isContent && <CampaignPreview editor={editor} hideOnMobile />}
      </form>
    </div>
  );
};

export default CampaignWizard;
