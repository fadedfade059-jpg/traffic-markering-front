import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App';
import { SessionProvider } from './shared/session';
import { initTheme } from './shared/theme';
import { loadMiniApp } from './shared/miniApp';
import MiniAppGate from './components/MiniApp/MiniAppGate';
import config from './config';
import apiClient from './apiClient';
import { recordLanding } from './shared/trafficSource.mjs';
import { capturePromoLanding } from './shared/promo.mjs';
import TrafficConsent, { TrafficConsentSync } from './components/TrafficConsent/TrafficConsent';
import './index.css';

capturePromoLanding();
recordLanding(config.apiUrl, apiClient.hasLiveToken);
initTheme();

const root = ReactDOM.createRoot(document.getElementById('root'));
const render = () =>
  root.render(
    <React.StrictMode>
      <BrowserRouter>
        <SessionProvider>
          <TrafficConsentSync />
          <MiniAppGate>
            <TrafficConsent />
            <App />
          </MiniAppGate>
        </SessionProvider>
        <Toaster position="top-right" />
      </BrowserRouter>
    </React.StrictMode>
  );

// Внутри Telegram сначала подгружаем его SDK (нужен initData для входа), на сайте — сразу
loadMiniApp().finally(render);
