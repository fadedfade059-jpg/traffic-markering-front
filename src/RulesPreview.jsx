import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import ui from './shared/ui.module.css';
import CreatorRulesEditor, { previewRules } from './components/CampaignEditor/CreatorRulesEditor';
import CreatorRules, { RulesButton } from './components/shared/CreatorRules/CreatorRules';
import EarningReview from './components/AdminFraud/EarningReview';

const example = {
  minPaidViews: '3000', maxPaidViews: '600000', minVideoSeconds: '10',
  creatorRules: [
    'Разместите баннер **в первой половине ролика**.',
    'Сохраните **оригинальный звук** и всю анимацию длиной 6,3 секунды.',
    'При подаче приложите запись экрана со статистикой ролика.'
  ]
};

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
  : <Preview />);
