// Instants arrive as ISO strings or epoch seconds. Compare whole UTC seconds, never the browser time zone.
function utcSecond(value) {
  const ms = typeof value === 'number' ? value * 1000 : Date.parse(value);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) * 1000 : null;
}

const moscow = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23',
});

export function reviewTime(value) {
  const time = utcSecond(value);
  if (time == null) return 'Нет данных';
  return new Date(time).toISOString().slice(0,19).replace('T',' ') + ' UTC · ' + moscow.format(time) + ' MSK';
}

export function uncertainWrite(error) {
  const status = error?.response?.status;
  return !status || status === 408 || status >= 500;
}

function observation(capturedAt,views,{observedAt,observedViews,originalSource}) {
  const time = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d$/.test(observedAt) ? observedAt.replace(' ','T') : '';
  const captured = utcSecond(capturedAt);
  if (captured == null || time !== new Date(captured).toISOString().slice(0,19)) {
    return {error:'Время на записи не совпадает с временем замера. Проверьте дату и секунды в UTC.'};
  }
  if (!/^\d+$/.test(observedViews) || !Number.isSafeInteger(views) || Number(observedViews) !== views) {
    return {error:'Число просмотров на записи не совпадает с заявкой.'};
  }
  if (originalSource !== 'on') return {error:'Проверьте источник данных и время с секундами на самой записи.'};
  return {body:{observedAt:time + '.000Z',observedViews:views,originalSource:true}};
}

export function reviewDecision(item,decision,reason,confirmed,fields={}) {
  const valid = {COMPARE:['MATCH','MISMATCH'],ABSENCE:['RECHECK'],MEASUREMENT:['REQUEST_PROOF'],
    ELIGIBILITY:['REASSESS','DECLINE_ELIGIBILITY','RETURN_PROOF']};
  if (!valid[item.kind]?.includes(decision) || !reason?.trim() || reason.trim().length > 1000 ||
      !Number.isSafeInteger(item.reviewId) || item.reviewId < 0 ||
      (item.kind === 'COMPARE' && (!item.originalUrl || item.needsSeal))) return null;
  const body = {decision,reason:reason.trim(),platform:item.platform,videoKey:item.videoKey,reviewId:item.reviewId};
  if (item.kind !== 'ELIGIBILITY') return body;
  if (!item.platform || !item.videoKey || !item.quoteId ||
      !['BLOCKED','BELOW_MIN','OWNERSHIP'].includes(item.eligibilityHold)) return null;
  const manual = item.views == null && item.claimedViews != null;
  if ((manual || item.proofVersion != null) && !validProofVersion(item.proofVersion)) return null;
  if (decision === 'RETURN_PROOF' && !manual) return null;
  const values = {...body,quoteId:item.quoteId,eligibilityHold:item.eligibilityHold,
    ...(item.proofVersion ? {proofVersion:item.proofVersion} : {})};
  if (decision !== 'DECLINE_ELIGIBILITY') return values;
  if (confirmed !== true || item.eligibilityHold === 'OWNERSHIP') return null;
  if (item.eligibilityHold === 'BELOW_MIN' && item.views == null) {
    if (!manual || !item.manualProofUrl) return null;
    const verified = observation(item.capturedAt,item.claimedViews,fields);
    if (!verified.body) return null;
    Object.assign(values,verified.body);
  }
  return {...values,confirmed:true};
}

export function manualCheck(application) {
  const p = application.brandPreview;
  return p?.source === 'MANUAL' || !!((p?.brandTaskId || application.brandTaskId) && !p?.source && application.statsRecordingUrl);
}

export function proofComplete(application) {
  const p = application.brandPreview;
  return !!(p?.brandTaskId && p.platform && p.videoKey && p.source === 'MANUAL' &&
    utcSecond(p.capturedAt) != null && utcSecond(p.publishedAt) != null &&
    Number.isSafeInteger(p.views) && p.views >= 0);
}

export function sourceUnavailable(application) {
  const p = application.brandPreview;
  return !!(p || application.brandTaskId) && (!p?.originalUrl || !!p.needsSeal);
}

export function approvalAllowed(application) {
  if (sourceUnavailable(application) || application.brandPreview?.legacyProofRequired) return false;
  return !manualCheck(application) || (proofComplete(application) && application.brandPreview.proofConfirmed === true);
}

const validProofVersion = value => /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value || '');

export const proofKey = app => JSON.stringify([app.brandPreview?.brandTaskId || app.id,app.brandPreview?.proofVersion]);

export function canReopenProof(application,pending,readVersion) {
  const p = application.brandPreview;
  const previous = pending.get(proofKey(application));
  return Number.isSafeInteger(previous) && readVersion > previous &&
    application.status === 'PENDING' && proofComplete(application) && validProofVersion(p.proofVersion) &&
    p.proofConfirmed === false && !p.legacyProofRequired;
}

export function insufficientProof(application, reason) {
  const p = application.brandPreview;
  if (application.status !== 'PENDING' || p?.source !== 'MANUAL' || !p.brandTaskId || !p.platform ||
      !p.videoKey || !validProofVersion(p.proofVersion) || p.proofConfirmed || p.legacyProofRequired) return {error:'Обновите очередь перед запросом записи.'};
  if (!reason?.trim() || reason.trim().length > 1000) return {error:'Укажите, чего не хватает для сверки.'};
  return {body:{decision:'INSUFFICIENT_PROOF',platform:p.platform,videoKey:p.videoKey,reason:reason.trim(),
    proofVersion:p.proofVersion}};
}

export function proofRequest(application, {observedAt, observedViews, reason, originalSource}) {
  const p = application.brandPreview;
  if (!proofComplete(application) || !application.statsRecordingUrl || p.proofConfirmed || p.legacyProofRequired ||
      !validProofVersion(p.proofVersion) ||
      application.status !== 'PENDING') {
    return {error:'Не хватает данных для сверки или заявка уже обработана. Обновите очередь.'};
  }
  if (!reason?.trim() || reason.trim().length > 1000) return {error:'Укажите основание сверки до 1 000 символов.'};
  const verified = observation(p.capturedAt,p.views,{observedAt,observedViews,originalSource});
  if (!verified.body) return verified;
  return {body:{decision:'CONFIRM_PROOF',proofVersion:p.proofVersion,platform:p.platform,
    videoKey:p.videoKey,reason:reason.trim(),...verified.body}};
}
