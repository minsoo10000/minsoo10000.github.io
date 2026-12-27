// landscape, computer and English: title, the running game
module.exports = async ({ open, sleep, arg }) => {
  const G = { td: ['/games/tower-defense/', '#btnPlay', ['#bSummon', '#bSummon']], ia: ['/games/idle-adventure/', '#titleGo', []], ab: ['/games/auto-battle/', '#btnPlay', []], bb: ['/games/bounce-brigade/', '#btnPlay', []], ns: ['/games/night-stall/', '#main', []], sk: ['/games/skiffstamp/', '#play', ['#launch']], dd: ['/dice-dungeon/', '#playBtn', []] };
  for (const g of arg.split('+')) for (const [v, lang] of [['l', 'ko-KR'], ['d', 'ko-KR'], ['p', 'en-US']]) { const p = await open(G[g][0], { v, lang, dpr: v === 'd' ? 1 : 2, wait: 1200 }); if (lang === 'en-US' || v === 'l') { await sleep(1500); await p.shot(g + v + 'title'); } await p.tap(G[g][1], { wait: 800 }); for (const t of G[g][2]) await p.tap(t, { wait: 500 }); await p.ff(6000); await sleep(1500); await p.shot(g + v + 'play'); if (v !== 'd') await p.ui(g + v); await p.context().close(); }
};
