// Slow (about 100 s): three whole first tours played by the real rules in worker threads, then the same with
// permanent boosts. Kept out of npm test so it stays quick; run with npm run test:pacing (CI runs it as its own job).
'use strict';
const A = require('node:assert/strict'), { test } = require('node:test');
test('three un-injected campaigns retain first-tour quarter pacing and permanent boosts extend progress',async()=>{
 const {Worker}=require('node:worker_threads'),path=require('node:path');const outcomes=await Promise.all([3,12,40].map(seed=>new Promise((resolve,reject)=>{const w=new Worker(path.join(__dirname,'fixtures/physical-campaign.cjs'),{workerData:{seed}});w.on('message',resolve);w.on('error',reject);w.on('exit',code=>{if(code)reject(Error('campaign worker exit '+code));});})));console.log('UNINJECTED_CAMPAIGNS',JSON.stringify(outcomes));
 const first=outcomes.map(x=>x.first),later=outcomes.map(x=>x.later),avg=a=>a.reduce((x,y)=>x+y,0)/a.length;A.ok(avg(first)>=9&&avg(first)<=24,'first '+first);A.ok(avg(later)>=avg(first)+12,'boosts '+later+' / first '+first);
});
