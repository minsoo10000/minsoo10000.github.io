// plays on further: dice dungeon, bounce brigade, campfire; and frames right after a press
const URLS = { dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/' };
module.exports = async ({ open, sleep, arg, ov }) => {
  const p = await open(URLS[arg]);
  const tap = s => p.evaluate(s => { const l = [...document.querySelectorAll(s)]; for (const e of l) { if (!e.getClientRects().length || e.disabled || e.getAttribute('aria-disabled') === 'true') continue; const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!h || !(e === h || e.contains(h))) continue; e.click(); return true; } return false; }, s).catch(() => false);
  const ids = () => p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.getClientRects().length && !b.disabled && getComputedStyle(b).visibility !== 'hidden').map(b => { const r = b.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && b.contains(h) ? (b.id ? '#' + b.id : '.' + String(b.className).split(' ')[0]) : null; }).filter(Boolean)).catch(() => []);
  const seq = async (label, n, ms) => { await p.hold(1); for (let i = 0; i < n; i++) { await p.evaluate(m => window.__step(m), ms); await p.shot(label + '-' + i, 55); } await p.hold(0); };
  const seen = new Set(); let shots = 0; const t0 = Date.now();
  const look = async i => { const l = await ids(), key = [...new Set(l)].sort().join(); if (!seen.has(key) && shots < 30) { seen.add(key); shots++; await p.shot('n' + i, 55); console.log('BTN n' + i + ' ' + l.join(' ').slice(0, 500)); } return l; };
  await tap('#playBtn, #btnPlay, #titleGo, #main'); await sleep(900); await p.ff(1500);
  if (arg === 'dd') {
    await tap('.coach button, #coachSkip'); await sleep(300);
    await tap('#autoPlace'); await seq('place', 5, 140); await sleep(1500); await p.ff(2000);
    await tap('#endBtn'); await seq('end', 6, 180); await sleep(1200); await p.ff(2500);
    let wins = 0;
    for (let i = 0; i < 260 && Date.now() - t0 < 200000; i++) {
      const l = await look(i);
      if (l.includes('#autoPlace')) { await tap('#autoPlace'); await sleep(350); await p.ff(1500); }
      else if (l.includes('.die') && l.includes('#endBtn')) { await tap('button.die'); await sleep(150); if (!(await tap('button.card'))) await tap('#endBtn'); await sleep(250); await p.ff(900); }
      else if (l.includes('#endBtn')) { await tap('#endBtn'); await sleep(500); await p.ff(2500); }
      else if (await tap('button.opt')) { if (wins++ === 0) await seq('reward', 4, 150); await sleep(600); await p.ff(1500); }
      else if (await tap('button.door, button.primary, .sheet button.big, #skipRew, #leaveShop, .sheet button')) { await sleep(600); await p.ff(1500); }
      else { await sleep(300); await p.ff(2000); }
    }
  }
  if (arg === 'bb') {
    for (let i = 0; i < 200 && Date.now() - t0 < 200000 && shots < 30; i++) {
      const l = await look(i);
      if (l.includes('#btnPause')) { const W = await p.evaluate(() => [innerWidth, innerHeight]); await p.mouse.move(W[0] / 2, W[1] * .8); await p.mouse.down(); await p.mouse.move(W[0] * (.12 + ((i * 7) % 11) * .075), W[1] * .45, { steps: 3 }); await p.mouse.up(); if (i === 3 || i === 12) await seq('shot' + i, 7, 260); await sleep(200); await p.ff(9000); }
      else if (await tap('.pick button, button.card, .choice, button.primary, .big')) { await sleep(500); await p.ff(1500); }
      else { await tap('button'); await sleep(400); await p.ff(1500); }
    }
  }
  if (arg === 'ab') {
    let picked = 0;
    for (let i = 0; i < 160 && Date.now() - t0 < 200000 && shots < 30; i++) {
      const l = await look(i);
      if (await tap('.card:not(.lock), .pick .card')) { if (!picked++) await seq('pick', 4, 150); await sleep(400); await p.ff(1200); continue; }
      if (await tap('#btnBurst')) { if (i < 4) await seq('burst', 6, 130); await sleep(200); await p.ff(2500); continue; }
      if (await tap('#btnNext, .next, button.primary')) { await sleep(700); await p.ff(1500); continue; }
      await tap('#btnLog'); await sleep(200); await p.ff(2500);
    }
  }
  if (arg === 'td') {
    await tap('#bSummon'); await sleep(200); await seq('summon', 4, 150); await tap('#bSummon'); await sleep(200); await p.ff(900); await tap('#bSummon'); await sleep(200); await p.ff(900);
    await tap('#bMergeAll, #mergeAll, [data-act="mergeAll"]'); await seq('merge', 7, 130);
    await p.shot('after', 60); console.log('BTN ' + (await ids()).join(' '));
    await tap('#callBtn'); await sleep(300); await p.ff(5000); await seq('fight', 5, 200);
    for (let i = 0; i < 40 && Date.now() - t0 < 180000; i++) { if (!(await tap('#callBtn'))) {} await p.ff(9000); const l = await look(i); if (l.some(x => /lgContinue|btnNextStage|again|retry/i.test(x))) break; }
    await p.shot('over', 60);
  }
  if (arg === 'ia') {
    await p.ff(30000); await tap('#btnMain'); await seq('train', 7, 130); await p.ff(20000); await tap('#btnMain'); await seq('train2', 4, 200);
  }
  if (arg === 'ns') {
    await p.ff(20000); await tap('[data-buy], .deskCard:not([disabled]), #upAll'); await seq('buy', 6, 140); await p.ff(15000); await p.shot('later', 60); console.log('BTN ' + (await ids()).join(' '));
  }
  await p.shot('end', 55);
};
