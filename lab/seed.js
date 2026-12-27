// a grown save for each game, made the way the late drivers do it
const td = { schema: 4, cleared: { s1: 1, s2: 1, s3: 1 }, stars: { s1: 3, s2: 2, s3: 1 }, best: { s1: 10 }, daily: {}, weekly: {}, codex: {}, sound: false, dmg: true, shake: true, tutorial: true, shards: 640, meta: { pow: 9, gold: 7, life: 5, luck: 4, bounty: 3, lucky: 2 }, run: null, bestStage: 14, recipes: {}, runs: 9, autoWave: false };
exports.G = {
  hub: { url: '/games/', play: null },
  td: { url: '/games/tower-defense/', play: '#btnPlay', init: `if(!localStorage.getItem('lantern-garden:v1'))localStorage.setItem('lantern-garden:v1',${JSON.stringify(JSON.stringify(td))})` },
  ab: { url: '/games/auto-battle/', play: '#btnPlay', after: () => { const d = EKUI.data(); d.tut = true; d.gold = 1840; d.cleared = 11; for (const c of EK.CAMP) d.camp[c.id] = c.id === 's' ? 1 : 6; } },
  bb: { url: '/games/bounce-brigade/', play: '#btnPlay', after: () => { const d = BBUI.data(); d.tut = true; d.candy = 1240; d.stageTop = 23; for (const k of ['power', 'balls', 'hearts', 'reroll', 'candy']) d.jshop[k] = 4; d.runs = 7; } },
  ns: { url: '/games/night-stall/', play: '#main', jump: () => NightStall._jump(9) },
  sk: { url: '/games/skiffstamp/', play: '#play', after: () => { const r = __sky.rec; for (const k in r.levels) r.levels[k] = 9; r.best = 5200; r.flights = 14; r.unlocked = 2; r.coins = 900; } },
  ia: { url: '/games/idle-adventure/', play: '#titleGo', jump: () => { const d = IAUI.d(); d.star = 400; d.embers = 60; for (let i = 0; i < 60; i++) { const G = IAUI.G(); G.quiet = true; for (let k = 0; k < 300; k++) IA.step(G, .1); IA.care(d, {}); G.quiet = false; G.ev = []; } } },
  dd: { url: '/dice-dungeon/', play: '#playBtn', init: `if(!localStorage.getItem('diceDungeon.v1'))localStorage.setItem('diceDungeon.v1',JSON.stringify({schema:7,runs:9,chainBest:13,chainRuns:6,runes:45,upg:{atk:4,hp:4,def:2,heal:1,rune:1},heroXp:{wanderer:900},stages:{'1-1':7,'1-2':3,'1-3':1,'1-4':7,'1-5':3,'1-6':1,'1-7':1,'1-8':1,'2-1':3},hero:'wanderer',muted:true,tut:true}))` },
};
