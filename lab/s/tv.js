// titles and first play on odd windows: arg = games@views@lang
const G = { hub: ['/games/'], td: ['/games/tower-defense/', '#btnPlay'], ia: ['/games/idle-adventure/', '#titleGo'], ab: ['/games/auto-battle/', '#btnPlay'], bb: ['/games/bounce-brigade/', '#btnPlay'], ns: ['/games/night-stall/', '#main'], sk: ['/games/skiffstamp/', '#play'], dd: ['/dice-dungeon/', '#playBtn'] };
module.exports = async ({ open, sleep, arg }) => { const [gs, vs, lang] = arg.split('@');
  for (const g of gs.split('+')) for (const v of vs.split('+')) { const p = await open(G[g][0], { v, lang: lang === 'en' ? 'en-US' : 'ko-KR', dpr: v === 's' ? 2 : 1, wait: 3000 }); await p.shot(g + v + 'title'); if (G[g][1]) { await p.tap(G[g][1], { wait: 1500 }); await p.ff(3000); await sleep(1500); await p.shot(g + v + 'play'); } await p.context().close(); }
};
