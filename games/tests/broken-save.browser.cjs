// The hub and every game must still start when its save can't be read: damaged text, the wrong shape, or a browser that blocks storage.
//   node games/tests/broken-save.browser.cjs [game ...]      (needs playwright)
'use strict';
const pw = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
const SPEC = {
  '': { key: null, play: async () => {}, on: () => document.querySelectorAll('a.g[data-id]').length >= 6 },   // the hub itself, with every game's save broken
  'auto-battle': { key: 'ember-keeper:v1', play: p => p.click('#btnPlay'), on: () => !!EKUI.state() && !document.getElementById('title').classList.contains('on') },
  'bounce-brigade': { key: 'bounce-brigade:v1', play: p => p.click('#btnPlay'), on: () => !!BBUI.state() && document.getElementById('play').classList.contains('on') },
  'idle-adventure': { key: 'idle-adventure:v2', play: async p => { await p.waitForFunction(() => window.IAUI); if (await p.locator('#titleGo').isVisible()) await p.click('#titleGo'); }, on: () => IAUI.d().started && IAUI.open() !== 'ovTitle' },
  'night-stall': { key: 'nst.save', play: p => p.click('#main'), on: () => !!NightStall._run() },
  'skiffstamp': { key: 'skiffstamp-flight-v1', play: async p => { await p.click('#play'); await p.click('#launch'); }, on: () => document.body.dataset.mode === 'fly' },
  'tower-defense': { key: 'lantern-garden:v1', play: p => p.click('#btnPlay'), on: () => !!LGUI.G.st },
};
const BAD = { cut: '{"v":1,"gold":12', text: 'not json', list: '[1,2]', number: '7', nothing: 'null', nested: '{"v":1,"run":5,"stats":7,"heroes":"x","meta":[],"best":"abc","tour":3}' };
const types = { '.js': 'text/javascript', '.html': 'text/html;charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = http.createServer((q, s) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/games/, '')); if (!path.extname(f)) f = path.join(f, 'index.html');
  fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(e ? '' : b); });
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SPEC), failed = [];
  async function one(browser, engine, game, kind) {
    const S = SPEC[game], at = [engine, game || 'hub', kind].join(' '), c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block', locale: 'ko-KR' });
    const p = await c.newPage(), errors = []; p.setDefaultTimeout(20000); p.on('pageerror', e => errors.push(e.message));
    try {
      await p.addInitScript(({ keys, raw, kind }) => {
        if (kind === 'closed') Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('closed', 'SecurityError'); } });
        else if (kind === 'blocked') for (const m of ['getItem', 'setItem', 'removeItem']) Storage.prototype[m] = () => { throw new DOMException('blocked', 'SecurityError'); };
        else if (kind === 'full') { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === window.localStorage) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; }
        else for (const k of keys) if (localStorage.getItem(k) === null) localStorage.setItem(k, raw);
      }, { keys: S.key ? [S.key] : Object.values(SPEC).map(x => x.key).filter(Boolean).concat('games-box:stamps', 'games-box:backup'), raw: BAD[kind], kind });
      await p.goto('http://127.0.0.1:' + server.address().port + '/games/' + (game && game + '/') + '?flat'); await S.play(p);
      await p.waitForFunction(S.on); await p.waitForTimeout(400); assert.deepStrictEqual(errors, []);
      console.log('ok', at);
    } catch (e) { failed.push(at + ': ' + String(e.message).split('\n')[0] + (errors.length ? ' | ' + errors.join(' | ') : '')); } finally { await c.close(); }
  }
  for (const engine of ['chromium', 'webkit']) {
    const browser = await pw[engine].launch();
    // WebKit draws in software here and is slow: one page at a time, and only the kinds where engines could differ
    const kinds = engine === 'webkit' ? [['cut'], ['closed'], ['full']] : [['cut', 'text', 'list'], ['number', 'nothing', 'nested'], ['closed', 'blocked', 'full']];
    for (const game of names) for (const group of kinds) await Promise.all(group.map(k => one(browser, engine, game, k)));
    await browser.close();
  }
  server.close(); assert.deepStrictEqual(failed, []);
})().catch(e => { console.error(e); process.exit(1); });
