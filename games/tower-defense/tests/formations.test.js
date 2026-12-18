'use strict';
const assert = require('node:assert/strict'), LG=require('../src/engine.js');
function setup(){const st=LG.dailyGame(20261219,8);st.gold=100000;let tiles=[];for(let y=0;y<LG.ROWS;y++)for(let x=0;x<LG.COLS;x++)if(LG.isBuildable(st.map,x,y))tiles.push([x,y]);for(let i=0;i<4;i++){LG.summon(st);LG.place(st,0,...tiles[i]);}return {st,tiles};}
{
 const {st,tiles}=setup(), original=LG.captureFormation(st), gold=st.gold, towers=st.towers.map(t=>[t.id,t.type,t.g]);
 LG.rearrange(st,st.towers[0].id,...tiles[1]);LG.rearrange(st,st.towers[2].id,...tiles[5]);const alternative=LG.captureFormation(st);
 assert.notDeepEqual(original,alternative);assert.equal(LG.restoreFormation(st,original).ok,true);assert.deepEqual(LG.captureFormation(st),original);
 assert.equal(LG.restoreFormation(st,alternative).ok,true);assert.deepEqual(LG.captureFormation(st),alternative);
 assert.equal(st.gold,gold);assert.deepEqual(st.towers.map(t=>[t.id,t.type,t.g]),towers);
 st.formations=[original,alternative];const loaded=LG.deserialize(LG.serialize(st));assert.deepEqual(loaded.formations,st.formations);assert.equal(LG.restoreFormation(loaded,original).ok,true);
 const parsed=LG.parseShare(LG.shareCode(st)), replay=LG.gameFor(parsed); replay.gold=100000;parsed.moves.forEach(m=>LG.applyMove(replay,m));assert.deepEqual(replay.towers.map(t=>[t.id,t.type,t.g,t.x,t.y]),st.towers.map(t=>[t.id,t.type,t.g,t.x,t.y]));
}
{
 const {st}=setup(), layout=LG.captureFormation(st);for(const invalid of [null,{},[],layout.slice(1),[layout[0],layout[0],layout[2],layout[3]],layout.map((p,i)=>i?[...p]:[p[0],-1,p[2],p[3],p[4]]),layout.map((p,i)=>i?[...p]:[p[0],p[1],p[2],'fake',p[4]])]){const before=LG.serialize(st);assert.equal(LG.restoreFormation(st,invalid).ok,false);assert.equal(LG.serialize(st),before);}
 st.towers[0].g++;const changed=LG.serialize(st);assert.equal(LG.restoreFormation(st,layout).ok,false);assert.equal(LG.serialize(st),changed);
}
{
 const {st}=setup(),layout=LG.captureFormation(st);LG.callWave(st);const before=LG.serialize(st);assert.equal(LG.captureFormation(st),null);assert.equal(LG.restoreFormation(st,layout).err,'busy');assert.equal(LG.serialize(st),before);
}
{
 const {st,tiles}=setup();for(const [x,y] of tiles.slice(4)){st.hand.push({t:'needle',g:1,s:40});LG.place(st,0,x,y);}const layout=LG.captureFormation(st),[a,b]=st.towers;LG.rearrange(st,a.id,b.x,b.y);assert.equal(LG.restoreFormation(st,layout).ok,true);assert.deepEqual(LG.captureFormation(st),layout);
}
console.log('tactical formations: atomic validation, full board, persistence, unchanged economy, deterministic replay PASS');
