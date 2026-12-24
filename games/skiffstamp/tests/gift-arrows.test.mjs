import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../sky-app.js', import.meta.url), 'utf8');
function harness(count) {
  const heading = {}, doc = {activeElement: heading};
  const cards = Array.from({length: count}, () => ({focus() { doc.activeElement = this; }}));
  const window = {addEventListener(name, fn) { this[name] = fn; }};
  const state = {document: doc, window, mode: 'pick', $: id => id === 'cards' ? {children: cards} : null};
  vm.createContext(state);
  vm.runInContext(source.slice(source.indexOf('const BIG ='), source.indexOf("document.addEventListener('contextmenu'")), state);
  const press = (key, props = {}) => { let prevented = false; window.keydown({key, preventDefault() { prevented = true; }, ...props}); return prevented; };
  return {heading, doc, cards, press, state};
}

test('all four gift arrows enter the row and wrap without selecting a card', () => {
  const h = harness(3);
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    h.doc.activeElement = h.heading;
    assert.ok(h.press(key));
    assert.equal(h.doc.activeElement, h.cards[['ArrowLeft', 'ArrowUp'].includes(key) ? 2 : 0]);
  }
  assert.ok(h.press('ArrowLeft')); assert.equal(h.doc.activeElement, h.cards[2]);
  assert.ok(h.press('ArrowRight')); assert.equal(h.doc.activeElement, h.cards[0]);
  assert.ok(h.press('ArrowDown')); assert.equal(h.doc.activeElement, h.cards[1]);
  assert.ok(h.press('ArrowUp')); assert.equal(h.doc.activeElement, h.cards[0]);
});
test('gift navigation uses the current row length and handles an empty row', () => {
  const empty = harness(0); assert.equal(empty.press('ArrowLeft'), false); assert.equal(empty.doc.activeElement, empty.heading);
  const h = harness(2);
  assert.ok(h.press('ArrowUp')); assert.equal(h.doc.activeElement, h.cards[1]);
  assert.ok(h.press('ArrowDown')); assert.equal(h.doc.activeElement, h.cards[0]);
});
test('reserved arrows and arrows outside gift sheets remain native', () => {
  const h = harness(3);
  for (const prop of ['ctrlKey', 'metaKey', 'altKey', 'isComposing', 'defaultPrevented']) {
    assert.equal(h.press('ArrowLeft', {[prop]: true}), false); assert.equal(h.doc.activeElement, h.heading);
  }
  h.state.mode = 'fly'; assert.equal(h.press('ArrowLeft'), false); assert.equal(h.doc.activeElement, h.heading);
});
