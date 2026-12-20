'use strict';
const assert=require('node:assert/strict'),B=require('../src/engine.js'),S=require('../src/save.js'),bot=require('../tools/bot.js');
const key=n=>B.courseJourneyKey(n,B.BASE_POOL), opening=key(1);
const monsters=s=>s.ents.filter(e=>B.FOES[e.t].kind==='m');
const counts=[17,20,26,40], rows=[0,0,1,2];
for(let n=1;n<=4;n++){
  const s=B.newGame(key(n)),g=B.geoOf(s), grid=new Set();
  assert.equal(s.course,1);assert.equal(s.waves,1);assert.equal(s.spawnLeft,rows[n-1]);assert.equal(monsters(s).length,counts[n-1]);
  assert.ok(s.ents.some(e=>e.t==='bomb'));assert.ok(s.ents.some(e=>e.t==='beetle'&&e.shield>0));assert.ok(s.ents.some(e=>e.t==='golem'&&e.hp>=2));
  for(const e of s.ents)for(let y=e.row;y<e.row+e.h;y++)for(let x=e.col;x<e.col+e.w;x++){
    assert(x>=0&&x<g.COLS&&y>=0&&y<g.ROWS);const cell=y*g.COLS+x;assert(!grid.has(cell),'no overlapping targets');grid.add(cell);
  }
  for(const aim of [40,62,90]){
    const t=B.newGame(key(n));B.shoot(t,aim);
    const saved={...S.defaults(),run:{key:t.key,log:t.log.join(''),journey:true},journey:{key:t.key,n}};
    const restored=S.migrate(JSON.parse(JSON.stringify(saved)));assert.deepEqual(B.clone(B.replay(restored.run.key,restored.run.log)),B.clone(t));
  }
}
assert.equal(B.newGame(opening.replace(/^O1/,'O0')),null);assert.equal(B.newGame(opening.replace(/^O1/,'O5')),null);
assert.equal(key(5),B.tacticalJourneyKey(5,B.BASE_POOL));
// Exact first-contact types and material choices are results of real engine
// shots, not generated outcomes or separate coaching bonuses.
const direct=B.newGame(opening), flank=B.newGame(opening), chain=B.newGame(opening);
assert.equal(B.aimPreview(direct,90,2).first.kind,'brick');assert.equal(B.aimPreview(flank,60,2).first.kind,'wall');
B.shoot(direct,90);B.shoot(flank,60);B.shoot(chain,62);
assert.equal(direct.orbs,1);assert.equal(direct.balls,6);assert.equal(direct.killed.bomb,1);
assert(flank.kills>direct.kills);assert.equal(flank.orbs,0);assert.equal(flank.balls,5);
assert.equal(chain.phase,'pick');assert.equal(chain.kills,17);assert.equal(chain.orbs,0);
const routes={};
for(const mk of [B.tacticalJourneyKey,B.courseJourneyKey])for(const profile of ['novice','casual']){
  const series=[];
  for(let seed=1;seed<=8;seed++){
    let k=mk(1,B.BASE_POOL);const rounds=[];
    for(let n=1;n<=5;n++){
      assert(k);const s=bot.play(k,profile,seed);assert.equal(s.cause,'clear');
      rounds.push(s.shots);k=B.nextChainKey(s);
      if(mk===B.courseJourneyKey){assert.match(k,n<4?new RegExp('^O'+(n+1)+'\\.'):new RegExp('^B'+(n+1)+'\\.'));assert(B.verify(B.shareCode(s)).ok);}
    }
    series.push(rounds);
  }
  routes[`${mk===B.courseJourneyKey?'course':'old'}-${profile}`]=[0,1,2,3,4].map(i=>{const a=series.map(x=>x[i]).sort((a,b)=>a-b);return (a[3]+a[4])/2;});
}
for(const p of ['novice','casual']){
  const old=routes['old-'+p], next=routes['course-'+p];
  assert(next[0]<old[0]/2,'earlier real upgrade decision');
  assert(next[2]<=next[3]&&next[3]<next[4]&&next[4]-next[3]<=5,'reinforcements ease handoff instead of a jump: '+next.join(','));
}
assert.equal(B.newGame(B.tacticalJourneyKey(1,B.BASE_POOL)).ents.length,143,'old first wall is untouched');
console.log('PASS course: verified routes/carry/placement/replay and 4×8 scripted five-stage trajectories',JSON.stringify(routes));
