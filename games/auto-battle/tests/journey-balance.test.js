// New-journey tuning is an explicit key recipe; legacy EK7 logs and saved journeys never change.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const T = require('../src/engine.js'), S = require('../src/save.js'), B = require('../tools/bot.js');
let count=0;
function test(name, f) { f(); count++; console.log('ok', name); }
const sig = st => JSON.stringify([st.score,st.t,st.kills,st.waveClear,st.won,st.hp,st.gold,st.xp,st.lv,st.picks,st.log]);
test('b1 is explicit, round-trips with every weekly rule, and rejects unsupported recipes', () => {
  for(let w=0;w<=6;w++) { const old=T.freeKey(42,9,0,'k',{h:2},w), fresh=T.journeyKey(42,9,0,'k',{h:2},w); assert.equal(fresh,old+'.b1'); assert.equal(T.parseKey(old).balance,0); assert.equal(T.parseKey(fresh).balance,1); assert.equal(T.parseKey(fresh).week,w); }
  for(const key of ['D20261218.b1','F1.s1h0.k.-.b0','F1.s1h0.k.-.b3','F1.s1h0.k.-.b1.b1','F1.s1h0.k.-.b1.w1'])assert.equal(T.parseKey(key),null,key);
});
test('new chapter-entry curve ramps monotonically to exact old chapter-end difficulty', () => {
  for(let c=2;c<=5;c++) { const start=(c-1)*T.PER+1,end=c*T.PER,prev=start-1;
    assert.ok(T.journeyFoeHp(start)>T.journeyFoeHp(prev)); assert.ok(T.journeyFoeHp(start)<=T.journeyFoeHp(prev)*1.500001);
    assert.ok(T.journeyFoeDmg(start)>T.journeyFoeDmg(prev)); assert.ok(T.journeyFoeDmg(start)<=T.journeyFoeDmg(prev)*2.000001);
    for(let n=start;n<end;n++){assert.ok(T.journeyFoeHp(n)<T.journeyFoeHp(n+1));assert.ok(T.journeyFoeDmg(n)<=T.journeyFoeDmg(n+1));}
    assert.equal(T.journeyFoeHp(end),T.foeHp(end));assert.equal(T.journeyFoeDmg(end),T.foeDmg(end));
    const st=T.newRun(T.journeyKey(1,start,0,'k',{}));assert.equal(st.hpMul,T.journeyFoeHp(start));assert.equal(st.dmgMul,T.journeyFoeDmg(start));
  }
  assert.equal(T.foeHp(9),24);assert.equal(T.foeDmg(9),4.2);assert.equal(T.journeyFoeDmg(9),2.2);
  for(let n=1;n<=8;n++){assert.equal(T.journeyFoeHp(n),T.foeHp(n));assert.equal(T.journeyFoeDmg(n),T.foeDmg(n));}
  for(const n of [41,100,99999]){assert.equal(T.journeyFoeHp(n),T.foeHp(n));assert.equal(T.journeyFoeDmg(n),T.foeDmg(n));}
});
test('first chapter keeps the same actual spawn RNG, choices and final result', () => {
  for(const n of [1,4,8])for(const w of [0,4]) { const k=T.freeKey(381+n,n,0,'k',{},w);const old=B.play(k,{}),fresh=B.play(k+'.b1',{});assert.equal(sig(old),sig(fresh));assert.equal(old.bossMul,fresh.bossMul); }
});
test('new recipe replays and verifies its own share code, including carried stages', () => {
  const a=B.play(T.journeyKey(77,1,0,'k',{}),{});assert.ok(a.won);const b=B.play(T.journeyKey(78,2,0,'k',{}),{carry:T.summary(a).next});
  for(const st of [a,b]) {assert.ok(T.verify(T.shareCode(st)).ok);const r=T.replay(st.key,st.log,null,false,st.carry);assert.ok(!r.bad);assert.equal(sig(r.st),sig(st));}
});
test('existing keys and recorded EK7 golden runs are unchanged rather than relabeled', () => {
  const G=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','golden.json'),'utf8'));
  for(const g of G.runs) {const r=T.replay(g.key,g.log,null,false,g.carry);assert.ok(!r.bad&&r.st.over);assert.deepEqual([r.st.score,r.st.t,r.st.kills,r.st.waveClear,r.st.won],[g.score,g.t,g.kills,g.wave,g.won]);assert.equal(r.st.balance,0);}
});
test('new journey stores b1 but existing saved journeys retain the original recipe across stages', () => {
  const d=S.defaults();S.startJourney(d,'k',4);assert.equal(S.journeyNext(d).balance,1);
  const st=B.play(T.journeyKey(99,1,0,'k',{},4),{});assert.ok(st.won);const sum=T.summary(st);S.recordRun(d,sum,{});assert.equal(S.journeyNext(S.migrate(d)).balance,1);
  const old=S.defaults();old.gold=123;old.camp={h:4};old.journey={hero:'k',stage:2,carry:sum.next,camp:{h:4},week:4,b0:6};old.run={key:T.freeKey(100,2,0,'k',{h:4},4),log:'',t:0,rs:T.RULESET,carry:sum.next};
  const loaded=S.migrate(JSON.stringify(old));assert.deepEqual(loaded.run,old.run);assert.equal(loaded.gold,123);assert.deepEqual(loaded.camp,{h:4});assert.equal(S.journeyNext(loaded).balance,0);S.recordRun(loaded,Object.assign({},sum,{stage:2,balance:0}),{});assert.equal(S.journeyNext(S.migrate(loaded)).balance,0);
  S.endJourney(loaded);S.startJourney(loaded,'k',4);assert.equal(S.journeyNext(loaded).balance,1);
});
console.log(count+' journey-balance cases passed');
