'use strict';
const test=require('node:test'),A=require('node:assert/strict'),S=require('../src/save.js');
for(const bad of ['broken',3,false,true,[],['camp'],0])test('malformed journey '+JSON.stringify(bad)+' cannot break load or backup',()=>{
 const d=S.defaults();d.gold=100;d.goldTotal=200;d.camp.d=2;d.cleared=5;d.stars={'1':3};d.future={safe:7};d.journey=bad;
 const raw=JSON.stringify(d),got=S.migrate(raw);A.equal(got.journey,null);for(const k of ['gold','goldTotal','camp','cleared','stars','future'])A.deepEqual(got[k],d[k]);A.equal(JSON.stringify(d),raw,'migration must not mutate input');A.deepEqual(S.migrate(got),got);
 const out=S.readBackup(JSON.stringify({data:{[S.KEY]:raw}}));A.equal(out.ok,true);A.deepEqual(JSON.parse(out.entries[S.KEY]),got);
});
test('valid journey and independent daily checkpoint survive partial normalization',()=>{const d=S.defaults();d.gold=71;d.journey={hero:'k',stage:1,carry:null,week:2};d.dailyRun={key:'D20261220',log:'',t:9,carry:null};const out=S.migrate(d);A.deepEqual(out.journey,{...d.journey,camp:{}});A.deepEqual(out.dailyRun,d.dailyRun);A.equal(out.gold,71)});
test('invalid journey objects are cleared without losing permanent progress',()=>{for(const j of [{},{hero:'bad',stage:1},{hero:'k',stage:2,carry:'bad'}]){const d={...S.defaults(),gold:100,journey:j};A.equal(S.migrate(d).journey,null);A.equal(S.migrate(d).gold,100)}});
