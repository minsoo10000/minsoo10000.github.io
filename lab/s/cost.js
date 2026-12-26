// the same moment in the old and in the new build: what one picture costs
module.exports = async ({ open, sleep, arg }) => {
  const G = { td: ['tower-defense', '#btnPlay', 'LG3'], ia: ['idle-adventure', '#titleGo', 'IA3'], ab: ['auto-battle', '#btnPlay', 'EK3'], bb: ['bounce-brigade', '#btnPlay', 'BB3'], ns: ['night-stall', '#main', 'NST3'], sk: ['skiffstamp', '#play', 'SK3'] };
  for (const old of ['/old', '']) {
    const [dir, go, h] = G[arg], p = await open(old + '/games/' + dir + '/', { v: 'p', wait: 4000 }); await p.tap(go, { wait: 2500 }); if (arg === 'sk') await p.tap('#launch', { wait: 600 }); if (await p.vis('#btnTutOk')) await p.tap('#btnTutOk', { wait: 300 });
    const r = await p.evaluate(async h => { const s = window[h].stage, out = []; for (let i = 0; i < 24; i++) { await new Promise(q => setTimeout(q, 300)); out.push(s.stats()); } const m = k => { const l = out.map(o => o[k]).filter(Number.isFinite).sort((a, b) => a - b); return l.length ? [l[0], l[l.length >> 1], l[l.length - 1]] : null; }; return { calls: m('calls'), tris: m('tris'), quads: m('quads'), geo: m('geo'), tex: m('tex'), ms: m('ms'), px: out[0].px, tier: out[0].tier }; }, h);
    console.log('@@COST ' + arg + ' ' + (old ? 'old' : 'new') + ' ' + JSON.stringify(r)); await p.context().close();
  }
};
