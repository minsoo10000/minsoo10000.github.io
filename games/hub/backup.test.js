'use strict';
const A=require('node:assert/strict'),B=require('./backup'),dice=require('./fixtures/dice-checkpoints.json');
const old='{"schema":7,"best":18,"wins":3,"runs":9,"chainBest":18,"muted":true,"futureField":{"keep":true}}';
for(const raw of ['{}','{"bogus":1}','{"schema":7}','{"best":-99}','{"best":1e999}','{"best":"bad"}','{"schema":99,"best":18}','{"stages":{"1-1":-2}}','{"hero":"not-a-hero"}','{"hero":"__proto__"}']){
 A.equal(B.plan('diceDungeon.v1',raw,old).ok,false,raw);
}
A.equal(B.plan('diceDungeon.v1',old,'{"schema":99,"best":19}').ok,false,'future existing schema protected');
const partial=B.plan('diceDungeon.v1','{"muted":false}',old);A.equal(partial.ok,true);const d=JSON.parse(partial.raw);A.equal(d.best,18);A.equal(d.chainBest,18);A.equal(d.muted,false);A.deepEqual(d.futureField,{keep:true});
A.equal(B.plan('diceDungeon.v1','{"muted":false}',null).ok,false,'do not invent a missing profile');
A.equal(B.plan('diceDungeon.v1','{"best":7,"wins":1,"runs":12,"daily":{}}',null).ok,true,'launch profile with no schema');
const legacyKnight=B.plan('diceDungeon.v1','{"hero":"knight","best":10,"wins":2,"runs":17,"heroBest":{"knight":6}}',null);
A.equal(legacyKnight.ok,true);A.equal(JSON.parse(legacyKnight.raw).hero,'wanderer');A.equal(JSON.parse(legacyKnight.raw).heroBest.knight,6);
A.equal(B.plan('diceDungeon.v1','{"hero":"knight"}',old).ok,false);
for(const [name,key]of Object.entries({free:'diceDungeon.run',map:'diceDungeon.map',daily:'diceDungeon.dailyRun',weekly:'diceDungeon.weeklyRun',challenge:'diceDungeon.challengeRun'})){
 A.equal(B.plan(key,dice[name],null).ok,true,name);
 for(const raw of ['{}','{"v":3}','{"seed":2}','null'])A.equal(B.plan(key,raw,null).ok,false,name+' '+raw);
 const broken=JSON.parse(dice[name]);broken.phase='future-phase';A.equal(B.plan(key,JSON.stringify(broken),null).ok,false);
}
// Native stage options and daily/weekly/challenge identities must pass the very parser used by Dice.
for(const [name,key,change] of [
 ['map','diceDungeon.map',x=>{x.stage.routes=99}],
 ['map','diceDungeon.map',x=>{x.stage.tactics=99}],
 ['map','diceDungeon.map',x=>{x.stage.vigor=99}],
 ['map','diceDungeon.map',x=>{x.stage.wall=99}],
 ['map','diceDungeon.map',x=>{x.stage.balance=99}],
 ['daily','diceDungeon.dailyRun',x=>{x.dayKey=123}],
 ['daily','diceDungeon.dailyRun',x=>{x.seed=123}],
 ['weekly','diceDungeon.weeklyRun',x=>{x.seed=123}],
 ['weekly','diceDungeon.weeklyRun',x=>{x.mut='unknown'}],
 ['challenge','diceDungeon.challengeRun',x=>{x.challenge.ver='DD99'}],
 ['challenge','diceDungeon.challengeRun',x=>{x.challenge.spec='bad'}]
]) {
 const damaged=JSON.parse(dice[name]);change(damaged);
 A.equal(B.plan(key,JSON.stringify(damaged),dice[name]).ok,false,name);
}
A.equal(B.plan('diceDungeon.map',dice.mapOld,null).ok,true,'native old map format');
A.equal(B.plan('diceDungeon.run',dice.daily,null).ok,true,'legacy daily shared lane');
A.equal(B.plan('diceDungeon.dailyRun',dice.weekly,null).ok,false,'wrong lane');
const LG=require('../tower-defense/src/engine'),LS=require('../tower-defense/src/save');
for(const [mode,st]of [['adventure',Object.assign(LG.createGame(0,{rules:11,seed:2}),{adv:1})],['daily',LG.dailyGame(20261220,9)],['weekly',LG.weeklyGame(202651,9)]]){
 const key=LS.RUN_SLOTS[mode],raw=LG.serialize(st);A.equal(B.plan(key,raw,null).ok,true);A.ok(LS.readBackup(JSON.stringify({data:{[key]:raw}})).ok);
 const bad=JSON.parse(raw);bad.rng=-1;A.equal(B.plan(key,JSON.stringify(bad),null).ok,false);
 const invalid=JSON.parse(raw);invalid.towers.push({type:'unknown',id:1,x:0,y:0});
 A.equal(B.plan(key,JSON.stringify(invalid),raw).ok,false,'native rejects invalid tower');
 A.equal(B.plan('lantern-garden:v1:run',raw,null).ok,true,'legacy lane native resume');
 if(mode==='daily'){const malformed=JSON.parse(raw);malformed.daily=123;A.equal(B.plan(key,JSON.stringify(malformed),raw).ok,false,'native date validation');}
 A.equal(B.plan(key,'null',null).ok,true,'retired marker');
}
for(const [key,folder]of [['lantern-garden:v1','tower-defense'],['ember-keeper:v1','auto-battle'],['bounce-brigade:v1','bounce-brigade'],['idle-adventure:v2','idle-adventure']]){
 const S=require('../'+folder+'/src/save'),fresh=S.defaults();A.equal(B.plan(key,JSON.stringify(fresh),null).ok,true,key);
 for(const [name,val]of Object.entries(fresh)){if(name==='schema')continue;const f=B.PROFILES[key].fields[name];A.ok(f,key+' contract covers '+name);A.equal(f.type,val===null?'nullable':Array.isArray(val)?'array':typeof val)}
 A.equal(B.plan(key,'{}',JSON.stringify(fresh)).ok,false);
}
console.log('PASS source-derived profile contracts, known partial overlays, invalid/unknown shapes, native emitted sidecars and retired markers');

// Gift keys are explicit per-game records, not arbitrary localStorage exports.
{
 require('../games.js');const expected=['lantern','dice','company','ember','bounce','skiff','stall'];
 A.deepEqual(global.GAMES.filter(g=>!g.soon).flatMap(g=>g.keys.filter(k=>k.startsWith('gamebox:gift:'))).sort(),expected.map(k=>'gamebox:gift:'+k).sort());
 for(const name of expected){const k='gamebox:gift:'+name,prior='{"n":2,"last":20261228}',old='{"n":1,"last":20261227}',next='{"n":3,"last":20261229}';
 A.deepEqual(B.plan(k,prior,null),{ok:true,raw:prior});A.equal(B.plan(k,old,prior).raw,prior);A.equal(B.plan(k,next,prior).raw,next);
 A.equal(B.plan(k,'{"n":3,"last":20261227}',prior).ok,false);A.equal(B.plan(k,'{"n":1,"last":20261229}',prior).ok,false);
 for(const raw of ['{}','null','[]','{"n":1,"last":20260230}','{"n":0,"last":1}','{"n":1.5,"last":20261228}'])A.equal(B.plan(k,raw,null).ok,false);
 A.equal(B.plan(k,prior,'broken').ok,false,'damaged local record protected');}
 A.equal(B.plan('gamebox:gift:unrelated','{"n":1,"last":20261228}',null).ok,false);
 console.log('PASS seven explicit gift backup keys, intact/older/newer/crossed/invalid/current guards');
}
