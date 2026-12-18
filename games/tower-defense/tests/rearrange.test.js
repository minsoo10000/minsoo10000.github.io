'use strict';
const assert = require('node:assert/strict');
const LG = require('../src/engine.js');
const free = st => { const out=[]; for(let y=0;y<LG.ROWS;y++) for(let x=0;x<LG.COLS;x++) if(LG.isBuildable(st.map,x,y)&&!LG.towerAt(st,x,y)) out.push([x,y]); return out; };
function setup(){ const st=LG.dailyGame(20261219,8); st.gold=1e9; const tiles=free(st); LG.summon(st); LG.place(st,0,...tiles[0]); LG.summon(st); LG.place(st,0,...tiles[1]); return {st,tiles}; }
{
 const {st,tiles}=setup(), [a,b]=st.towers, n=st.towers.length, gold=st.gold, stars=[a.g,b.g], log=st.log.length;
 assert.ok(LG.rearrange(st,a.id,b.x,b.y).ok);
 assert.equal(st.towers.length,n); assert.equal(st.gold,gold); assert.deepEqual([a.g,b.g],stars);
 assert.deepEqual([a.x,a.y],tiles[1]); assert.deepEqual([b.x,b.y],tiles[0]); assert.equal(st.log.length,log+1);
 assert.equal(st.log.at(-1)[1],'z');
 const restored=LG.deserialize(LG.serialize(st)); assert.deepEqual(restored.towers,st.towers);
 assert.ok(LG.rearrange(st,a.id,...tiles[2]).ok); assert.deepEqual([a.cx,a.cy],[tiles[2][0]+.5,tiles[2][1]+.5]);
 const before=LG.serialize(st); for(const [x,y] of [[-1,0],[99,99],[NaN,1],[1.2,2]]) assert.equal(LG.rearrange(st,a.id,x,y).ok,false); assert.equal(LG.serialize(st),before);
 assert.equal(LG.rearrange(st,99999,...tiles[3]).ok,false); st.result='lost'; assert.equal(LG.rearrange(st,a.id,...tiles[0]).ok,false);
}
{
 const {st,tiles}=setup(); for(const [x,y] of tiles.slice(2)){ st.hand.push({t:'needle',g:1,s:40}); LG.place(st,0,x,y); }
 const n=st.towers.length,[a,b]=st.towers; assert.ok(LG.rearrange(st,a.id,b.x,b.y).ok); assert.equal(st.towers.length,n); assert.equal(free(st).length,0);
}
{
 const {st}=setup(),[a,b]=st.towers; LG.rearrange(st,a.id,b.x,b.y); const code=LG.shareCode(st), parsed=LG.parseShare(code); assert.ok(parsed&&parsed.moves.some(m=>m[1]==='z')); const replay=LG.gameFor(parsed); replay.gold=1e9; parsed.moves.forEach(m=>LG.applyMove(replay,m)); assert.deepEqual(replay.towers.map(t=>[t.id,t.type,t.g,t.x,t.y]),st.towers.map(t=>[t.id,t.type,t.g,t.x,t.y]));
}
console.log('rearrangement invariants, full-map swap, saves and replay PASS');
