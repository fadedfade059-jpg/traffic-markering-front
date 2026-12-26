import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { clearFieldError, hasErrors } from '../../shared/validation';
import { formatIntInput, formatRubInput, formatRubles, kopecksToRub } from '../../shared/money';
import {
  FORM_FIELDS,
  MATERIALS_MAX,
  MATERIAL_MAX_BYTES,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  formFromCampaign,
  findTopic,
  recommendedRateInput,
  formToRequest,
  normalizeLink,
  sameValue,
  suggestedRateInput,
  topicFromCampaign,
  validateCampaign,
  isTopicSelected,
  removeTopicRate,
  toggleTopic,
  withContentRates,
} from './campaignForm';

const useCampaignForm = (initialCampaign) => {
  const [campaign, setCampaign] = useState(initialCampaign);
  const [form, setForm] = useState(() => formFromCampaign(initialCampaign));
  const [savedForm, setSavedForm] = useState(() => formFromCampaign(initialCampaign));
  const [photoPreview, setPhotoPreview] = useState(initialCampaign.photoUrl || '');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [materialProgress, setMaterialProgress] = useState(null);
  const [folder, selectFolder] = useState('');
  const materialFolder = form.brandAccounts ? folder : '';
  const [links, setLinks] = useState({});
  const link = links[materialFolder] || { url: '', title: '' };
  const setMaterialFolder = id => {
    selectFolder(id);
    setLinkError('');
  };
  const [linkError, setLinkError] = useState('');
  const [wallet, setWallet] = useState(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [benchmarks, setBenchmarks] = useState(null);
  const [benchmarksLoading, setBenchmarksLoading] = useState(true);
  const [pickedTopics, setPickedTopics] = useState([]);
  const ratePrefilled = useRef(false);
  const ownsWallet = apiClient.getJwtMetadata()?.role === 'CUSTOMER';

  const loadWallet = useCallback(async () => {
    try {
      const res = await apiClient.api.myWallet();
      setWallet(res.data);
    } catch {
      setWallet(null);
    } finally {
      setWalletLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  useEffect(() => {
    apiClient.api
      .campaignBenchmarks()
      .then((res) => setBenchmarks(res.data))
      .catch(() => setBenchmarks(null))
      .finally(() => setBenchmarksLoading(false));
  }, []);

  useEffect(() => {
    if (!photoPreview.startsWith('blob:')) return undefined;
    return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const topics = benchmarks?.topics ?? [];
  const campaignTopic = useMemo(() => topicFromCampaign(campaign), [campaign]);
  const knownTopics = [...topics, ...pickedTopics, campaignTopic];
  const topic = findTopic(knownTopics, form.topic);
  // Несколько тематик — строки ставок; одна — основная тематика с общей ставкой
  const selectedTopics =
    form.contentRates.length > 0
      ? form.contentRates.map(
          (rate) =>
            findTopic(knownTopics, rate.topicCode) || {
              code: rate.topicCode,
              description: rate.name,
              averageRatePerThousandKopecks: null,
            }
        )
      : topic
        ? [topic]
        : [];

  const prefillRate = useCallback(() => {
    if (ratePrefilled.current || !benchmarks) return;
    ratePrefilled.current = true;
    const rateRub = recommendedRateInput(topic) || suggestedRateInput(benchmarks.medianRatePerThousandKopecks);
    setForm((prev) => (prev.rateRub || prev.contentRates.length > 0 ? prev : { ...prev, rateRub }));
  }, [benchmarks, topic]);

  const touch = (name) => {
    clearFieldError(setErrors, name);
    setError('');
  };

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    touch(name);
  };

  const setField = (e) => updateField(e.target.name, e.target.value);
  const setMoneyField = (e) => updateField(e.target.name, formatRubInput(e.target.value));
  const setIntField = (e) => updateField(e.target.name, formatIntInput(e.target.value));

  const togglePlatform = (platform) => {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(platform)
        ? prev.platforms.filter((item) => item !== platform)
        : [...prev.platforms, platform],
    }));
    touch('platforms');
  };

  const touchTopics = () => {
    touch('topic');
    touch('contentRates');
    touch('rateRub');
  };

  const removeContentRate = (index) => {
    setForm((prev) => removeTopicRate(prev, index));
    touchTopics();
  };

  const setContentRate = (index, value) => {
    setForm((prev) =>
      withContentRates(
        prev,
        prev.contentRates.map((rate, position) =>
          position === index ? { ...rate, rateRub: formatRubInput(value) } : rate
        )
      )
    );
    touchTopics();
  };

  const setRate = (rateRub) => updateField('rateRub', rateRub);

  const setViewRegion = (region) => updateField('viewRegion', region);
  const setPaymentModel = (model) => updateField('paymentModel', model);
  const setBrandAccounts = (enabled) => {
    if (campaign.status !== 'DRAFT' || enabled === form.brandAccounts) return;
    if (!enabled && form.materials.some(material => material.characterId)) {
      toast.error('Сначала переместите материалы персонажей в общую папку или удалите их.');
      return;
    }
    if (enabled && form.contentRates.length && !window.confirm('В этом формате одна тематика. Оставить первую и убрать ставки по остальным тематикам?')) return;
    setForm((prev) => enabled
      ? { ...prev, brandAccounts: true, paymentModel: 'CONTINUOUS', maxVideosPerCreator: null, contentRates: [] }
      : { ...prev, brandAccounts: false });
    touch('brandAccounts');
    touchTopics();
  };
  // Найденная поиском или только что добавленная тематика в топ не входит — запоминаем её
  const rememberTopic = (picked) =>
    setPickedTopics((prev) => (findTopic(prev, picked.code) ? prev : [...prev, picked]));

  const toggleTopicChoice = (picked) => {
    rememberTopic(picked);
    setForm((prev) => toggleTopic(prev, picked, findTopic(knownTopics, prev.topic)));
    touchTopics();
  };

  // Из поиска тематику только добавляем: повторный выбор её не снимает
  const selectTopic = (picked) => {
    rememberTopic(picked);
    setForm((prev) =>
      isTopicSelected(prev, picked) ? prev : toggleTopic(prev, picked, findTopic(knownTopics, prev.topic))
    );
    touchTopics();
  };

  const materialsFull = form.materials.length >= MATERIALS_MAX;

  const moveMaterial = (index, characterId) => {
    setForm(prev => ({ ...prev, materials: prev.materials.map((material, position) =>
      position === index ? { ...material, characterId: characterId || null, characterName: '' } : material) }));
    touch('materials');
  };

  const addMaterial = (material) => {
    const characterId = form.brandAccounts ? materialFolder || null : null;
    setForm(prev => ({ ...prev, materials: [...prev.materials, { ...material, characterId }] }));
    touch('materials');
  };

  const removeMaterial = (index) => {
    setForm((prev) => ({
      ...prev,
      materials: prev.materials.filter((_, position) => position !== index),
    }));
    setError('');
  };

  const uploadToStorage = async (presign, file, contentType, onProgress) => {
    const res = await presign({ filename: file.name, contentType });
    const { uploadUrl, key } = res.data;
    await axios.put(uploadUrl, file, {
      headers: { 'Content-Type': contentType },
      onUploadProgress: (event) => {
        if (event.total) onProgress(Math.round((event.loaded / event.total) * 100));
      },
    });
    return key;
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      toast.error('Обложка — JPEG, PNG, WebP или GIF.');
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      toast.error('Обложка не больше 10 МБ.');
      return;
    }
    setUploadProgress(0);
    setError('');
    try {
      const key = await uploadToStorage(
        apiClient.api.presignCampaignPhoto,
        file,
        file.type,
        setUploadProgress
      );
      updateField('photoKey', key);
      setPhotoPreview(URL.createObjectURL(file));
      toast.success('Обложка загружена');
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось загрузить обложку'));
    } finally {
      setUploadProgress(null);
    }
  };

  const handleMaterialChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (materialsFull) {
      toast.error(`Не больше ${MATERIALS_MAX} материалов.`);
      return;
    }
    if (form.brandAccounts && (file.type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(file.name))) {
      toast.error('Для ролика выберите «Загрузить по профилям» или откройте нужный профиль.');
      return;
    }
    if (file.size > MATERIAL_MAX_BYTES) {
      toast.error('Файл не больше 100 МБ. Большие материалы приложите ссылкой.');
      return;
    }
    const contentType = file.type || 'application/octet-stream';
    setMaterialProgress(0);
    setError('');
    try {
      const key = await uploadToStorage(
        apiClient.api.presignCampaignMaterial,
        file,
        contentType,
        setMaterialProgress
      );
      addMaterial({
        kind: 'FILE',
        title: file.name.slice(0, 255),
        url: '',
        fileKey: key,
        contentType,
        sizeBytes: file.size,
        opensInBrowser: false,
      });
      toast.success('Файл загружен');
    } catch (err) {
      toast.error(errorMessage(err, 'Не удалось загрузить файл'));
    } finally {
      setMaterialProgress(null);
    }
  };

  const handleAddLink = () => {
    const url = normalizeLink(link.url);
    if (!url) {
      setLinkError('Укажите адрес ссылки, например disk.yandex.ru/d/…');
      return;
    }
    if (materialsFull) {
      setLinkError(`Не больше ${MATERIALS_MAX} материалов.`);
      return;
    }
    addMaterial({
      kind: 'LINK',
      title: link.title.trim() || url,
      url,
      fileKey: '',
      contentType: '',
      sizeBytes: null,
      opensInBrowser: true,
    });
    setLinks(prev => ({ ...prev, [materialFolder]: undefined }));
    setLinkError('');
  };

  const setLinkField = (e) => {
    const { name, value } = e.target;
    setLinks(prev => ({ ...prev, [materialFolder]: { ...link, [name]: value } }));
    setLinkError('');
  };

  const addLinkOnEnter = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    handleAddLink();
  };

  const dirty = FORM_FIELDS.some((key) => !sameValue(form[key], savedForm[key], key));

  const savedBudgetKopecks = campaign.budgetKopecks ?? 0;
  const spentKopecks = campaign.spentKopecks ?? 0;
  const availableKopecks = wallet ? (wallet.balanceKopecks ?? 0) + savedBudgetKopecks : null;

  const fillAvailableBudget = () => {
    if (availableKopecks == null) return;
    updateField('budgetRub', formatRubInput(kopecksToRub(availableKopecks)));
  };

  const budgetError = (budgetKopecks) => {
    // Ноль — не ошибка: кампания встанет на паузу и запустится сама, когда бюджет выделят
    if (budgetKopecks === 0 && spentKopecks === 0) return '';
    const minBudgetKopecks = benchmarks?.minBudgetKopecks ?? 0;
    if (budgetKopecks < minBudgetKopecks) {
      return `Минимальный бюджет — ${formatRubles(minBudgetKopecks)}`;
    }
    if (budgetKopecks < spentKopecks) {
      return `Нельзя опустить ниже уже начисленного: ${formatRubles(spentKopecks)}`;
    }
    if (ownsWallet && availableKopecks != null && budgetKopecks > availableKopecks) {
      return `Не хватает средств в кошельке: доступно ${formatRubles(availableKopecks)}`;
    }
    return '';
  };

  const applySaved = (saved) => {
    const filled = formFromCampaign(saved);
    setCampaign(saved);
    setForm(filled);
    setSavedForm(filled);
    setPhotoPreview(saved.photoUrl || '');
    setSavedAt(new Date());
  };

  const persist = async (nextForm, status) => {
    const changed = FORM_FIELDS.some((key) => !sameValue(nextForm[key], savedForm[key], key));
    const changesStatus = Boolean(status) && status !== campaign.status;
    if (!changed && !changesStatus) {
      setError('');
      return campaign;
    }

    setSaving(true);
    setError('');
    try {
      let saved = campaign;
      if (changed) {
        const res = await apiClient.api.updateCampaign(campaign.id, formToRequest(nextForm));
        saved = res.data;
        if (nextForm.brandAccounts && nextForm.materials.some((item, index) =>
          (item.characterId || null) !== (saved.materials?.[index]?.characterId || null))) {
          setError('Сервер не подтвердил распределение материалов. Проверьте папки и сохраните ещё раз.');
          return null;
        }
      }
      if (changesStatus) {
        const res = await apiClient.api.updateCampaignStatus(campaign.id, { status });
        saved = res.data;
      }
      applySaved(saved);
      if (changed) loadWallet();
      return saved;
    } catch (err) {
      setError(errorMessage(err, 'Не удалось сохранить кампанию'));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const save = async ({ fields = FORM_FIELDS, requireFilled = false, status } = {}) => {
    const nextErrors = validateCampaign(form, fields, { requireFilled, budgetError });
    setErrors((prev) => ({ ...prev, ...nextErrors }));
    if (hasErrors(nextErrors)) {
      setError('Проверьте выделенные поля');
      return null;
    }
    return persist(form, status);
  };

  const saveValidFields = async () => {
    const fieldErrors = validateCampaign(form, FORM_FIELDS, {
      requireFilled: false,
      budgetError,
    });
    const skippedFields = FORM_FIELDS.filter((field) => fieldErrors[field]);
    const validForm = Object.fromEntries(
      FORM_FIELDS.map((field) => [field, skippedFields.includes(field) ? savedForm[field] : form[field]])
    );
    const saved = await persist(validForm);
    return saved && { saved, skippedFields };
  };

  const busy = saving || uploadProgress !== null || materialProgress !== null;

  return {
    campaign,
    form,
    errors,
    error,
    dirty,
    busy,
    saving,
    savedAt,
    photoPreview,
    uploadProgress,
    materialProgress,
    materialsFull,
    link,
    linkError,
    walletLoading,
    benchmarks,
    benchmarksLoading,
    topics,
    topic,
    selectedTopics,
    availableKopecks,
    savedBudgetKopecks,
    setField,
    setCreatorRules: (rules) => updateField('creatorRules', rules),
    setMoneyField,
    setRate,
    fillAvailableBudget,
    setIntField,
    togglePlatform,
    setViewRegion,
    setPaymentModel,
    setBrandAccounts,
    removeContentRate,
    setContentRate,
    toggleTopic: toggleTopicChoice,
    selectTopic,
    prefillRate,
    materialFolder,
    setMaterialFolder,
    moveMaterial,
    removeMaterial,
    handlePhotoChange,
    handleMaterialChange,
    handleAddLink,
    setLinkField,
    addLinkOnEnter,
    save,
    saveValidFields,
  };
};

export default useCampaignForm;
