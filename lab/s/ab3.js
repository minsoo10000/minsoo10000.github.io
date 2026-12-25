// result, camp, codex, daily
module.exports = async ({ open, sleep }) => {
  const p = await open('/games/auto-battle/', { v: 'p' }); await p.tap('#btnPlay', { wait: 1500 });
  for (let i = 0; i < 400; i++) { const o = await p.evaluate(() => { EKUI.tick(600); const s = EKUI.state(); if (!s || s.over) return 'over'; if (s.offer && s.offer.kind === 'chest') { EKUI.pick(0); EKUI.takeChest(); return 'chest'; } if (s.phase === 'offer') EKUI.pick(0); return s.stage.id + '/' + s.wave; }); await sleep(30); if (i === 40) { await sleep(1500); await p.shot('mid'); } if (o === 'over') break; }
  await p.ff(4000); await sleep(1200); await p.shot('result'); await p.ui('result'); await p.tap('#btnResSkip', { t: 600 });
  await p.tap('#btnResCamp', { wait: 1200 }); await p.shot('camp'); await p.ui('camp'); await p.tap('#btnCampClose', { wait: 600 }); await p.tap('#btnResHome', { wait: 1500, t: 1500 }); await p.shot('home');
  await p.tap('#btnCodex', { wait: 1000 }); await p.shot('codex'); await p.tap('#btnCodexClose', { wait: 500 }); await p.tap('#btnDaily', { wait: 1200 }); await p.shot('daily');
};
