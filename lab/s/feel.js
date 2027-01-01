// the moments of feedback, frame by frame
module.exports = async ({ open, sleep, arg }) => {
  if (arg === 'sk') {
    const p = await open('/games/skiffstamp/', { wait: 3500 });
    await p.tap('#play', { wait: 1200 }); await p.hold(1);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && /발사|Launch/.test(b.innerText)); b && b.click(); });
    for (let i = 0; i < 34; i++) { await p.evaluate(() => window.__step(100)); if (i > 6) await p.shot('fly' + i, 60); }
  }
  if (arg === 'ia') {
    const p = await open('/games/idle-adventure/', { wait: 3500 });
    await p.tap('#titleGo', { wait: 1500 }); await p.hold(1);
    let last = '', n = 0;
    for (let i = 0; i < 260 && n < 26; i++) {
      await p.evaluate(() => window.__step(250));
      const s = await p.evaluate(() => document.querySelector('#hStage').innerText);
      if (s !== last && last && n < 26) { for (let k = 0; k < 8; k++) { await p.shot('stage-' + s.replace(/\D/g, '') + '-' + k, 55); n++; await p.evaluate(() => window.__step(220)); } if (n >= 16) break; }
      last = s;
    }
  }
  if (arg === 'ab') {
    const p = await open('/games/auto-battle/', { wait: 3500 });
    await p.tap('#btnPlay', { wait: 1000 });
    let n = 0;
    for (let i = 0; i < 200 && n < 12; i++) {
      if (await p.vis('#offer')) { await p.tap('#offerCards button', { t: 500 }); continue; }
      if (await p.vis('#teach')) { await p.tap('.teachMe', { t: 500 }); continue; }
      await p.ff(700);
      const t = await p.evaluate(() => (document.querySelector('#nextGoal') || {}).innerText || '');
      if (/②|red ring|붉은|Burst before|폭발/.test(t)) { await p.shot('atk' + n, 70); n++; await p.ff(500); }
      else if (i % 9 === 8) { await p.shot('w' + n, 70); n++; }
    }
  }
  if (arg === 'td') {
    const p = await open('/games/tower-defense/', { wait: 3500 });
    await p.tap('#btnPlay', { wait: 1500 });
    await p.tap('#bSummon', { wait: 700 }); await p.tap('#bSummon', { wait: 900 });
    await p.hold(1); await p.shot('twin');
    // press a lantern on the board until its panel opens
    const pt = await p.evaluate(() => { const b = document.querySelector('#board').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    let open_ = false;
    for (let y = .1; y < .95 && !open_; y += .07) for (let x = .08; x < .95 && !open_; x += .09) { await p.mouse.click(pt.x + pt.w * x, pt.y + pt.h * y); await p.evaluate(() => window.__step(60)); open_ = await p.evaluate(() => document.querySelector('#towerPanel').classList.contains('on')); }
    await p.shot('panel'); await p.ui('panel');
    if (open_) { await p.evaluate(() => document.querySelector('#tpMerge').click()); for (let k = 0; k < 8; k++) { await p.evaluate(() => window.__step(90)); await p.shot('merge' + k); } }
    await p.hold(0);
  }
};
