import test from 'node:test';import A from 'node:assert/strict';
import {create,step,tap,pick,stopX,near} from '../sky-engine.js';
const run=(gifts={})=>{const s=create({seed:5,levels:{},id:1,craft:0,pull:1,angle:.6});Object.assign(s.gifts,gifts);return s;};
test('touching the ground on the very step that reaches a stop still offers the gift, and the flight goes on',()=>{
 for(const gifts of [{},{net:1}]){const s=run(gifts);s.things=[];s.gust=0;s.warmX=1e9;s.dist=stopX(0)-.01;s.alt=.001;const ev=step(s);
  A.ok(ev.some(e=>e.type==='stop'&&e.gift));A.ok(!ev.some(e=>e.type==='land'));A.equal(s.phase,'pick');A.equal(s.offer.length,3);A.ok(s.alt>0);A.ok(!s.bounced);
  A.ok(pick(s,0));A.equal(s.phase,'flying');step(s);A.equal(s.phase,'flying');}
});
test('the echo gift pushes again after every catch: ring, letter and star',()=>{
 for(const kind of ['ring','letter','star']){const s=run({echo:1});s.things=[{x:s.dist,y:s.alt,kind,n:1}];A.ok(near(s));A.ok(tap(s).some(e=>e.type==='catch'&&e.kind===kind));let echoed=false;for(let i=0;i<60&&s.phase==='flying';i++)echoed=step(s).some(e=>e.type==='echo')||echoed;A.ok(echoed,kind);}
});
