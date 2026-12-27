'use strict';
const A=require('node:assert/strict'), E=require('../src/engine.js');
// Authored chapters introduce every enemy type; later maps reuse that pool.
const seen=new Set();for(const id of E.STAGES){const s=E.createGame(id,{rules:13,seed:7});for(let n=1;n<=E.getMap(id,13).waves.length;n++)for(const t of E.newTypesIn(s,n))seen.add(t);}
A.ok(seen.size>=8);
for(const chapter of [7,8,12,1000000])for(let k=1;k<=10;k++)for(const w of E.getMap('s'+chapter+'-'+k,13).waves)for(const g of E.parseWave(w))A.ok(seen.has(g.type),'procedural pool covered by authored enemy types');
for(const id of ['s6-10','s7-1','s7-2','s8-1','s1000000-2']){const s=E.createGame(id,{rules:13,seed:7});for(let n=1;n<=E.getMap(id,13).waves.length;n++)A.deepEqual(E.newTypesIn(s,n),[],id+' procedural chapter already knows enemy pool');}
for(const seed of [1,7,77]){let s=E.createGame(E.stageAt(0),{rules:13,seed,first:true,chain:{n:0,gold:0,lives:20,bag:[]}});const recipes=s.rb.map(r=>({out:r.out,a:r.a,b:r.b}));A.equal(s.first1,1);for(let i=1;i<=3;i++){const restored=E.deserialize(E.serialize(s));A.ok(restored);s=E.createGame(E.stageAt(i),{rules:13,seed,chain:E.chainCarry(restored)});A.equal(s.first1,1);A.deepEqual(s.rb.map(r=>({out:r.out,a:r.a,b:r.b})),recipes,'first recipe remains across stages/reload');}}
console.log('PASS authored enemy discovery, unbounded chapter start, first recipe carry and reload');
