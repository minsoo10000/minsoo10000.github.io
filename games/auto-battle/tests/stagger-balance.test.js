'use strict';
const A=require('node:assert/strict'),T=require('../src/engine'),B=require('../tools/bot');
const sig=s=>JSON.stringify([s.won,s.t,s.hp,s.score,s.hurt,s.gold,s.picks,s.log,s.kills,s.dmgDone]);
let first=0,rows=[];
for(const stage of [1,8,16])for(let seed=1;seed<=4;seed++)for(const mode of ['auto','sharp','idle']){
 const args=[seed*719,stage,0,'k',{h:100,d:100},0],opts=mode==='auto'?{}:{[mode]:true};
 const old=B.play(T.journeyKey(...args),opts),fresh=B.play(T.staggerKey(...args),opts);A.equal(sig(old),sig(fresh),'early chapters unchanged');first++;
}
for(const mode of ['auto','sharp']){let oldWin=0,freshWin=0,delta=0,total=0,changed=0;
 for(let seed=1;seed<=12;seed++){
  const args=[seed*719,24,0,'k',{h:100,d:100,f:4},0],opts=mode==='auto'?{}:{sharp:true};
  const old=B.play(T.journeyKey(...args),opts),fresh=B.play(T.staggerKey(...args),opts);
  A.ok(old.seen['b:guard']&&fresh.seen['b:guard'],'paired bot actually reaches Guardian');
  if(mode==='auto')A.equal(sig(old),sig(fresh),'auto has no timing bonus');
  oldWin+=+old.won;freshWin+=+fresh.won;delta+=fresh.t-old.t;total+=old.t;changed+=sig(old)!==sig(fresh);
 }
 A.ok(freshWin>=oldWin);rows.push({mode,seeds:12,oldWin,freshWin,meanSecondsDelta:delta/12/30,oldMeanSeconds:total/12/30,changed});
}
console.log(JSON.stringify({unchangedEarlyPairs:first,guardian:rows}));
