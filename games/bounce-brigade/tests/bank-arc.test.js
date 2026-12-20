'use strict';
const A=require('node:assert/strict'),B=require('../src/engine'),S=require('../src/save'),bot=require('../tools/bot');
for(let n=1;n<=10;n++) {
 const k=B.arcJourneyKey(n,B.BASE_POOL),s=B.newGame(k),g=B.geoOf(s),cells=new Set;
 A.equal(s.arc,1);A.equal(s.tall,1);A.equal(s.waves,1);A.equal(s.course||0,n<=4?1:0);
 for(const e of s.ents)for(let y=e.row;y<e.row+e.h;y++)for(let x=e.col;x<e.col+e.w;x++) {
  A(x>=0&&x<g.COLS&&y>=0&&y<g.ROWS);const q=y*g.COLS+x;A(!cells.has(q),'no overlap stage'+n+' cell'+q);cells.add(q);
 }
 for(const a of [20,50,90,130,160]) {
  const t=B.newGame(k);B.shoot(t,a);A.deepEqual(B.clone(B.replay(k,t.log.join(''))),B.clone(t),'replay '+n+'/'+a);
  const d=S.migrate({...S.defaults(),run:{key:k,log:t.log.join(''),journey:true}});A.equal(d.run.key,k);
 }
 const fake=B.clone(s);fake.over=true;fake.cause='clear';A.match(B.nextChainKey(fake),new RegExp('^'+(n<10?'V'+(n+1):'T11')+'\\.'));
}
const first=B.arcJourneyKey(1,B.BASE_POOL);
for(const n of [0,11,1001])A.equal(B.parseKey(first.replace(/^V1/,'V'+n)),null);
// Drive the real fourth board to its first pick without rewriting the state.
let fork=B.newGame(B.arcJourneyKey(4,B.BASE_POOL));for(let i=0;fork.phase==='aim'&&i<40;i++)B.shoot(fork,[62,90,40,140,55][i%5]);
A.equal(fork.phase,'pick');A.deepEqual(fork.offer,['split','pierce','power']);
const choices=fork.offer.map((u,i)=>{const s=B.clone(fork);A(B.input(s,'XYZ'[i]));return {u,bl:s.bl,ups:s.ups,next:B.nextChainKey(s)}});
A.equal(choices[0].bl.split,1);A.equal(choices[1].bl.pierce,1);A.notDeepEqual(choices[0],choices[1]);
for(const c of choices)A(B.parseKey(c.next));
const key=B.arcJourneyKey(10,B.BASE_POOL),straight=B.newGame(key),bank=B.newGame(key);
B.shoot(straight,90);B.shoot(bank,50);A(!straight.events.some(e=>e.k==='bankopen'));A(bank.events.some(e=>e.k==='bankopen'));
const boss=s=>s.ents.find(e=>e.id===s.boss);A(boss(straight).hp<280,'direct is not immune');A(boss(bank).hp<boss(straight).hp,'bank has a real payoff');
A(bank.ents.filter(e=>e.bankFuse).every(e=>e.hp===1&&!e.dead),'switches cannot be farmed or destroyed');
for(const type of ['n','fire','heavy','pierce','split']) {
 const s=B.newGame(key),b=boss(s),f=s.ents.find(e=>e.bankFuse);s.volley={mult:1,hits:0,dmg:0,kills:0,balls:[],firstDone:false};
 B.hitBy(s,{type,w:1,hits:0,sideBanks:0},f);A(!s.volley.bankOpen,'straight cannot toggle gold');
 const hp=b.hp;B.hitBy(s,{type,w:1,hits:0},b);const normal=hp-b.hp;
 B.hitBy(s,{type,w:1,hits:0,sideBanks:1},f);A.equal(s.volley.bankOpen,1);const hp2=b.hp;
 B.hitBy(s,{type,w:1,hits:0},b);A.equal(hp2-b.hp,normal*3,type+' exact threefold damage');
}
const outcomes=[];
for(const profile of ['novice','casual','careful'])for(const seed of [1,7,19]) {
 let k=first,shots=0;
 for(let n=1;n<=10;n++) {const s=bot.play(k,profile,seed);A.equal(s.cause,'clear',profile+'/'+n);A(B.verify(B.shareCode(s)).ok);shots+=s.shots;k=B.nextChainKey(s);}
 outcomes.push({profile,seed,shots});A.match(k,/^T11\./);
}
console.log('PASS bank arc: 10 authored geometry,50 replay/restore, real fork, bank/nonbank boss damage, 9 scripted full first-boss journeys',JSON.stringify(outcomes));
