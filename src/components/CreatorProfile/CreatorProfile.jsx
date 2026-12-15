import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import Field from '../shared/Field/Field';
import Skeleton, { SkeletonPageHead } from '../shared/Skeleton/Skeleton';
import { formatDate } from '../../shared/dictionaries';
import ui from '../../shared/ui.module.css';
import styles from './CreatorProfile.module.css';

const emptyForm = {
  displayName: '',
  bio: '',
};

const orNull = (value) => {
  const trimmed = String(value ?? '').trim();
  return trimmed === '' ? null : trimmed;
};

const formFromProfile = (profile) => ({
  displayName: profile.displayName || '',
  bio: profile.bio || '',
});

const CreatorProfile = () => {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [savedForm, setSavedForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState('');
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.api.getCreatorProfile();
      setProfile(res.data);
      const filled = formFromProfile(res.data);
      setForm(filled);
      setSavedForm(filled);
      setPageError('');
    } catch (err) {
      setPageError(
        err?.response?.data?.message || err?.message || 'Не удалось загрузить профиль'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const setField = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const dirty = Object.keys(form).some((key) => form[key] !== savedForm[key]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await apiClient.api.updateCreatorProfile({
        displayName: orNull(form.displayName),
        bio: orNull(form.bio),
      });
      setProfile(res.data);
      const savedFields = formFromProfile(res.data);
      setForm(savedFields);
      setSavedForm(savedFields);
      toast.success('Профиль сохранён');
    } catch (err) {
      setError(
        err?.response?.data?.message || err?.message || 'Не удалось сохранить профиль'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={ui.page} aria-busy="true">
        <SkeletonPageHead eyebrow="Креатор" title="Профиль креатора" />
        <div className={`${ui.card} ${styles.card}`}>
          <div className={styles.formGrid}>
            <Skeleton className={styles.wide} block height={48} radius="var(--field-radius)" />
            <Skeleton className={styles.wide} block height={138} radius="var(--field-radius)" />
          </div>
          <div className={styles.formActions}>
            <Skeleton width="8rem" height={44} radius="var(--button-radius)" />
          </div>
        </div>
      </div>
    );
  }

  if (pageError && !profile) {
    return (
      <div className={ui.page}>
        <div className={ui.errorBanner} role="alert">
          {pageError}{' '}
          <button type="button" className={ui.btnSecondary} onClick={loadProfile}>Повторить</button>
        </div>
      </div>
    );
  }

  return (
    <div className={ui.page}>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <h2 className={ui.sectionTitle}>Об авторе</h2>
          <p className={ui.subtitle}>
            {profile?.name || 'Укажите имя и расскажите, какие видео вы снимаете.'}
            {profile?.updatedAt ? ` · обновлён ${formatDate(profile.updatedAt)}` : ''}
          </p>
        </div>
      </header>

      <form className={`${ui.card} ${styles.card}`} onSubmit={handleSubmit} noValidate>
        <div className={styles.formGrid}>
          <Field label="Отображаемое имя" className={styles.wide}>
            <input
              type="text"
              name="displayName"
              value={form.displayName}
              onChange={setField}
              className={ui.input}
              autoComplete="off"
            />
          </Field>
          <Field label="О себе" className={styles.wide}>
            <textarea
              name="bio"
              value={form.bio}
              onChange={setField}
              className={ui.textarea}
              rows={3}
            />
          </Field>
        </div>

        {error && <p role="alert" className={`${ui.errorText} ${styles.formError}`}>{error}</p>}

        <div className={styles.formActions}>
          {dirty && !saving && <span className={ui.hint} role="status">Есть несохранённые изменения</span>}
          <button type="submit" className={ui.btnPrimary} disabled={saving || !dirty}>
            {saving ? 'Сохранение…' : 'Сохранить'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreatorProfile;
