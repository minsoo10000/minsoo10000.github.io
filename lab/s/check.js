const URLS = { dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', ns: '/games/night-stall/', sk: '/games/skiffstamp/' };
module.exports = async ({ open, sleep, arg, ov }) => {
  const p = await open(URLS[arg]);
  const tap = s => p.evaluate(s => { for (const e of document.querySelectorAll(s)) { if (!e.getClientRects().length || e.disabled) continue; e.click(); return true; } return false; }, s).catch(() => false);
  await tap('#playBtn, #btnPlay, #titleGo, #main, #play'); await sleep(1200); await p.ff(1500);
  if (arg === 'dd') {
    await tap('#coachSkip, .coach button'); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /건너뛰기|Skip/.test(x.innerText)); if (b) b.click(); });
    p.on('console', m => { if (/^HAND/.test(m.text())) console.log(m.text()); });
    await p.evaluate(() => { const seen = new Set(); const look = () => { const h = document.getElementById('handb'), d = document.getElementById('dice'); if (h && d && h.offsetWidth) { const s = getComputedStyle(h); const k = [h.className.replace(/ h-\w+/, ''), s.position, s.flexWrap, 'diceTop' + Math.round(d.getBoundingClientRect().top / 4) * 4].join('|'); if (!seen.has(k)) { seen.add(k); console.error('HAND ' + k + ' ' + h.offsetWidth + 'x' + h.offsetHeight); } } requestAnimationFrame(look); }; look(); });
    for (let i = 0; i < 22; i++) { if (await tap('button.die:not(.used):not(:disabled)')) { await sleep(150); if (!(await tap('button.card:not(.used):not(:disabled)'))) await tap('#endBtn'); } else await tap('#endBtn'); await sleep(110); if (i % 3 === 2) await p.shot('h' + i, 60); await sleep(700); }
  }
  if (arg === 'ns') {
    for (let i = 0, n = 0; i < 40 && n < 2; i++) { if (await p.evaluate(() => !!document.getElementById('panel')?.open)) { await sleep(900); await p.shot('result' + n, 60); await tap('#shop [data-upgrade]:not([disabled]), [data-plan], [data-card]'); await sleep(250); await p.shot('picked' + n, 60); await tap('[data-plan], [data-card]'); await tap('#main'); n++; await sleep(700); await p.ff(1200); continue; } await tap('#investAll'); await p.ff(9000); }
    await tap('#pause'); await sleep(600); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.getClientRects().length && /메뉴 도감|Menu book/.test(x.innerText)); if (b) b.click(); }); await sleep(900); await p.shot('book', 60); await p.evaluate(() => { for (const e of document.querySelectorAll('#panelBody, #panel')) e.scrollTop = 9999; }); await p.shot('book-end', 60);
    await tap('#main'); await sleep(500); await tap('#main'); await sleep(700); await p.setViewportSize({ width: 320, height: 533 }); await sleep(900); await p.ff(500); await p.shot('tiny', 60);
  }
  if (arg === 'ia') {
    await tap('.dock [data-sheet="camp"]'); await sleep(1500); await p.ff(400); await p.shot('camp', 60); await p.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 30 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.getClientRects().length) e.scrollTop = e.clientHeight * .8; }); await sleep(300); await p.shot('camp2', 60);
    await tap('[data-act="close"]'); await sleep(600); for (const [w, h, l] of [[1024, 698, 'wide'], [320, 560, 'tiny']]) { await p.setViewportSize({ width: w, height: h }); await sleep(900); await p.ff(500); await p.shot(l, 60); }
  }
  if (arg === 'ab') { for (let i = 0; i < 14; i++) { await p.ff(3000); if (await p.evaluate(() => !document.getElementById('teach').classList.contains('hidden'))) break; } await sleep(500); await p.shot('teach', 60); await tap('#btnFlare'); await sleep(500); await p.ff(500); await p.shot('after', 60); }
  if (arg === 'sk') { for (let i = 0; i < 260; i++) { await tap('#gifts button, #pick button, .gift'); const W = await p.evaluate(() => [innerWidth, innerHeight]); await p.mouse.click(W[0] / 2, W[1] * .45); await p.ff(700); if (await p.evaluate(() => { const r = document.getElementById('result'); return !!r && getComputedStyle(r).display !== 'none' && getComputedStyle(r).visibility !== 'hidden' && r.getClientRects().length > 0; })) break; } await sleep(900); await p.shot('result', 70); console.log('WHY ' + await p.evaluate(() => document.getElementById('rWhy').innerText.replace(/\n/g, ' '))); }
};
