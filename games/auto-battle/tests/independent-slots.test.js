'use strict';
const A=require('node:assert/strict'),S=require('../src/save.js'),T=require('../src/engine.js');
const j={key:'F42.s1h0.k.-',log:'',t:12,rs:T.RULESET,carry:null},r={key:'D20261220',log:'',t:9,rs:T.RULESET,carry:null};
let d=S.migrate({schema:4,run:r,journey:{hero:'k',stage:1,carry:null,camp:{}},future:{x:9}});A.deepEqual(d.dailyRun,r);A.equal(d.run,null);A.equal(d.journey.hero,'k');A.deepEqual(d.future,{x:9});
d=S.migrate({...S.defaults(),run:j,dailyRun:r});A.deepEqual(d.run,j);A.deepEqual(d.dailyRun,r);A.deepEqual(S.migrate(d),d);for(const bad of [{key:j.key,log:'',t:0},{key:r.key,log:'',t:-1},{key:r.key,log:'',t:null},{key:r.key,log:2,t:0}])A.equal(S.migrate({...d,dailyRun:bad}).dailyRun,null);
const raw=JSON.stringify(d),backup=S.readBackup(S.makeBackup(k=>k===S.KEY?raw:null,1));A.equal(backup.ok,true);const restored=JSON.parse(backup.entries[S.KEY]);A.deepEqual(restored.run,j);A.deepEqual(restored.dailyRun,r);
const sum={mode:'daily',key:r.key,stage:1,hero:'k',won:false,stars:0,wave:1,score:12,kills:2,gold:0,secs:4,picks:[],syn:[],seen:[]};S.recordRun(d,sum,{});A.equal(d.dailyRun,null);A.deepEqual(d.run,j);d.dailyRun=r;S.endJourney(d);A.equal(d.run,null);A.deepEqual(d.dailyRun,r);console.log('PASS slot migration, validation, backup, finish/abandon separation');
