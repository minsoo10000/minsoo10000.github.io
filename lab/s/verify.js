module.exports = async ({ open, sleep, arg }) => {
  if (arg === 'ddban') { const p = await open('/dice-dungeon/', { wait: 3000 }); await p.tap('#playBtn', { wait: 250 }); await p.shot('banner'); await sleep(2200); await p.shot('after'); return; }
  if (arg === 'tdpanel') {
    const p = await open('/games/tower-defense/', { wait: 3500 });
    await p.tap('#btnPlay', { wait: 1500 });
    for (let i = 0; i < 4; i++) await p.tap('#bSummon', { wait: 600, t: 1200 });
    const b = await p.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    let found = false;
    for (let y = b[1] + 20; y < b[1] + b[3] && !found; y += 22) for (let x = b[0] + 20; x < b[0] + b[2] && !found; x += 24) { await p.mouse.click(x, y); await sleep(40); found = await p.evaluate(() => { const m = document.getElementById('tpMerge'); return !!(m && m.getClientRects().length && !m.disabled); }); }
    await p.evaluate(() => { window.__writes = 0; new MutationObserver(l => { window.__writes += l.length; }).observe(document.getElementById('tpStats'), { childList: true }); });
    await p.tap('#bSpeed', { wait: 100, t: 800 });
    for (let i = 0; i < 6; i++) { await sleep(900); await p.shot('panel' + i); }
    console.log('WRITES ' + await p.evaluate(() => window.__writes));
    return;
  }
  if (arg === 'skres') {
    const rec = { version: 4, coins: 900, levels: { launcher: 0, wing: 0, pilot: 0, wind: 0 }, flights: 3, best: 1576, craft: 0, unlocked: 0, next: 4, settled: 3, stops: 3, letters: 12, combo: 4, licenses: [{ stage: 4, progress: 0 }], checkpoint: null, last: null };
    const p = await open('/games/skiffstamp/', { wait: 3000, init: `try{ if(!localStorage.getItem('skiffstamp-flight-v1')) localStorage.setItem('skiffstamp-flight-v1', ${JSON.stringify(JSON.stringify(rec))}) }catch(e){}` });
    await p.tap('#play', { wait: 900 }); await p.mouse.click(195, 400); await sleep(700);
    for (let i = 0; i < 40; i++) { await p.ff(20000); await sleep(300); const r = await p.evaluate(() => { const a = document.getElementById('again'); return !!(a && a.getClientRects().length && getComputedStyle(a).visibility !== 'hidden'); }); if (r) break; const c = await p.evaluate(() => { const c = document.querySelector('#cards button'); if (!c || !c.getClientRects().length) return null; const q = c.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }); if (c) await p.mouse.click(c[0], c[1]); }
    await sleep(1200); await p.shot('result'); await p.ui('result'); return;
  }
};
