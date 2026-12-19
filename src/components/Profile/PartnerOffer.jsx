import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import Icon from '../shared/Icon/Icon';
import Skeleton, { SkeletonText } from '../shared/Skeleton/Skeleton';
import { useSession } from '../../shared/session';
import { errorMessage } from '../../shared/auth';
import { formatRubles } from '../../shared/money';
import ui from '../../shared/ui.module.css';
import styles from './PartnerOffer.module.css';

const PartnerOffer = () => {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const session = useSession();
  const [partner, setPartner] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);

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

  const join = async () => {
    setJoining(true);
    setError('');
    try {
      await apiClient.api.activatePartner();
      toast.success('Партнёрская программа подключена');
      session.reload();
      navigate('/app/referral');
    } catch (err) {
      setError(errorMessage(err, 'Не удалось подключить партнёрскую программу'));
      setJoining(false);
    }
  };

  if (!loading && !partner && !error) return null;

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
            {active ? 'Вы партнёр Offer' : 'Станьте партнёром Offer'}
          </h2>
        </div>
      </div>

      {loading ? (
        <div className={styles.skeleton}>
          <SkeletonText lines={3} />
          <Skeleton width="11rem" height={44} radius="var(--button-radius)" />
        </div>
      ) : active ? (
        <>
          <p className={styles.text}>
            Приглашённых пользователей — {partner.invitedCount ?? 0}. Вы заработали {formatRubles(partner.earnedKopecks ?? 0)}.
            В разделе программы доступны ваша ссылка, ставки и история начислений.
          </p>
          <Link to="/app/referral" className={`${ui.btnOnAccent} ${styles.action}`}>
            Мои приглашения
            <Icon name="arrowRight" size={16} />
          </Link>
        </>
      ) : (
        partner && (
          <>
            <ul className={styles.terms}>
              <li>Приглашайте креаторов и рекламодателей по одной ссылке.</li>
              <li>Получайте до 15% от комиссии Offer за приглашённых креаторов и до 10% за рекламодателей.</li>
              <li>Начисления поступают на ваш баланс в «Финансах».</li>
            </ul>
            <button
              type="button"
              className={`${ui.btnOnAccent} ${styles.action}`}
              onClick={join}
              disabled={joining}
            >
              {joining ? 'Подключаем…' : 'Присоединиться'}
            </button>
          </>
        )
      )}

      {error && <p className={styles.error}>{error}</p>}
    </section>
  );
};

export default PartnerOffer;
