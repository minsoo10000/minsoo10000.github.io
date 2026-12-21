const test=require('node:test'),A=require('node:assert/strict'),B=require('../src/engine');
test('three reward-free trial boards have independent deterministic keys and distinct geometries',()=>{
 const boards=[2,3,4].map(n=>B.newGame(B.trialKey(n)));A.equal(B.trialKey(1),'');A.equal(B.newGame(B.trialKey(5)),null);
 for(let i=0;i<boards.length;i++){const b=boards[i],old=B.newGame(B.extendedJourneyKey(i+2,B.BASE_POOL));A.ok(b.trial);A.equal(b.stageNo,i+2);A.notDeepEqual(b.ents,old.ents);A.equal(old.trial,undefined);A.equal(b.spawnLeft,0);B.shoot(b,70);const replay=B.replay(b.key,b.log.join(''));A.deepEqual(replay,b);}
 A.equal(new Set(boards.map(b=>JSON.stringify(b.ents))).size,3);
});
test('trial cleanup removes four late stragglers only after a second shot, without changing normal rules',()=>{
 const trial=B.newGame(B.trialKey(2));B.shoot(trial,18);A.equal(trial.phase,'aim');const normal=B.clone(trial);delete normal.trial;
 B.shoot(trial,42);B.shoot(normal,42);A.equal(trial.phase,'pick');A.equal(normal.phase,'aim');A.ok(trial.events.some(e=>e.k==='crumble'&&e.n===4));A.ok(!normal.events.some(e=>e.k==='crumble'));
 const replay=B.replay(trial.key,trial.log.join(''));A.deepEqual(replay,trial);
});
