'use strict';
const assert = require('node:assert/strict');
const LG = require('../src/engine.js'), S = require('../src/save.js');
const key = S.RUN_SLOTS, legacy = S.RUN_KEY;
const adv = (seed) => Object.assign(LG.createGame(0, {rules:11,seed}), {adv:1});
const day = () => LG.dailyGame(20261220,9);
const week = () => LG.weeklyGame(202651,9);
const blob = LG.serialize;
function store(data = {}, blocked = []) {
  const map = new Map(Object.entries(data));
  return { get: k => map.get(k) ?? null, set: (k,v) => { if(!blocked.includes(k)) map.set(k,v); }, del: k => {if(!blocked.includes(k))map.delete(k);} };
}
for (const [mode,st] of [['adventure',adv(1)],['daily',day()],['weekly',week()]]) {
  const raw = blob(st), s = store({[legacy]:raw});
  assert.equal(S.runMode(st),mode);
  assert.equal(blob(S.readRun(s,mode)),raw);
  assert.equal(S.migrateRun(s),true);
  assert.equal(s.get(key[mode]),raw,mode);
  assert.equal(s.get(legacy),null);
  assert.deepEqual(S.readBackup(S.makeBackup(s.get)).entries,{[key[mode]]:raw});
}
{
  const raw=blob(adv(2)), s=store({[legacy]:raw},[key.adventure]);
  assert.equal(S.migrateRun(s),false);
  assert.equal(s.get(legacy),raw);
  assert.equal(s.get(key.adventure),null);
  assert.equal(blob(S.readRun(s,'adventure')),raw);
}
{
  const raw=blob(adv(1)), other=adv(2), s=store({[legacy]:raw,[key.adventure]:blob(other)});
  assert.equal(S.migrateRun(s),false);
  assert.equal(s.get(legacy),raw);
  assert.equal(blob(S.readRun(s,'adventure')),blob(other));
  assert.equal(S.clearRun(s,{key:key.adventure,raw:blob(other)}),true);
  assert.equal(S.readRun(s,'adventure'),null,'different legacy data is retained, not resurrected');
  assert.equal(s.get(legacy),raw);
  assert.ok(S.readBackup(S.makeBackup(s.get)).ok,'retirement marker roundtrips in backup');
}
{
  const s=store(), a=adv(1), d=day(), w=week();
  const r=S.saveRun(s,a), rr=S.saveRun(s,d), rrr=S.saveRun(s,w);
  assert(r&&rr&&rrr);
  assert.equal(S.clearRun(s,rrr),true);
  assert.equal(s.get(key.weekly),null);
  assert.equal(s.get(key.adventure),r.raw);
  assert.equal(s.get(key.daily),rr.raw);
  s.set(key.adventure,blob(adv(23)));
  assert.equal(S.clearRun(s,r),false);
  LG.summon(a);
  assert.equal(S.saveRun(s,a,r),null,'another tab cannot overwrite a changed same-mode receipt');
  assert.equal(s.get(key.adventure),blob(adv(23)));
}
for(const bad of ['{','null','[]',blob({v:1}),blob(day()),blob(Object.assign(day(),{adv:1})),blob(Object.assign(day(),{week:202651}))]){
  const s=store({[key.adventure]:bad});
  assert.equal(S.readRun(s,'adventure'),null);
  assert.equal(S.readBackup(JSON.stringify({data:{[key.adventure]:bad}})).ok,bad==='null','only explicit retirement marker is a valid empty sidecar');
}
for(const bad of ['{','null','[]',blob({v:1}),blob(Object.assign(day(),{daily:20260231}))]){
  const s=store({[legacy]:bad});
  assert.equal(S.migrateRun(s),false);
  assert.equal(s.get(legacy),bad,'never discard malformed legacy on load');
  assert.equal(S.readRun(s,'daily'),null);
}
{
 const old=LG.dailyGame(20261219,8), fresh=day(), raw=blob(old);
 const s=store({[key.daily]:raw,[legacy]:raw});
 // A byte-identical legacy duplicate is removed only by verified migration.
 assert.equal(S.migrateRun(s),true);
 assert.equal(s.get(key.daily),raw);
 assert.equal(S.beginDatedRun(s,fresh,null,false),null,'ordinary opening cannot overwrite dated slot');
 const first=S.runSnapshot(s,'daily');
 assert.equal(S.beginDatedRun(s,old,first,false).raw,raw);
 s.set(key.daily,blob(Object.assign({},old,{gold:old.gold+1})));
 assert.equal(S.beginDatedRun(s,fresh,first,true),null,'confirming before another same-kind write does not clobber it');
 s.set(legacy,raw);
 const conflict=S.runSnapshot(s,'daily');
 assert.equal(S.beginDatedRun(s,fresh,conflict,true),null,'distinct same-mode legacy still preserved');
 assert.equal(s.get(legacy),raw);
 assert.equal(s.get(key.daily),conflict.raw);
}
assert.equal(S.readRun(store(),'__proto__'),null);
console.log('PASS isolated adventure/daily/weekly slots, exact migration, conflicts, guards and portable backup');