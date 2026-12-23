import React, { useEffect } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import apiClient from './apiClient';
import styles from './App.module.css';
import Board from './components/Board/Board';
import Landing from './components/Landing/Landing';
import AdvLanding from './components/AdvLanding/AdvLanding';
import CreatorLanding from './components/CreatorLanding/CreatorLanding';
import ShellSwitch from './components/AppLayout/ShellSwitch';
import CampaignPage from './components/CampaignPage/CampaignPage';
import ApplyPage from './components/ApplyPage/ApplyPage';
import Login from './components/Login/Login';
import Register from './components/Register/Register';
import TelegramAuthPage from './components/TelegramAuth/TelegramAuthPage';
import NotFound from './components/NotFound/NotFound';
import AppLayout from './components/AppLayout/AppLayout';
import RequireTab from './components/AppLayout/RequireTab';
import AppHome from './components/AppHome/AppHome';
import CustomerCampaigns from './components/CustomerCampaigns/CustomerCampaigns';
import CampaignEditor from './components/CampaignEditor/CampaignEditor';
import CampaignEditPage from './components/CampaignEditor/CampaignEditPage';
import CreatorApplications from './components/CreatorApplications/CreatorApplications';
import Profile from './components/Profile/Profile';
import CustomerWallet from './components/CustomerWallet/CustomerWallet';
import FinanceCustomers from './components/FinanceCustomers/FinanceCustomers';
import FinanceCustomer from './components/FinanceCustomer/FinanceCustomer';
import AdminUsers from './components/AdminUsers/AdminUsers';
import AdminBroadcasts from './components/AdminBroadcasts/AdminBroadcasts';
import AdminDashboard from './components/AdminDashboard/AdminDashboard';
import AdminOffers from './components/AdminOffers/AdminOffers';
import AdminFraud from './components/AdminFraud/AdminFraud';
import AdminModeration from './components/AdminModeration/AdminModeration';
import AdminCreators from './components/AdminFraud/AdminCreators';
import CreatorEarnings from './components/CreatorEarnings/CreatorEarnings';
import OperationPage from './components/OperationPage/OperationPage';
import FinancePayouts from './components/FinancePayouts/FinancePayouts';
import FinancePayout from './components/FinancePayout/FinancePayout';
import FinanceOperations from './components/FinanceOperations/FinanceOperations';
import FinanceTopUps from './components/FinanceTopUps/FinanceTopUps';
import Referral from './components/Referral/Referral';
import CreatorRating from './components/CreatorRating/CreatorRating';
import RatingCreator from './components/CreatorRating/RatingCreator';
import Studio from './components/Studio/Studio';
import Info from './components/Info/Info';
import DocumentPage from './components/Info/DocumentPage';

// Статические пути приложения. Всё, чего здесь нет и что не подошло под
// динамические шаблоны ниже, — 404 (и такие страницы закрываем от индексации).
const KNOWN_PATHS = new Set([
  '/',
  '/welcome',
  '/adv',
  '/creator',
  '/board',
  '/login',
  '/register',
  '/info',
  '/info/privacy',
  '/info/terms',
  '/info/consent',
  '/info/docs',
  '/app',
  '/app/board',
  '/app/campaigns',
  '/app/wallet',
  '/app/applications',
  '/app/earnings',
  '/app/finance',
  '/app/finance/top-ups',
  '/app/finance/payouts',
  '/app/finance/operations',
  '/app/admin/dashboard',
  '/app/admin/offers',
  '/app/admin/users',
  '/app/admin/broadcasts',
  '/app/admin/moderation',
  '/app/admin/fraud',
  '/app/admin/fraud/creators',
  '/app/profile',
  '/app/profile/socials',
  '/app/referral',
  '/app/rating',
]);

// Динамические маршруты: карточка объявления и редактор объявления.
const DYNAMIC_PATHS = [
  /^\/campaigns\/[^/]+$/,
  /^\/campaigns\/[^/]+\/apply$/,
  /^\/app\/campaigns\/[^/]+$/,
  /^\/app\/finance\/\d+$/,
  /^\/app\/earnings\/[A-Z0-9]+$/,
  /^\/app\/wallet\/[A-Z0-9]+$/,
  /^\/app\/finance\/payouts\/[A-Z0-9]+$/,
  /^\/app\/finance\/operations\/[A-Z0-9]+$/,
  /^\/app\/rating\/\d+$/,
];

// Заголовок и описание вкладки по пути. Ключ — уже нормализованный pathname.
const PAGE_SEO = {
  // Главная для гостя — доска офферов: смотреть можно без входа, откликаться — после
  '/': {
    title: 'офферы — offer',
    description:
      'Открытые офферы на рекламные интеграции: ставка за 1000 просмотров и остаток бюджета. Берите оффер в работу и зарабатывайте на просмотрах.',
  },
  '/welcome': {
    title: 'offer — монетизируй охваты',
    description:
      'Бренды покупают измеримый охват, креаторы создают контент и зарабатывают на просмотрах. Прозрачные ставки, понятный бюджет.',
  },
  '/adv': {
    title: 'offer для рекламодателей — платите за реальные просмотры',
    description:
      'Креаторы снимают ролики для Shorts, TikTok и Reels, а бюджет списывается только за просмотры, подтверждённые API площадок. Накрутку не оплачиваем, остаток бюджета возвращается.',
  },
  '/creator': {
    title: 'offer для креаторов — зарабатывай на просмотрах',
    description:
      'Платим за подтверждённые просмотры твоих роликов в YouTube Shorts, TikTok и Instagram Reels: ставка за 1000 просмотров, бюджет зарезервирован заранее, выплаты в USDT.',
  },
  '/board': {
    title: 'офферы — offer',
    description:
      'Открытые офферы на рекламные интеграции: ставка за 1000 просмотров и остаток бюджета. Берите оффер в работу и зарабатывайте на просмотрах.',
  },
  '/login': {
    title: 'вход — offer',
    description: 'Вход в личный кабинет offer.',
  },
  '/register': {
    title: 'регистрация — offer',
    description: 'Регистрация заказчика или креатора в offer.',
  },
  '/info': {
    title: 'о сервисе — offer',
    description:
      'Как работает offer: объявления со ставкой за 1000 просмотров, подключение аккаунтов соцсетей и подсчёт просмотров по официальным API площадок.',
  },
  '/info/privacy': {
    title: 'политика обработки персональных данных — offer',
    description:
      'Какие данные обрабатывает offer, зачем и как долго, кому они передаются и как отозвать доступ или удалить аккаунт.',
  },
  '/info/terms': {
    title: 'пользовательское соглашение — offer',
    description:
      'Условия использования offer: кампании, приёмка материалов и просмотров, комиссии, выплаты и ответственность сторон.',
  },
  '/info/consent': {
    title: 'согласие на обработку персональных данных — offer',
    description:
      'Согласие на обработку персональных данных для рассылок, веб-аналитики и публичного портфолио offer.',
  },
  '/info/docs': {
    title: 'документация — offer',
    description:
      'Как устроена платформа offer: роли, сценарии рекламодателя и креатора, финансовая модель и учёт просмотров.',
  },
};

const upsertMetaTag = (selector, attributes) => {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement('meta');
    document.head.appendChild(tag);
  }
  Object.entries(attributes).forEach(([key, value]) => {
    tag.setAttribute(key, value);
  });
};

function App() {
  const location = useLocation();
  // Хвостовой слэш ломает совпадение с KNOWN_PATHS и плодит дубли адресов,
  // поэтому /app/campaigns/ редиректим на /app/campaigns.
  const normalizedPathname =
    location.pathname.length > 1
      ? location.pathname.replace(/\/+$/, '')
      : location.pathname;
  const isKnownPage =
    KNOWN_PATHS.has(normalizedPathname) ||
    DYNAMIC_PATHS.some((pattern) => pattern.test(normalizedPathname));

  useEffect(() => {
    const seo = PAGE_SEO[normalizedPathname] || {
      title: 'offer',
      description: 'Платформа рекламных интеграций offer.',
    };
    // Личный кабинет и несуществующие адреса в выдаче не нужны.
    const isPrivatePage =
      !isKnownPage ||
      normalizedPathname.startsWith('/app') ||
      normalizedPathname.endsWith('/apply');

    document.title = seo.title;
    upsertMetaTag('meta[name="description"]', {
      name: 'description',
      content: seo.description,
    });
    upsertMetaTag('meta[name="robots"]', {
      name: 'robots',
      content: isPrivatePage ? 'noindex,nofollow' : 'index,follow',
    });
  }, [normalizedPathname, isKnownPage]);

  if (location.pathname !== normalizedPathname) {
    return (
      <Navigate
        to={{ pathname: normalizedPathname, search: location.search, hash: location.hash }}
        replace
      />
    );
  }

  return (
    <div className={styles.app}>
      <Routes>
        <Route
          path="/"
          element={apiClient.hasLiveToken() ? <Navigate to="/app" replace /> : <Board />}
        />
        <Route path="/welcome" element={<Landing />} />
        <Route path="/adv" element={<AdvLanding />} />
        <Route path="/creator" element={<CreatorLanding />} />
        {/* Старый адрес доски: гостя ведём на главную, где теперь доска, вошедшего — в кабинет */}
        <Route
          path="/board"
          element={
            <Navigate
              to={{ pathname: apiClient.hasLiveToken() ? '/app/board' : '/', search: location.search }}
              replace
            />
          }
        />
        <Route element={<ShellSwitch />}>
          <Route path="/campaigns/:publicId" element={<CampaignPage />} />
          <Route path="/campaigns/:publicId/apply" element={<ApplyPage />} />
        </Route>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/auth/telegram" element={<TelegramAuthPage />} />
        <Route path="/info" element={<Info />} />
        <Route path="/info/:slug" element={<DocumentPage />} />
        <Route element={<AppLayout />}>
          <Route path="/app" element={<AppHome />} />
          <Route path="/app/board" element={<Board embedded />} />
          <Route element={<RequireTab tab="RATING" />}>
            <Route path="/app/rating" element={<CreatorRating />} />
            <Route path="/app/rating/:userId" element={<RatingCreator />} />
          </Route>
          <Route element={<RequireTab tab="CAMPAIGNS" />}>
            <Route path="/app/campaigns" element={<CustomerCampaigns />} />
            {/* campaignId = "new" — создание объявления, uuid — правка и отклики. */}
            <Route path="/app/campaigns/:campaignId" element={<CampaignEditor />} />
            <Route path="/app/campaigns/:campaignId/edit" element={<CampaignEditPage />} />
          </Route>
          <Route element={<RequireTab tab="WALLET" />}>
            <Route path="/app/wallet" element={<CustomerWallet />} />
            <Route path="/app/wallet/:operationId" element={<OperationPage scope="wallet" />} />
          </Route>
          <Route element={<RequireTab tab="APPLICATIONS" />}>
            <Route path="/app/applications" element={<CreatorApplications />} />
          </Route>
          <Route element={<RequireTab tab="EARNINGS" />}>
            <Route path="/app/earnings" element={<CreatorEarnings />} />
            <Route path="/app/earnings/:operationId" element={<OperationPage scope="earnings" />} />
          </Route>
          <Route element={<RequireTab tab="CUSTOMER_WALLETS" />}>
            <Route path="/app/finance" element={<FinanceCustomers />} />
            <Route path="/app/finance/:userId" element={<FinanceCustomer />} />
          </Route>
          <Route element={<RequireTab tab="TOP_UPS" />}>
            <Route path="/app/finance/top-ups" element={<FinanceTopUps />} />
          </Route>
          <Route element={<RequireTab tab="PAYOUTS" />}>
            <Route path="/app/finance/payouts" element={<FinancePayouts />} />
            <Route path="/app/finance/payouts/:payoutId" element={<FinancePayout />} />
          </Route>
          <Route element={<RequireTab tab="OPERATIONS" />}>
            <Route path="/app/finance/operations" element={<FinanceOperations />} />
            <Route
              path="/app/finance/operations/:operationId"
              element={<OperationPage scope="finance" />}
            />
          </Route>
          <Route element={<RequireTab tab="MODERATION" />}>
            <Route path="/app/admin/moderation" element={<AdminModeration />} />
          </Route>
          <Route element={<RequireTab tab="FRAUD" />}>
            <Route path="/app/admin/fraud" element={<AdminFraud />} />
          </Route>
          <Route element={<RequireTab tab="CREATOR_TRUST" />}>
            <Route path="/app/admin/fraud/creators" element={<AdminCreators />} />
          </Route>
          <Route element={<RequireTab tab="DASHBOARD" />}>
            <Route path="/app/admin/dashboard" element={<AdminDashboard />} />
          </Route>
          <Route element={<RequireTab tab="ADMIN_OFFERS" />}>
            <Route path="/app/admin/offers" element={<AdminOffers />} />
          </Route>
          <Route element={<RequireTab tab="USERS" />}>
            <Route path="/app/admin/users" element={<AdminUsers />} />
          </Route>
          <Route element={<RequireTab tab="BROADCASTS" />}>
            <Route path="/app/admin/broadcasts" element={<AdminBroadcasts />} />
          </Route>
          <Route element={<RequireTab tab="STUDIO" />}>
            <Route path="/app/studio" element={<Studio />} />
          </Route>
          <Route element={<RequireTab tab="PROFILE" />}>
            <Route path="/app/profile" element={<Profile />} />
            {/* Старый адрес вкладки: закладки и возврат с площадки при подключении аккаунта. */}
            <Route
              path="/app/profile/socials"
              element={
                <Navigate
                  to={{ pathname: '/app/profile', search: location.search, hash: '#socials' }}
                  replace
                />
              }
            />
          </Route>
          <Route element={<RequireTab tab="REFERRAL" />}>
            <Route path="/app/referral" element={<Referral />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

export default App;
