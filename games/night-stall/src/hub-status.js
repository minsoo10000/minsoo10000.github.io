// Read-only display and import validation. Restore decisions never use a display badge as validity.
const NightStatus={best(get){try{if(this.inspect(get)!=='localFound')return 0;const raw=get('nst.director.save')??get('nst.management.save')??get('nst.save');const s=JSON.parse(raw);return globalThis.NSTSave.valid(s,globalThis.NSTEngine.restore)&&Number.isSafeInteger(s.stats.maxReached)&&s.stats.maxReached>0?s.stats.maxReached:0;}catch{return 0;}},inspect(get){
 try {
  const current=get('nst.director.save');
  const primary=current??get('nst.management.save')??get('nst.save');
  if(primary==null)return 'localNone';
  if(!primary)return 'localUnavailable';
  if(primary.length>1000000)return 'localUnavailable';
  const value=JSON.parse(primary);
  if(value&&value.v!=null&&![0,1].includes(value.v))return 'localUnavailable';
  const adapted={getItem(k){if(k==='nst.save')return primary;const suffix=k.slice('nst.save'.length);return get('nst.director.save'+suffix)??(current==null?(get('nst.management.save'+suffix)??get(k)):null);}};
  const s=globalThis.NSTSave.read(adapted,globalThis.NSTEngine.restore);
  if(s.blocked)return 'localUnavailable';
  const progress=s.tour||s.pending||s.dailyPending||s.stats.nights>0||s.stats.best>0||s.stats.maxReached>0||s.stars?.some(n=>n>0)||s.daily?.completed?.length||s.daily?.claimed?.length||s.meta?.shards>0||Object.values(s.meta?.lv||{}).some(n=>n>0);
  return progress?'localFound':'localNone';
 }catch{return 'localUnavailable';}
}};

// Pure import planning: the Hub owns writes; existing game/backup slots are never removed here.
const nightPrimary=['nst.director.save','nst.management.save','nst.save'];
const nightSlots=nightPrimary.flatMap(k=>[k,k+'.bak',k+'.broken']);
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const meaningful=v=>v!=null&&v!==false&&v!==0&&v!==''&&(!Array.isArray(v)||v.length>0)&&(!object(v)||Object.keys(v).length>0);
const extra=(v,known)=>object(v)&&Object.keys(v).some(k=>!known.includes(k));
function importInfo(raw){
 if(typeof raw!=='string'||!raw)return{valid:false,progress:false,preserve:false,future:false};
 // Above the supported limit, the version is UNKNOWN, not known to be old/corrupt.
 if(raw.length>1000000)return{valid:false,progress:false,preserve:true,future:null,uninterpretable:true};
 let value;try{value=JSON.parse(raw);}catch{return{valid:false,progress:false,preserve:false,future:false};}
 const future=object(value)&&value.v!=null&&![0,1].includes(value.v);
 if(future)return{valid:false,progress:false,preserve:true,future:true};
 const s=globalThis.NSTSave.read({getItem:k=>k==='nst.save'?raw:null},globalThis.NSTEngine.restore);
 if(s.blocked)return{valid:false,progress:false,preserve:false,future:false};
 const positive=v=>Number.isFinite(v)&&v>0;
 const progress=!!(s.tour||s.pending||s.dailyPending||['nights','best','maxReached','maxEndlessPassed'].some(k=>positive(s.stats[k]))||s.stars?.some(positive)||s.discovered?.some(n=>n>1)||s.daily?.completed?.length||s.daily?.claimed?.length||s.daily?.adDays?.length||Object.keys(s.daily?.best||{}).length||Object.keys(s.daily?.bestWork||{}).length||positive(s.meta?.shards)||positive(s.meta?.coupons)||['startCoins','sauce','regulars','arms'].some(k=>positive(s.meta?.lv?.[k]))||globalThis.NSTContent.menuIds.some(k=>positive(s.meta?.mastery?.[k]))||Object.values(s.cosmetics||{}).some(v=>v===true)||s.adUsed?.claims?.length||positive(s.adUsed?.lastDouble)||s.adUsed?.relight===true);
 // Unknown retained fields are not proof that an incoming zero-record file contains progress.
 // They are nevertheless preserved when considering whether settings may replace existing data.
 const retained=Object.keys(s.meta?.mastery||{}).length>0||extra(value,['v','lang','stats','meta','stars','discovered','settings','cosmetics','daily','adUsed','tour','pending','dailyPending','tourId',...(value.v===0?['nights','best']:[])])||extra(s.stats,['nights','best','maxReached','maxEndlessPassed'])||extra(s.meta,['shards','lv','coupons','mastery'])||extra(s.meta?.lv,['startCoins','sauce','regulars','arms'])||extra(s.meta?.mastery,globalThis.NSTContent.menuIds)||extra(s.daily,['claimed','completed','adDays','best','bestWork'])||extra(s.adUsed,['lastDouble','relight','claims'])||(meaningful(s.adUsed?.lastDouble)&&!Number.isFinite(s.adUsed.lastDouble))||(meaningful(s.adUsed?.relight)&&typeof s.adUsed.relight!=='boolean');
 return{valid:true,progress,preserve:progress||retained,future:false};
}
NightStatus.importInfo=importInfo;
NightStatus.restoreSnapshot=function(get){
 try{const values={};for(const k of nightSlots){const raw=get(k);if(raw!==null&&typeof raw!=='string')throw Error('unreadable');values[k]=raw;}return{readable:true,values};}
 catch{return{readable:false,values:null};}
};
NightStatus.sameRestoreSnapshot=function(a,b){return !!(a?.readable&&b?.readable&&nightSlots.every(k=>a.values[k]===b.values[k]));};
NightStatus.restorePlan=function(snapshot,data){
 const source=object(data)&&nightPrimary.find(k=>Object.prototype.hasOwnProperty.call(data,k));
 if(!source)return{kind:'none'};
 const raw=data[source],incoming=importInfo(raw);
 if(!incoming.valid)return{kind:'invalid',source};
 if(!snapshot?.readable)return{kind:'unavailable',source};
 // Keep exact runtime priority: a present current key, even malformed, cannot select a lower legacy input.
 const slots=nightSlots.map(k=>({key:k,raw:snapshot.values[k],info:importInfo(snapshot.values[k])}));
 if(slots.some(s=>nightPrimary.includes(s.key)&&s.raw!==null&&s.info.uninterpretable))return{kind:'uninterpretable',source};
 if(slots.some(s=>nightPrimary.includes(s.key)&&s.raw!==null&&s.info.future))return{kind:'future',source};
 if(!incoming.progress&&slots.some(s=>s.raw!==null&&(s.info.preserve||!s.info.valid)))return{kind:'protected',source};
 return{kind:'ready',source,raw,progress:incoming.progress};
};
