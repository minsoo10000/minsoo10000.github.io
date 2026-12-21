import {execFileSync} from 'node:child_process';
import A from 'node:assert/strict';
import * as next from '../flight-engine.js';
const oldRef=process.env.SKIFF_BASE_REF||'5486c85b354c9b195c362a5462f0ecc9549a4d77';
const old=await import('data:text/javascript;base64,'+execFileSync('git',['show',oldRef+':games/skiffstamp/flight-engine.js']).toString('base64'));
for(const seed of [42,109,870])for(const craft of [0,2,5])for(const arc of [false,true]){
 const a=old.create(seed,{pilot:4,wing:4,rider:4,launcher:4},1,craft,1,.8,arc);
 for(let i=0;i<251;i++)old.step(a);
 const b=next.restore(old.snapshot(a));A.deepEqual(a,b);
 while(a.phase==='flying'){A.deepEqual(old.step(a),next.step(b));A.equal(a.altitude,b.altitude);A.equal(a.liftTotal,b.liftTotal);A.equal(a.distance,b.distance);A.equal(a.vertical,b.vertical);A.equal(a.lane,b.lane);}
 A.deepEqual(a,b);
}
console.log('PASS 18 published legacy checkpoint trajectories and events through landing');
