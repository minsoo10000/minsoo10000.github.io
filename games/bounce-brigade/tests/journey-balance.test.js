'use strict';
const assert=require('node:assert/strict'), B=require('../src/engine.js'), S=require('../src/save.js');
const board=s=>s.ents.map(e=>[e.id,e.t,e.col,e.row,e.hp,e.max,e.shield,e.bombc,e.star,e.sprout]);
const key=(n,lv)=>B.balancedJourneyKey(n,B.BASE_POOL,lv||{});
for(const n of [1,2,3,4,5,9]) {
  const a=B.newGame(key(n)),old=B.newGame(B.journeyKey(n,B.BASE_POOL));
  assert.equal(a.balanced,1);assert.deepEqual(board(a),board(old),'unchanged opening board at '+n);
  assert.equal(a.waves,old.waves); assert.equal(a.rs,old.rs);assert.equal(a.rp,old.rp);
}
for(const n of [6,7,8])for(const lv of [{},{power:2,balls:3,hearts:1}]){
  const a=B.newGame(key(n,lv)),old=B.newGame(B.journeyKey(n,B.BASE_POOL,lv));
  assert.equal(a.waves,old.waves);assert.equal(a.rs,old.rs);assert.equal(a.ents.length,old.ents.length);
  const ratio=.55+(n-6)*.15;
  for(let i=0;i<a.ents.length;i++){
    const x=a.ents[i],y=old.ents[i];assert.equal(x.t,y.t);assert.equal(x.col,y.col);assert.equal(x.row,y.row);
    assert.ok(x.hp<=y.hp);if(x.hp>0)assert.ok(x.hp>=Math.max(1,Math.floor(y.hp*ratio)-1));
  }
  const hp=s=>s.ents.reduce((z,e)=>z+e.hp+e.shield,0);
  assert.ok(hp(a)<hp(old));assert.ok(hp(a)>=hp(old)*ratio*.75,'not a free clear');
}
// Both legacy versions stay recognized; neither active saved journey is converted to A.
for(const legacy of [B.journeyKeyT(1,B.BASE_POOL),B.journeyKey(1,B.BASE_POOL),B.journeyKey(6,B.BASE_POOL)]){
  const st=B.newGame(legacy);B.shoot(st,45);
  const d=S.defaults();d.run={key:legacy,log:st.log.join(''),journey:true};d.journey={key:legacy,n:st.stageNo};
  const migrated=S.migrate(JSON.parse(JSON.stringify(d)));
  assert.equal(migrated.run.key,legacy);assert.equal(migrated.journey.key,legacy);
  assert.deepEqual(B.clone(B.replay(legacy,migrated.run.log)),B.clone(st));
}
// New keys/save/replay share the same route throughout the meadow; old keys hand on old T keys.
for(const n of [1,6,10]){
  const st=B.newGame(key(n));B.shoot(st,45);
  const d=S.defaults();d.run={key:st.key,log:st.log.join(''),journey:true};d.journey={key:st.key,n};
  const migrated=S.migrate(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(B.clone(B.replay(migrated.run.key,migrated.run.log)),B.clone(st));
  const state=B.clone(st);state.over=true;state.cause='clear';
  const next=B.nextChainKey(state);assert.ok(next.startsWith(n===10?'T11.':'A'+(n+1)+'.'));
  assert.ok(B.newGame(next));
}
assert.equal(B.newGame('A11'+key(1).slice(2)),null);
assert.equal(B.newGame('A0'+key(1).slice(2)),null);
assert.equal(B.newGame('I2'+key(1).slice(2)),null);
for(const n of [11,12,20,80]) assert.equal(B.balancedJourneyKey(n,B.BASE_POOL),B.journeyKey(n,B.BASE_POOL));
// First boss remains a real boss (65% HP), not changed attack or collision geometry.
const a=B.newGame(key(10)),old=B.newGame(B.journeyKey(10,B.BASE_POOL));
for(let i=0;i<3;i++){if(!a.boss)B.shoot(a,90);if(!old.boss)B.shoot(old,90);}
const ab=a.ents.find(e=>e.id===a.boss),ob=old.ents.find(e=>e.id===old.boss);assert.ok(ab&&ob);
assert.equal(ab.max,Math.max(1,Math.round(ob.max*.65)));assert.equal(ab.t,ob.t);assert.equal(ab.w,ob.w);assert.equal(ab.h,ob.h);
// Rewards and shop costs are not rebalanced or retroactively removed.
const d=S.defaults(),sum={coins:10,stagesCleared:2,cause:'clear',stageNo:6};
assert.equal(S.journeyCandy(d,sum),32);assert.equal(S.jCost(d,'power'),30);assert.equal(S.surpriseCandy(d,6),9);
console.log('PASS balanced meadow keys: deterministic HP interpolation, first boss, continuation, old/new saves and rewards');
