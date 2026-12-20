'use strict';
const assert=require('node:assert/strict'),LG=require('../src/engine');
let count=0;const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
for(const id of [0,'s1-2','s1-3']){
 const legacy=JSON.stringify(LG.getMap(id)),m=LG.getMap(id,11),st=LG.createGame(id,{rules:11,seed:512});
 assert.ok(m.tactic);assert.notEqual(m,LG.getMap(id));assert.equal(JSON.stringify(LG.getMap(id,10)),legacy);assert.equal(JSON.stringify(LG.getMap(id)),legacy);
 for(const [x,y,c] of m.tactic.tiles){assert.equal(LG.mapGeo(id,11).grid[y][x],c);assert.equal(LG.isBuildable(id,x,y,11),true);assert.ok(LG.terrainAt(st,x,y));}
 for(const [x,y] of m.tactic.water||[]) assert.equal(LG.isBuildable(id,x,y,11),false);
 for(const p of LG.mapGeo(id,11).paths){assert.ok(p.total>=20);assert.deepEqual(p.pts.at(-1),LG.mapGeo(id,11).goal);}
 assert.deepEqual(LG.mapGeo(id,11).paths,LG.mapGeo(id,11).paths); count++;
}
assert.equal(LG.mapGeo('s1-2',11).paths.length,1);assert.equal(LG.mapGeo('s1-3',11).paths.length,2);assert.notDeepEqual(LG.mapGeo('s1-2',11),LG.mapGeo('s1-2',10));count++;
// Terrain is a tradeoff, never a hidden permanent upgrade. Moving invalidates cache.
{
 const st=LG.createGame(0,{rules:11,seed:5});st.gold=10000;st.hand.push({t:'spark',g:1,s:40});const tw=LG.place(st,0,4,5).tower;
 const base=LG.gradeLv(st,tw),hill=LG.effLv(st,tw);near(hill.range,base.range*1.2);near(hill.dmg,base.dmg*.9);
 assert.ok(LG.rearrange(st,tw.id,6,6).ok);const sun=LG.effLv(st,tw);near(sun.range,base.range*.85);near(sun.dmg,base.dmg*1.2);
 assert.ok(LG.rearrange(st,tw.id,4,6).ok);near(LG.effLv(st,tw).range,base.range);near(LG.effLv(st,tw).dmg,base.dmg);
 const snap=LG.serialize(st),loaded=LG.deserialize(snap);assert.equal(LG.serialize(loaded),snap);assert.equal(loaded.rules,11);assert.equal(LG.terrainAt({...st,rules:10},4,5),null);count++;
}
for(const rules of [8,9,10,11]){
 const daily=LG.dailyGame(20261220,rules),weekly=LG.weeklyGame(202652,rules);
 for(const s of [daily,weekly]){assert.equal(LG.gardenRules(s),0);assert.equal(LG.terrainAt(s,4,5),null);assert.equal(LG.getMap(s.map,LG.gardenRules(s)),LG.getMap(s.map));}
 count++;
}
for(const id of [0,'s1-2','s1-3']){
 const a=LG.createGame(id,{rules:11,seed:10}),b=LG.deserialize(LG.serialize(a));a.gold=b.gold=5000;
 for(let i=0;i<6;i++){LG.summon(a);LG.summon(b);const p=LG.autoTile(a,a.hand[0].t,a.hand[0].g);assert.ok(p);assert.deepEqual(LG.place(a,0,p.x,p.y).ok,LG.place(b,0,p.x,p.y).ok);}
 LG.callWave(a);LG.callWave(b);for(let i=0;i<1800;i++){LG.step(a,LG.DT);LG.step(b,LG.DT);a.events.length=b.events.length=0;}
 assert.equal(LG.fingerprint(a),LG.fingerprint(b));assert.ok(a.stats.kills>0);count++;
}
console.log('PASS authored terrain',count,'geometry, tradeoff, cache, save, legacy/challenge isolation and deterministic combat checks');
