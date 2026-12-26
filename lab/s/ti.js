// titles: arg = games@views ; with "r" as third part: somebody who comes back with a run under way and a present waiting
const G = { hub: ['/games/'], td: ['/games/tower-defense/', '#btnPlay', 'lantern-garden:v1'], ia: ['/games/idle-adventure/', '#titleGo'], ab: ['/games/auto-battle/', '#btnPlay', 'ember-keeper:v1'], bb: ['/games/bounce-brigade/', '#btnPlay', 'bounce-brigade:v1'], ns: ['/games/night-stall/', '#main'], sk: ['/games/skiffstamp/', '#play'], dd: ['/dice-dungeon/', '#playBtn', 'diceDungeon.v1'] };
module.exports = async ({ open, sleep, arg }) => {
  const [gs, vs, r] = arg.split('@');
  for (const g of gs.split('+')) for (const v of vs.split('+')) { const p = await open(G[g][0], { v, dpr: /[dhwk]/.test(v) ? 1 : 2, wait: r ? 1200 : 3500, time: '2026-12-28T20:00:00+09:00', ...(module.exports.lang ? { lang: module.exports.lang } : {}) });
    if (r) { await p.tap(G[g][1], { wait: 700 }); if (g === 'td') { await p.tap('#bSummon', { wait: 300 }); } if (g === 'ab' || g === 'bb') await p.ff(4000); if (g === 'dd') { await p.tap('#coachSkip', { t: 700 }); } if (g === 'sk') { await p.tap('#launch', { wait: 50 }); for (let i = 0; i < 80; i++) { await p.ff(700); if (await p.vis('#cards button')) await p.tap('#cards button', { wait: 60 }); if (await p.vis('#result')) break; } } if (g === 'ns') { await p.evaluate(() => NightStall._jump(3)); await p.ff(2000); } if (g === 'ia') await p.ff(8000);
      await p.evaluate(() => dispatchEvent(new Event('pagehide'))); await sleep(200); const state = await p.context().storageState();
      const q = await open(G[g][0], { v, dpr: /[dhwk]/.test(v) ? 1 : 2, wait: 3500, state, time: '2026-12-29T20:00:00+09:00', init: G[g][2] ? `try{const k=${JSON.stringify(G[g][2])},d=JSON.parse(localStorage.getItem(k));if(d&&!d.__x){d.runs=3;if(k==="lantern-garden:v1"){d.shards=20;d.bestStage=2;d.cleared={s1:1}}if('chainRuns' in d)d.chainRuns=3;if('stageTop' in d)d.stageTop=3;localStorage.setItem(k,JSON.stringify(d))}}catch(e){}` : undefined });
      await q.evaluate(() => { for (const a of document.querySelectorAll('[data-gamebox-back]')) a.hidden = false; }); await sleep(600); await q.shot(g + v + 'ret'); await q.context().close();
    } else await p.shot(g + v);
    await p.context().close(); }
};
