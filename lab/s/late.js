// long play with sensible presses, through wins and losses
const URLS = { dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', ns: '/games/night-stall/' };
module.exports = async ({ open, sleep, arg, ov }) => {
  const p = await open(URLS[arg]);
  const tap = s => p.evaluate(s => { for (const e of document.querySelectorAll(s)) { if (!e.getClientRects().length || e.disabled || e.getAttribute('aria-disabled') === 'true') continue; const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!h || !(e === h || e.contains(h))) continue; e.click(); return true; } return false; }, s).catch(() => false);
  const ids = () => p.evaluate(() => [...document.querySelectorAll('button,summary')].filter(b => b.getClientRects().length && !b.disabled && getComputedStyle(b).visibility !== 'hidden').map(b => { const r = b.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && b.contains(h) ? (b.id ? '#' + b.id : b.dataset.act ? 'act=' + b.dataset.act : '.' + String(b.className).split(' ')[0]) : null; }).filter(Boolean)).catch(() => []);
  const seen = new Set(); let shots = 0; const t0 = Date.now();
  const look = async (i, why) => { const l = await ids(), key = [...new Set(l)].sort().join(); if (why || (!seen.has(key) && shots < 30)) { seen.add(key); shots++; await p.shot((why || 'n') + i, 55); console.log('BTN n' + i + ' ' + l.join(' ').slice(0, 600)); } return l; };
  const seq = async (label, n, ms) => { await p.hold(1); for (let i = 0; i < n; i++) { await p.evaluate(m => window.__step(m), ms); await p.shot(label + '-' + i, 55); } await p.hold(0); };
  await tap('#playBtn, #btnPlay, #titleGo, #main'); await sleep(900); await p.ff(1500);
  if (arg === 'td') {
    await tap('#tipSkip, .tip button, #btnSkipTip, [data-i18n="tut.skip"]');
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /건너뛰기|Skip/.test(x.innerText) && x.getClientRects().length); if (b) b.click(); });
    let wins = 0, merged = 0;
    for (let i = 0; i < 200 && Date.now() - t0 < 210000 && shots < 30; i++) {
      const l = await look(i);
      if (l.includes('#lgContinue')) { await look(i, 'legend'); await sleep(900); await tap('#lgContinue'); continue; }
      if (l.includes('#tpMerge')) { await tap('#tpMerge'); if (!merged++) await seq('merge', 6, 130); await sleep(200); continue; }
      if (await tap('#bSummon10, #bSummon')) { await sleep(150); await tap('#bSummon'); await sleep(150); await p.ff(600); const tw = await p.evaluate(() => { const b = [...document.querySelectorAll('.merge, [data-merge], #mergeHint button, #handBar button')].find(x => x.getClientRects().length); if (b) { b.click(); return b.id || b.className; } return null; }); if (tw) console.log('MERGEBTN ' + tw); }
      if (await tap('#waveAuto[aria-checked="false"]')) continue;
      await tap('#callBtn'); await p.ff(9000);
      const done = await p.evaluate(() => [...document.querySelectorAll('button')].some(b => b.getClientRects().length && /다음 스테이지|Next stage|다시 도전|Try again|처음부터|Start over|Play again/.test(b.innerText)));
      if (done) { await sleep(900); await look(i, 'end'); await sleep(900); await look(i, 'end2'); if (wins++ > 1) break; await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.getClientRects().length && /다음 스테이지|Next stage|다시 도전|Try again|처음부터|Start over|Play again/.test(x.innerText)); b.click(); }); await sleep(600); await p.ff(1500); }
      if (await tap('.pickCard, [data-pick]')) await sleep(400);
    }
  }
  if (arg === 'ia') {
    for (let i = 0; i < 25 && Date.now() - t0 < 120000; i++) { await p.ff(30000); await tap('#btnMain'); await tap('[data-act="close"]'); await sleep(100); await tap('#btnRetry'); }
    await look(1, 'main'); for (const sh of ['bag', 'party', 'map', 'camp', 'codex', 'home']) { await tap('[data-act="close"]'); await sleep(400); await tap('.dock [data-sheet="' + sh + '"]'); await sleep(1500); await p.ff(400); await look(1, sh); await p.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 30 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.getClientRects().length) e.scrollTop = e.clientHeight * .85; }); await sleep(200); await look(2, sh); }
  }
  if (arg === 'ab') {
    await p.evaluate(() => 0);
    for (let i = 0; i < 220 && Date.now() - t0 < 210000 && shots < 30; i++) {
      const l = await look(i);
      if (await tap('#teach ~ * .teachMe, .teachMe')) { await sleep(200); continue; }
      if (await tap('#btnAuto[aria-pressed="false"]')) continue;
      if (await tap('.card:not(.lock)')) { await sleep(400); await p.ff(800); continue; }
      if (await tap('#btnNext, .next, .overlay:not(.hidden) .big')) { await sleep(700); await p.ff(1500); continue; }
      await p.ff(5000);
    }
  }
  if (arg === 'ns') {
    for (let i = 0; i < 200 && Date.now() - t0 < 210000 && shots < 30; i++) {
      const open_ = await p.evaluate(() => !!document.getElementById('panel')?.open);
      if (open_) { await sleep(900); await look(i, 'panel'); await tap('#shop .allBtn, [data-card], [data-plan]'); await sleep(400); await look(i, 'picked'); if (!(await tap('#main'))) { await tap('[data-card], [data-plan]'); await tap('#main'); } await sleep(700); await p.ff(1500); if (shots > 20) break; continue; }
      await tap('#investAll'); await tap('#closeOpening'); await p.ff(8000);
    }
  }
  await p.shot('end', 55);
};
