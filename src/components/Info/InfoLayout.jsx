import React, { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import PublicLayout from '../shared/PublicLayout/PublicLayout';
import { CONTACT_EMAIL } from './legal';
import ui from '../../shared/ui.module.css';
import styles from './Info.module.css';

const sections = [
  ['/info', 'О сервисе'],
  ['/info/docs', 'Документация'],
  ['/info/terms', 'Соглашение'],
  ['/info/privacy', 'Политика обработки данных'],
  ['/info/consent', 'Согласие на обработку данных'],
];

const InfoLayout = ({ title, lead, children }) => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  const links = sections.map(([path, label]) => (
    <NavLink key={path} to={path} end>{label}</NavLink>
  ));

  return (
    <PublicLayout>
      <div className={styles.guide}>
        <nav className={styles.nav} aria-label="Справка и документы">
          <div className={styles.desktop}>
            <span className={ui.eyebrow}>Справка и документы</span>
            {links}
          </div>
          <details key={pathname} className={styles.mobile}>
            <summary>Справка и документы</summary>
            {links}
          </details>
        </nav>
        <article className={styles.article}>
          {title && (
            <header className={styles.head}>
              <h1 className={ui.title}>{title}</h1>
              {lead && <p className={ui.subtitle}>{lead}</p>}
              <div className={styles.paths}>
                <Link to="/creator" className={ui.btnPrimary}>Креаторам</Link>
                <Link to="/adv" className={ui.btnSecondary}>Рекламодателям</Link>
              </div>
            </header>
          )}
          {children}
          <p className={styles.contact}>
            Написать в поддержку{' '}
            <a className={styles.link} href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </article>
      </div>
    </PublicLayout>
  );
};

export default InfoLayout;
