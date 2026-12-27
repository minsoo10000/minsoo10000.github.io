'use strict';
const A=require('node:assert/strict'),B=require('./backup'),dice=require('./fixtures/dice-checkpoints.json');
const old='{"schema":7,"best":18,"wins":3,"runs":9,"chainBest":18,"muted":true,"futureField":{"keep":true}}';
for(const raw of ['{}','{"bogus":1}','{"schema":7}','{"best":-99}','{"best":1e999}','{"best":"bad"}','{"schema":99,"best":18}','{"stages":{"1-1":-2}}']){
 A.equal(B.plan('diceDungeon.v1',raw,old).ok,false,raw);
}
A.equal(B.plan('diceDungeon.v1',old,'{"schema":99,"best":19}').ok,false,'future existing schema protected');
const partial=B.plan('diceDungeon.v1','{"muted":false}',old);A.equal(partial.ok,true);const d=JSON.parse(partial.raw);A.equal(d.best,18);A.equal(d.chainBest,18);A.equal(d.muted,false);A.deepEqual(d.futureField,{keep:true});
A.equal(B.plan('diceDungeon.v1','{"muted":false}',null).ok,false,'do not invent a missing profile');
A.equal(B.plan('diceDungeon.v1','{"best":7,"wins":1,"runs":12,"daily":{}}',null).ok,true,'launch profile with no schema');
for(const [name,key]of Object.entries({free:'diceDungeon.run',map:'diceDungeon.map',daily:'diceDungeon.dailyRun',weekly:'diceDungeon.weeklyRun',challenge:'diceDungeon.challengeRun'})){
 A.equal(B.plan(key,dice[name],null).ok,true,name);
 for(const raw of ['{}','{"v":3}','{"seed":2}','null'])A.equal(B.plan(key,raw,null).ok,false,name+' '+raw);
 const broken=JSON.parse(dice[name]);broken.phase='future-phase';A.equal(B.plan(key,JSON.stringify(broken),null).ok,false);
}
const LG=require('../tower-defense/src/engine'),LS=require('../tower-defense/src/save');
for(const [mode,st]of [['adventure',Object.assign(LG.createGame(0,{rules:11,seed:2}),{adv:1})],['daily',LG.dailyGame(20261220,9)],['weekly',LG.weeklyGame(202651,9)]]){
 const key=LS.RUN_SLOTS[mode],raw=LG.serialize(st);A.equal(B.plan(key,raw,null).ok,true);A.ok(LS.readBackup(JSON.stringify({data:{[key]:raw}})).ok);
 const bad=JSON.parse(raw);bad.rng=-1;A.equal(B.plan(key,JSON.stringify(bad),null).ok,false);
 A.equal(B.plan(key,'null',null).ok,true,'retired marker');
}
for(const [key,folder]of [['lantern-garden:v1','tower-defense'],['ember-keeper:v1','auto-battle'],['bounce-brigade:v1','bounce-brigade'],['idle-adventure:v2','idle-adventure']]){
 const S=require('../'+folder+'/src/save'),fresh=S.defaults();A.equal(B.plan(key,JSON.stringify(fresh),null).ok,true,key);
 for(const [name,val]of Object.entries(fresh)){if(name==='schema')continue;const f=B.PROFILES[key].fields[name];A.ok(f,key+' contract covers '+name);A.equal(f.type,val===null?'nullable':Array.isArray(val)?'array':typeof val)}
 A.equal(B.plan(key,'{}',JSON.stringify(fresh)).ok,false);
}
console.log('PASS source-derived profile contracts, known partial overlays, invalid/unknown shapes, native emitted sidecars and retired markers');
