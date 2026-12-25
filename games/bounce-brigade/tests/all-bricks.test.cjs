// New all-bricks keys must never award a clear while a destructible target survives.
'use strict';
const A=require('node:assert/strict'),B=require('../src/engine.js'),S=require('../src/save.js');
const key=n=>B.allBricksKey(B.partyJourneyKey(n,B.BASE_POOL,{}));
const ent=(id,t,col,row,hp=100,w=1,h=1)=>({id,t,col,row,w,h,hp,max:hp,shield:0,frozen:0,skip:0});
function scene(n,ents){const s=B.newGame(key(n));s.ents=ents;s.spawnLeft=0;s.bossDue=0;s.hearts=s.maxHearts=10;s.res={};s.sweep=0;B.rebuild(s);return s;}
// Settle an intentionally empty volley to isolate the end-turn rule from physics.
function miss(s){A.ok(B.input(s,'2i'));s.volley.list=[];s.volley.balls=[];s.volley.booms=[];B.stepVolley(s);}
function hit(s,e){A.ok(B.input(s,'2i'));s.power=1e6;B.hitBy(s,{type:'plain',w:1,hits:0},e);s.volley.list=[];s.volley.balls=[];s.volley.booms=[];B.stepVolley(s);}
function noClear(s){A.equal(s.phase,'aim');A.equal(s.stagesCleared,0);A.equal(s.over,false);A.equal(s.events.some(e=>e.k==='clear'),false);}
A.equal(B.newGame('77'+B.partyJourneyKey(1,B.BASE_POOL,{})),null);
A.equal(B.allBricksKey(key(1)),key(1));A.equal(B.parseKey(key(1)).allBricks,1);
// A lone normal brick and a lone crate must not crumble/open, even after many misses.
for(const t of ['slime','crate']){const e=ent(100,t,7,3),s=scene(1,[e]);for(let i=0;i<8;i++){miss(s);noClear(s);A.equal(B.bricksLeft(s),1);A.equal(s.ents[0].hp,100);A.equal(s.coins,0);}hit(s,s.ents[0]);A.equal(B.bricksLeft(s),0);A.equal(s.stagesCleared,1);A.notEqual(s.phase,'aim');if(t==='crate'){A.equal(s.crates,1);A.ok(s.coins>0);}}
// Killing the boss does not remove its helper or award the stage/relic until both are hit.
{const b=ent(100,'boss',4,3,1,3,2),m=ent(101,'slime',12,6,1),s=scene(10,[b,m]);hit(s,b);noClear(s);A.equal(s.bossKills,1);A.equal(B.bricksLeft(s),1);A.equal(m.dead,undefined);A.equal(s.events.some(e=>e.k==='flee'),false);const helpers=s.helpers;for(let i=0;i<4;i++)miss(s);A.equal(s.helpers,helpers,'no helper spawns after boss death');hit(s,m);A.equal(s.stagesCleared,1);A.equal(s.offerKind,'relic');}
// Non-destructible bumpers and pickups are not targets. They cannot block a valid clear.
{const q=ent(103,'beetle',1,3);q.bankFuse=1;const s=scene(1,[q,ent(104,'ball',5,4)]);A.equal(B.bricksLeft(s),0);miss(s);A.equal(s.stagesCleared,1);}
// Floor targets stay reachable, do not overlap the column behind them, and keep
// normal floor pressure so an underpowered run eventually ends as a failure.
{const a=ent(100,'slime',5,19),b=ent(101,'crate',5,18),c=ent(102,'slime',5,17),s=scene(1,[c,b,a]);miss(s);noClear(s);A.equal(s.hearts,9);A.deepEqual([a.row,b.row,c.row],[19,18,17]);for(let i=0;i<4;i++)miss(s);A.equal(s.hearts,5);A.equal(B.bricksLeft(s),3);hit(s,a);A.equal(b.row,19);A.equal(c.row,18);A.equal(s.hearts,5);}
// A floor hit can still cause failure; it must never be misreported as success.
{const s=scene(1,[ent(100,'slime',5,19)]);s.hearts=1;miss(s);A.equal(s.over,true);A.equal(s.cause,'out');A.equal(s.stagesCleared,0);A.equal(B.bricksLeft(s),1);}
// No ammo budget: cleanup can take additional real shots without auto-success.
{const s=scene(1,[ent(100,'crate',0,1,1e9)]);for(let i=0;i<35;i++){B.shoot(s,90);noClear(s);}A.equal(s.shots,35);A.equal(B.bricksLeft(s),1);}
// New/old daily records are independent; migration preserves all old score/progress.
{const d=S.migrate({schema:1,daily:{20261223:{s:999,c:'old'}},weekly:{20261221:{s:888,c:'week'}},run:{key:B.dailyKey(20261223),log:'2i'},custom:{kept:1}}),before=JSON.stringify(d.daily),run=JSON.stringify(d.run),s=B.newGame(B.allBricksKey(B.dailyKey(20261223)));A.equal(JSON.stringify(S.migrate(d).run),run);B.quit(s);S.recordRun(d,B.summary(s),{day:20261223,code:'new'});A.equal(JSON.stringify(d.daily),before);A.equal(d.custom.kept,1);A.ok(d.dailyAll[20261223]);A.equal(d.weekly[20261221].s,888);}
// New key carries to the next stage without changing stage/carry/replay identity.
{const s=scene(1,[ent(100,'crate',5,5,1)]);s.hearts=s.maxHearts=3;hit(s,s.ents[0]);B.input(s,'X');const next=B.nextChainKey(s);A.ok(next.startsWith('86'));A.equal(B.newGame(next).allBricks,1);A.equal(B.newGame(next).stageNo,2);}
// Actual shot log and share round-trip (not the synthetic edge fixtures above).
{const s=B.newGame(key(1));for(let n=0;n<5&&!s.over;n++){if(s.phase==='pick')B.input(s,'X');else B.shoot(s,40+n*23);}const r=B.replay(s.key,s.log.join(''));A.deepEqual(B.summary(r),B.summary(s));B.quit(s);/* quit has no share code by design */}
console.log('PASS all-bricks invariants: normal, crate, boss, floor, out, pickups, old save, new chain, real replay');
