module.exports = async ({ open, sleep, arg }) => {
  for (const old of ['/old', '']) {
    const l = old ? 'old' : 'new';
    if (arg === 'dd') { const p = await open(old + '/dice-dungeon/', { v: 'p' }); await p.tap('#playBtn', { wait: 1500 }); await p.tap('#coachSkip', { t: 1000 }).catch(() => 0);
      await p.evaluate(() => { const s = DDUI.state().S, V = Object.keys(DD.VARIANTS), C = ['blade', 'shield', 'herb', 'mirror', 'thorn', 'leech'].map(k => Object.keys(DD.CARDS).find(i => i.includes(k)) || Object.keys(DD.CARDS)[7]); s.cards = C.map((id, i) => ({ id, lv: 1 + i % 3, vt: i % 2 ? V[i % V.length] : undefined, used: false })); DDUI.render(); }); await sleep(900); await p.shot(l); await p.context().close(); }
    else { const p = await open(old + '/games/idle-adventure/', { v: 'p' }); await p.tap('#titleGo', { wait: 3000 }); await p.shot(l); await p.context().close(); }
  }
};
