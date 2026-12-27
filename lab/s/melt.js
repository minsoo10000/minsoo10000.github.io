module.exports = async ({ open, sleep }) => {
  const p = await open('/games/bounce-brigade/', { v: 'p' }); await p.tap('#btnPlay', { wait: 500 }); await p.tap('#btnTutOk', { t: 800 }); await sleep(3000);
  console.log(await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#1a1838;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;align-content:start;color:#fff;font:11px sans-serif'; document.body.append(d); const F = BB.FUSED; let n = 0;
    BB.FUSED_IDS.forEach((id, i) => { const c = BB3.meltBall(id, F[id].of, 190, i * .7 + .3), b = document.createElement('div'); b.textContent = id; if (c) { c.style.cssText = 'width:95px;height:95px;display:block'; b.prepend(c); n++; } d.append(b); });
    ['n', 'fire', 'ice', 'thunder', 'split', 'pierce', 'heavy', 'steam'].forEach(id => { const c = document.createElement('canvas'); c.width = c.height = 128; c.style.cssText = 'width:64px;height:64px'; BB3.icon(c.getContext('2d'), id, 128); d.append(c); }); return n; }));
  await sleep(300); await p.shot('balls');
};
