import CreatorRulesEditor from './CreatorRulesEditor';
import { minimumConflict } from '../../shared/creatorRules.mjs';
import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import CoverImage from '../shared/CoverImage/CoverImage';
import FieldError from '../shared/FieldError/FieldError';
import MaterialList from '../shared/MaterialList/MaterialList';
import { profileLabel } from '../BrandAccounts/brand.mjs';
import { ProfileSearch } from '../BrandAccounts/BrandUpload';
import { useBrand } from '../BrandAccounts/brandApi';
import SocialIcon from '../shared/SocialIcon/SocialIcon';
import Icon from '../shared/Icon/Icon';
import Skeleton from '../shared/Skeleton/Skeleton';
import { VIDEO_PLATFORMS } from '../../shared/video';
import {
  VIEW_REGIONS,
  viewRegionLabel,
} from '../../shared/viewRegion';
import { formatRubles, formatViews, rubToKopecks } from '../../shared/money';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { PLATFORM_LABELS } from '../../shared/dictionaries';
import { pluralize } from '../../shared/requirements';
import PlacementRates from '../shared/Placement/PlacementRates';
import { commentTemplate } from '../../shared/placement';
import {
  DEFAULT_RETENTION_DAYS,
  MATERIALS_MAX,
  CONTENT_RATES_MAX,
  hasContentRates,
  isTopicSelected,
  isSnapshotForm,
  TOPIC_NAME_MAX,
  compareToMedian,
  compareToTopicAverage,
  diffFromAverage,
  findTopic,
  recommendedRateInput,
  isRequired,
  missingFields,
} from './campaignForm';
import useTopicSearch from './useTopicSearch';
import { canTransferCampaigns } from './CampaignTransfer';
import { ORGANIZATION_NAME_LIMIT } from '../../shared/campaignOrganization.mjs';
import ui from '../../shared/ui.module.css';
import styles from './CampaignEditor.module.css';

export const FieldLabel = ({ field, htmlFor, children }) => {
  const Tag = htmlFor ? 'label' : 'span';
  return (
    <Tag className={ui.label} htmlFor={htmlFor}>
      {children}
      {isRequired(field) && (
        <span className={styles.required} aria-hidden="true">
          *
        </span>
      )}
    </Tag>
  );
};

export const RequiredNote = ({ form, fields }) => {
  const required = fields.filter(isRequired);
  if (required.length === 0) {
    return <p className={styles.requiredNote}>Все поля шага необязательные</p>;
  }
  if (missingFields(form, fields).length === 0) {
    return <p className={styles.requiredDone}>Обязательные поля заполнены</p>;
  }
  return (
    <p className={styles.requiredNote}>
      <span className={styles.required}>*</span> — обязательные поля
    </p>
  );
};

const inputProps = (editor, name) => ({
  name,
  value: editor.form[name],
  className: ui.input,
  'aria-invalid': editor.errors[name] ? 'true' : undefined,
  'aria-required': isRequired(name) || undefined,
  autoComplete: 'off',
});

const MoneyInput = ({ editor, id, name }) => (
  <div className={styles.money}>
    <input
      id={id}
      type="text"
      inputMode="decimal"
      onChange={editor.setMoneyField}
      {...inputProps(editor, name)}
    />
    <span className={styles.moneyUnit}>$</span>
  </div>
);

const PERCENT_FORMATTER = new Intl.NumberFormat('ru-RU');

const formatPercent = (percent) =>
  `${percent > 0 ? '+' : percent < 0 ? '−' : ''}${PERCENT_FORMATTER.format(Math.abs(percent))}%`;

const MEDIAN_SETTLE_MS = 1000;

const MEDIAN_TONES = {
  above: { className: styles.medianAbove, text: 'выше среднего по площадке' },
  below: { className: styles.medianBelow, text: 'ниже среднего по площадке' },
  even: { className: '', text: 'на уровне среднего по площадке' },
};

const MedianComparison = ({ value, medianKopecks, loading }) => {
  const settledValue = useDebouncedValue(value, MEDIAN_SETTLE_MS);
  if (loading) {
    return (
      <span className={styles.median}>
        <Skeleton width="min(18rem, 90%)" />
      </span>
    );
  }
  if (medianKopecks == null) return null;
  const median = <span className={styles.medianValue}>{formatRubles(medianKopecks)}</span>;
  const kopecks = rubToKopecks(value);
  const settled = value === settledValue;
  const comparison = settled ? compareToMedian(kopecks, medianKopecks) : null;
  const tone = comparison ? MEDIAN_TONES[comparison.tone] : null;
  const comparing = !settled && kopecks > 0;
  return (
    <span
      className={`${styles.median} ${tone?.className || ''}`}
      title="Медиана по запущенным кампаниям площадки"
    >
      {comparison && (
        <>
          <span className={styles.medianPercent}>{formatPercent(comparison.percent)}</span>
          {tone.text}: {median}
        </>
      )}
      {comparing && (
        <>
          <span className={styles.medianPercent}>
            <span className={styles.medianSpinner} aria-hidden="true" />
          </span>
          сравниваем со средним по площадке: {median}
        </>
      )}
      {!comparison && !comparing && <>В среднем по площадке — {median}</>}
    </span>
  );
};

const averageSource = (topic) =>
  topic.ratedCampaigns > 0
    ? `Средняя по ставкам заказчиков в ${PERCENT_FORMATTER.format(topic.ratedCampaigns)} ${pluralize(topic.ratedCampaigns, ['объявлении', 'объявлениях', 'объявлениях'])}`
    : 'Оценка средней ставки по рынку UGC-роликов';

// «−8% к средней»: на сколько заказчик ставит дешевле или дороже средней по тематике
const AverageDiff = ({ value, topic }) => {
  const percent = diffFromAverage(rubToKopecks(value), topic.averageRatePerThousandKopecks);
  if (percent == null) return null;
  const className = percent < 0 ? styles.medianBelow : percent > 0 ? styles.medianAbove : '';
  const text =
    percent < 0
      ? `на ${PERCENT_FORMATTER.format(-percent)}% дешевле средней`
      : percent > 0
        ? `на ${PERCENT_FORMATTER.format(percent)}% дороже средней`
        : 'как средняя';
  return (
    <span className={`${styles.averageDiff} ${className}`} title={averageSource(topic)}>
      <span className={styles.medianPercent}>{formatPercent(percent)}</span>
      {text}
    </span>
  );
};

// Ставку поменяли — даём вернуть рекомендованную одним кликом
const RecommendedRate = ({ value, topic, onApply }) => {
  const recommended = recommendedRateInput(topic);
  if (!recommended || recommended === value) return null;
  return (
    <button
      type="button"
      className={`${ui.linkAccent} ${styles.recommendedRate}`}
      onClick={() => onApply(recommended)}
      title="Средняя ставка по тематике + 5%"
    >
      Рекомендуем {formatRubles(rubToKopecks(recommended))}
    </button>
  );
};

const TopicRateAdvice = ({ value, topic, onApply }) => {
  const settledValue = useDebouncedValue(value, MEDIAN_SETTLE_MS);
  const average = (
    <span className={styles.medianValue}>{formatRubles(topic.averageRatePerThousandKopecks)}</span>
  );
  const settled = value === settledValue;
  const tone = settled
    ? compareToTopicAverage(rubToKopecks(value), topic.averageRatePerThousandKopecks)
    : null;
  const extras = (
    <>
      {settled && <AverageDiff value={value} topic={topic} />}
      <RecommendedRate value={value} topic={topic} onApply={onApply} />
    </>
  );
  if (tone === 'below') {
    return (
      <span className={ui.hintWarn}>
        Ниже средней ставки по тематике «{topic.description}» — {average} за 1 000 просмотров.
        Лучше добавить: за такую ставку креаторы берутся неохотно, и роликов может не быть.
        {extras}
      </span>
    );
  }
  if (tone === 'ok') {
    return (
      <span className={ui.hintOk}>
        Не ниже средней по тематике «{topic.description}» — {average}. Креаторам будет интересно.
        {extras}
      </span>
    );
  }
  return (
    <span className={ui.hint} title={averageSource(topic)}>
      Средняя ставка по тематике «{topic.description}» — {average} за 1 000 просмотров.
      {extras}
    </span>
  );
};

const TopicChip = ({ topic, selected, ...props }) => (
  <button type="button" className={selected ? ui.chipActive : ui.chip} {...props}>
    {selected && <Icon name="check" size={14} />}
    {topic.description}
    {topic.averageRatePerThousandKopecks != null && (
      <span className={styles.topicRate}>~{formatRubles(topic.averageRatePerThousandKopecks)}</span>
    )}
  </button>
);

const TopicSearch = ({ editor }) => {
  const search = useTopicSearch(editor.selectTopic);
  const typed = search.query.trim().replace(/\s+/g, ' ');
  return (
    <div className={styles.topicSearch}>
      <div className={styles.topicSearchBox}>
        <Icon name="search" size={16} className={styles.topicSearchIcon} />
        <input
          type="text"
          className={ui.input}
          value={search.query}
          onChange={(e) => search.setQuery(e.target.value)}
          onKeyDown={search.onKeyDown}
          maxLength={TOPIC_NAME_MAX}
          placeholder="Найти или добавить тематику"
          aria-label="Найти или добавить тематику"
          autoComplete="off"
        />
      </div>
      {search.active && (
        <div className={styles.topicResults} aria-live="polite">
          {search.searching ? (
            <span className={styles.topicSearching}>
              <span className={styles.medianSpinner} aria-hidden="true" />
              Ищем…
            </span>
          ) : (
            <>
              {search.results.length > 0 ? (
                <div className={ui.chips}>
                  {search.results.map((item) => (
                    <TopicChip
                      key={item.code}
                      topic={item}
                      selected={isTopicSelected(editor.form, item)}
                      aria-pressed={isTopicSelected(editor.form, item)}
                      onClick={() => search.pick(item)}
                    />
                  ))}
                </div>
              ) : (
                !search.error && <span className={ui.hint}>Такой тематики пока нет.</span>
              )}
              {search.canAdd && (
                <button
                  type="button"
                  className={ui.linkAccent}
                  onClick={search.add}
                  disabled={search.adding}
                >
                  <Icon name="plus" size={14} />
                  {search.adding ? 'Добавляем…' : `Добавить «${typed}»`}
                </button>
              )}
              {search.error && <span className={ui.hintWarn}>{search.error}</span>}
            </>
          )}
        </div>
      )}
    </div>
  );
};

const TopicRates = ({ editor }) => {
  const { form, selectedTopics } = editor;
  const rateLabel = isSnapshotForm(form) ? 'Базовая ставка' : 'Ставка';
  return (
    <div className={styles.contentRates}>
      {form.contentRates.map((rate, index) => {
        const selected = selectedTopics[index];
        const average = selected?.averageRatePerThousandKopecks;
        const below = compareToTopicAverage(rubToKopecks(rate.rateRub), average) === 'below';
        return (
          <div key={rate.topicCode || rate.name} className={styles.contentRateRow}>
            <span className={styles.contentRateName}>
              {rate.name}
              {average != null && (
                <span className={below ? ui.hintWarn : ui.hint} title={averageSource(selected)}>
                  средняя {formatRubles(average)}
                  <AverageDiff value={rate.rateRub} topic={selected} />
                  <RecommendedRate
                    value={rate.rateRub}
                    topic={selected}
                    onApply={(rateRub) => editor.setContentRate(index, rateRub)}
                  />
                </span>
              )}
            </span>
            <div className={styles.money}>
              <input
                type="text"
                inputMode="decimal"
                className={ui.input}
                value={rate.rateRub}
                placeholder={rateLabel}
                aria-label={`${rateLabel} за 1 000 просмотров: ${rate.name}`}
                autoComplete="off"
                onChange={(e) => editor.setContentRate(index, e.target.value)}
              />
              <span className={styles.moneyUnit}>$</span>
            </div>
            <button
              type="button"
              className={ui.linkAccent}
              onClick={() => editor.removeContentRate(index)}
              aria-label={`Убрать тематику ${rate.name}`}
            >
              Убрать
            </button>
          </div>
        );
      })}
    </div>
  );
};

const TopicField = ({ editor }) => {
  const { form, errors, topics, selectedTopics, benchmarksLoading } = editor;
  // Выбранные поиском тематики могут не входить в топ — показываем их в общем ряду
  const chips = [...topics, ...selectedTopics.filter((item) => !findTopic(topics, item.code))];
  const several = hasContentRates(form);
  const full = form.contentRates.length >= CONTENT_RATES_MAX;
  return (
    <div className={styles.field}>
      <FieldLabel field="topic">Тематики</FieldLabel>
      {benchmarksLoading ? (
        <Skeleton width="min(24rem, 90%)" />
      ) : chips.length === 0 ? (
        <span className={ui.hintWarn}>Не удалось загрузить популярные тематики — найдите свою поиском.</span>
      ) : (
        <div className={ui.chips} role="group" aria-label="Тематики">
          {chips.map((item) => {
            const selected = isTopicSelected(form, item);
            return (
              <TopicChip
                key={item.code || item.description}
                topic={item}
                selected={selected}
                aria-pressed={selected}
                disabled={full && !selected}
                onClick={() => editor.toggleTopic(item)}
              />
            );
          })}
        </div>
      )}
      <TopicSearch editor={editor} />
      <FieldError>{errors.topic}</FieldError>
      {several && (
        <>
          <span className={ui.label}>
            {isSnapshotForm(form) ? 'Базовая ставка' : 'Ставка'} за 1 000 просмотров по каждой тематике
          </span>
          <TopicRates editor={editor} />
          <FieldError>{errors.contentRates}</FieldError>
        </>
      )}
      {form.brandAccounts ? <span className={ui.hint}>Выберите одну тематику для оффера. Для каждого профиля можно указать свою ставку.</span> : <span className={ui.hint}>
        Можно выбрать несколько тематик и назначить свою ставку за каждую: креатор при подаче укажет
        тематику ролика, и ролик оплатится по её ставке. Рядом с тематикой — средняя ставка за 1 000
        просмотров. Нет подходящей — найдите поиском или добавьте свою.
      </span>}
    </div>
  );
};

const IntInput = ({ editor, id, name }) => (
  <input id={id} type="text" inputMode="numeric" onChange={editor.setIntField} {...inputProps(editor, name)} />
);

export const OrganizationField = ({ editor }) => (
  <div className={styles.field}>
    <FieldLabel field="organizationName" htmlFor="campaign-organization">
      Название организации
    </FieldLabel>
    <input
      id="campaign-organization"
      type="text"
      aria-describedby="campaign-organization-help"
      onChange={editor.setField}
      maxLength={ORGANIZATION_NAME_LIMIT}
      placeholder="Например, Ghost VPN"
      {...inputProps(editor, 'organizationName')}
    />
    <span id="campaign-organization-help" className={ui.hint}>
      Креаторы увидят это название на баннере и в карточке оффера. Если оставить поле пустым,
      покажем компанию из профиля или ник заказчика.
    </span>
    <FieldError>{editor.errors.organizationName}</FieldError>
  </div>
);

export const BriefFields = ({ editor }) => {
  const { form, errors, photoPreview, uploadProgress } = editor;
  return (
    <>
      <div className={styles.field}>
        <FieldLabel field="title" htmlFor="campaign-title">
          Название кампании
        </FieldLabel>
        <input
          id="campaign-title"
          type="text"
          onChange={editor.setField}
          maxLength={255}
          placeholder={form.brandAccounts ? 'Название бренда или проекта' : 'Например, «Город в твоём ритме»'}
          {...inputProps(editor, 'title')}
        />
        <FieldError>{errors.title}</FieldError>
      </div>

      <OrganizationField editor={editor} />

      <TopicField editor={editor} />

      <div className={styles.field}>
        <FieldLabel field="description" htmlFor="campaign-description">
          {form.brandAccounts ? 'Задача для креаторов' : 'Описание оффера'}
        </FieldLabel>
        <textarea
          id="campaign-description"
          onChange={editor.setField}
          rows={6}
          placeholder={form.brandAccounts
            ? 'Расскажите, от чьего имени вести аккаунт, что публиковать и как часто.'
            : 'Расскажите о продукте и задаче. Обязательные правила добавьте отдельными пунктами ниже.'}
          {...inputProps(editor, 'description')}
          className={ui.textarea}
        />
        <FieldError>{errors.description}</FieldError>
      </div>

      <CreatorRulesEditor editor={editor} />

      <div className={styles.field}>
        <FieldLabel field="photoKey">Обложка</FieldLabel>
        <div className={styles.photoRow}>
          <label
            className={`${styles.photoPreview} ${styles.photoDrop} ${
              uploadProgress !== null ? styles.photoDropBusy : ''
            }`}
          >
            {photoPreview && <CoverImage src={photoPreview} alt="Обложка кампании" />}
            {uploadProgress !== null ? (
              <span className={styles.photoBadge}>Загрузка {uploadProgress}%</span>
            ) : photoPreview ? (
              <span className={styles.photoBadge}>Заменить</span>
            ) : (
              <span className={styles.photoEmpty}>
                <span className={styles.photoPlus}>
                  <Icon name="plus" size={20} />
                </span>
                Загрузить обложку
              </span>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={editor.handlePhotoChange}
              className={styles.fileInput}
              disabled={uploadProgress !== null}
              aria-label={photoPreview ? 'Заменить обложку' : 'Загрузить обложку'}
            />
          </label>
          <div className={styles.photoControls}>
            <span className={ui.hint}>JPEG, PNG, WebP или GIF до 10 МБ.</span>
            <FieldError>{errors.photoKey}</FieldError>
          </div>
        </div>
      </div>

      {!form.brandAccounts && <MaterialFields editor={editor}/>}
    </>
  );
};

export const MaterialFields = ({ editor, profiles = [], disabled = false }) => {
  const { form, materialProgress, materialsFull, link } = editor;
  const brand = form.brandAccounts;
  const folder = brand ? editor.materialFolder : '';
  const many = profiles.length > 50;
  const byId = new Map(profiles.map(item => [item.id, item]));
  const folders = [
    { id: '', label: 'Общие инструкции' },
    ...(many ? profiles.filter(item => item.id === folder) : profiles).map(item => ({ id: item.id, label: profileLabel(item, profiles) })),
  ];
  const visible = brand ? form.materials.filter(item => (item.characterId || '') === folder) : form.materials;
  const active = folders.find(item => item.id === folder);
  const locked = materialProgress !== null || (brand && (disabled || editor.saving || !active));
  return (
      <div className={brand ? styles.folderFields : styles.field}>
        {brand ? <>
          <h3>Материалы по папкам</h3>
          <p className={ui.hint}>Выберите общую папку или папку персонажа. Файлы и ссылки доступны всем креаторам после входа.</p>
          <div className={ui.chips} role="group" aria-label="Папки материалов">
            {many && <ProfileSearch label="Найти папку персонажа" profiles={profiles} byId={byId} value={folder}
              disabled={disabled || editor.busy} onSelect={editor.setMaterialFolder}
              placeholder="Найти папку персонажа" clearText="Общие инструкции"/>}
            {(many ? folders.slice(0, 1) : folders).map(item => (
              <button key={item.id} type="button" className={folder === item.id ? ui.chipActive : ui.chip}
                disabled={disabled || editor.busy} aria-pressed={folder === item.id}
                onClick={() => editor.setMaterialFolder(item.id)}>
                <Icon name="folder" size={16} />
                {item.label} · {form.materials.filter(m => (m.characterId || '') === item.id).length}
              </button>
            ))}
          </div>
          {!profiles.length && <span className={ui.hint}>Чтобы появилась отдельная папка, добавьте профиль выше.</span>}
          <span className={ui.label} aria-live="polite">{active ? 'Добавить в папку «' + active.label + '»' : 'Выберите доступную папку'}</span>
        </> : <FieldLabel field="materials">Бриф и материалы</FieldLabel>}
        <span className={ui.hint}>
          PDF, изображения, архив до 100 МБ или ссылка. {brand ? 'На всю кампанию' : 'Всего'} до {MATERIALS_MAX} материалов.
        </span>
        <MaterialList
          materials={visible}
          onRemove={locked ? undefined : index => editor.removeMaterial(form.materials.indexOf(visible[index]))}
          renderFolder={brand ? material => many ? (
            <ProfileSearch label={'Переместить материал «' + material.title + '»'} profiles={profiles} byId={byId}
              placeholder="Переместить…" value="" clearText="Переместить в общие инструкции" disabled={locked}
              onSelect={id => editor.moveMaterial(form.materials.indexOf(material), id)}/>
          ) : profiles.length > 0 && (
            <select className={styles.moveFolder} value={folder} disabled={locked}
              aria-label={'Переместить материал «' + material.title + '»'}
              onChange={event => editor.moveMaterial(form.materials.indexOf(material), event.target.value)}>
              {folders.map(item => <option key={item.id} value={item.id}>
                {item.id === folder ? 'Переместить…' : item.label}
              </option>)}
            </select>
          ) : undefined}
          className={brand ? styles.folderFiles : styles.materials}
        />
        <div className={styles.materialAdd}>
          <label
            className={`${ui.btnSecondary} ${styles.fileBtn} ${
              locked || materialsFull ? styles.fileBtnBusy : ''
            }`}
          >
            <Icon name="file" size={16} />
            {materialProgress !== null ? `Загрузка ${materialProgress}%` : 'Файл'}
            <input
              type="file"
              aria-label={brand ? 'Добавить файл в папку' : undefined}
              onChange={editor.handleMaterialChange}
              className={styles.fileInput}
              disabled={locked || materialsFull}
            />
          </label>
          <input
            type="text"
            name="url"
            value={link.url}
            onChange={editor.setLinkField}
            onKeyDown={editor.addLinkOnEnter}
            className={ui.input}
            aria-invalid={editor.linkError ? 'true' : undefined}
            maxLength={2048}
            autoComplete="off"
            placeholder="Ссылка на материалы"
            disabled={locked || materialsFull}
          />
          <input
            type="text"
            name="title"
            value={link.title}
            onChange={editor.setLinkField}
            onKeyDown={editor.addLinkOnEnter}
            className={ui.input}
            maxLength={255}
            autoComplete="off"
            placeholder="Подпись"
            disabled={locked || materialsFull}
          />
          <button
            type="button"
            className={ui.btnSecondary}
            onClick={editor.handleAddLink}
            disabled={locked || materialsFull}
          >
            Добавить ссылку
          </button>
        </div>
        <FieldError>{editor.linkError}</FieldError>
      </div>
  );
};

const EditContent = ({ editor }) => {
  const state = useBrand(editor.campaign.id);
  if (!state.view) return state.error ? <p role="alert" className={ui.errorBanner}>{state.error}
    <button type="button" className={ui.btnSecondary} onClick={state.reload}>Повторить</button></p> : <p>Загружаем папки…</p>;
  return <MaterialFields editor={editor} profiles={state.view.characters}/>;
};

export const TermsFields = ({ editor }) => {
  const { form, errors } = editor;

  return (
    <>
      <div className={styles.field}>
        <FieldLabel field="platforms">Площадки</FieldLabel>
        <div className={ui.chips} role="group" aria-label="Площадки">
          {VIDEO_PLATFORMS.map((platform) => {
            const selected = form.platforms.includes(platform);
            return (
              <button
                key={platform}
                type="button"
                className={selected ? ui.chipActive : ui.chip}
                onClick={() => editor.togglePlatform(platform)}
                aria-pressed={selected}
              >
                {selected ? (
                  <Icon name="check" size={14} />
                ) : (
                  <SocialIcon name={platform} className={styles.chipIcon} />
                )}
                {PLATFORM_LABELS[platform]}
              </button>
            );
          })}
        </div>
        <FieldError>{errors.platforms}</FieldError>
        <span className={ui.hint}>{form.brandAccounts
          ? 'Креатор может опубликовать один ролик на нескольких выбранных площадках. Для оплаты он выберет одну публикацию.'
          : 'Креатор сможет подать ролик только с выбранных площадок.'}</span>
      </div>

      <div className={styles.field}>
        <FieldLabel field="viewRegion">Регион просмотров</FieldLabel>
        <div className={ui.chips} role="radiogroup" aria-label="Регион просмотров">
          {VIEW_REGIONS.map((region) => {
            const selected = form.viewRegion === region;
            return (
              <button
                key={region}
                type="button"
                role="radio"
                aria-checked={selected}
                className={selected ? ui.chipActive : ui.chip}
                onClick={() => editor.setViewRegion(region)}
              >
                {viewRegionLabel(region)}
              </button>
            );
          })}
        </div>
        <FieldError>{errors.viewRegion}</FieldError>
        <span className={ui.hint}>
          Креаторы увидят регион в карточке оффера. Автоматически географию просмотров не проверяем —
          при подаче оплачиваются все просмотры ролика.
        </span>
      </div>

      <div className={styles.fieldGrid}>
        <div className={styles.field}>
          <FieldLabel field="startsOn" htmlFor="campaign-starts">
            Приём работ с
          </FieldLabel>
          <input
            id="campaign-starts"
            type="date"
            onChange={editor.setField}
            {...inputProps(editor, 'startsOn')}
          />
          <FieldError>{errors.startsOn}</FieldError>
          <span className={ui.hint}>Пусто — сразу после запуска.</span>
        </div>
        <div className={styles.field}>
          <FieldLabel field="endsOn" htmlFor="campaign-ends">
            Приём работ до
          </FieldLabel>
          <input
            id="campaign-ends"
            type="date"
            onChange={editor.setField}
            min={form.startsOn || undefined}
            {...inputProps(editor, 'endsOn')}
          />
          <FieldError>{errors.endsOn}</FieldError>
          <span className={ui.hint}>По Москве, включительно. Пусто — без ограничения.</span>
        </div>
        <div className={styles.field}>
          <FieldLabel field="minVideoSeconds" htmlFor="campaign-length">
            Длина ролика от, сек
          </FieldLabel>
          <IntInput editor={editor} id="campaign-length" name="minVideoSeconds" />
          <FieldError>{errors.minVideoSeconds}</FieldError>
          <span className={ui.hint}>Проверяете вручную.</span>
        </div>
      </div>
    </>
  );
};

const isPlainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

export const BudgetFields = ({ editor, onOpenWallet }) => {
  const {
    form,
    errors,
    availableKopecks,
    savedBudgetKopecks,
    campaign,
    benchmarks,
    benchmarksLoading,
    walletLoading,
    prefillRate,
    fillAvailableBudget,
    topic,
  } = editor;
  const launched = campaign.status !== 'DRAFT';

  useEffect(() => {
    prefillRate();
  }, [prefillRate]);

  const handleWalletClick = (e) => {
    if (!onOpenWallet || !isPlainClick(e)) return;
    e.preventDefault();
    onOpenWallet();
  };

  const snapshot = isSnapshotForm(form);

  return (
    <>
    {form.brandAccounts ? <p className={ui.hint}>Бренд-аккаунты · За каждый готовый ролик оплачиваются просмотры одной выбранной публикации. Лимит выплаты и бонус можно настроить {editor.campaign.status === 'DRAFT' ? 'на шаге «Запуск»' : 'в разделе «Бренд-аккаунты» → «Условия»'}.</p> : <div className={styles.field}>
      <span className={ui.label}>Как платить за просмотры</span>
      <div className={ui.chips} role="radiogroup" aria-label="Как платить за просмотры">
        {PAYMENT_MODELS.map((model) => {
          const selected = form.paymentModel === model.value;
          return (
            <button
              key={model.value}
              type="button"
              role="radio"
              aria-checked={selected}
              className={selected ? ui.chipActive : ui.chip}
              onClick={() => editor.setPaymentModel(model.value)}
              disabled={launched && campaign.applicationsCount > 0 && !selected}
            >
              {model.label}
            </button>
          );
        })}
      </div>
      <span className={ui.hint}>
        {snapshot
          ? 'Креатор подаёт ролик, когда он набрал просмотры: они фиксируются на момент подачи. К базовой ставке — надбавки за вашу ссылку в профиле и промокод в закреплённом комментарии; без них креатор участвует по базе.'
          : 'Креатор подаёт ролик, когда он набрал просмотры: они фиксируются один раз, на момент подачи, и после неё не обновляются.'}
        {launched && campaign.applicationsCount > 0 ? ' Способ оплаты не поменять: по кампании уже есть отклики.' : ''}
      </span>
    </div>}
    {hasContentRates(form) && <ContentRatesField editor={editor} snapshot={snapshot} />}
    <div className={styles.fieldGrid}>
      {!hasContentRates(form) && (
      <div className={styles.field}>
        <FieldLabel field="rateRub" htmlFor="campaign-rate">
          {snapshot ? 'Базовая ставка за 1 000 просмотров' : 'Ставка за 1 000 просмотров'}
        </FieldLabel>
        <MoneyInput editor={editor} id="campaign-rate" name="rateRub" />
        <FieldError>{errors.rateRub}</FieldError>
        {topic?.averageRatePerThousandKopecks != null ? (
          <TopicRateAdvice value={form.rateRub} topic={topic} onApply={editor.setRate} />
        ) : (
          <MedianComparison
            value={form.rateRub}
            medianKopecks={benchmarks?.medianRatePerThousandKopecks}
            loading={benchmarksLoading}
          />
        )}
      </div>
      )}
      <div className={styles.field}>
        <FieldLabel field="budgetRub" htmlFor="campaign-budget">
          Общий бюджет
        </FieldLabel>
        <MoneyInput editor={editor} id="campaign-budget" name="budgetRub" />
        <FieldError>{errors.budgetRub}</FieldError>
        <MedianComparison
          value={form.budgetRub}
          medianKopecks={benchmarks?.medianBudgetKopecks}
          loading={benchmarksLoading}
        />
        {canTransferCampaigns() ? (
          <span className={ui.hint}>
            Резервируется из кошелька владельца кампании при сохранении. Передать кампанию заказчику
            можно только с бюджетом 0: она будет на паузе, пока заказчик не выставит бюджет из своего
            кошелька.
          </span>
        ) : (
          <span className={ui.hint}>
            Резервируется из кошелька при сохранении. С бюджетом 0 кампания встанет на паузу и
            запустится сама, когда вы выделите бюджет.
            {walletLoading && (
              <>
                {' '}
                <Skeleton width="10rem" />
              </>
            )}
            {availableKopecks != null && (
              <>
                {' '}
                Доступно {formatRubles(availableKopecks)}
                {launched && savedBudgetKopecks > 0
                  ? ` (из них ${formatRubles(savedBudgetKopecks)} уже в этой кампании)`
                  : ''}
                .
              </>
            )}{' '}
            {availableKopecks > 0 && (
              <>
                <button
                  type="button"
                  className={ui.linkAccent}
                  onClick={fillAvailableBudget}
                  disabled={rubToKopecks(form.budgetRub) === availableKopecks}
                >
                  Использовать всё
                </button>
                {' · '}
              </>
            )}
            <Link to="/app/wallet" className={ui.linkAccent} onClick={handleWalletClick}>
              Финансы
            </Link>
          </span>
        )}
      </div>
      <div className={styles.field}>
        <FieldLabel field="minPaidViews" htmlFor="campaign-min-paid">
          Оплата от, просмотров
        </FieldLabel>
        <IntInput editor={editor} id="campaign-min-paid" name="minPaidViews" />
        <FieldError>{errors.minPaidViews}</FieldError>
              {minimumConflict(form) && (
                <span role="alert" className={ui.hintWarn}>
                  В описании или правилах другой минимум просмотров. Для расчёта используется значение этого поля.
                </span>
              )}
        <span className={ui.hint}>
          Если ролик набрал меньше, он не оплачивается. Оставьте поле пустым, чтобы платить с первого просмотра.
        </span>
      </div>
      <div className={styles.field}>
        <FieldLabel field="maxPaidViews" htmlFor="campaign-max-paid">
          Оплата до, просмотров за ролик
        </FieldLabel>
        <IntInput editor={editor} id="campaign-max-paid" name="maxPaidViews" />
        <FieldError>{errors.maxPaidViews}</FieldError>
        <span className={ui.hint}>
          Просмотры одного ролика сверх этого числа не оплачиваются. Пусто — без потолка.
        </span>
      </div>
    </div>
    {snapshot && <SnapshotFields editor={editor} />}
    </>
  );
};

const ContentRatesField = ({ editor, snapshot }) => (
  <div className={styles.field}>
    <span className={ui.label}>
      {snapshot ? 'Базовая ставка' : 'Ставка'} за 1 000 просмотров по тематикам
    </span>
    <TopicRates editor={editor} />
    <FieldError>{editor.errors.contentRates || editor.errors.rateRub}</FieldError>
    <span className={ui.hint}>
      Креатор при подаче выбирает тематику ролика, и ролик оплачивается по её ставке.
      {snapshot ? ' Надбавки за ссылку и промокод прибавляются к ставке тематики.' : ''} Добавить или
      убрать тематику можно на шаге «Бриф».
    </span>
  </div>
);

const PAYMENT_MODELS = [
  { value: 'CONTINUOUS', label: 'За просмотры' },
  { value: 'SNAPSHOT', label: 'Ссылка и промокод' },
];

const ConditionalLabel = ({ htmlFor, required, children }) => (
  <label className={ui.label} htmlFor={htmlFor}>
    {children}
    {required && (
      <span className={styles.required} aria-hidden="true">
        *
      </span>
    )}
  </label>
);

const SnapshotFields = ({ editor }) => {
  const { form, errors, campaign } = editor;
  const linkBonus = rubToKopecks(form.linkBonusRub) ?? 0;
  const promoBonus = rubToKopecks(form.promoBonusRub) ?? 0;
  const base = rubToKopecks(form.rateRub) ?? 0;
  // Ссылку и код тем, кто уже взял оффер, не поменять: они разместили прежние
  const locked = campaign.status !== 'DRAFT' && campaign.applicationsCount > 0;
  const code = form.promoCode.trim();

  return (
    <div className={styles.field}>
      <div className={ui.divider} />
      <span className={ui.label}>Ссылка в профиле и промокод в закрепе</span>
      <div className={styles.fieldGrid}>
        <div className={styles.field}>
          <label className={ui.label} htmlFor="campaign-link-bonus">
            Надбавка за ссылку в профиле
          </label>
          <MoneyInput editor={editor} id="campaign-link-bonus" name="linkBonusRub" />
          <FieldError>{errors.linkBonusRub}</FieldError>
          <span className={ui.hint}>За 1 000 просмотров сверх базы. Пусто или 0 — не платите.</span>
        </div>
        <div className={styles.field}>
          <label className={ui.label} htmlFor="campaign-promo-bonus">
            Надбавка за промокод в закрепе
          </label>
          <MoneyInput editor={editor} id="campaign-promo-bonus" name="promoBonusRub" />
          <FieldError>{errors.promoBonusRub}</FieldError>
          <span className={ui.hint}>За 1 000 просмотров сверх базы. Пример: база 50%, ссылка 30%, код 20%.</span>
        </div>
        <div className={styles.field}>
          <ConditionalLabel htmlFor="campaign-promo-url" required={linkBonus > 0}>
            Рекламная ссылка
          </ConditionalLabel>
          <input
            id="campaign-promo-url"
            type="url"
            placeholder="https://example.com/?utm_source=offer"
            maxLength={1024}
            onChange={editor.setField}
            disabled={locked}
            {...inputProps(editor, 'promoUrl')}
          />
          <FieldError>{errors.promoUrl}</FieldError>
          <span className={ui.hint}>
            Одна на всех креаторов: её ставят в ссылки профиля или канала. Проверяем адрес целиком,
            вместе с параметрами.{locked ? ' Креаторы уже взяли оффер — ссылку не поменять.' : ''}
          </span>
        </div>
        <div className={styles.field}>
          <ConditionalLabel htmlFor="campaign-promo-code" required={promoBonus > 0}>
            Промокод
          </ConditionalLabel>
          <input
            id="campaign-promo-code"
            type="text"
            placeholder="OFFER20"
            maxLength={64}
            onChange={editor.setField}
            disabled={locked}
            {...inputProps(editor, 'promoCode')}
          />
          <FieldError>{errors.promoCode}</FieldError>
          <span className={ui.hint}>
            Многоразовый и общий для всех. Проверьте, что он действительно работает у вас на сайте.
          </span>
        </div>
        <div className={styles.field}>
          <label className={ui.label} htmlFor="campaign-retention">
            Держать ссылку и закреп, дней
          </label>
          <IntInput editor={editor} id="campaign-retention" name="retentionDays" />
          <FieldError>{errors.retentionDays}</FieldError>
          <span className={ui.hint}>
            После подачи работы. Пусто — {DEFAULT_RETENTION_DAYS} дней. Надбавки засчитываются в конце срока.
          </span>
        </div>
        <div className={styles.field}>
          <label className={ui.label} htmlFor="campaign-max-reward">
            Не больше за один ролик
          </label>
          <MoneyInput editor={editor} id="campaign-max-reward" name="maxRewardRub" />
          <FieldError>{errors.maxRewardRub}</FieldError>
          <span className={ui.hint}>Пусто — без потолка.</span>
        </div>
      </div>
      <div className={styles.field}>
        <label className={ui.label} htmlFor="campaign-promo-benefit">
          Что даёт промокод
        </label>
        <input
          id="campaign-promo-benefit"
          type="text"
          placeholder="−20% на первый месяц, до 31 декабря"
          maxLength={2000}
          onChange={editor.setField}
          {...inputProps(editor, 'promoBenefit')}
        />
        <span className={ui.hint}>
          {code
            ? `Креатор получит готовый комментарий: «${commentTemplate({ code, benefit: form.promoBenefit.trim(), withLink: linkBonus > 0 })}»`
            : 'Попадёт в готовый текст комментария для креатора.'}
        </span>
      </div>
      {base > 0 && (linkBonus > 0 || promoBonus > 0) && (
        <div className={styles.field}>
          <span className={ui.label}>Что увидят креаторы — за 1 000 просмотров</span>
          <PlacementRates
            rates={{
              base,
              link: form.promoUrl.trim() ? linkBonus : 0,
              promo: code ? promoBonus : 0,
            }}
          />
        </div>
      )}
    </div>
  );
};

export const STEP_FIELDS = {
  brief: BriefFields,
  content: EditContent,
  terms: TermsFields,
  budget: BudgetFields,
};
