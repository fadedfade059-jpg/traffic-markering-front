import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSession } from '../../shared/session';
import ui from '../../shared/ui.module.css';
import styles from './Profile.module.css';
import apiClient from '../../apiClient';
import CreatorProfile from '../CreatorProfile/CreatorProfile';
import CustomerProfile from '../CustomerProfile/CustomerProfile';
import CreatorSocialAccounts from '../CreatorSocialAccounts/CreatorSocialAccounts';
import AvatarSettings from './AvatarSettings';
import ThemeSettings from './ThemeSettings';
import PartnerOffer from './PartnerOffer';
import LoginSettings from './LoginSettings';
import SourceAnalyticsSettings from './SourceAnalyticsSettings';

const PARTNER_ROLES = ['CUSTOMER', 'CREATOR', 'ADMIN'];

/**
 * Один адрес /app/profile на обе роли: какой профиль показать, решает роль из JWT.
 * Лишний запрос /api/auth/me не нужен — роль уже лежит в токене.
 */
const RoleProfile = ({ role }) => {
  if (role === 'CREATOR') {
    return (
      <>
        <CreatorProfile />
        <CreatorSocialAccounts />
      </>
    );
  }

  // У админа на бэке есть доступ к обоим профилям — показываем оба, друг под другом.
  if (role === 'ADMIN') {
    return (
      <>
        <CustomerProfile />
        <CreatorProfile />
        <CreatorSocialAccounts />
      </>
    );
  }

  // CUSTOMER и всё, что не распозналось: профиль заказчика, а нет прав — форма
  // покажет ошибку с бэка, это честнее пустой страницы.
  return <CustomerProfile />;
};

const Profile = () => {
  const role = apiClient.getJwtMetadata()?.role;

  const { user } = useSession();
  const { hash } = useLocation();
  const socials = role === 'CREATOR' || role === 'ADMIN';

  // Переход из кабинета через React Router не переносит фокус к якорю.
  useEffect(() => {
    if (!['#socials', '#access', '#theme', '#partner'].includes(hash)) return;
    const section = document.getElementById(hash.slice(1));
    const heading = section?.querySelector('h2');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <div className={[ui.page, styles.profile].join(' ')}>
      <header className={ui.pageHead}>
        <div className={ui.pageHeadMain}>
          <span className={ui.eyebrow}>Настройки</span>
          <h1 className={ui.title}>Мой профиль</h1>
        </div>
        <nav className={styles.shortcuts} aria-label="Разделы профиля">
          {socials && <a href="#socials">Соцсети</a>}
          {PARTNER_ROLES.includes(role) && <Link to="/app/referral">Партнёрам</Link>}
          {user && <a href="#access">Вход</a>}
          <a href="#theme">Оформление</a>
        </nav>
      </header>
      <div className={styles.sections}>
        <AvatarSettings />
        <RoleProfile role={role} />
        <LoginSettings />
        {user && ['CREATOR', 'CUSTOMER', 'ADMIN', 'SUPER_ADMIN'].includes(role) && (
          <SourceAnalyticsSettings key={user.id} />
        )}
        <ThemeSettings>{PARTNER_ROLES.includes(role) && <PartnerOffer />}</ThemeSettings>
      </div>
    </div>
  );
};

export default Profile;
