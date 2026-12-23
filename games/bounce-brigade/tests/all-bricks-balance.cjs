// Deterministic authored-board progression audit; this measures reachability, not human enjoyment.
'use strict';
const A=require('node:assert/strict'),B=require('../src/engine.js'),S=require('../src/save.js'),bot=require('../tools/bot.js');
function rnd(seed){return()=>((seed=(Math.imul(seed,1103515245)+12345)>>>0)/4294967296);}
function overlap(s){for(let i=0;i<s.ents.length;i++)for(let j=i+1;j<s.ents.length;j++){const a=s.ents[i],b=s.ents[j];if(a.dead||b.dead)continue;A.ok(!(a.col<b.col+b.w&&a.col+a.w>b.col&&a.row<b.row+b.h&&a.row+a.h>b.row),'overlap '+s.key+' turn '+s.turn+' '+a.id+':'+b.id);}}
function play(key,profile,seed){const s=B.newGame(key),r=rnd(seed);let turns=0;while(!s.over&&turns++<160){overlap(s);if(s.phase==='pick'){A.equal(B.bricksLeft(s),0,'no cards before all bricks cleared');B.input(s,bot.pickUp(s,r));}else B.shoot(s,bot.chooseAim(s,profile,r));if(s.over&&s.cause==='clear')A.equal(B.bricksLeft(s),0,'no stage reward while target survives');}if(!s.over)console.log('UNFINISHED',key,JSON.stringify({shots:s.shots,hearts:s.hearts,power:s.power,dmg:s.dmgMul,ents:s.ents.filter(e=>!e.dead).map(e=>({t:e.t,id:e.id,row:e.row,col:e.col,hp:e.hp,shield:e.shield,hit:e.floorHit}))}));A.ok(s.over,'bounded full run '+key);A.ok(B.verify(B.shareCode(s)).ok,'share verifies '+key);A.deepEqual(B.summary(B.replay(s.key,s.log.join(''))),B.summary(s));return s;}
const rows=[];
for(const profile of ['novice','casual','careful'])for(const seed of [1,7,19]){
 let key=B.allBricksKey(B.partyJourneyKey(1,B.BASE_POOL,{})),reached=0,shots=0,d=S.migrate(null);
 while(key&&reached<12){const s=play(key,profile,seed+safenum(reached));shots+=s.shots;reached=s.stageNo;S.recordRun(d,B.summary(s),{journey:true});if(s.cause!=='clear')break;key=d.journey.key;A.ok(key.startsWith('76'));}
 rows.push({profile,seed,reached,shots});A.ok(reached>=3,'fresh beginner can reach the third stage');console.log('fresh',JSON.stringify(rows[rows.length-1]));
}
function safenum(n){return n*137;}
// Broad original authored layouts including bosses and high-stage HP with level-appropriate carry.
for(const n of [10,20,30,40,60,80,81,120]){const lv={power:Math.ceil(n),balls:Math.ceil(n/12),hearts:3},h=6,c={hearts:h,balls:12+lv.balls,counts:{fire:4,split:4},rel:{},lvs:{firework:4}};const s=play(B.allBricksKey(B.partyJourneyKey(n,B.UP_IDS,lv,c)),'careful',n);rows.push({stage:n,result:s.cause,shots:s.shots,targets:B.bricksLeft(s)});}
// An underpowered late-stage run must fail, never hang or auto-clear.
{const s=play(B.allBricksKey(B.partyJourneyKey(60,B.BASE_POOL,{})),'careful',60);A.equal(s.cause,'out');A.ok(B.bricksLeft(s)>0);rows.push({underpowered:60,cause:s.cause,shots:s.shots});}
// Eight-board daily/weekly tours across all weekly rules; failures remain valid failures.
const rules=new Set();for(const day of [20261223,20261230,20270106,20270113,20270120,20270127,20270203,20270210]){for(const key of [B.dailyKey(day),B.weeklyKey(day)]){const s=play(B.allBricksKey(key),'casual',day);if(s.rule)rules.add(s.rule);rows.push({key:s.key,rule:s.rule,stage:s.stage,cause:s.cause,shots:s.shots});}}
A.equal(rules.size,Object.keys(B.WEEK_RULES).length,'all weekly variants covered');console.log(JSON.stringify({rows,rules:[...rules]},null,2));console.log('PASS deterministic all-bricks progression, geometry, rewards, replay/share');
