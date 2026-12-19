'use strict';
const assert = require('assert'), A = require('../src/engine'), D = require('../src/data'), S = require('../src/save');
let passed = 0;
function test(name, f) { f(); passed++; console.log('ok', name); }
const fresh = () => S.migrate(null);
function original(x,n,luck,min=0) { const L=1+.12*(luck|0)+.25*Math.floor((luck|0)/5),p4=(.002+n*.0001)*L,p3=(.012+n*.0004)*L,p2=(.06+n*.0012)*L;return Math.max(x<p4?4:x<p4+p3?3:x<p4+p3+p2?2:x<p4+p3+p2+.3?1:0,min); }
test('all original 100 battle outcomes retain exact seeded fixture, including loot and gold', () => {
 const expected=require('./early-route.fixture.json');
 for(let n=1;n<=100;n++){const d=fresh();d.created=1;d.lastSeen=1;Object.keys(d.heroes).forEach(id=>d.heroes[id].lv=200);const b=A.runBattle(A.createBattle(d,n,{at:Date.UTC(2026,11,19)}));assert.deepStrictEqual([b.done,b.time,b.gold,b.kills,b.loot,b.seed],expected[n-1],String(n));}
});
test('every stage is real; ordered contiguous bands; every tenth boss; exact finale then rotated endless',()=>{
 assert.equal(A.STAGES,1000); assert.equal(D.ORDER.length,10);
 for(let n=1;n<=1000;n++){const p=A.place(n);assert.equal(p.endless,false);assert.equal(p.boss,n%10===0);assert(D.MOBS[p.bossMob]);if(n>100){assert(p.route.start<=n&&p.route.end>=n);assert.equal(A.stageCode(n),String(n));p.region.foes.forEach(m=>assert(D.MOBS[m]));}}
 assert.equal(A.place(1000).bossMob,'flamekeeper');assert.equal(A.place(1001).endless,true);assert.equal(A.place(1001).f,1);assert.equal(A.place(1010).boss,true);
});
test('one RNG call; exact old outcomes before first unlock, both with minimum guarantees',()=>{
 for(const n of [1,30,100,200])for(const luck of [0,1,5,20,100])for(const min of [0,1,2]){const rnd=A.rng(75);for(let i=0;i<5000;i++){const x=rnd();let calls=0;assert.equal(A.rollRarity(()=>{calls++;return x;},n,luck,min),original(x,n,luck,min));assert.equal(calls,1);}}
});
test('new ranks only subdivide exactly the original top bucket for every draw, including saturation',()=>{
 for(const n of [201,500,501,800,801,1000,10000])for(const luck of [0,5,20,100]){const rnd=A.rng(99);let counts=Array(8).fill(0);for(let i=0;i<20000;i++){const x=rnd(),old=original(x,n,luck),r=A.rollRarity(()=>x,n,luck,0);assert.equal(r>=4,old===4);if(old<4)assert.equal(r,old);assert(r<=(n>=801?7:n>=501?6:5));counts[r]++;}const rates=A.rarityChances(n,luck,0);assert(Math.abs(rates.reduce((a,b)=>a+b,0)-1)<1e-12);rates.forEach((v,i)=>assert(Math.abs(counts[i]/20000-v)<.017));}
});
test('exact half-open rank boundaries and top bucket endpoints; no locked rank via minimum',()=>{
 for(const n of [200,201,500,501,800,801,1000,10000])for(const luck of [0,5,100]){const L=1+.12*luck+.25*Math.floor(luck/5),p4=(.002+n*.0001)*L,top=Math.min(1,p4),w=A.rarityWeights(n);let a=0;w.forEach((v,i)=>{if(v){const start=top*a;assert.equal(A.rollRarity(()=>start,n,luck,0),4+i);a+=v;assert.equal(A.rollRarity(()=>Math.max(start,top*a-1e-12),n,luck,0),4+i);}});if(p4<1)assert.equal(A.rollRarity(()=>p4,n,luck,0),3);for(const min of [5,6,7]){const x=Math.min(.999999999,p4);assert.equal(A.rollRarity(()=>x,n,luck,min),A.rollRarity(()=>x,n,luck,4));assert.deepStrictEqual(A.rarityChances(n,luck,min),A.rarityChances(n,luck,4));if(p4<1)assert.equal(A.rollRarity(()=>p4,n,luck,min),4);}}
});
test('actual generated tier stats improve at same stage without grade-driven explosion',()=>{
 let previous=0, offset=0;const p4=(.002+900*.0001);
 for(const [i,w] of A.rarityWeights(900).entries()){const x=p4*(offset+w/2),r=i+4,it=A.rollItem(()=>x,900,0,0,1);assert.equal(it.r,r);assert(S.validItem({...it,id:r}));if(previous)assert(it.v>previous&&it.v/previous<1.3);previous=it.v;offset+=w;const sv=A.salvageValue(it);assert(Number.isFinite(sv.gold)&&sv.embers>0);}
 assert.equal(D.RARITY[7].m/D.RARITY[4].m,2);
});
test('old and new saves preserve grades and progression beyond 1000; invalid rarity rejected',()=>{
 for(const n of [99,100,101,999,1000,1001,1700]){const d=fresh();d.best=n;d.runBest=n;d.cur=n+1;d.inv=D.RARITY.map((r,i)=>({id:i+1,s:'w',r:i,l:900,v:123+i}));d.heroes.bori.g.w={...d.inv[7]};const got=S.migrate(JSON.stringify(d));assert.equal(got.best,n);assert.equal(got.cur,n+1);assert.deepStrictEqual(got.inv,d.inv);assert.deepStrictEqual(got.heroes.bori.g.w,d.heroes.bori.g.w);assert.deepStrictEqual(JSON.parse(S.readBackup(S.makeBackup(() => JSON.stringify(d)))).inv,d.inv);}
 assert(!S.validItem({id:1,s:'w',r:8,l:900,v:1}));assert(!S.validItem({id:1,s:'w',r:5.5,l:900,v:1}));
});
test('999 to 1000 to 1001 executes real victory/rewards; finale record once and no progress cap',()=>{
 const d=fresh();d.best=998;d.runBest=998;d.cur=999;d.auto=true;Object.values(d.heroes).forEach(h=>h.lv=10000);const G=A.session(d);G.quiet=true;
 for(let i=0;i<1500&&d.best<1001;i++)A.step(G,.1);
 assert(d.best>=1001);assert(d.ach.f1000);assert(G.b.place.endless);const old=d.ach.f1000,e=d.embers;assert(!A.checkAch(d).some(a=>a.id==='f1000'));assert.equal(d.embers,e);assert.equal(d.ach.f1000,old);
});
test('all route milestones can win or lose using real finite combat; daily rules do not inherit expedition modifiers',()=>{
 for(const n of [101,200,201,300,400,500,501,600,700,800,801,900,999,1000,1001]){for(const lv of [1,10000]){const d=fresh();Object.values(d.heroes).forEach(h=>h.lv=lv);const b=A.runBattle(A.createBattle(d,n,{at:Date.UTC(2026,11,19)}));assert.equal(b.done,lv===1?'wipe':'clear',n+':'+lv);for(const f of b.F){assert(Number.isFinite(f.max));assert(Number.isFinite(f.atk));}}}
 const d=fresh(),plan=A.dailyPlan(20261219,d),opts={at:Date.UTC(2026,11,19),daily:{key:plan.key,i:0,ri:plan.ri,rule:plan.rule}},b=A.createBattle(d,900,opts);assert(!b.place.route);assert.equal(b.mode,'daily');
});
test('full inventory salvage and sell-spare preserve high tiers according to the published policy',()=>{
 const d=fresh();d.inv=Array.from({length:A.invCap(d)},(_,i)=>({id:i+1,s:'w',r:4,l:900,v:i+1}));const it={id:99,s:'w',r:7,l:900,v:999};const expected=A.salvageValue(it),got=A.gain(d,it);assert.deepStrictEqual(got,expected);assert(!d.inv.includes(it));const length=d.inv.length;A.sellSpare(d);assert.equal(d.inv.length,length);
});
console.log(passed+' endgame test groups passed');
