exports.limit = 230000;
exports.runs = ['bb:phone:ko', 'ns:phone:ko', 'dd:phone:en'];
const play = {
  async bb(x) {
    const p = x.page, W = p.viewportSize().width, H = p.viewportSize().height;
    await x.tap('#btnPlay'); await x.wait(800); await x.tap('#btnSpeed'); await x.tap('#btnSpeed');
    let seed = 7;
    for (let i = 0; i < 90; i++) {
      seed = (seed * 137 + 11) % 997;
      const dx = (seed % 300) - 150;
      await p.mouse.move(W / 2, H * 0.8); await p.mouse.down(); await p.mouse.move(W / 2 + dx, H * 0.45, { steps: 4 }); if (i === 1) await x.shot('aim'); await p.mouse.up();
      await x.wait(1700);
      const bs = await x.buttons();
      const over = bs.find(b => /btnAgain/.test(b.id)); if (over) { await x.shot('over'); break; }
      const pick = bs.find(b => /pcard|pick|choice/.test(b.cls) || /btnNext/.test(b.id)); if (pick) { await x.shot('pick' + i); await x.press(pick); await x.wait(800); continue; }
      if (i % 8 === 2) await x.shot('t' + i);
    }
    await x.shot('end'); await x.list('end');
  },
  async ns(x) {
    const p = x.page;
    await x.tap('#main'); await x.wait(600);
    for (let i = 0; i < 140; i++) {
      await p.keyboard.press('q'); if (i % 6 === 3) await p.keyboard.press('b'); await x.wait(1200);
      const m = p.locator('#main'); if (await m.isVisible().catch(() => false)) { await x.shot('dialog' + i); await m.click().catch(() => {}); await x.wait(900); await x.shot('after-dialog' + i); if (i > 60) break; }
      if (i % 14 === 6) await x.shot('t' + i);
    }
    await x.shot('end'); await x.list('end');
  },
  async dd(x) {
    const p = x.page;
    await x.tap('#playBtn'); await x.wait(1200); await x.tap('#coachSkip');
    const seen = new Set();
    for (let i = 0; i < 70; i++) {
      await x.wait(900);
      const bs = await x.buttons(); const ids = bs.map(b => b.id);
      let b = bs.find(b => b.id === 'autoPlace');
      if (b) { await x.press(b); await x.wait(2600); b = (await x.buttons()).find(b => b.id === 'endBtn'); if (b) await x.press(b); await x.wait(1800); if (i % 4 === 0) await x.shot('turn' + i); continue; }
      b = bs.find(b => b.id === 'endBtn'); if (b) { await x.press(b); continue; }
      const key = bs.map(b => b.id + b.cls).join('|');
      if (!seen.has(key)) { seen.add(key); await x.shot('screen' + i); await x.list('screen' + i); }
      b = bs.find(b => /coachSkip/.test(b.id)) || bs.find(b => /rcard|reward|choice|door|relic|route/.test(b.cls)) || bs.find(b => /playBtn|continue|next|again|retry/i.test(b.id)) || bs.find(b => b.primary) || bs.filter(b => b.w > 100)[0];
      if (b) await x.press(b);
    }
    await x.shot('end');
  },
};
exports.play = async x => { await x.open(); await play[x.game](x); };
