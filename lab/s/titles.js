module.exports = async ({ open, arg, ov }) => {
  const G = { hub: '/games/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/', dd: '/dice-dungeon/' };
  for (const g of arg.split('+')) for (const v of (ov ? [ov] : ['p', 'l', 'd'])) { const p = await open(G[g], { v, dpr: v[0] === 'd' ? 1 : 2, wait: 5000 }); await p.shot(g + v); if (v === 'p') await p.ui(g); await p.context().close(); }
};
