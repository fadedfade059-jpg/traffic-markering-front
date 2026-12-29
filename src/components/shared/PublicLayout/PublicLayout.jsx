import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import apiClient from '../../../apiClient';
import Logo from '../Logo/Logo';
import Icon from '../Icon/Icon';
import styles from './PublicLayout.module.css';

const NAV = [
  { to: '/#offers', label: 'Офферы' },
  { to: '/adv', label: 'Рекламодателям' },
  { to: '/creator', label: 'Креаторам' },
  { to: '/info', label: 'Как это работает' },
];

const YEAR = new Date().getFullYear();

const PublicLayout = ({
  children,
  wide = false,
  nav = NAV,
  startTo = '/register',
  startLabel = 'Начать',
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const authorized = apiClient.hasLiveToken();

  useEffect(() => {
    setMenuOpen(false);
    // Внутренние ссылки не перезагружают страницу. Скроллим к разделу и при повторном нажатии.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [location.pathname, location.hash, location.key]);

  const isActive = (to) => {
    if (to.startsWith('/#')) return location.pathname === '/' && location.hash === to.slice(1);
    return location.pathname.startsWith(to);
  };

  const links = nav.map((item) => (
    <Link
      key={item.to}
      to={item.to}
      className={`${styles.navLink} ${isActive(item.to) ? styles.navLinkActive : ''}`}
    >
      {item.label}
    </Link>
  ));

  const actions = authorized ? (
    <Link to="/app" className={styles.primary}>
      В кабинет
    </Link>
  ) : (
    <>
      <Link to="/login" className={styles.secondary}>
        Войти
      </Link>
      <Link to={startTo} className={styles.primary}>
        {startLabel}
      </Link>
    </>
  );

  return (
    <div className={styles.page}>
      <header className={styles.header} onKeyDown={(e) => {
        if (e.key === 'Escape' && menuOpen) {
          e.currentTarget.querySelector('button[aria-expanded]')?.focus();
          setMenuOpen(false);
        }
      }}>
        <div className={`${styles.headerInner} ${wide ? styles.wide : ''}`}>
          <Link to="/" className={styles.brand} aria-label="offer">
            <Logo withText />
          </Link>
          <nav className={styles.nav} aria-label="Разделы сайта">
            {links}
          </nav>
          <div className={styles.actions}>{actions}</div>
          <button
            type="button"
            className={styles.burger}
            aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
          </button>
        </div>
        {menuOpen && (
          <div className={styles.mobileMenu}>
            {links}
            <div className={styles.mobileActions}>{actions}</div>
          </div>
        )}
      </header>

      <main className={`${styles.main} ${wide ? styles.wide : ''}`}>{children}</main>

      <footer className={styles.footer}>
        <div className={`${styles.footerInner} ${wide ? styles.wide : ''}`}>
          <Logo withText className={styles.footerLogo} />
          <span className={styles.tagline}>Контент. Охват. Результат.</span>
          <nav className={styles.footerNav} aria-label="Документы">
            <NavLink to="/info" className={styles.footerLink}>
              О сервисе
            </NavLink>
            <NavLink to="/info/docs" className={styles.footerLink}>
              Документация
            </NavLink>
            <NavLink to="/info/terms" className={styles.footerLink}>
              Соглашение
            </NavLink>
            <NavLink to="/info/privacy" className={styles.footerLink}>
              Персональные данные
            </NavLink>
            <NavLink to="/info/consent" className={styles.footerLink}>
              Согласие
            </NavLink>
          </nav>
          <span className={styles.copy}>© Offer, {YEAR}</span>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
