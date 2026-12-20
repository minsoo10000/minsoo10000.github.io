const A=require('node:assert/strict'),LG=require('../src/engine');
let n=0;
function sample(st,t,x,y){const p=LG.placementFootprint(st,t,x,y),g=LG.mapGeo(st.map,LG.gardenRules(st)),r=p.range;const q={...t,cx:x+.5,cy:y+.5};function inside(a,b){return(a-q.cx)**2+(b-q.cy)**2<=r*r}const steps=1600;return {g:g.paths.map(path=>{let c=0;for(const s of path.segs)for(let j=0;j<steps;j++){if(inside(s.ax+s.dx*s.len*(j+.5)/steps,s.ay+s.dy*s.len*(j+.5)/steps))c+=s.len/steps;}return c/path.total}),a:g.flyStarts.map(s=>{let c=0;for(let j=0;j<steps;j++){const u=(j+.5)/steps;if(inside(s.x+(g.goal.x-s.x)*u,s.y+(g.goal.y-s.y)*u))c++;}return c/steps})};}
for(const rules of [8,9,10,11])for(const map of [0,'s1-2','s1-3','s1-5']){
 const st=LG.createGame(map,{rules,seed:71});st.hand.push({t:'needle',g:1,s:40});const spot=LG.autoTile(st,'needle',1);LG.place(st,0,spot.x,spot.y);const t=st.towers[0],before=LG.serialize(st),events=JSON.stringify(st.events),tiles=[];for(let y=0;y<LG.ROWS;y++)for(let x=0;x<LG.COLS;x++)if(LG.isBuildable(st.map,x,y,LG.gardenRules(st)))tiles.push([x,y]);for(const [x,y]of tiles.filter((_,i)=>i%9===0)){const p=LG.placementFootprint(st,t,x,y),samples=sample(st,t,x,y);for(const [k,s]of [['ground',samples.g],['air',samples.a]])p[k].forEach((v,i)=>{A.ok(v.covered>=0&&v.covered<=v.total+1e-8);A.ok(Math.abs(v.percent-100*s[i])<1.1);});n++;}
 A.equal(LG.serialize(st),before);A.equal(JSON.stringify(st.events),events);A.equal(LG.placementFootprint(st,t,NaN,0),null);A.equal(LG.placementFootprint(st,t,-1,0),null);
}
// Recomputed terrain and adjacency on candidate swaps must agree with real relocation.
{
 const st=LG.createGame(0,{rules:11,seed:71});st.hand.push({t:'needle',g:1,s:40},{t:'lens',g:1,s:40});LG.place(st,0,4,5);LG.place(st,0,6,6);const t=st.towers[0],before=LG.serialize(st),p=LG.placementFootprint(st,t,6,6);A.equal(LG.serialize(st),before);LG.rearrange(st,t.id,6,6);A.deepEqual(LG.placementFootprint(st,t,6,6),p);n++;
}
for(const daily of [LG.dailyGame(20261219,9),LG.weeklyGame(202651,9)]){daily.hand.push({t:'mortar',g:1,s:40});const spot=LG.autoTile(daily,'mortar',1);LG.place(daily,0,spot.x,spot.y);const before=LG.serialize(daily),p=LG.placementFootprint(daily,daily.towers[0],spot.x,spot.y);A.equal(p.airPower,.6);A.equal(LG.serialize(daily),before);n++;}
console.log('PASS precise read-only placement footprint',n,'numeric sampling, terrain/swap, legacy and challenge parity');

