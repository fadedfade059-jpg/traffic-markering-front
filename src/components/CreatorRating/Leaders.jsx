import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useSession} from '../../shared/session';
import api from '../../apiClient';
import ui from '../../shared/ui.module.css';
import s from './Leaders.module.css';

const endpoint='/api/rating/leaderboards';
const blank={title:'',start:'',end:'',terms:'',prizes:''};
const fmt=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const iso=v=>new Date(v+':00+03:00').toISOString();
const reading=n=>Number(n).toLocaleString('ru-RU');
const flow='В зачёт идут заявки с момента старта. Ролик должен пройти проверку до финиша. Суммируем просмотры из TikTok, YouTube Shorts и Instagram Reels на момент подачи. Учитываем географию и лимиты оффера. Если бюджета хватило на часть оплаты, в зачёт всё равно идут все подходящие просмотры.';
function Medal({rank}){
 return <svg aria-hidden="true" width="57" height="62" viewBox="0 0 64 72" fill="none">
 <path d="M17 37 9 67l14-6 7 9 4-23 5 23 7-9 12 6-10-30" fill="currentColor" opacity=".8"/>
 <circle cx="32" cy="28" r="26" fill="currentColor"/>
 <circle cx="32" cy="28" r="21" stroke="#fff" strokeWidth="2" opacity=".74"/>
 <text x="32" y="37" textAnchor="middle" fill="#211e1a" fontWeight="900" fontSize="26">{rank}</text></svg>
}
function Admin({onSaved,preview}) {
 const [f,set]=useState(blank),[busy,wait]=useState(false),[error,fail]=useState(''),[ok,done]=useState('');
 const prop=k=>({value:f[k],onChange:e=>{set({...f,[k]:e.target.value});fail('');done('')}});
 async function save(e){
  e.preventDefault(); if(busy)return;
  if(!f.title.trim()||!f.start||!f.end||!f.terms.trim())return fail('Заполните название, обе даты и условия.');
  if(iso(f.end)<=iso(f.start))return fail('Окончание должно быть позже старта.');
  const payload={...f,title:f.title.trim(),terms:f.terms.trim(),start:iso(f.start),end:iso(f.end)};
  wait(true);fail('');done('');
  try{
   const created=preview?{...payload,id:Date.now(),rows:[]}:(await api.instance.post(endpoint,payload)).data;
   onSaved(created);done(preview?'Предпросмотр создан в этой вкладке. На сайте ничего не опубликовано.':'Лидерборд создан. Участники увидят условия и даты.');set(blank);
  }catch(err){fail(err.response?.data?.message||'Не удалось создать лидерборд. Проверьте соединение и повторите.')}finally{wait(false)}
 }
 return <form className={ui.card} onSubmit={save} noValidate>
 <h2 className={ui.cardTitle}>Новый лидерборд</h2>
 <p>Время по Москве. В момент финиша фиксируются итоговые места.</p>
 <div className={s.form}>
 <label>Название<input maxLength={100} {...prop('title')} placeholder="Название соревнования"/></label>
 <div className={s.dates}><label>Старт · МСК<input type="datetime-local" {...prop('start')}/></label>
 <label>Финиш · МСК<input type="datetime-local" {...prop('end')}/></label></div>
 <label>Условия участия<textarea rows={3} maxLength={5000} {...prop('terms')} placeholder="Кто участвует, требования к работам и порядок подведения итогов"/></label>
 <label>Награды и распределение мест · необязательно<textarea rows={2} maxLength={3000} {...prop('prizes')}/></label>
 <div className={s.info}><b>Правила подсчёта</b><p>{flow}</p></div>
 {error&&<div role="alert" className={ui.errorBanner}>{error}</div>}
 {ok&&<b role="status">{ok}</b>}
 <button type="submit" className={ui.btnPrimary} disabled={busy}>{busy?'Сохраняем…':preview?'Посмотреть без публикации':'Создать лидерборд'}</button>
 </div></form>
}
export default function Leaders(){
 const session=useSession();
 const admin=session.user?.role==='SUPER_ADMIN';
 const preview=import.meta.env.VITE_OFFER_REVIEW==='yes';
 const [all,setAll]=useState([]),[selected,select]=useState(0),[busy,wait]=useState(true),[error,fail]=useState(false);
 const [open,toggle]=useState(admin&&preview);
 const [tick,retry]=useState(0);
 useEffect(()=>{
  let active=true;wait(true);fail(false);
  (preview?Promise.resolve({data:[]}):api.instance.get(endpoint)).then(({data})=>{
   if(!Array.isArray(data))throw new Error();
   if(active)setAll(data);
  }).catch(()=>active&&fail(true)).finally(()=>active&&wait(false));
  return ()=>{active=false};
 },[tick,preview]);
 const board=all[selected]||all[0];
 const rows=(board?.rows||[]).slice(0,30);
 const [now,clock]=useState(Date.now);
 useEffect(()=>{const timer=setInterval(()=>clock(Date.now()),30000);return ()=>clearInterval(timer)},[]);
 const status=!board?'Старт пока не назначен':now<Date.parse(board.start)?'Скоро старт':now<Date.parse(board.end)?'Идёт соревнование':'Итоги';
 return <div className={ui.page}>
 <header className={ui.pageHead}><div className={ui.pageHeadMain}><span className={ui.eyebrow}>ТОП-30 · ПРОСМОТРЫ</span><h1 className={ui.title}>Лидерборд креаторов</h1></div>
 {admin&&<button type="button" className={ui.btnPrimary} aria-expanded={open} onClick={()=>toggle(!open)}>{open?'Скрыть форму':'Создать лидерборд'}</button>}
 </header>
 {admin&&open&&<Admin preview={preview} onSaved={b=>{setAll(old=>[b,...old]);select(0);fail(false)}}/>}
 {busy?<p role="status">Загружаем результаты…</p>:error?<div role="alert" className={ui.errorBanner}>Результаты недоступны. <button className={ui.btnPrimary} onClick={()=>retry(tick+1)}>Повторить</button></div>:<>
 {all.length>1&&<label className={s.selector}>Соревнование<select value={selected} onChange={e=>select(Number(e.target.value))}>{all.map((b,i)=><option key={b.id} value={i}>{b.title}</option>)}</select></label>}
 <section className={s.hero}><p className={s.tag}>{status}</p>
 <h2>{board?board.title:'Первые места свободны'}</h2>
 {board&&<b>{fmt.format(new Date(board.start))} — {fmt.format(new Date(board.end))} МСК</b>}
 <p>{flow}</p>
 {board&&<div className={s.terms}><h3>Условия участия</h3><div>{board.terms}</div>{board.prizes&&<><h3>Награды</h3><div>{board.prizes}</div></>}</div>}
 </section>
 <ol className={s.podium} aria-label="Первые три места">{[1,2,3].map(n=>{
 const item=rows[n-1];
 return <li key={n} aria-label={n+' место'}><Medal rank={n}/><div><strong>{item?item.nick:n+' место'}</strong>
 {item?<><b>{reading(item.views)}</b><small>просмотров</small></>:<small>Свободно</small>}</div></li>
 })}</ol>
 <section className={ui.card}><div className={s.row}><b data-column="rank">Место</b><b>Креатор</b><b>Просмотры</b></div>
 {rows.length<4?<p className={s.info}>Здесь появятся участники с 4-го по 30-е место после проверки роликов.</p>:rows.slice(3).map((r,i)=><div className={s.row} key={i}><span>{i+4}</span><strong>{r.nick}</strong><b>{reading(r.views)}</b></div>)}
 </section>
 <p>{!preview&&<button type="button" className={ui.btnSecondary} onClick={()=>retry(tick+1)}>Обновить результаты</button>} <Link className={ui.linkAccent} to="/app/rating">Открыть рейтинг по заработку</Link></p>
 </>}
 </div>
}
