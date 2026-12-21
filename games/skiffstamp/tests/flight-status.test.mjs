import test from 'node:test';import assert from 'node:assert/strict';
import {flightGoal,lowAltitudeAdvice} from '../flight-status.js';
import {readFileSync} from 'node:fs';
test('first landmark is not a personal record; exact best only ties',()=>{
 assert.deepEqual(flightGoal(499.5,0),{isRecord:false,target:500,left:1,reached:false});
 assert.equal(flightGoal(500,0).reached,true);assert.equal(flightGoal(501,0).isRecord,false);
 assert.equal(flightGoal(900,900).reached,false);assert.equal(flightGoal(900.99,900).reached,false);assert.equal(flightGoal(901,900).reached,true);
 assert.deepEqual(flightGoal(900.99,900.5),{isRecord:true,target:900.5,left:1,reached:false});
 assert.equal(flightGoal(901,900.5).reached,true);
});
test('low-altitude advice offers only an existing overlap, never promises reachability',()=>{
 for(const gate of [null,{delta:177,open:false},{delta:1,open:false}]){
  const [en,ko]=lowAltitudeAdvice(gate);assert.match(en,/only when a ring overlaps/);assert.match(ko,/겹칠 때만/);assert.doesNotMatch(en,/reach|next ring|hold on/i);
 }
 assert.match(lowAltitudeAdvice({delta:0,open:true})[0],/catch now/);
});
test('UI wires truthful speed, first-landmark copy, and child offline module',()=>{
 const app=readFileSync(new URL('../flight-app.js',import.meta.url),'utf8');
 assert.match(app,/ready\?0:Math.round\(groundSpeed\(run\)\*3.6\)/);
 assert.match(app,/FIRST 500m REACHED/);assert.match(app,/say\(\.\.\.lowAltitudeAdvice\(gate\)\)/);
 assert.match(readFileSync(new URL('../sw.js',import.meta.url),'utf8'),/'flight-status.js'/);
});
