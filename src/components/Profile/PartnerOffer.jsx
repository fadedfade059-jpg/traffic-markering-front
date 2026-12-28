import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import apiClient from '../../apiClient';
import Icon from '../shared/Icon/Icon';
import { SkeletonText } from '../shared/Skeleton/Skeleton';
import { errorMessage } from '../../shared/auth';
import { formatRubles } from '../../shared/money';
import ui from '../../shared/ui.module.css';
import styles from './PartnerOffer.module.css';

const PartnerOffer = () => {
  const { hash } = useLocation();
  const [partner, setPartner] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    apiClient.api
      .myPartner()
      .then((res) => {
        if (alive) setPartner(res.data);
      })
      .catch((err) => {
        if (alive) setError(errorMessage(err, 'Не удалось загрузить партнёрскую программу'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!loading && hash === '#partner') document.getElementById('partner')?.scrollIntoView();
  }, [hash, loading]);

  const active = Boolean(partner?.active);

  return (
    <section id="partner" className={`${ui.cardAccent} ${styles.card}`} aria-busy={loading || undefined}>
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden="true">
          <Icon name="gift" size={22} />
        </span>
        <div>
          <span className={[ui.eyebrow, styles.label].join(" ")}>Партнёрская программа</span>
          <h2 className={styles.title}>
            {active ? 'Вы партнёр Offer' : 'Приглашайте в Offer'}
          </h2>
        </div>
      </div>

      {loading ? (
        <div className={styles.skeleton}>
          <SkeletonText lines={3} />
        </div>
      ) : active ? (
        <p className={styles.text}>
          Приглашённых пользователей — {partner.invitedCount ?? 0}. Вы заработали {formatRubles(partner.earnedKopecks ?? 0)}.
          В разделе программы доступны ваша ссылка, ставки и история начислений.
        </p>
      ) : (
        <ul className={styles.terms}>
          <li>Приглашайте креаторов и рекламодателей по одной ссылке.</li>
          <li>Получайте до 15% от комиссии Offer за приглашённых креаторов и до 10% за рекламодателей.</li>
          <li>Начисления поступают на ваш баланс в «Финансах».</li>
        </ul>
      )}
      <Link to="/app/referral" className={`${ui.btnOnAccent} ${styles.action}`}>
        Мои уровни
        <Icon name="arrowRight" size={16} />
      </Link>
      {error && <p className={styles.error}>{error}</p>}
    </section>
  );
};

export default PartnerOffer;
