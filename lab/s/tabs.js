// open every window behind the buttons of a title or hud and take one picture of each
const G = { td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/', dd: '/dice-dungeon/', hub: '/games/' };
const T = {
  td: [['shop', '#btnShop'], ['codex', '#btnGuide'], ['map', '#btnMap'], ['set', '#btnSettings']],
  ab: [['camp', '#btnCamp'], ['codex', '#btnCodex'], ['daily', '#btnDaily'], ['set', '#btnSettings']],
  bb: [['map', '#btnMap'], ['shop', '#btnShop'], ['daily', '#btnDaily'], ['codex', '#btnCodex'], ['set', '#btnSettings']],
  sk: [['book', '#book']],
  dd: [['map', '#mapBtn'], ['daily', '#dailyBtn'], ['week', '#weekBtn'], ['ach', '#achBtn'], ['codex', '#codexBtn'], ['help', '#helpBtn'], ['set', '#setBtn']],
  hub: [['book', '#book']]
};
module.exports = async ({ open, sleep, arg }) => {
  for (const g of arg.split(',')) for (const [name, sel] of T[g]) {
    const p = await open(G[g], { wait: 3000 });
    await p.tap(sel, { wait: 1500 }); await p.shot(g + '-' + name);
    // and the rest of a long window
    const more = await p.evaluate(() => { const l = [...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.getClientRects().length); const e = l.sort((a, b) => b.clientHeight - a.clientHeight)[0] || document.scrollingElement; if (e.scrollHeight <= e.clientHeight + 40) return false; e.scrollTop = e.scrollHeight; return true; });
    if (more) { await sleep(400); await p.shot(g + '-' + name + '-end'); }
    await p.context().close();
  }
};
