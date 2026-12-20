const A=require('node:assert/strict'),E=require('../src/engine.js'),S=require('../src/save.js');
const key=E.freeKey(42,1,0,'k',{}), j={key,log:'',t:0,rs:E.RULESET,carry:null}, c={...j,ch:0}, daily={...j,key:E.dailyKey(20261220)};
for(const slot of ['run','dailyRun']) {const d=S.defaults();d.schema=5;d[slot]=c;d[slot==='run'?'dailyRun':'run']=slot==='run'?daily:j;const n=S.migrate(d);A.deepEqual(n.challengeRun,c);A.equal(n[slot],null);A.deepEqual(n[slot==='run'?'dailyRun':'run'],slot==='run'?daily:j);}
let d=S.defaults();d.run=j;d.dailyRun=daily;d.challengeRun=c;A.deepEqual(S.migrate(d),d);let b=S.readBackup(S.makeBackup(k=>k===S.KEY?JSON.stringify(d):null,1));A.deepEqual(JSON.parse(b.entries[S.KEY]),d);S.endJourney(d);A.deepEqual(d.challengeRun,c);A.deepEqual(d.dailyRun,daily);
for(const ch of [-1,NaN,Infinity,'2',null]){const z=S.migrate({...S.defaults(),challengeRun:{...c,ch}});A.equal(z.challengeRun,null);}
for(const hero of E.HERO_IDS){const st=E.newRun(E.freeKey(44,1,0,hero,{}));const before=JSON.stringify(st);for(const id of E.SK_IDS){const p=S.choicePlan(st,id);A.ok(p.used<=p.cap);A.equal(p.newSlot,!st.skills[id]);A.ok(p.combos.every(s=>s.after<=s.before));}A.equal(JSON.stringify(st),before)}
const st=E.newRun(key);st.skills.might=1;st.order.push('might');st.skills.bolt=2;let p=S.choicePlan(st,'might');A.equal(p.combos[0].id,'pierce');A.equal(p.combos[0].ready,true);A.equal(p.combos[0].after,0);A.equal(p.newSlot,false);
console.log('PASS friend migration/backup/isolation and read-only build planning');

let multi=S.defaults();multi.schema=5;multi.run=c;multi.dailyRun={...daily,ch:9};multi=S.migrate(multi);A.deepEqual(multi.challengeRun,c);A.deepEqual(multi.challengeBacklog,[{...daily,ch:9}]);A.equal(multi.run,null);A.equal(multi.dailyRun,null);S.finishChallenge(multi);A.deepEqual(multi.challengeRun,{...daily,ch:9});S.finishChallenge(multi);A.equal(multi.challengeRun,null);
