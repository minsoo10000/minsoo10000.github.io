// from a fresh title, open every menu button one at a time: a picture (and audit) of each
module.exports = async ({ open, sleep, arg }) => {
  const urls = { hub: '/games/', dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/' };
  const menus = { hub: ['#book'], dd: ['#mapBtn', '#dailyBtn', '#weekBtn', '#achBtn', '#codexBtn', '#helpBtn', '#setBtn', '#seaChip'], td: ['#btnShop', '#btnGuide', '#btnMap', '#btnSettings', '#trophy', '#seaChip'], ab: ['#btnCamp', '#btnCodex', '#btnDaily', '#btnSettings'], bb: ['#btnMap', '#btnShop', '#btnDaily', '#btnCodex', '#btnSettings', '#btnWeek'], sk: ['#book'] }[arg];
  for (const m of menus) {
    const p = await open(urls[arg], { wait: 2200 });
    if (!(await p.tap(m, { wait: 1200, t: 2500 }))) continue;
    await p.shot(m.slice(1));
    await p.evaluate(() => { const els = [...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 40 && /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.getClientRects().length); const e = els.sort((a, b) => b.clientHeight - a.clientHeight)[0]; if (e) e.scrollTop = e.scrollHeight; else window.scrollTo(0, 99999); });
    await sleep(500); await p.shot(m.slice(1) + '-end');
    await p.context().close();
  }
};
