import React,{useEffect,useState} from 'react';
import axios from 'axios';
import api from '../../apiClient';
import ui from '../../shared/ui.module.css';
import {proofTypeError} from '../../shared/placement';

const preview=import.meta.env.VITE_OFFER_REVIEW==='yes';
const route='/api/files/geography-proof';
export const needsGeo=c=>Boolean(c?.viewRegion&&c.viewRegion!=='WORLD');
export async function uploadGeo(file,onProgress){
 if(!file)return undefined;
 if(preview)throw new Error('В превью загрузка отключена');
 const {data}=await api.instance.post(route+'/presign',{contentType:file.type,size:file.size});
 await axios.put(data.uploadUrl,file,{headers:{'Content-Type':file.type},onUploadProgress:e=>e.total&&onProgress(Math.round(100*e.loaded/e.total))});
 return data.key;
}
export function ReviewGeo({id}){
 const [url,set]=useState(''),[error,fail]=useState(false),[busy,wait]=useState(false);
 const show=async()=>{
  fail(false);wait(true);
  try{const res=await api.instance.get(route+'/'+encodeURIComponent(id));
   if(!res.data?.url)throw new Error();set(res.data.url)
  }catch{fail(true)}finally{wait(false)}
 };
 return <div>{url?<video controls playsInline src={url} style={{width:'100%',maxHeight:420}} onError={()=>{set('');fail(true)}}/>:<button type="button" className={ui.btnSecondary} disabled={busy} onClick={show}>{busy?'Загружаем…':'Проверить географию'}</button>}
 {error&&<p role="alert">Запись недоступна. Проверьте вложение или повторите запрос.</p>}</div>
}
export function Geo({file,change,busy,progress}){
 const [url,set]=useState(''),[error,fail]=useState('');
 useEffect(()=>{const u=file?URL.createObjectURL(file):'';set(u);return ()=>{if(u)URL.revokeObjectURL(u)}},[file]);
 function choose(e){
  const f=e.target.files?.[0];e.target.value='';if(!f)return;
  const message=!f.size?'Выбран пустой файл.':!['video/mp4','video/quicktime','video/webm'].includes(f.type)?'Нужна видеозапись в формате MP4, MOV или WebM.':proofTypeError(f);
  fail(message);change(message?null:f)
 }
 return <div style={{display:'grid',gap:9,padding:16,background:'var(--color-surface-alt)',borderRadius:15,marginBottom:16,minWidth:0,overflowWrap:'anywhere'}}>
 <label className={ui.label} htmlFor="offer-geo">Запись экрана с географией</label>
 <div id="geo-desc" style={{fontSize:15,lineHeight:1.55}}>Откройте статистику ролика и покажите страны зрителей. Скриншот не подойдёт. Число просмотров берём из API площадки.</div>
 <input type="file" id="offer-geo" aria-describedby="geo-desc geo-formats" accept="video/mp4,video/quicktime,video/webm,.mov,.mp4,.webm" onChange={choose} disabled={busy} style={{width:'100%',minWidth:0,maxWidth:'100%',minHeight:44,fontSize:16,padding:'10px 0'}}/>
 <span id="geo-formats" className={ui.hint}>MP4, MOV или WebM до 200 МБ.{preview?' В превью файл остаётся на устройстве.':''}</span>
 {error&&<div role="alert" className={ui.errorText}>{error}</div>}
 {file&&<><b role="status">{file.name} · {(file.size/1048576).toLocaleString('ru-RU',{maximumFractionDigits:2})} МБ</b>
 {url&&<video controls playsInline preload="metadata" src={url} style={{background:'#171819',maxWidth:'100%',width:'100%',maxHeight:300}}/>}
 {busy&&<progress aria-label="Загрузка записи" max="100" value={progress}/>}
 <button type="button" disabled={busy} className={ui.btnSecondary} onClick={()=>{fail('');change(null)}}>Убрать запись</button></>}
 </div>
}
