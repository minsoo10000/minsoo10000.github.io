// The exact presentation curve has a wind-up, one contact and a bounded recovery.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const text=fs.readFileSync(require('node:path').join(__dirname,'../src/render.js'),'utf8');
const fn=text.match(/  function strikePose\([\s\S]*?\n  }/)[0];
const pose=vm.runInNewContext('('+fn+')',{ease:k=>1-Math.pow(1-k,3)});
for(const [duration,contact] of [[.3,.08],[.26,.1]]) {
  for(const direction of [-1,1]) {
    const neutral=pose(0,duration,contact,direction),end=pose(duration,duration,contact,direction);
    assert.ok(neutral.x===0);assert.ok(end.x===0);assert.ok(end.lean===0);
    assert.ok(pose(contact*.5,duration,contact,direction).x*direction<0,'wind up before attacking');
    assert.equal(pose(contact,duration,contact,direction).x*direction,9,'contact at unchanged hitWait');
    let max=0;
    for(let i=0;i<=1000;i++) {const p=pose(i*duration/1000,duration,contact,direction);
      for(const v of Object.values(p))assert.ok(Number.isFinite(v));
      assert.ok(Math.abs(p.x)<=9.000001);assert.ok(Math.abs(p.squash)<=.055001);
      max=Math.max(max,Math.abs(p.x));
    }
    assert.ok(max>8.9);
    for(const t of [contact*.65,contact]) {
      const l=pose(t-1e-8,duration,contact,direction),r=pose(t+1e-8,duration,contact,direction);
      for(const k of Object.keys(l))assert.ok(Math.abs(l[k]-r[k])<.0001,'continuous '+k);
    }
  }
}
console.log('PASS 4 mirrored strike curves: wind-up/contact/recovery, continuity and finite bounds');
