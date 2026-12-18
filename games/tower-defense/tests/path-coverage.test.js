'use strict';
const assert=require('node:assert/strict'),LG=require('../src/engine.js');
const st=LG.dailyGame(20261219,8); st.gold=1e6;
const tiles=[];for(let y=0;y<LG.ROWS;y++)for(let x=0;x<LG.COLS;x++)if(LG.isBuildable(st.map,x,y))tiles.push([x,y]);
assert.ok(LG.summon(st).ok);assert.ok(LG.place(st,0,...tiles[0]).ok);
const tower=st.towers[0],before=LG.serialize(st);
const scores=tiles.map(([x,y])=>LG.coveredPathSegments(st,tower,x,y));
assert.deepEqual(LG.serialize(st),before,'query cannot mutate serialized state or replay');
assert.ok(scores.every(n=>Number.isInteger(n)&&n>=0));
idxMax();
function idxMax(){const max=Math.max(...scores),ix=scores.indexOf(max);assert.ok(max>Math.min(...scores));assert.ok(max<=LG.mapGeo(st.map).paths.reduce((n,p)=>n+p.segs.length,0));if(ix)assert.ok(LG.rearrange(st,tower.id,...tiles[ix]).ok);assert.equal(LG.coveredPathSegments(st,tower,tower.x,tower.y),max);}
// A move must use the candidate range after losing/gaining a focus adjacency.
const pair=tiles.flatMap(a=>tiles.filter(b=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===1).map(b=>[a,b]))[0];
const far=tiles.find(t=>Math.abs(t[0]-pair[1][0])+Math.abs(t[1]-pair[1][1])>=4);
assert.ok(pair&&far);
const combo=LG.dailyGame(20261219,8);
combo.hand.push({t:'needle',g:1,s:40},{t:'lens',g:1,s:40});
assert.ok(LG.place(combo,0,...pair[0]).ok);assert.ok(LG.place(combo,0,...pair[1]).ok);
const needle=combo.towers[0], linked=LG.effLv(combo,needle).range;
for(const [target,gaining] of [[far,false],[pair[0],true]]){
 const saved=LG.serialize(combo), expected=LG.coveredPathSegments(combo,needle,...target);
 assert.equal(LG.serialize(combo),saved);assert.ok(LG.rearrange(combo,needle.id,...target).ok);
 assert.equal(LG.coveredPathSegments(combo,needle,...target),expected);
 assert.equal(LG.effLv(combo,needle).range===linked,gaining);
}
console.log('Read-only range coverage, candidate focus bonus and actual relocated tile agree');
