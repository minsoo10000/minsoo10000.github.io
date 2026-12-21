import test from 'node:test';import {readRecord as oldRecord} from './fixtures/pre-flight-fork-engine.mjs';import A from 'node:assert/strict';
import {create,step,forkOpen,chooseRoute,snapshot,restore,empty,readRecord,settle,reward,ROUTE_SECONDS} from '../flight-engine.js';
const createRun=(route=true,seed=42)=>create(seed,{},1,0,1,.8,true,true,true,route);
const strip=s=>{const {route,...old}=s;return old};
const fly=run=>{while(run.phase==='flying')step(run);return run};
const fork=(run)=>{while(!forkOpen(run)&&run.phase==='flying')step(run);A.equal(forkOpen(run),true);return run};
test('skipping the fork is exact physics, events, rewards and finishes on old and new saves',()=>{
 for(const seed of [1,7,42,167]){const old=createRun(false,seed),newer=createRun(true,seed);while(old.phase==='flying'){A.deepEqual(step(newer),step(old));A.deepEqual(strip(newer),old);}A.equal(reward(newer,true),reward(old,true));A.equal(restore(snapshot(old)).route,undefined);}
});
test('a late window offers materially different altitude and speed; choice is once only',()=>{
 const run=createRun();A.equal(chooseRoute(run,'dive'),false);fork(run);const safe=restore(snapshot(run)),risk=restore(snapshot(run));A.equal(chooseRoute(safe,'lift'),true);A.equal(chooseRoute(risk,'dive'),true);A.equal(chooseRoute(safe,'dive'),false);A.equal(safe.route.remaining,ROUTE_SECONDS);
 const resumeStep=30;for(let i=0;i<resumeStep;i++){step(safe);step(risk);step(run)}const resumed=restore(snapshot(risk));for(let i=0;i<120;i++){A.deepEqual(step(resumed),step(risk));step(safe);step(run)}A.deepEqual(resumed,risk);A.ok(safe.altitude>run.altitude+3);A.ok(risk.altitude<run.altitude-3);A.ok(risk.speed>run.speed+2);A.ok(risk.distance>safe.distance+3);A.notEqual(Math.floor(fly(safe).distance),Math.floor(fly(risk).distance));
});
test('neither choice dominates: a low launch benefits from rise while a high launch benefits from dive',()=>{
 const finish=(angle,choice)=>{const s=fork(create(42,{},1,0,1,angle,true,true,true,true));A.ok(chooseRoute(s,choice));return fly(s).distance;};
 A.ok(finish(.1,'lift')>finish(.1,'dive'));A.ok(finish(.9,'dive')>finish(.9,'lift'));
});
test('older-compatible record guard and exact-once normal rewards',()=>{
 const r=empty(),s=fork(createRun());A.ok(chooseRoute(s,'lift'));r.next=2;r.checkpoint=snapshot(s);A.equal(readRecord({...r,version:2}),null);r.version=3;A.ok(readRecord(r));A.equal(oldRecord(r),null);A.equal(restore({...snapshot(s),route:{...s.route,remaining:ROUTE_SECONDS+1}}),null);A.equal(restore({...snapshot(s),route:{...s.route,choice:null}}),null);A.equal(restore({...snapshot(s),distance:0}),null);
 const result=settle(r,fly(s));A.equal(result.coins,reward(s,true));A.equal(r.version,3);A.equal(r.flights,1);A.equal(settle(r,s),null);
});
