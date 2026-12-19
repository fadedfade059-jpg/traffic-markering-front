import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { Dashboard } from './components/Referral/Referral';
import { progress } from './components/Referral/levels.mjs';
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
function Preview(){
 const [role,setRole]=useState('CREATOR'),[scenario,select]=useState(0);
 return <main><div className="testHead">
  <strong>Тест Offer</strong><select aria-label="Ваш кабинет" value={role} onChange={e=>{setRole(e.target.value);if(scenario===6) select(0)}}><option value="CREATOR">Креатор</option><option value="CUSTOMER">Рекламодатель</option></select>
  <select aria-label="Пример" value={scenario} onChange={e=>select(Number(e.target.value))}>
   {['До повышения','За шаг до цели','Ставка 7,5%','Ставка 10%','Максимум','Без приглашений','Прежний партнёр'].map((v,i)=><option key={v} value={i} disabled={i===6&&role!=='CUSTOMER'}>{v}</option>)}
  </select><a href="/app/referral">Открыть свой кабинет →</a>
  <p>Примеры на вымышленных данных. Регистрация, зачисления и переходы в кошелёк доступны в личном кабинете.</p></div>
  <Dashboard key={role+scenario} partner={fixture(role,scenario===6&&role==='CREATOR'?0:scenario)} preview/>
 </main>;
}
createRoot(document.getElementById('root')).render(<MemoryRouter><Preview/><Toaster/></MemoryRouter>);
