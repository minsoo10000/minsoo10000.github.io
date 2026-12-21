(function(g){
'use strict';
const KEY='nst.save';
const finite=n=>Number.isFinite(n)&&n>=0&&n<=1e300;
const level=n=>Number.isSafeInteger(n)&&n>=0;
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
function valid(s,validateTour){
 if(!object(s)||s.v!==1||!object(s.stats)||!finite(s.stats.best)||!level(s.stats.nights)||['maxReached','maxEndlessPassed'].some(k=>s.stats[k]!=null&&!level(s.stats[k]))||(s.stats.maxEndlessPassed||0)>(s.stats.maxReached||0)||(s.stats.maxEndlessPassed>0&&s.stats.maxEndlessPassed<49))return false;
 if(s.lang!=null&&!['ko','en'].includes(s.lang))return false;
 if(s.meta){if(!object(s.meta)||!finite(s.meta.shards)||!object(s.meta.lv))return false;for(const k of ['startCoins','sauce','regulars','arms'])if(!level(s.meta.lv[k]))return false;if(s.meta.coupons!=null&&!level(s.meta.coupons))return false;if(s.meta.mastery&&!object(s.meta.mastery))return false;if(s.meta.mastery&&Object.values(s.meta.mastery).some(v=>!level(v)))return false;}
 if(s.stars&&(!Array.isArray(s.stars)||s.stars.length>48||s.stars.some(n=>!Number.isInteger(n)||n<0||n>3)))return false;
 if(s.discovered&&(!Array.isArray(s.discovered)||s.discovered.some(n=>!Number.isInteger(n)||n<1||n>6)))return false;
 if(s.settings&&!object(s.settings))return false;if(s.cosmetics&&(!object(s.cosmetics)||Object.entries(s.cosmetics).some(([k,v])=>!['awning','lanterns','ownerHat','signStyle','staffOutfit','goldStall'].includes(k)||typeof v!=='boolean')))return false;
 if(s.daily){if(!object(s.daily))return false;for(const k of ['claimed','completed','adDays'])if(s.daily[k]&&(!Array.isArray(s.daily[k])||s.daily[k].length>366||s.daily[k].some(x=>typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))))return false;if(s.daily.best&&(!object(s.daily.best)||Object.values(s.daily.best).some(x=>!finite(x))))return false;}
 if(s.adUsed&&(!object(s.adUsed)||!Array.isArray(s.adUsed.claims)||s.adUsed.claims.length>500||s.adUsed.claims.some(x=>typeof x!=='string')))return false;
 if(validateTour){if(s.tour&&!validateTour(s.tour))return false;for(const k of ['pending','dailyPending'])if(s[k]){const p=s[k];if(!object(p)||!p.tour||!validateTour({...p.tour,lanterns:Math.max(1,p.tour.lanterns)})||![p.revenue,p.served,p.lost,p.stars].every(finite)||p.stars>3)return false;if(p.wait!=null&&(!object(p.wait)||!['cook','service'].every(k=>Number.isFinite(p.wait[k])&&p.wait[k]>=0&&p.wait[k]<=150)))return false;if(p.rumorChoice!=null&&(!Array.isArray(p.rumorChoice)||p.rumorChoice.length>3||p.rumorChoice.some(id=>typeof id!=='string'||!globalThis.NSTContent?.rumors.some(r=>r.id===id))))return false;if(p.boss!=null&&(!object(p.boss)||typeof p.boss.done!=='boolean'||!object(p.boss.progress)||Object.values(p.boss.progress).some(n=>!finite(n))||!Array.isArray(p.boss.menus)||p.boss.menus.some(id=>!['odeng','tteok','pancake','punch','fishbun','potato','dumpling'].includes(id))||!finite(p.boss.need)||!finite(p.boss.served)))return false;}}
 return true;
}
function blank(raw=null,blocked=false){return{v:1,lang:null,stats:{nights:0,best:0},raw,blocked};}
function read(storage,validateTour){let raw=null;try{raw=storage.getItem(KEY);if(!raw)return blank();if(raw.length>1000000)throw Error('oversize');let s=JSON.parse(raw);if(s.v===0){s={...s,v:1,stats:{nights:level(s.nights)?s.nights:0,best:finite(s.best)?s.best:0}};}if(!valid(s,validateTour))throw Error('invalid');return{...s,raw};}catch{try{const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object'&&'v' in parsed&&![0,1].includes(parsed.v))return blank(raw,true);}catch{}try{const backup=storage.getItem(KEY+'.bak');if(backup&&backup.length<=1000000){const b=JSON.parse(backup);if(valid(b,validateTour))return{...b,raw,blocked:true,recovered:true,recoveryRaw:backup};}}catch{}return blank(raw,true);}}
function write(storage,s){if(s.blocked)return false;try{if(storage.getItem(KEY)!==s.raw){s.blocked=true;return false;}const v={...s};delete v.raw;delete v.blocked;const raw=JSON.stringify(v);if(raw.length>20000||!valid(v)){s.blocked=true;return false;}if(s.raw){try{const old=JSON.parse(s.raw);if(valid(old))storage.setItem(KEY+'.bak',s.raw);}catch{}}storage.setItem(KEY,raw);s.raw=raw;return true;}catch{s.blocked=true;return false;}}
function recover(storage,s,validateTour){if(!s.recovered||!s.recoveryRaw)return false;try{if(storage.getItem(KEY)!==s.raw||storage.getItem(KEY+'.bak')!==s.recoveryRaw)return false;const backup=JSON.parse(s.recoveryRaw);if(!valid(backup,validateTour))return false;const broken=storage.getItem(KEY+'.broken');if(broken!=null&&broken!==s.raw)return false;if(s.raw!=null)storage.setItem(KEY+'.broken',s.raw);storage.setItem(KEY,s.recoveryRaw);return true;}catch{return false;}}
const api={KEY,read,write,valid,recover};g.NSTSave=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
