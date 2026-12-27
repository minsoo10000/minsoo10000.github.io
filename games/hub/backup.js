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
 },
 "diceDungeon.v1": {
  "schema": 7,
  "core": [
   "best",
   "wins",
   "runs"
  ],
  "fields": {
   "best": {
    "type": "number",
    "min": 0
   },
   "wins": {
    "type": "number",
    "min": 0
   },
   "runs": {
    "type": "number",
    "min": 0
   },
   "ascMax": {
    "type": "number",
    "min": 0
   },
   "asc": {
    "type": "number",
    "min": 0
   },
   "bestScore": {
    "type": "number",
    "min": 0
   },
   "daily": {
    "type": "object"
   },
   "heroBest": {
    "type": "object"
   },
   "heroScore": {
    "type": "object"
   },
   "ach": {
    "type": "object"
   },
   "played": {
    "type": "object"
   },
   "codex": {
    "type": "object"
   },
   "weekly": {
    "type": "object"
   },
   "stages": {
    "type": "object"
   },
   "chainBest": {
    "type": "number",
    "min": 0
   },
   "chainRuns": {
    "type": "number",
    "min": 0
   },
   "chainWins": {
    "type": "number",
    "min": 0
   },
   "runes": {
    "type": "number",
    "min": 0
   },
   "upg": {
    "type": "object"
   },
   "heroXp": {
    "type": "object"
   },
   "hands": {
    "type": "object"
   },
   "handBest": {
    "type": "object"
   },
   "vars": {
    "type": "object"
   },
   "seasons": {
    "type": "object"
   },
   "mapBest": {
    "type": "number",
    "min": 0
   },
   "mapCode": {
    "type": "string"
   },
   "hero": {
    "type": "string"
   },
   "muted": {
    "type": "boolean"
   },
   "vib": {
    "type": "boolean"
   },
   "shake": {
    "type": "boolean"
   },
   "fast": {
    "type": "boolean"
   },
   "praise": {
    "type": "boolean"
   },
   "tut": {
    "type": "boolean"
   },
   "lang": {
    "type": "string"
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
  if(c===PROFILES['diceDungeon.v1'])for(const k of ['heroBest','heroScore','stages','upg','heroXp','handBest','seasons'])if(own(d,k)&&Object.values(d[k]).some(v=>!finite(v)||v<0))return false;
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
 // Dice signatures mirror the phase rendering dependencies in dice-dungeon
 // ca06730 src/ui.js completePhase/runKind, using only its public rules' ID tables.
 const DICE={"CARDS":["blade","shield","herb","great","dagger","twin","sting","rampart","thorn","coin","bomb","leech","rage","focus","frost","bolt","rewind","aegis","hammer","mirror","gamble","tonic","spark","vault","order","flurry","midas","bastion","quake","venom","link","pierce","blood","cleanse"],"RELICS":["whet","shell","clover","sixth","chalice","vine","weight","jar","plate","comet","heart","lens","ring","purse","glass","charm","phoenix","coupon","loaded","fang"],"SYN":["poison","iron","lucky","thunder","frostbite","fury","pact","goldrush","phalanx","twinfang","crown","hexbomb","sand","chainmail","starwhet","ironheart","luckring","poisonjar"],"ENEMIES":["slime","rat","bat","archer","knight","toad","shroom","bandit","wolf","golem","wisp","spider","guard","snake","crystal","mimic","lord","witch"],"BOONS":["relic","gold","maxhp","forge","card","pact","dice"],"HANDS":["none","pair","two","three","run4","full","run5","four","five"],"ROOM_NAMES":["fight","elite","shop","rest","event"],"EVENTS":["fate","altar","spring","armory","gambler","smith","chest"],"maxEnemyHits":4};
 const listed=(table,k)=>typeof k==='string'&&DICE[table].includes(k);
 const each=(v,test)=>Array.isArray(v)&&v.every(test);
 const nums=(v,ks)=>obj(v)&&ks.every(k=>finite(v[k]));
 const face=v=>Number.isInteger(v)&&v>=1&&v<=6;
 function diceCheckpoint(d){
  if(!obj(d)||d.v!==3||!obj(d.p)||!obj(d.stats)||!Number.isSafeInteger(d.seed)||!finite(d.rngState)||!finite(d.p.hp)||!finite(d.p.maxHp)||d.p.maxHp<=0)return false;
  if(!each(d.dice,x=>obj(x)&&face(x.v))||!each(d.cards,c=>obj(c)&&listed('CARDS',c.id)&&finite(c.lv)&&c.lv>=1)||!each(d.relics,id=>listed('RELICS',id)))return false;
  if(d.syn!=null&&!each(d.syn,id=>listed('SYN',id)))return false;
  if(d.e&&(!listed('ENEMIES',d.e.id)||!finite(d.e.hp)||!finite(d.e.maxHp)))return false;
  if(d.stage&&(!obj(d.stage)||!d.stage.run||!/^[1-9][0-9]*-[1-8]$/.test(d.stage.id)||!Array.isArray(d.stage.done)||!obj(d.stage.b)||!obj(d.stage.pk)))return false;
  const item=o=>obj(o)&&(o.kind==='card'?listed('CARDS',o.id):o.kind==='relic'?listed('RELICS',o.id):o.kind==='heal'&&finite(o.v));
  if(d.phase==='turn'){
   const e=d.e,it=e?.intent,h=d.hand;
   return obj(e)&&obj(it)&&['atk','multi','atkblock','block','buff','heal','poison','seal'].includes(it.t)&&finite(it.v)&&it.v>=0&&
    (it.t!=='multi'||Number.isInteger(it.n)&&it.n>=1&&it.n<=DICE.maxEnemyHits)&&
    (it.t!=='atkblock'||finite(it.b)&&it.b>=0)&&(it.tactic==null||['open','shield'].includes(it.tactic))&&
    typeof e.name==='string'&&Number.isSafeInteger(e.step)&&e.step>=0&&e.hp>0&&e.maxHp>0&&nums(e,['block','str','poison','weak'])&&
    nums(d.p,['block','str','charge','thornsTurn','poison','sealNext'])&&nums(d,['rerolls','chain','turn','floor','asc','gold'])&&
    (d.fightHp0==null||finite(d.fightHp0))&&nums(d.stats,['dmg','turns','kills','gold','bestChain'])&&
    (d.path==null||each(d.path,t=>typeof t==='string'))&&(d.unlocked==null||Array.isArray(d.unlocked))&&d.dice.length>0&&d.cards.length>0&&
    (d.lastV==null||face(d.lastV))&&(h==null||obj(h)&&listed('HANDS',h.id)&&(h.values==null||each(h.values,face)))&&
    (d.pw==null||nums(d.pw,['atk','hp','def','heal','rune']));
  }
  if(d.phase==='boon')return each(d.boons,k=>listed('BOONS',k))&&d.boons.length>0;
  if(d.phase==='reward')return each(d.rewards,o=>item(o)||obj(o)&&(o.kind==='hand'&&listed('HANDS',o.id)||o.kind==='vigor'&&!!d.stage&&finite(o.v)&&o.v>0||o.kind==='upgrade'&&Number.isInteger(o.ci)&&!!d.cards[o.ci]));
  if(d.phase==='map')return each(d.doors,o=>obj(o)&&listed('ROOM_NAMES',o.t)&&(!['fight','elite'].includes(o.t)||listed('ENEMIES',o.enemy)));
  if(d.phase==='shop')return obj(d.shop)&&each(d.shop.items,o=>item(o)||obj(o)&&['upgrade','remove'].includes(o.kind));
  if(d.phase==='event')return obj(d.event)&&listed('EVENTS',d.event.id)&&(!d.event.roll||face(d.event.roll));
  return d.phase==='rest';
 }


 function checkpoint(key,d){
  if(key.startsWith('diceDungeon.')){
   if(!diceCheckpoint(d))return false;
   if(d.daily&&d.weekly||d.stage&&(d.daily||d.weekly))return false;
   if(d.challenge!=null&&(!obj(d.challenge)||typeof d.challenge.spec!=='string'||!finite(d.challenge.score)||!finite(d.challenge.ver)))return false;
   const kind=d.challenge!=null?'challenge':d.stage?'stage':d.daily?'daily':d.weekly?'weekly':'free';
   const slot={free:'diceDungeon.run',stage:'diceDungeon.map',daily:'diceDungeon.dailyRun',weekly:'diceDungeon.weeklyRun',challenge:'diceDungeon.challengeRun'}[kind];
   return key===slot||key==='diceDungeon.run'&&!d.stage&&['daily','weekly','challenge'].includes(kind)||key==='diceDungeon.map'&&!!d.stage&&kind==='challenge';
  }
  if(key.startsWith('lantern-garden:v1:run')){
   if(d===null&&key!=='lantern-garden:v1:run')return true; // native retired-slot marker
   if(!(obj(d)&&d.v===1&&obj(d.stats)&&['towers','enemies','queue','shots'].every(k=>Array.isArray(d[k]))&&['gold','lives','maxLives','rng','time','wave','nextId'].every(k=>finite(d[k])&&d[k]>=0)))return false;
   if(d.daily&&d.week)return false;
   const mode=d.daily?'daily':d.week?'weekly':'adventure';return key==='lantern-garden:v1:run'||key==='lantern-garden:v1:run:'+mode;
  }
  if(key==='bounce-brigade:v1:retired-free')return obj(d)&&obj(d.run)&&typeof d.run.key==='string'&&typeof d.run.log==='string';
  // Old Skiff chart namespaces are archived, not read by the current flight game.
  if(/^skiffstamp-local-v[12]/.test(key))return obj(d)&&Object.keys(d).length>0;
  return false;
 }
 function plan(key,raw,original,flightCheck){
  if(typeof raw!=='string'||raw.length>=2e6)return {ok:false};
  const d=parse(raw);
  if(PROFILES[key]){
   const merged=profile(key,d,parse(original));
   return merged?{ok:true,raw:JSON.stringify(merged)}:{ok:false};
  }
  if(key==='skiffstamp-flight-v1')return typeof flightCheck==='function'&&flightCheck(d)?{ok:true,raw}:{ok:false};
  return checkpoint(key,d)?{ok:true,raw}:{ok:false};
 }
 const api={plan,PROFILES};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HubBackup=api;
})(typeof window!=='undefined'?window:globalThis);
