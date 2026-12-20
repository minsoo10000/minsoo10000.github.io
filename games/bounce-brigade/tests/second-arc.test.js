'use strict';
const A=require('node:assert/strict'),B=require('../src/engine'),bot=require('../tools/bot');
for(let n=1;n<=20;n++){const key=B.extendedJourneyKey(n,B.BASE_POOL),s=B.newGame(key),g=B.geoOf(s),cells=new Set;A.equal(s.extended,1);
 for(const e of s.ents)for(let y=e.row;y<e.row+e.h;y++)for(let x=e.col;x<e.col+e.w;x++){A(x>=0&&x<g.COLS&&y>=0&&y<g.ROWS);let c=y*g.COLS+x;A(!cells.has(c),'overlap'+n+'/'+c);cells.add(c);}
 for(const k of [20,50,90,130,160]){const t=B.newGame(key);B.shoot(t,k);A.deepEqual(B.clone(B.replay(key,t.log.join(''))),B.clone(t));}
 const fake=B.clone(s);fake.over=true;fake.cause='clear';A.match(B.nextChainKey(fake),new RegExp('^'+(n<20?'E'+(n+1):'T21')+'\\.'));
}
const k=B.extendedJourneyKey(20,B.BASE_POOL);
for(const turn of [0,1]){const s=B.newGame(k);s.turn=turn;s.volley={mult:1,hits:0,dmg:0,kills:0,balls:[],firstDone:false};const fs=s.ents.filter(e=>e.bankFuse),boss=s.ents.find(e=>e.t==='boss');
 B.hitBy(s,{type:'n',w:1,hits:0,sideBanks:1},fs[1-turn]);A(!s.volley.bankOpen,'wrong side does not open');
 const hp=boss.hp;B.hitBy(s,{type:'n',w:1,hits:0},boss);const normal=hp-boss.hp;B.hitBy(s,{type:'n',w:1,hits:0,sideBanks:1},fs[turn]);A.equal(s.volley.bankOpen,1);const hp2=boss.hp;B.hitBy(s,{type:'n',w:1,hits:0},boss);A.equal(hp2-boss.hp,normal*3);
}
const runs=[];for(const seed of [1,7,19]){let key=B.extendedJourneyKey(1,B.BASE_POOL),shots=0;for(let n=1;n<=20;n++){let s=bot.play(key,'careful',seed);A.equal(s.cause,'clear','seed'+seed+'/stage'+n);shots+=s.shots;key=B.nextChainKey(s)}runs.push({seed,shots});}
console.log('PASS20 layouts/100 replay/alternating switches/full20',JSON.stringify(runs));


function outcome(n,a,ty){const s=B.newGame(B.extendedJourneyKey(n,B.BASE_POOL,{}, {hearts:3,balls:5,counts:{[ty]:1}}));B.shoot(s,a);return s;}
A(outcome(11,30,'pierce').score>outcome(11,30,'split').score,'column pierce score tradeoff');
A(outcome(12,30,'split').score>outcome(12,30,'pierce').score,'wing split score tradeoff');
// Weighted physical balls stay capped even for enormous carried inventory.
const stress=B.newGame(B.extendedJourneyKey(19,B.BASE_POOL,{balls:10000},{hearts:3,balls:20000,counts:{split:8,pierce:8}}));
B.input(stress,'2i');let ticks=0,peak=0,start=Date.now();while(stress.phase==='fly'&&ticks++<100000){B.stepVolley(stress);peak=Math.max(peak,stress.volley&&stress.volley.balls.length||0);}
A(ticks<100000);A(peak<=B.MAXPHYS*2,'split cap bounded');console.log('stress logical10000 peak physical',peak,'ticks',ticks,'ms',Date.now()-start);

