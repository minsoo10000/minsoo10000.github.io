// first screens on a fresh save
const G = { hub: '/games/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/', dd: '/dice-dungeon/' };
module.exports = async ({ open, sleep, arg }) => {
  for (const g of arg.split(',')) {
    const p = await open(G[g], { wait: 4000 });
    await p.shot(g + '-first'); await p.ui(g + '-first');
    await p.context().close();
  }
};
