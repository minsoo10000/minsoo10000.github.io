'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
function setup() {
  let now = 0, next = 1, buys = 0;
  const timers = new Map(), handlers = {}, hostHandlers = {}, docHandlers = {};
  const root = { document: { hidden: false, addEventListener: (kind, fn) => { docHandlers[kind] = fn; } }, addEventListener: (kind, fn) => { handlers[kind] = fn; } };
  const button = { disabled: false, addEventListener() {}, getAttribute: name => name === 'data-buy' ? 'power' : null, closest: () => button,
    click() { const e = click(0); hostHandlers.click(e); if (!e.prevented) buys++; } };
  const host = { addEventListener: (kind, fn) => { hostHandlers[kind] = fn; }, querySelectorAll: () => [button] };
  function click(detail) { return { detail, target: button, stopImmediatePropagation() { this.prevented = true; }, preventDefault() { this.prevented = true; } }; }
  vm.runInNewContext(fs.readFileSync(require.resolve('../hold.js'), 'utf8'), { window: root,
    setTimeout(fn, wait) { const id = next++; timers.set(id, { at: now + wait, fn }); return id; }, clearTimeout(id) { timers.delete(id); } });
  root.GameHold.list(host, 'data-buy');
  return { get buys() { return buys; }, down(id, primary = true, extra = {}) { hostHandlers.pointerdown({ target: button, pointerId: id, isPrimary: primary, pointerType: 'touch', button: 0, ...extra }); },
    event(kind, id) { handlers[kind]({ pointerId: id }); }, blur() { handlers.blur(); }, hide() { root.document.hidden = true; docHandlers.visibilitychange(); },
    click(detail = 1) { const e = click(detail); hostHandlers.click(e); if (!e.prevented) buys++; },
    tick(ms) { const until = now + ms; for (;;) { const due = [...timers].filter(([, t]) => t.at <= until).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; timers.delete(due[0]); now = due[1].at; due[1].fn(); } now = until; } };
}
let cases = 0;
for (const kind of ['pointerup', 'pointercancel']) {
  const t = setup(); t.down(1); t.tick(600); const first = t.buys; assert.ok(first >= 2);
  t.down(2, false); t.event(kind, 2); t.tick(1000); assert.ok(t.buys > first + 3, kind + ': auxiliary pointer cannot stop primary hold');
  t.event(kind, 1); const released = t.buys; t.click(); assert.equal(t.buys, released, 'release click suppressed'); t.tick(500); assert.equal(t.buys, released);
  t.click(); assert.equal(t.buys, released + 1, 'next click works'); cases++;
}
for (const stop of ['blur', 'hide']) {
  const t = setup(); t.down(3); t.tick(600); t[stop](); const n = t.buys; t.tick(1000); assert.equal(t.buys, n); cases++;
}
{
  const t = setup(); t.down(1); t.tick(600); const n = t.buys; t.click(0); assert.equal(t.buys, n + 1); t.tick(1000); assert.equal(t.buys, n + 1, 'keyboard activation stops pointer repetition'); cases++;
}
{
  const t = setup(); t.down(1); t.tick(600); t.event('pointerup', 1); t.down(2); t.tick(600); const n = t.buys; t.event('pointerup', 1); t.tick(500); assert.ok(t.buys > n, 'old owner release cannot cancel new hold'); t.event('pointercancel', 2); cases++;
}
{
  const t = setup(); t.down(2, false); t.tick(1000); assert.equal(t.buys, 0); t.down(3, true, { pointerType: 'mouse', button: 2 }); t.tick(1000); assert.equal(t.buys, 0); cases++;
}
console.log('PASS hold pointer ownership', cases, 'cases');
