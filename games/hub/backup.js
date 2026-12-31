/* Backup import boundaries derived from each game's source save contract.
 * This does not repair a malformed save or invent a missing profile. Known
 * partial profiles overlay existing fields; incompatible/unknown shapes fail closed.
 * Checkpoint signatures are conservative envelope checks, not proof of playability.
 */
'use strict';
(function(root){
 const PROFILES = {
 "lantern-garden:v1": {
  "schema": 4,
  "core": [
   "cleared",
   "stars",
   "best"
  ],
  "fields": {
   "cleared": {
    "type": "object"
   },
   "stars": {
    "type": "object"
   },
   "best": {
    "type": "object"
   },
   "daily": {
    "type": "object"
   },
   "weekly": {
    "type": "object"
   },
   "codex": {
    "type": "object"
   },
   "sound": {
    "type": "boolean"
   },
   "dmg": {
    "type": "boolean"
   },
   "shake": {
    "type": "boolean"
   },
   "tutorial": {
    "type": "boolean"
   },
   "shards": {
    "type": "number",
    "min": 0
   },
   "meta": {
    "type": "object"
   },
   "run": {
    "type": "nullable"
   },
   "bestStage": {
    "type": "number",
    "min": -1
   },
   "recipes": {
    "type": "object"
   },
   "runs": {
    "type": "number",
    "min": 0
   },
   "autoWave": {
    "type": "boolean"
   },
   "foes": {
    "type": "object"
   },
   "legends": {
    "type": "object"
   },
   "sea": {
    "type": "object"
   },
   "shiny": {
    "type": "object"
   }
  }
 },
 "ember-keeper:v1": {
  "schema": 6,
  "core": [
   "gold",
   "camp",
   "cleared",
   "runs"
  ],
  "fields": {
   "gold": {
    "type": "number",
    "min": 0
   },
   "goldTotal": {
    "type": "number",
    "min": 0
   },
   "camp": {
    "type": "object"
   },
   "cleared": {
    "type": "number",
    "min": 0
   },
   "stars": {
    "type": "object"
   },
   "heat": {
    "type": "object"
   },
   "best": {
    "type": "object"
   },
   "runs": {
    "type": "number",
    "min": 0
   },
   "wins": {
    "type": "number",
    "min": 0
   },
   "kills": {
    "type": "number",
    "min": 0
   },
   "secs": {
    "type": "number",
    "min": 0
   },
   "codexK": {
    "type": "object"
   },
   "codexS": {
    "type": "object"
   },
   "codexR": {
    "type": "object"
   },
   "codexF": {
    "type": "object"
   },
   "codexE": {
    "type": "object"
   },
   "daily": {
    "type": "object"
   },
   "recent": {
    "type": "array"
   },
   "sound": {
    "type": "boolean"
   },
   "vib": {
    "type": "boolean"
   },
   "praise": {
    "type": "boolean"
   },
   "nums": {
    "type": "boolean"
   },
   "autoFlare": {
    "type": "boolean"
   },
   "speed": {
    "type": "number",
    "min": 0
   },
   "tut": {
    "type": "boolean"
   },
   "hero": {
    "type": "string"
   },
   "stage": {
    "type": "number",
    "min": 0
   },
   "heatSel": {
    "type": "number",
    "min": 0
   },
   "challengeBacklog": {
    "type": "array"
   },
   "challengeRun": {
    "type": "nullable"
   },
   "dailyRun": {
    "type": "nullable"
   },
   "run": {
    "type": "nullable"
   },
   "journey": {
    "type": "nullable"
   },
   "journeys": {
    "type": "number",
    "min": 0
   },
   "journeyBest": {
    "type": "number",
    "min": 0
   },
   "journeysDone": {
    "type": "number",
    "min": 0
   },
   "lastJourney": {
    "type": "number",
    "min": 0
   },
   "mxp": {
    "type": "number",
    "min": 0
   }
  }
 },
 "bounce-brigade:v1": {
  "schema": 1,
  "core": [
   "runs",
   "best",
   "shop"
  ],
  "fields": {
   "runs": {
    "type": "number",
    "min": 0
   },
   "best": {
    "type": "number",
    "min": 0
   },
   "xp": {
    "type": "number",
    "min": 0
   },
   "candy": {
    "type": "number",
    "min": 0
   },
   "shop": {
    "type": "object"
   },
   "killsTotal": {
    "type": "number",
    "min": 0
   },
   "cratesTotal": {
    "type": "number",
    "min": 0
   },
   "coinsTotal": {
    "type": "number",
    "min": 0
   },
   "stagesTotal": {
    "type": "number",
    "min": 0
   },
   "bossTotal": {
    "type": "number",
    "min": 0
   },
   "shotsTotal": {
    "type": "number",
    "min": 0
   },
   "world": {
    "type": "string"
   },
   "worldClear": {
    "type": "object"
   },
   "worldBest": {
    "type": "object"
   },
   "worldStage": {
    "type": "object"
   },
   "starClear": {
    "type": "object"
   },
   "starSel": {
    "type": "object"
   },
   "stageTop": {
    "type": "number",
    "min": 0
   },
   "stageStars": {
    "type": "object"
   },
   "starGifts": {
    "type": "number",
    "min": 0
   },
   "journey": {
    "type": "nullable"
   },
   "journeys": {
    "type": "number",
    "min": 0
   },
   "journeyBest": {
    "type": "number",
    "min": 0
   },
   "journeyWins": {
    "type": "number",
    "min": 0
   },
   "jshop": {
    "type": "object"
   },
   "codexF": {
    "type": "object"
   },
   "codexK": {
    "type": "object"
   },
   "codexB": {
    "type": "object"
   },
   "codexU": {
    "type": "object"
   },
   "codexS": {
    "type": "object"
   },
   "codexR": {
    "type": "object"
   },
   "goalsTaken": {
    "type": "object"
   },
   "stageTask": {
    "type": "string"
   },
   "tasksDone": {
    "type": "number",
    "min": 0
   },
   "daily": {
    "type": "object"
   },
   "weekly": {
    "type": "object"
   },
   "dailyAll": {
    "type": "object"
   },
   "weeklyAll": {
    "type": "object"
   },
   "recent": {
    "type": "array"
   },
   "hpNums": {
    "type": "boolean"
   },
   "hpMarks": {
    "type": "boolean"
   },
   "sound": {
    "type": "boolean"
   },
   "vib": {
    "type": "boolean"
   },
   "motion": {
    "type": "boolean"
   },
   "praise": {
    "type": "boolean"
   },
   "topVolley": {
    "type": "number",
    "min": 0
   },
   "speed": {
    "type": "number",
    "min": 0
   },
   "theme": {
    "type": "string"
   },
   "tut": {
    "type": "boolean"
   },
   "missions": {
    "type": "array"
   },
   "missionN": {
    "type": "number",
    "min": 0
   },
   "missionsDone": {
    "type": "number",
    "min": 0
   },
   "swapReady": {
    "type": "boolean"
   },
   "run": {
    "type": "nullable"
   }
  }
 },
 "idle-adventure:v2": {
  "schema": 4,
  "core": [
   "gold",
   "heroes",
   "inv",
   "best"
  ],
  "fields": {
   "created": {
    "type": "number",
    "min": 0
   },
   "lastSeen": {
    "type": "number",
    "min": 0
   },
   "gold": {
    "type": "number",
    "min": 0
   },
   "embers": {
    "type": "number",
    "min": 0
   },
   "heroes": {
    "type": "object"
   },
   "order": {
    "type": "array"
   },
   "party": {
    "type": "array"
   },
   "inv": {
    "type": "array"
   },
   "itemN": {
    "type": "number",
    "min": 0
   },
   "rare": {
    "type": "number",
    "min": -1
   },
   "found": {
    "type": "number",
    "min": 0
   },
   "best": {
    "type": "number",
    "min": 0
   },
   "runBest": {
    "type": "number",
    "min": 0
   },
   "star": {
    "type": "number",
    "min": 0
   },
   "topStar": {
    "type": "number",
    "min": 0
   },
   "returns": {
    "type": "number",
    "min": 0
   },
   "started": {
    "type": "boolean"
   },
   "cur": {
    "type": "number",
    "min": 0
   },
   "auto": {
    "type": "boolean"
   },
   "att": {
    "type": "number",
    "min": 0
   },
   "clears": {
    "type": "number",
    "min": 0
   },
   "wipes": {
    "type": "number",
    "min": 0
   },
   "bosses": {
    "type": "number",
    "min": 0
   },
   "kills": {
    "type": "number",
    "min": 0
   },
   "maxLv": {
    "type": "number",
    "min": 0
   },
   "away": {
    "type": "number",
    "min": 0
   },
   "rk": {
    "type": "array"
   },
   "mobs": {
    "type": "object"
   },
   "camp": {
    "type": "object"
   },
   "ach": {
    "type": "object"
   },
   "daily": {
    "type": "object"
   },
   "dailies": {
    "type": "number",
    "min": 0
   },
   "tutor": {
    "type": "boolean"
   },
   "tutorOn": {
    "type": "boolean"
   },
   "autoSell": {
    "type": "boolean"
   },
   "cheers": {
    "type": "boolean"
   },
   "care": {
    "type": "object"
   },
   "recRun": {
    "type": "number",
    "min": 0
   },
   "sound": {
    "type": "boolean"
   },
   "speed": {
    "type": "number",
    "min": 0
   },
   "reduce": {
    "type": "boolean"
   },
   "tut": {
    "type": "boolean"
   },
   "seen": {
    "type": "object"
   },
   "badges": {
    "type": "object"
   },
   "fit": {
    "type": "object"
   },
   "bond": {
    "type": "object"
   },
   "bondSeen": {
    "type": "object"
   },
   "topLog": {
    "type": "array"
   },
   "nightOn": {
    "type": "boolean"
   },
   "persist": {
    "type": "boolean"
   },
   "weekSeen": {
    "type": "number",
    "min": 0
   },
   "copies": {
    "type": "object"
   },
   "awake": {
    "type": "object"
   },
   "gift": {
    "type": "object"
   },
   "giftWait": {
    "type": "nullable"
   },
   "synthN": {
    "type": "number",
    "min": 0
   },
   "bestGift": {
    "type": "number",
    "min": -1
   },
   "copyN": {
    "type": "number",
    "min": 0
   },
   "autoMerge": {
    "type": "object"
   },
   "skill": {
    "type": "object"
   },
   "skillWait": {
    "type": "nullable"
   },
   "skillSynthN": {
    "type": "number",
    "min": 0
   },
   "skillRevision": {
    "type": "number",
    "min": 0
   },
   "shiny": {
    "type": "object"
   },
   "days": {
    "type": "number",
    "min": 0
   },
   "lastDay": {
    "type": "number",
    "min": 0
   },
   "dbl": {
    "type": "number",
    "min": 0
   }
  }
 },
 "idle-adventure:v1": {
  "schema": 4,
  "core": [
   "gold",
   "heroes",
   "inv",
   "best"
  ],
  "fields": {
   "created": {
    "type": "number",
    "min": 0
   },
   "lastSeen": {
    "type": "number",
    "min": 0
   },
   "gold": {
    "type": "number",
    "min": 0
   },
   "embers": {
    "type": "number",
    "min": 0
   },
   "heroes": {
    "type": "object"
   },
   "order": {
    "type": "array"
   },
   "party": {
    "type": "array"
   },
   "inv": {
    "type": "array"
   },
   "itemN": {
    "type": "number",
    "min": 0
   },
   "rare": {
    "type": "number",
    "min": -1
   },
   "found": {
    "type": "number",
    "min": 0
   },
   "best": {
    "type": "number",
    "min": 0
   },
   "runBest": {
    "type": "number",
    "min": 0
   },
   "star": {
    "type": "number",
    "min": 0
   },
   "topStar": {
    "type": "number",
    "min": 0
   },
   "returns": {
    "type": "number",
    "min": 0
   },
   "started": {
    "type": "boolean"
   },
   "cur": {
    "type": "number",
    "min": 0
   },
   "auto": {
    "type": "boolean"
   },
   "att": {
    "type": "number",
    "min": 0
   },
   "clears": {
    "type": "number",
    "min": 0
   },
   "wipes": {
    "type": "number",
    "min": 0
   },
   "bosses": {
    "type": "number",
    "min": 0
   },
   "kills": {
    "type": "number",
    "min": 0
   },
   "maxLv": {
    "type": "number",
    "min": 0
   },
   "away": {
    "type": "number",
    "min": 0
   },
   "rk": {
    "type": "array"
   },
   "mobs": {
    "type": "object"
   },
   "camp": {
    "type": "object"
   },
   "ach": {
    "type": "object"
   },
   "daily": {
    "type": "object"
   },
   "dailies": {
    "type": "number",
    "min": 0
   },
   "tutor": {
    "type": "boolean"
   },
   "tutorOn": {
    "type": "boolean"
   },
   "autoSell": {
    "type": "boolean"
   },
   "cheers": {
    "type": "boolean"
   },
   "care": {
    "type": "object"
   },
   "recRun": {
    "type": "number",
    "min": 0
   },
   "sound": {
    "type": "boolean"
   },
   "speed": {
    "type": "number",
    "min": 0
   },
   "reduce": {
    "type": "boolean"
   },
   "tut": {
    "type": "boolean"
   },
   "seen": {
    "type": "object"
   },
   "badges": {
    "type": "object"
   },
   "fit": {
    "type": "object"
   },
   "bond": {
    "type": "object"
   },
   "bondSeen": {
    "type": "object"
   },
   "topLog": {
    "type": "array"
   },
   "nightOn": {
    "type": "boolean"
   },
   "persist": {
    "type": "boolean"
   },
   "weekSeen": {
    "type": "number",
    "min": 0
   },
   "copies": {
    "type": "object"
   },
   "awake": {
    "type": "object"
   },
   "gift": {
    "type": "object"
   },
   "giftWait": {
    "type": "nullable"
   },
   "synthN": {
    "type": "number",
    "min": 0
   },
   "bestGift": {
    "type": "number",
    "min": -1
   },
   "copyN": {
    "type": "number",
    "min": 0
   },
   "autoMerge": {
    "type": "object"
   },
   "skill": {
    "type": "object"
   },
   "skillWait": {
    "type": "nullable"
   },
   "skillSynthN": {
    "type": "number",
    "min": 0
   },
   "skillRevision": {
    "type": "number",
    "min": 0
   },
   "shiny": {
    "type": "object"
   },
   "days": {
    "type": "number",
    "min": 0
   },
   "lastDay": {
    "type": "number",
    "min": 0
   },
   "dbl": {
    "type": "number",
    "min": 0
   }
  }
 }
};
 const own=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
 const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const finite=v=>typeof v==='number'&&Number.isFinite(v);
 const parse=raw=>{try{return JSON.parse(raw)}catch(_){return undefined}};
 function typed(d,c){
  if(!obj(d))return false;
  const known=Object.keys(d).filter(k=>own(c.fields,k));
  if(!known.length)return false;
  for(const k of known){const f=c.fields[k],v=d[k];
   if(f.type==='number'){if(!finite(v)||v<f.min)return false}
   else if(f.type==='object'){if(!obj(v))return false}
   else if(f.type==='array'){if(!Array.isArray(v))return false}
   else if(f.type==='nullable'){if(v!==null&&!obj(v))return false}
   else if(typeof v!==f.type)return false;
  }
  if(d.schema!==undefined&&(!Number.isInteger(d.schema)||d.schema<1||d.schema>c.schema))return false;
  return true;
 }
 function profile(key,d,old){
  const c=PROFILES[key];if(!typed(d,c))return null;
  if(obj(old)&&old.schema!==undefined&&(!Number.isInteger(old.schema)||old.schema<1||old.schema>c.schema))return null;
  const complete=c.core.every(k=>own(d,k));
  if(!typed(old,c))return complete?d:null;
  const a=d.schema??old.schema??1,b=old.schema??1;
  // An older complete export goes through its game's own migrations, unchanged.
  // Never label an invented mixture of two different schemas as that old format.
  if(a!==b)return complete?d:null;
  return {...old,...d};
 }
 function checkpoint(key,d,raw){
  if(key.startsWith('lantern-garden:v1:run')){
   const native=typeof module!=='undefined'&&module.exports?require('../tower-defense/src/save.js'):root.LGS;
   if(!native||!native.RUN_KEYS.includes(key))return false;
   const read=native.readBackup(JSON.stringify({data:{[key]:raw}}));
   if(!read.ok)return false;
   if(d===null)return key!==native.RUN_KEY; // native retired-slot marker
   const mode=native.runMode(d);
   return !!mode&&!!native.readRun({get:k=>k===key?raw:null},mode);
  }
  if(key==='bounce-brigade:v1:retired-free')return obj(d)&&obj(d.run)&&typeof d.run.key==='string'&&typeof d.run.log==='string';
  // Old Skiff chart namespaces are archived, not read by the current flight game.
  if(/^skiffstamp-local-v[12]/.test(key))return obj(d)&&Object.keys(d).length>0;
  return false;
 }
  // A gift is one coupled (count, local-day) record. Never synthesize a new pair.
  function giftRecord(raw) {
    var d; try { d = JSON.parse(raw); } catch (_) { return null; }
    if (!d || typeof d !== 'object' || Array.isArray(d) || !Number.isSafeInteger(d.n) || d.n < 0 || !Number.isSafeInteger(d.last)) return null;
    if (d.n === 0) return d.last === 0 ? d : null;
    var y = Math.floor(d.last / 10000), m = Math.floor(d.last / 100) % 100, day = d.last % 100, date = new Date(0);
    date.setFullYear(y, m - 1, day); date.setHours(0, 0, 0, 0);
    return y >= 1000 && y <= 9999 && date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === day ? d : null;
  }
  function mergeGift(current, incoming) {
    var next = giftRecord(incoming); if (!next) return null;
    if (current === null) return incoming;
    var prior = giftRecord(current); if (!prior) return null;
    if (next.n >= prior.n && next.last >= prior.last) return incoming;
    if (next.n <= prior.n && next.last <= prior.last) return current;
    return null; // independent/contradictory histories need an explicit choice, not guessed progress
  }
 function plan(key,raw,original,flightCheck,wallCheck){
  if(typeof raw!=='string'||raw.length>=2e6)return {ok:false};
  if(/^gamebox:gift:(lantern|dice|company|ember|bounce|skiff|stall)$/.test(key)){
   const merged=mergeGift(original,raw);return merged===null?{ok:false}:{ok:true,raw:merged};
  }
  if(key.startsWith('diceDungeon.')){
   const native=typeof module!=='undefined'&&module.exports?require('./dice-backup-native.js'):root.DiceBackupNative;
   return native?native.plan(key,raw,original):{ok:false};
  }
  const d=parse(raw);
  if(key==='walls-at-dawn.solo.v1'){if(typeof wallCheck!=='function')return {ok:false};try{const state=wallCheck(d);return state.phase!=='site'?{ok:true,raw:JSON.stringify(state)}:{ok:false};}catch(_){return {ok:false};}}
  if(PROFILES[key]){
   const merged=profile(key,d,parse(original));
   return merged?{ok:true,raw:JSON.stringify(merged)}:{ok:false};
  }
  if(key==='skiffstamp-flight-v1')return typeof flightCheck==='function'&&flightCheck(d)?{ok:true,raw}:{ok:false};
  return checkpoint(key,d,raw)?{ok:true,raw}:{ok:false};
 }
 const api={plan,PROFILES,giftRecord,mergeGift};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HubBackup=api;
})(typeof window!=='undefined'?window:globalThis);
