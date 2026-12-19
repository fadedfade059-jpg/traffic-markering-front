import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ReferralPage } from './components/Referral/Referral';
import { progress } from './components/Referral/levels.mjs';
import ReferralAnalytics from './components/AdminDashboard/ReferralAnalytics';
import './index.css';

function fixture(ownerRole, scenario) {
  const count = [[8,2],[9,2],[10,3],[30,10],[100,10],[0,0],[8,2]][scenario];
  const refs = [], rewards = [];
  const groups = ['CREATOR','CUSTOMER'].map((role,j) => {
    const activeCount=count[j], invitedCount=activeCount?activeCount+2:0;
    const levels = (j?[0,3,10]:[0,10,30,100]).map((threshold,i)=>({threshold,rateBps:[500,750,1000,1500][i]}));
    const legacy = scenario===6 && j===1;
    const rate = n => legacy ? 1000 : levels.filter(x=>x.threshold<=n).at(-1).rateBps;
    let earnedKopecks=0;
    for(let i=0;i<invitedCount;i++){
      const referralId=String(refs.length+1), name=(j?'Студия ':'Автор ')+(i+1);
      const active=i<activeCount, joinedAt='2026-12-01T10:00:00Z',activeAt=active?'2026-12-12T10:'+String(i%60).padStart(2,'0')+':00Z':null;
      const rateBps=rate(j?i:i+1), commissionKopecks=j?8100:2100;
      const rewardKopecks=active?Math.floor(commissionKopecks*rateBps/10000):0;
      refs.push({role,referralId,name,joinedAt,activeAt,earnedKopecks:rewardKopecks,rewardsCount:active?1:0});
      if(active)rewards.push({role,referralId,referralName:name,rateBps,commissionKopecks,rewardKopecks,sourceType:j?'TOP_UP':'PAYOUT',sourceTypeDescription:j?'Пополнение':'Выплата за видео',publicId:'DEMO'+referralId,sourcePublicId:'SRC'+referralId,createdAt:activeAt});
      earnedKopecks+=rewardKopecks;
    }
    return progress({role,activeCount,invitedCount,paidCount:activeCount,rateBps:rate(activeCount),legacy,levels,earnedKopecks});
  });
  return {ownerRole,ownerName:ownerRole==='CREATOR'?'Сергей':'Студия',active:true,commissionPercent:10,code:'DEMO0001',groups,referrals:refs,rewards:rewards.reverse(),invitedCount:refs.length,activeCount:count[0]+count[1],paidCount:rewards.length,earnedKopecks:groups[0].earnedKopecks+groups[1].earnedKopecks};
}
function report(partner,finance) {
 const {referrals, rewards, ownerRole}=partner;
 const money = items => {
   const commissionKopecks=items.reduce((sum,r)=>sum+r.commissionKopecks,0);
   const rewardKopecks=items.reduce((sum,r)=>sum+r.rewardKopecks,0);
   return {commissionKopecks,rewardKopecks,netKopecks:commissionKopecks-rewardKopecks};
 };
 const counts = people => {
   const ids=new Set(people.map(p=>p.referralId));
   const items=rewards.filter(r=>ids.has(r.referralId));
   return {registered:people.length,activated:people.filter(p=>p.activeAt).length,
     rewardedPeople:new Set(items.map(r=>r.referralId)).size,rewards:items.length,
     ...(finance?{money:money(items)}:{})};
 };
 const roles=['CREATOR','CUSTOMER'].map(referralRole=>({ownerRole,referralRole,
    counts:counts(referrals.filter(r=>r.role===referralRole))}));
 const sources=['Сообщество','Канал'].map((source,index)=>({source,counts:counts(referrals.filter((_,i)=>i%2===index))}));
 const rates = [...new Set(rewards.map(r=>r.sourceType+'-'+r.rateBps))].map(key=>{
   const items=rewards.filter(r=>r.sourceType+'-'+r.rateBps===key);
   return {operation:items[0].sourceType,rateBps:items[0].rateBps,rewards:items.length,money:money(items)};
 });
 const videos=rewards.filter(r=>r.sourceType==='PAYOUT');
 const offers=videos.length?[{publicId:'DEMO01',title:'Пример кампании',money:money(videos)}]:[];
 return {from:'2026-12-01T00:00:00Z',to:'2026-12-19T00:00:00Z',total:counts(referrals),roles,sources,
    ...(finance?{rates,offers}:{})};
}

const demoLink = code => 'https://offer.example/register?ref=' + code;
function FirstVisit({ role, scenario }) {
  // Isolated fixture. This demo never calls the account or partner endpoints.
  const [api] = useState(() => {
    const sample = fixture(role, scenario === 7 ? 5 : scenario);
    let active = scenario !== 7;
    return {
      myPartner: async () => ({ data: { ...sample, active, code: active ? sample.code : null } }),
      activatePartner: async () => {
        await new Promise(resolve => setTimeout(resolve, 350));
        active = true;
        return { data: sample };
      },
    };
  });
  return <ReferralPage api={api} buildLink={demoLink} />;
}

function Preview(){
 const [role,setRole]=useState('CREATOR'),[scenario,select]=useState(new URLSearchParams(location.search).get("first") === "1" ? 7 : 0);
 const [page,show]=useState('partner');
 const partner=fixture(role,scenario===7?5:scenario===6&&role==='CREATOR'?0:scenario);
 return <main><div className="testHead">
  <strong>Тест Offer</strong><select aria-label="Ваш кабинет" value={role} onChange={e=>{setRole(e.target.value);if(scenario===6) select(0)}}><option value="CREATOR">Креатор</option><option value="CUSTOMER">Рекламодатель</option></select>
  <select aria-label="Пример" value={scenario} onChange={e=>select(Number(e.target.value))}>
   {['До повышения','За шаг до цели','Ставка 7,5%','Ставка 10%','Максимум','Без приглашений','Прежний партнёр','Первый вход'].map((v,i)=><option key={v} value={i} disabled={i===6&&role!=='CUSTOMER'}>{v}</option>)}
  </select>
  <select aria-label="Раздел" value={page} onChange={e=>show(e.target.value)}>
    <option value="partner">Мои уровни</option>
    <option value="finance">Аналитика · супер-админ</option>
    <option value="admin">Аналитика · админ</option>
  </select><a href="/app/referral">Открыть свой кабинет →</a>
  <p>В демо копируется пример ссылки. Свою ссылку можно создать в личном кабинете.</p></div>
  {page==='partner' ? <FirstVisit key={role+scenario} role={role} scenario={scenario}/> :
   <ReferralAnalytics request={{data:report(partner,page==='finance')}}/>}
 </main>;
}
createRoot(document.getElementById('root')).render(<MemoryRouter><Preview/><Toaster/></MemoryRouter>);
