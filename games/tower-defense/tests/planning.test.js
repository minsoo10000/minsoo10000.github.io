'use strict';
const A=require('assert/strict'),LG=require('../src/engine.js'),P=require('../src/planning.js');
function game(seed){const s=LG.createGame(0,{rules:12,seed,meta:{pow:2},season:{id:'winter',key:'winter',stat:'speed',mult:1.2}});s.adv=1;s.gold=100000;return s;}
function place(s,type,g=1){const at=LG.autoTile(s,type,g);A.ok(at);s.hand.push({t:type,g,s:20});const r=LG.place(s,s.hand.length-1,at.x,at.y);A.ok(r.ok);return r.tower;}
function sample(s,t){const x=LG.effLv(s,t);return {hit:x.dmg==null?null:x.dmg,beamMin:x.dpsMin==null?null:x.dpsMin,beamMax:x.dpsMax==null?null:x.dpsMax,rate:x.rate||null,crit:x.crit||0,range:x.range};}
let checked=0,normal=0,great=0;
for(const type of LG.TOWER_ORDER)for(const level of [0,4,9,14,29])for(let seed=1;seed<=32;seed++){
  const s=game(seed),t=place(s,type,3);s.kup[type]=level;s.pv++;
  const warm=sample(s,t),before=JSON.stringify(s),serialized=LG.serialize(s),p=P.kindUpgrade(s,type);
  A.equal(JSON.stringify(s),before,'preview cannot write live state');A.equal(LG.serialize(s),serialized);A.deepEqual(sample(s,t),warm,'does not poison the real tower stat cache');
  A.deepEqual(p.before,warm);A.equal(p.cost,LG.kupCost(s,type));A.equal(p.greatChance,LG.KIND_GREAT_CHANCE);A.equal(p.normalChance+p.greatChance,1);
  const coins=s.gold,op=LG.kindUpgrade(s,type);A.ok(op.ok);A.equal(s.gold,coins-p.cost);A.equal(op.lvl,level+(op.great?2:1));A.deepEqual(sample(s,t),op.great?p.great:p.normal,'preview agrees with actual purchase at milestone/terrain/season/meta boundaries');
  if(op.great)great++;else normal++;checked++;
}
A.ok(normal>0&&great>0);
// No owned lantern must say it is a hypothetical star-one base, not a live field promise.
{const s=game(5),before=JSON.stringify(s),p=P.kindUpgrade(s,'spark');A.equal(p.field,0);A.deepEqual(p.sample,{id:null,g:1,x:null,y:null});A.equal(JSON.stringify(s),before);}
A.equal(P.kindUpgrade(null,'spark'),null);A.equal(P.kindUpgrade(LG.createGame(0,{rules:1}),'spark'),null);A.equal(P.kindUpgrade(game(1),'not-a-lantern'),null);
for(const hand of [false,true]){
  const s=game(7),target=place(s,'spark'),partner=hand?null:place(s,'spark');if(hand)s.hand.push({t:'spark',g:1,s:20});
  const plan=hand?{hand:0,item:s.hand[0]}:{tower:partner,item:{t:partner.type,g:partner.g}};
  const before=JSON.stringify(s),p=P.merge(s,target,plan);A.equal(JSON.stringify(s),before);A.equal(p.from,hand?1:2);A.equal(p.to,1);A.equal(p.g,2);A.equal(p.fieldMaterial,!hand);
  const op=hand?LG.place(s,0,target.x,target.y):LG.move(s,partner.id,target.x,target.y);A.ok(op.ok);A.deepEqual(p.after,LG.placementFootprint(s,op.tower,target.x,target.y));A.deepEqual(p.stats,sample(s,op.tower));
}
console.log('PASS read-only planning',checked,'purchase predictions; both random outcomes, skill milestones, terrain, season/meta and stat-cache parity; field/hand merge projections match actual actions');
