// loses on purpose, and comes back the next day
const URLS = { dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/' };
module.exports = async ({ open, sleep, arg, ov }) => {
  let p = await open(URLS[arg]);
  const tap = s => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length && !x.disabled); if (!e) return false; const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!h || !e.contains(h)) return false; e.click(); return true; }, s).catch(() => false);
  const text = () => p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map(b => (b.id || b.className) + '=' + b.innerText.replace(/\s+/g, ' ').slice(0, 24)).join(' | ').slice(0, 700));
  const t0 = Date.now();
  await tap('#playBtn, #btnPlay, #titleGo'); await sleep(900); await p.ff(1500);
  if (arg === 'dd') {
    await tap('#coachSkip, .coach button'); let n = 0;
    for (let i = 0; i < 70 && Date.now() - t0 < 150000; i++) {
      const ended = await tap('#endBtn'); await sleep(ended ? 500 : 200); await p.ff(2500);
      if (!ended) { n++; await p.shot('stop' + i, 60); console.log('BTN ' + await text()); if (!(await tap('#retryBtn, #againBtn, .sheet button.primary, .sheet button'))) break; if (n > 4) break; await sleep(700); await p.ff(1500); }
    }
  }
  if (arg === 'td' || arg === 'ab') {
    for (let i = 0; i < 90 && Date.now() - t0 < 150000; i++) {
      if (arg === 'td') { await tap('#btnWave'); }
      await p.ff(8000);
      const over = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(x => x.getClientRects().length).map(x => x.innerText).join(' '); return /다시 도전|다시 시작|처음부터|Try again|Start over|Play again|처음 화면|Title|Home/.test(b) && !document.querySelector('#btnWave:not([disabled])'); }).catch(() => false);
      if (arg === 'ab') await tap('.card:not([disabled]), .pick button');
      if (over || i % 20 === 19) { await p.shot('o' + i, 60); console.log('BTN ' + await text()); if (over) { await p.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 30 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.getClientRects().length) e.scrollTop = e.scrollHeight; }); await p.shot('o' + i + 'b', 60); break; } }
    }
  }
  if (arg === 'ia' || arg === 'bb' || arg === 'ab' || arg === 'td') {
    for (let i = 0; i < 14; i++) { if (arg === 'bb') { const W = await p.evaluate(() => [innerWidth, innerHeight]); await p.mouse.move(W[0] / 2, W[1] * .8); await p.mouse.down(); await p.mouse.move(W[0] * (.25 + (i % 5) * .12), W[1] * .4, { steps: 3 }); await p.mouse.up(); await sleep(150); await p.ff(12000); await tap('.pick button, button.card'); await sleep(200); } else { await p.ff(8000); await tap('#btnMain'); } }
    await p.shot('before', 60);
    await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); });
    const state = await p.context().storageState();
    p = await open(URLS[arg], { state, time: '2027-01-02T21:00:00+09:00' });
    await sleep(800); await p.ff(1500); await p.shot('back', 62); console.log('BTN ' + await text());
    await tap('#playBtn, #btnPlay, #titleGo'); await sleep(900); await p.ff(1500); await p.shot('back2', 62); console.log('BTN ' + await text());
  }
};
