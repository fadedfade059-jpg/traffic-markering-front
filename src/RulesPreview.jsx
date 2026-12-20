import React, { useState } from 'react';
import PayoutConnection from './components/FinancePayouts/PayoutConnection';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { OrganizationField } from './components/CampaignEditor/CampaignSections';
import { formFromCampaign, formToRequest } from './components/CampaignEditor/campaignForm';
import CampaignCard from './components/shared/CampaignCard/CampaignCard';
import './index.css';
import ui from './shared/ui.module.css';
import CreatorRulesEditor, { previewRules } from './components/CampaignEditor/CreatorRulesEditor';
import CreatorRules, { RulesButton } from './components/shared/CreatorRules/CreatorRules';
import EarningReview, { EarningReviewButton } from './components/AdminFraud/EarningReview';
import { canReviewEarning } from './components/AdminFraud/earningReviewAccess.mjs';

const example = {
  minPaidViews: '3000', maxPaidViews: '600000', minVideoSeconds: '10',
  creatorRules: [
    'Разместите баннер **в первой половине ролика**.',
    'Сохраните **оригинальный звук** и всю анимацию длиной 6,3 секунды.',
    'При подаче приложите запись экрана со статистикой ролика.'
  ]
};

function OrganizationPreview() {
  const ad = {
    title: 'Баннер в игровом ролике', customerName: 'alex_media', organizationName: 'Ghost VPN',
    ratePerThousandKopecks: 40, remainingKopecks: 120000, platforms: ['TIKTOK'], status: 'ACTIVE',
    description: 'Покажите баннер в первой половине ролика.'
  };
  const [form,setForm] = useState(() => formFromCampaign(ad));
  const editor = { form, errors: {}, setField: e => setForm({...form,organizationName:e.target.value}) };
  const campaign = { ...ad, ...formToRequest(form) };
  return <MemoryRouter>
    <main>
      <h1 className={ui.title}>Организация на баннере</h1>
      <p className={ui.subtitle}>Пример для проверки. Измените название или сотрите его, чтобы увидеть ник заказчика. Данные не сохраняются.</p>
      <section className="qa-grid" style={{marginTop:24}}>
        <div className={ui.card}>
          <OrganizationField editor={editor} />
          <button type="button" className={ui.btnSecondary} style={{marginTop:16}}
            onClick={()=>setForm({...form,organizationName:''})}>Очистить название</button>
        </div>
        <div id="board-preview">
          <CampaignCard campaign={campaign} index={0} to="#" />
        </div>
      </section>
    </main>
  </MemoryRouter>;
}

function ConnectionPreview() {
  const [linked, setLinked] = useState(false);
  const [awaitingCode, setAwaiting] = useState(false);
  return (
    <main>
      <h1>Проверка формы на тестовых данных</h1>
      <p>Только демонстрация. Telegram не подключается. Пример кода — 12345678.</p>
      <PayoutConnection bot={{ linked, awaitingCode, botUsername: 'example_bot' }}
        connect={async () => { setAwaiting(true); return '#example'; }}
        confirm={async (code) => {
          if (code !== '12345678') throw new Error('Неверный код');
          setLinked(true); setAwaiting(false);
        }}
        disconnect={async () => setLinked(false)} reload={async()=>{}} />
    </main>
  );
}

function AdminPreview() {
  const [role, setRole] = useState('ADMIN');
  const [own, setOwn] = useState(false);
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(false);
  const user = { id: 8, role };
  const work = { publicId:'DEMO01', creatorName: own ? 'Вы' : 'Тестовый автор', campaignTitle: 'Ghost VPN',
    creatorId: own ? 8 : 7, status:'APPROVED', creatorTrustLevel:'NEW', fraudStatus:'CLEAN' };
  return <main>
    <span className={ui.eyebrow}>Offer · Тестовый пример</span>
    <h1 className={ui.title}>Перерасчёт за ролик</h1>
    <p>Проверка доступа на вымышленных данных. Реальный баланс не меняется.</p>
    <div className="qa-row">
      {Object.entries({ADMIN:'Администратор',SUPER_ADMIN:'Супер-админ',FINANCE_MANAGER:'Финансист'}).map(([key,title]) =>
        <button type="button" className={role === key ? ui.btnPrimary : ui.btnSecondary} key={key}
          aria-pressed={key === role} onClick={()=>setRole(key)}>{title}</button>)}
    </div>
    <section className={ui.card}>
      <label><input type="checkbox" checked={own} onChange={(e)=>setOwn(e.target.checked)}/> Мой ролик</label>
      <h2>{work.campaignTitle} · {work.publicId}</h2>
      <p>{work.creatorName} · Одобрено · 195 008 просмотров</p>
      <p>Зачислено {applied ? '78' : '20'} $</p>
      <EarningReviewButton user={user} application={work} onClick={()=>setOpen(true)} />
      {!canReviewEarning(user,work) && <p>{own ? 'Для своей работы нужен другой администратор.' : 'У этой роли нет доступа к перерасчёту.'}</p>}
      {open && <EarningReview application={work} quote={{previousViews:50000,calculatedViews:195000,
        previousKopecks:applied?7800:2000,totalKopecks:7800,creditedKopecks:applied?7800:2000,creditNowKopecks:applied?0:5800}}
        busy={false} onCancel={()=>setOpen(false)} onConfirm={()=>{setApplied(true);setOpen(false)}}/>}
      {applied && <p role="status">В примере добавлено 58 $. Реальный баланс не менялся.</p>}
    </section>
  </main>;
}

function Preview() {
  const [form,setForm] = useState(example);
  const [review,setReview] = useState(false);
  const [draft,setDraft] = useState('');
  const [editing,setEditing] = useState(false);
  const [applied,setApplied] = useState(false);
  const campaign = previewRules(form);
  return (
    <main>
      <span className={ui.eyebrow}>Offer · Тестовый пример</span>
      <h1 className={ui.title}>Ghost VPN</h1>
      <p className={ui.subtitle}>Все данные демонстрационные. Изменения не сохраняются, деньги не зачисляются.</p>
      <div className="qa-row">
        <button type="button" className={ui.btnSecondary} onClick={() => setEditing(!editing)}>
          {editing ? 'К карточке' : 'Редактировать правила'}
        </button>
        <button type="button" className={ui.btnSecondary} onClick={() => setReview(true)}>Пример перерасчёта</button>
      </div>
      <div className="qa-grid">
        {editing ? <CreatorRulesEditor editor={{form, errors:{}, setCreatorRules: (creatorRules)=>setForm({...form,creatorRules})}}/>
          : <CreatorRules campaign={campaign} />}
        {editing ? <CreatorRules compact campaign={campaign} /> :
          <section className={ui.card}>
            <span className={ui.eyebrow}>Подача работы</span>
            <p>0,40 $ за 1 000 просмотров</p>
            <RulesButton campaign={campaign} label="Правила при подаче" />
            <p>Тестовый черновик</p>
            <input className={ui.input} value={draft} onChange={(e)=>setDraft(e.target.value)} aria-label="Ссылка на ролик" placeholder="Ссылка на ролик" />
          </section>}
      </div>
      {review && <EarningReview application={{publicId:'DEMO01',creatorName:'Тестовый автор',campaignTitle:'Ghost VPN'}}
        quote={{previousViews:50000,calculatedViews:195000,previousKopecks:applied?7800:2000,totalKopecks:7800,
          creditedKopecks:applied?7800:2000,creditNowKopecks:applied?0:5800}} busy={false}
        onCancel={()=>setReview(false)} onConfirm={()=>{setApplied(true);setReview(false)}}/>}
      {applied && <p role="status">Пример рассчитан. Итог 78 $, доплата 58 $. Реальный баланс не менялся.</p>}
    </main>
  );
}

// Measure the actual layout inside phone-sized browsing contexts, including their media queries.
function PhoneCheck({width}) {
  const [size, setSize] = useState(null);
  return (
    <section>
      <p>{size || 'Проверяем ширину окна…'}</p>
      <iframe title={'Телефон ' + width} width={width} height="844" style={{border:0,boxSizing:'content-box'}}
        src="/rules-preview.html" onLoad={async ({currentTarget})=>{
          const doc = currentTarget.contentDocument;
          await doc.fonts.ready;
          const root = doc.documentElement;
          const row = doc.querySelector('section[aria-label="Правила оффера"] li');
          const fits = root.scrollWidth === root.clientWidth && root.clientWidth === width &&
            row?.getBoundingClientRect().right <= width && row?.clientHeight > 0;
          setSize(fits ? 'Карточка помещается в ' + width + ' px' : 'Проверьте ширину ' + root.scrollWidth);
        }}/>
    </section>
  );
}

createRoot(document.getElementById('root')).render(location.search === '?phones'
  ? <main><PhoneCheck width={390}/><PhoneCheck width={320}/></main>
  : location.search === '?organization' ? <OrganizationPreview />
  : location.search === '?payout-connection' ? <ConnectionPreview />
  : location.search === '?admin' ? <AdminPreview /> : <Preview />);
