import React, { useState, useEffect, useRef } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import apiClient from '../../apiClient';
import Logo from '../shared/Logo/Logo';
import Icon from '../shared/Icon/Icon';
import Skeleton, { SkeletonPageHead, SkeletonText } from '../shared/Skeleton/Skeleton';
import ThemeSwitch from '../shared/ThemeSwitch/ThemeSwitch';
import { useSession } from '../../shared/session';
import { errorMessage } from '../../shared/auth';
import { ROLE_LABELS } from '../../shared/dictionaries';
import { MANAGER_URL, MANAGER_USERNAME } from '../shared/ManagerLink/ManagerLink';
import ui from '../../shared/ui.module.css';
import styles from './AppLayout.module.css';

const TAB_LIMIT = 4;
const NAV_PLACEHOLDERS = 5;

// The single-role menu says «Финансы». In a combined menu these are two separate destinations.
const menuTabs = (tabs) => {
  const wallet = tabs.find((tab) => tab.key === 'WALLET');
  const earnings = tabs.find((tab) => tab.key === 'EARNINGS');
  if (!wallet || !earnings || wallet.label !== earnings.label) return tabs;
  return tabs.map((tab) => {
    if (tab === wallet) return { ...tab, label: 'Кошелёк', shortLabel: 'Кошелёк' };
    if (tab === earnings) return { ...tab, label: 'Заработок', shortLabel: 'Заработок' };
    return tab;
  });
};

const AppLayout = () => {
  const drawer = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSession();

  const account = session.user || apiClient.getJwtMetadata();
  const role = account?.role;
  const userName = account?.name || account?.username || '';
  const roleLabel = ROLE_LABELS[role] || role || '';
  const tabs = menuTabs(session.tabs);
  const profileTab = session.tabs.find((tab) => tab.key === 'PROFILE');
  const quickTabs = tabs.slice(0, TAB_LIMIT);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    if (!menuOpen) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const wide = window.matchMedia('(min-width: 901px)');
    const onResize = () => { if (wide.matches) setMenuOpen(false); };
    wide.addEventListener('change', onResize);
    drawer.current?.querySelector('button')?.focus();
    return () => {
      wide.removeEventListener('change', onResize);
      document.body.style.overflow = before;
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const escape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        requestAnimationFrame(() => document.getElementById('offer-menu')?.focus());
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [menuOpen]);

  const currentTab = tabs
    .filter((tab) => tab.path === location.pathname ||
      (!tab.exact && location.pathname.startsWith(tab.path + '/')))
    .sort((a, b) => b.path.length - a.path.length)[0];

  const closeMenu = () => {
    setMenuOpen(false);
    requestAnimationFrame(() => document.getElementById('offer-menu')?.focus());
  };

  const handleLogout = () => {
    apiClient.clearToken();
    navigate('/login', { replace: true });
  };

  if (!apiClient.hasLiveToken()) {
    const from = encodeURIComponent(location.pathname + location.search + location.hash);
    return <Navigate to={`/login?from=${from}`} replace />;
  }

  const initial = userName.trim().charAt(0).toUpperCase() || '·';
  const avatarUrl = session.user?.avatarUrl;
  const avatarImage = avatarUrl ? (
    <img src={avatarUrl} alt="" className={styles.avatarImage} />
  ) : (
    initial
  );

  const navList = (
    <nav
      className={styles.nav}
      aria-label="Разделы кабинета"
      aria-busy={session.status === 'loading' || undefined}
    >
      {session.status === 'loading'
        ? Array.from({ length: NAV_PLACEHOLDERS }, (_, index) => (
            <Skeleton key={index} block height={46} radius={12} />
          ))
        : tabs.map((tab) => (
            <NavLink
              key={tab.key}
              to={tab.path}
              onClick={menuOpen ? closeMenu : undefined}
              end={tab.exact}
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              <Icon name={tab.icon} className={styles.navIcon} />
              <span>{tab.label}</span>
            </NavLink>
          ))}
    </nav>
  );

  const userCard = (
    <>
      <span className={styles.userAvatar} aria-hidden="true">
        {avatarImage}
      </span>
      <span className={styles.userText}>
        <span className={styles.userName}>{userName || 'Профиль'}</span>
        <span className={styles.userRole}>Личный кабинет</span>
      </span>
    </>
  );

  const content =
    session.status === 'ready' ? (
      <Outlet />
    ) : session.status === 'error' ? (
      <div className={ui.page}>
        <p className={ui.errorBanner} role="alert">
          {errorMessage(session.error, 'Не удалось загрузить разделы кабинета')}
        </p>
        <button type="button" className={ui.btnPrimary} onClick={session.reload}>
          Попробовать ещё раз
        </button>
      </div>
    ) : (
      <div className={ui.page} aria-busy="true">
        <SkeletonPageHead />
        <SkeletonText lines={4} />
      </div>
    );

  const sidebarFooter = (
    <div className={styles.sidebarFooter}>
      <ThemeSwitch className={styles.themeSwitch} />
      <a className={styles.help} href={MANAGER_URL} target="_blank" rel="noreferrer">
        <span className={styles.helpTitle}>Нужна помощь?</span>
        <span className={styles.helpText}>Telegram @{MANAGER_USERNAME}</span>
      </a>
      <div className={styles.user}>
        {profileTab ? (
          <NavLink to={profileTab.path} className={styles.userLink} title={userName}>
            {userCard}
          </NavLink>
        ) : (
          <span className={styles.userLink} title={userName}>
            {userCard}
          </span>
        )}
        <button
          type="button"
          className={styles.logout}
          onClick={handleLogout}
          title="Выйти"
          aria-label="Выйти"
        >
          <Icon name="logout" size={18} />
        </button>
      </div>
    </div>
  );

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <NavLink to="/app" className={styles.brand} aria-label="offer">
          <Logo withText />
        </NavLink>
        {roleLabel && <span className={styles.rolePill}>{roleLabel}</span>}
        {navList}
        {sidebarFooter}
      </aside>

      <div className={styles.main} inert={menuOpen ? '' : undefined}>
        <header className={styles.topbar}>
          <NavLink to="/app" className={styles.topbarBrand} aria-label="offer">
            <Logo withText />
          </NavLink>
          <span className={styles.breadcrumb}>
            {roleLabel || 'Кабинет'} <span aria-hidden="true"> / </span> {currentTab?.label || 'Обзор'}
          </span>
          <div className={styles.topbarActions}>
            {profileTab && (
              <NavLink to={profileTab.path} className={styles.topbarAvatar} aria-label="Профиль" title={userName}>
                {avatarImage}
              </NavLink>
            )}
            <button
              type="button"
              id="offer-menu"
              className={styles.burger}
              aria-controls="offer-drawer"
              aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
            </button>
          </div>
        </header>

        <main className={styles.content}>{content}</main>
      </div>

      <div
        className={`${styles.backdrop} ${menuOpen ? styles.backdropOpen : ''}`}
        onClick={closeMenu}
      />
      <aside
        className={`${styles.drawer} ${menuOpen ? styles.drawerOpen : ''}`}
        ref={drawer}
        role="dialog"
        aria-label="Меню кабинета"
        aria-modal={menuOpen || undefined}
        inert={menuOpen ? undefined : ''}
        id="offer-drawer"
        aria-hidden={!menuOpen}
      >
        {roleLabel && <span className={styles.rolePill}>{roleLabel}</span>}
        <button type="button" className={styles.closeMenu} aria-label="Закрыть меню" onClick={closeMenu}>
          <Icon name="close" size={22} />
        </button>
        {navList}
        {sidebarFooter}
      </aside>

      <nav className={styles.tabbar} inert={menuOpen ? '' : undefined} aria-label="Быстрые разделы">
        {quickTabs.map((tab) => (
          <NavLink
            key={tab.key}
            to={tab.path}
            end={tab.exact}
            className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}
          >
            <Icon name={tab.icon} size={22} />
            <span>{tab.shortLabel || tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};

export default AppLayout;
