import Icon from '../shared/Icon/Icon';
import React from 'react';
import { Link } from 'react-router-dom';
import PublicLayout from '../shared/PublicLayout/PublicLayout';
import Ticket from '../Board/Ticket';
import styles from './Landing.module.css';

const SIDES = [
  {
    id: 'brands',
    num: '01',
    title: 'Брендам — охват',
    text: 'Опишите задачу, задайте ставку и бюджет. Следите за публикациями и подтверждёнными просмотрами.',
    link: '/register?role=CUSTOMER',
    linkLabel: 'Запустить кампанию',
  },
  {
    id: 'creators',
    num: '02',
    title: 'Креаторам — доход',
    text: 'Выбирайте подходящие офферы, создавайте контент и получайте оплату по прозрачным условиям.',
    link: '/#offers',
    linkLabel: 'Найти свой оффер',
  },
];

const STEPS = [
  { num: '01', title: 'Выберите задачу', text: 'Бриф, формат и ставка видны заранее.' },
  { num: '02', title: 'Создайте контент', text: 'Согласуйте работу и опубликуйте видео.' },
  { num: '03', title: 'Получите результат', text: 'Отслеживайте просмотры и начисления.' },
];

const Landing = () => (
  <PublicLayout>
    <section className={styles.hero}>
      <div>
        <h1 className={styles.heroTitle}>Реклама в коротких <span>видео</span></h1>
        <p className={styles.heroText}>
          Бренды предлагают условия, авторы выбирают задание.
          Стоимость размещения зависит от подтверждённых просмотров.
        </p>
        <div className={styles.heroActions}>
          <Link to="/register?role=CREATOR" className={styles.heroPrimary}>Я креатор <Icon name="arrowRight" size={16} /></Link>
          <Link to="/register?role=CUSTOMER" className={styles.heroSecondary}>Я рекламодатель <Icon name="arrowRight" size={16} /></Link>
        </div>
      </div>
      <Ticket />
    </section>

    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>С чего начать</h2>
      <div className={styles.sides}>
        {SIDES.map((side) => (
          <article key={side.id} id={side.id} className={styles.side}>
            <span className={styles.num}>{side.num}</span>
            <h3 className={styles.sideTitle}>{side.title}</h3>
            <p className={styles.sideText}>{side.text}</p>
            <Link to={side.link} className={styles.sideLink}>
              {side.linkLabel} <Icon name="arrowRight" size={16} />
            </Link>
          </article>
        ))}
      </div>
    </section>

    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>От брифа до результата</h2>
      <div className={styles.steps}>
        {STEPS.map((step) => (
          <article key={step.num} className={styles.step}>
            <span className={styles.num}>{step.num}</span>
            <h3 className={styles.stepTitle}>{step.title}</h3>
            <p className={styles.stepText}>{step.text}</p>
          </article>
        ))}
      </div>
    </section>
  </PublicLayout>
);

export default Landing;
