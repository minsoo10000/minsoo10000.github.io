// the stall owner from all sides, before and after
module.exports = async ({ open, sleep }) => {
  for (const [tag, pre] of [['before', '/old'], ['after', '']]) {
    const p = await open(pre + '/games/night-stall/', { wait: 3500 });
    await p.evaluate(() => new Promise(r => { const t = setInterval(() => { if (window.NST3 && window.NST3.on) { clearInterval(t); r(); } }, 200); }));
    const ok = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 780; c.height = 300; c.style.cssText = 'position:fixed;left:0;top:0;width:390px;height:150px;z-index:9999'; document.body.appendChild(c); const d0 = document.querySelector('#panel'); if (d0 && d0.open) d0.close(); return window.NST3.poster(c, 520, 200, { chapter: 1 }, d => { [0, .9, 1.9, 2.5, 3.14].forEach((yaw, i) => d.person(60 + i * 100, 150, 1.9, { role: 'owner', id: 0, mood: 'happy', yaw, still: true })); }); });
    console.log('POSTER', tag, ok); await sleep(600); await p.shot(tag + '-cap', 92); await p.context().close();
  }
};
