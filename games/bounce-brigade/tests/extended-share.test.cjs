'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),B=require('../src/engine');
const verifyResult=(key,shots)=>{const s=B.newGame(key);for(const aim of shots)A.equal(B.shoot(s,aim),true);A.equal(s.phase,'pick');A.equal(B.input(s,'X'),true);A.equal(s.cause,'clear');const v=B.verify(B.shareCode(s));A.equal(v.ok,true);A.equal(v.key,key);A.equal(v.score,s.score);return v;};
test('a completed current E1 produces a working ordinary challenge code without altering the run',()=>{
 const key=B.extendedJourneyKey(1,B.BASE_POOL);A.match(key,/^E1\./);const v=verifyResult(key,[62]);A.equal(v.stageNo,1);A.equal(v.state.trial,undefined);
});
test('old share prefixes and separately replayed trial routing still decode',()=>{
 for(const name of fs.readdirSync(path.join(__dirname,'fixtures')).filter(n=>/^bb1.*codes\.json$/.test(n))){for(const row of JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures',name),'utf8')))A.equal(B.verify(row.code).ok,true,row.key);}
 const active=B.dailyKeyE(20261221);A.match(active,/^E\d{8}$/);A.equal(B.parseKey(active).mode,'daily');
 const trial=B.trialKey(2),result=verifyResult(trial,[18,42]);A.equal(result.state.trial,1);A.equal(result.state.journeyRun,undefined);
});
