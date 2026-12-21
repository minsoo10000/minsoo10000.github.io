'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/audio.js'), 'utf8');
function setup({ supported = true, reject = false, activated = true } = {}) {
  const listeners = {}, timers = new Map(), contexts = [];
  let id = 0;
  class Audio {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; this.oscs = []; contexts.push(this); }
    resume() { if (reject) return Promise.reject(new Error('blocked')); this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    createOscillator() { const o = { frequency: { value: 0 }, start() { this.started = true; }, stop(t) { if (t === undefined) this.stopped = true; }, connect() {}, disconnect() { this.disconnected = true; } }; this.oscs.push(o); return o; }
    createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} }; }
  }
  const sandbox = { module: { exports: {} }, navigator: { userActivation: { hasBeenActive: activated } }, document: { hidden: false, addEventListener(k, cb) { listeners[k] = cb; } }, addEventListener(k, cb) { listeners[k] = cb; }, setTimeout(cb) { const key = ++id; timers.set(key, cb); return key; }, clearTimeout(key) { timers.delete(key); } };
  if (supported) sandbox.AudioContext = Audio;
  vm.runInNewContext(source, sandbox);
  return { sandbox, contexts, timers, listeners, api: sandbox.NSTAudio, async settle() { await Promise.resolve(); await Promise.resolve(); }, pulse() { const list = [...timers.values()]; timers.clear(); for (const f of list) f(); } };
}
test('module is lazy and settings/events cannot create context', async () => {
  const x = setup(); x.api.settings({ music: true, sfx: true }); x.api.mute(false); x.api.tone();
  assert.equal(x.contexts.length, 0); x.api.resume(); await x.settle(); assert.equal(x.contexts.length, 0);
  x.api.enable(true); await x.settle(); assert.equal(x.contexts.length, 1); assert.equal(x.timers.size, 1);
});
test('unsupported, never activated and resume rejected audio safely remain silent', async () => {
  for (const opts of [{ supported: false }, { activated: false }, { reject: true }]) {
    const x = setup(opts); assert.doesNotThrow(() => x.api.enable(true)); await x.settle();
    x.api.tone(); x.api.stop(); assert.equal(x.timers.size, 0);
    assert.ok(x.contexts.every(c => c.oscs.length === 0));
  }
});
test('stop clears queued music and voices; only explicit resume restarts', async () => {
  const x = setup(); x.api.enable(true); await x.settle(); x.api.tone(); const a = x.contexts[0];
  assert.ok(a.oscs.length >= 2); x.api.stop(); assert.equal(x.timers.size, 0);
  assert.ok(a.oscs.every(o => o.stopped && o.disconnected)); assert.equal(a.state, 'suspended');
  const n = a.oscs.length; x.pulse(); x.api.event('sale'); x.api.settings({ music: true }); await x.settle(); assert.equal(a.oscs.length, n);
  x.api.resume(); await x.settle(); assert.equal(x.timers.size, 1);
});
test('music and effects settings independent, pitch limited and voices bounded', async () => {
  const x = setup(); x.api.settings({ music: false }); x.api.enable(true); await x.settle();
  assert.equal(x.timers.size, 0); const a = x.contexts[0];
  x.api.event('sale', { pitch: 1e10 }); assert.ok(a.oscs[0].frequency.value < 1000);
  for (let i = 0; i < 100; i++) x.api.event('chapter'); assert.equal(a.oscs.length, 16);
  for (const o of a.oscs) if (o.onended) o.onended();
  x.api.settings({ sfx: false, music: true }); await x.settle(); const n = a.oscs.length;
  for (const kind of ['step','pickup', 'sale','serve', 'upgrade', 'star', 'lost', 'chapter']) x.api.event(kind);
  assert.equal(a.oscs.length, n); assert.equal(x.timers.size, 1);
});
test('SDK mute outranks enable and settings without creating extra context', async () => {
  const x = setup(); x.api.enable(true); await x.settle(); const a = x.contexts[0];
  x.api.mute(true); const n = a.oscs.length; x.api.enable(true); x.api.settings({ music: true, sfx: true }); x.api.tone(); await x.settle();
  assert.equal(a.oscs.length, n); assert.equal(x.timers.size, 0); x.api.mute(false); await x.settle();
  assert.equal(x.contexts.length, 1); assert.equal(x.timers.size, 1);
});
test('hidden, blur and pagehide stop promptly, no visible auto resume', async () => {
  const x = setup(); x.api.enable(true); await x.settle(); x.sandbox.document.hidden = true; x.listeners.visibilitychange();
  assert.equal(x.timers.size, 0); x.api.resume(); await x.settle(); assert.equal(x.timers.size, 0);
  x.sandbox.document.hidden = false; x.listeners.visibilitychange(); await x.settle(); assert.equal(x.timers.size, 0);
  x.api.resume(); await x.settle(); assert.equal(x.timers.size, 1); x.listeners.blur(); assert.equal(x.timers.size, 0);
  x.api.resume(); await x.settle(); x.listeners.pagehide(); assert.equal(x.timers.size, 0);
});
test('each synth event is finite and short; unknown events are no-ops', async () => {
  const x = setup(); x.api.settings({ music: false }); x.api.enable(true); await x.settle();
  const a = x.contexts[0]; for (const k of ['step','pickup', 'sale','serve', 'upgrade', 'star', 'lost', 'chapter']) x.api.event(k);
  assert.equal(a.oscs.length, 13); assert.ok(a.oscs.every(o => Number.isFinite(o.frequency.value) && o.frequency.value > 0));
  x.api.event('unrecognized'); assert.equal(a.oscs.length, 13);
});

test('step, pickup and serve dispatch distinct reachable sounds; no duplicate cases', async()=>{const labels=[...source.matchAll(/case '([^']+)'/g)].map(x=>x[1]);assert.equal(new Set(labels).size,labels.length);const x=setup();x.api.settings({music:false});x.api.enable(true);await x.settle();const a=x.contexts[0],sounds=[];for(const name of ['step','pickup','serve']){const before=a.oscs.length;x.api.event(name);sounds.push(a.oscs.slice(before).map(o=>[o.frequency.value,o.type]));}assert.deepEqual(sounds.map(x=>x.length),[1,2,1]);assert.notDeepEqual(sounds[0],sounds[1]);assert.notDeepEqual(sounds[1],sounds[2]);x.api.settings({sfx:false});const before=a.oscs.length;for(const name of ['step','pickup','serve'])x.api.event(name);assert.equal(a.oscs.length,before);x.api.stop();assert.ok(a.oscs.every(o=>o.stopped));});
