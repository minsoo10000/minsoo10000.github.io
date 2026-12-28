// Balance bot for 내가 모닥불. Plays many runs with a sensible pick strategy (--sharp: presses the buttons well, --idle: never presses).
// node tools/bot.js [--stage 1] [--heat 0] [--hero k] [--camp h2d2] [--n 200] [--all] [--daily 20] [--journey 3] [--kind aim]
// In the game every stage after 1-1 is reached by a journey that carries the keeper (level, skills, relics) from 1-1.
//   --journey N   N players from a fresh save, journey after journey, buying camp upgrades between them
//   --all         journeys with a fixed camp (--camp): how many reach each stage and how many of those keep it
//   --stage S     S with a fresh level-1 keeper (only stage 1 is played like that in the game)
//   --kind        the journey rules: aim (default, what a new journey uses today), deep, cadence, stagger, balance, free
//   --campaign N  old name for --journey N
'use strict';
const T = require('../src/engine.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const RELIC_PREF = ['star', 'shell', 'feather', 'bonfire', 'boots', 'lens', 'frostheart', 'map', 'crown', 'seed', 'purse'];
function scoreChoice(st, id) {
  if (id === 'heal') return st.hp < st.maxHp * 0.6 ? 6 : 0.5;
  if (id === 'coins') return 0.4;
  if (id === 'ember') return 1.2;
  if (id === 'grow') return st.hp < st.maxHp * 0.6 ? 1.3 : 1;
  if (T.RELICS[id]) return 20 - RELIC_PREF.indexOf(id);
  if (!T.SK[id]) return 0;
  if (T.lvAll(st, id) >= T.MAXL) return T.SK[id].kind === 'w' ? 1.5 : 1;
  const L = T.lv(st, id), sk = T.SK[id];
  let s = 0;
  if (sk.kind === 'w') s = L ? 5 + L * 0.3 : (st.order.filter(x => T.SK[x].kind === 'w').length < 3 ? 6 : 2);
  else s = { might: 5, haste: 4.5, armor: 4, area: 3, luck: 3, regen: 3, wisdom: 2.5, hunter: 1.5 }[id] || 2;
  if (sk.kind === 'p' && st.order.filter(x => T.SK[x].kind === 'w').length < 3 && L >= 1) s *= 0.5;
  T.synHint(st, id).forEach(h => { s += h.done ? 5 : 1; });
  return s;
}
function bestPick(st) { let b = 0, bs = -1; st.offer.ch.forEach((id, i) => { const s = scoreChoice(st, id); if (s > bs) { bs = s; b = i; } }); return { i: b, s: bs }; }
// three players:
//  casual (default): leaves both buttons on auto.
//  sharp (--sharp):  presses the two buttons itself: the burst right before a marked attack lands or when foes crowd the fire.
//  idle (--idle):    never presses anything (auto off too).
function play(key, opts) {
  opts = opts || {};
  const st = T.newRun(key, opts.carry || null); st.noEv = true;
  let autoSet = false, guard = 0;
  while (!st.over && guard++ < 300000) {
    if (st.phase === 'offer') {
      const b = bestPick(st);
      if (b.s < 2 && st.rerolls > 0 && st.offer.kind !== 'chest') T.reroll(st); else T.pick(st, b.i);
      continue;
    }
    if (!autoSet) { if (!opts.sharp && !opts.idle) T.setAuto(st, true); autoSet = true; }
    if (opts.sharp) {
      if (T.canFlare(st) && (T.threat(st, 5) || T.nearFire(st, T.burstR(st)) >= 4)) T.flare(st);
      if (T.canLog(st) && st.hp < st.maxHp * 0.6) T.addLog(st);
    }
    T.step(st);
  }
  return st;
}
function camp(str) { const c = {}; if (str && str !== '-') str.replace(/([a-z])(\d+)/g, (_, a, b) => c[a] = +b); return c; }
function run(stage, heat, hero, campS, n, quiet, opts) {
  let wins = 0, waves = 0, gold = 0, secs = 0, lv = 0, syn = 0, ms = 0, logn = 0, hurt = 0, stars = 0, taps = 0, wv = 0, blocks = 0; const dist = {};
  for (let i = 0; i < n; i++) {
    const t0 = Date.now();
    const st = play(T.freeKey(1000 + i * 7919, stage, heat, hero, camp(campS)), opts || {});
    ms += Date.now() - t0;
    if (st.won) wins++; stars += st.stars; taps += st.taps; wv += Math.max(1, st.wave); blocks += st.blocks; logn += st.log.join(',').length; hurt += st.hurt; waves += st.waveClear; gold += Math.floor(st.gold); secs += st.t / 30; lv += st.lv; syn += Object.keys(st.syn).length;
    dist[st.waveClear] = (dist[st.waveClear] || 0) + 1;
  }
  const r = { stage, heat, hero, camp: campS, win: (100 * wins / n).toFixed(1) + '%', waves: (waves / n).toFixed(1), gold: Math.round(gold / n), mins: (secs / n / 60).toFixed(1), lv: (lv / n).toFixed(1), syn: (syn / n).toFixed(1), msPerRun: Math.round(ms / n), logChars: Math.round(logn / n), hurt: Math.round(hurt / n), stars: (stars / Math.max(1, wins)).toFixed(2), tapsPerWave: (taps / wv).toFixed(1), blocks: (blocks / n).toFixed(1) };
  if (!quiet) console.log(JSON.stringify(r), 'waves cleared:', JSON.stringify(dist));
  return r;
}
function bestHero(d) { return 'k'; }
// the key each kind of journey plays with (ui.js: new journeys are cadence 1, which plays aimKey)
const KINDS = { aim: T.aimKey, deep: T.deepKey, cadence: T.cadenceKey, stagger: T.staggerKey, balance: T.journeyKey, free: T.freeKey };
function kindKey(opts) {
  if (opts && opts.kind) { if (!KINDS[opts.kind]) throw Error('unknown --kind ' + opts.kind + ' (' + Object.keys(KINDS).join(', ') + ')'); return KINDS[opts.kind]; }
  return opts && opts.deep ? T.deepKey : opts && opts.cadence ? T.cadenceKey : !opts || !opts.legacy ? T.journeyKey : T.freeKey;
}
// --all: n journeys with one fixed camp; for each stage, how many journeys got there, how many kept it, the keeper's level on arrival
function stageFunnel(campS, n, opts) {
  const rows = {};
  for (let i = 0; i < n; i++) {
    let carry = null;
    for (let no = 1; no <= T.NSTAGES; no++) {
      const st = play(kindKey(opts)((1000 + i * 7919) * 7 + no * 101, no, 0, (opts && opts.hero) || 'k', camp(campS), 0), Object.assign({}, opts || {}, { carry }));
      const r = rows[no] || (rows[no] = { reached: 0, kept: 0, lvIn: 0 });
      r.reached++; r.lvIn += carry ? (T.parseCarry(carry) || {}).lv || 0 : 1; if (st.won) r.kept++;
      if (!st.won) break;
      carry = T.summary(st).next;
    }
  }
  return rows;
}
// one journey with a fixed camp: stages in a row from 1-1, carrying the keeper, until the fire goes out or 5-8 is kept
function journey(seed, campS, opts) {
  let carry = null, no = 1, secs = 0, taps = 0, waves = 0, logMax = 0;
  for (; no <= T.NSTAGES; no++) {
    const st = play((opts && opts.balance ? T.journeyKey : T.freeKey)(seed * 7919 + no * 101, no, 0, (opts && opts.hero) || 'k', camp(campS), opts && opts.week), Object.assign({}, opts || {}, { carry }));
    secs += st.t / 30; taps += st.taps; waves += Math.max(1, st.wave); logMax = Math.max(logMax, st.log.join(',').length);
    if (!st.won) break; carry = T.summary(st).next;
  }
  return { reach: no - 1, done: no > T.NSTAGES, secs, stages: Math.min(no, T.NSTAGES), tapsPerWave: taps / waves, logMax };
}
// journeys: every journey starts at 1-1 with a fresh keeper and carries the build stage to stage until the fire goes out.
// Gold is spent on the camp after every stage (cheapest first); it takes effect from the next journey, like in the game. Returns how many journeys it took to keep all 40.
function buyAll(S, d) { while (true) { const c = T.CAMP.map(x => ({ id: x.id, k: S.campCost(d, x.id) })).filter(x => x.k && x.k <= d.gold).sort((a, b) => a.k - b.k)[0]; if (!c) break; S.buyCamp(d, c.id); } }
function journeys(seed, opts, maxJ) {
  const S = require('../src/save.js'); const d = S.defaults(); const reach = [], campAt = [], goldAt = []; let secs = 0, stages = 0, n = 0, done = false;
  // opts.after: once 5-8 is kept, play this many more journeys down the endless road (reach goes past 40)
  const after = (opts && opts.after) | 0; let extra = 0;
  while ((!done || extra++ < after) && n < (maxJ || 60)) {
    n++; S.startJourney(d, bestHero(d), opts && opts.week);
    while (d.journey) {
      const j = S.journeyNext(d), o = Object.assign({}, opts || {}, { carry: j.carry });
      const st = play(kindKey(opts)(seed * 131 + (++stages) * 7919, j.stage, 0, j.hero, j.camp, j.week), o);
      secs += st.t / 30; const out = S.recordRun(d, T.summary(st)); buyAll(S, d);
      if (out.journeyDone && !done) { done = true; if (!after) { S.endJourney(d); out.journeyEnd = true; out.journeyReached = T.NSTAGES; } }
      if (d.journey && d.journey.stage > 200) { out.journeyReached = d.journey.stage - 1; S.endJourney(d); out.journeyEnd = true; }
      if (out.journeyEnd) { reach.push(out.journeyReached); campAt.push(T.campStr(d.camp) + '/a' + S.mastery(d)); goldAt.push(d.goldTotal); }
    }
  }
  return { journeys: n, done, reach, campAt, goldAt, mins: Math.round(secs / 60), stages, camp: T.campStr(d.camp), gold: d.goldTotal, stars: S.starCount(d) };
}
module.exports = { play, run, journey, journeys, stageFunnel, KINDS };
if (require.main === module) {
  const n = +arg('n', 100);
  const kind = arg('kind', 'aim');
  if (arg('campaign') && !arg('journey')) console.error('(--campaign now plays journeys: stages are one journey from 1-1 since save version 3)');
  if (arg('journey') || arg('campaign')) {
    const n2 = +(arg('journey') ? arg('journey', 3) : arg('campaign', 3));
    for (let i = 0; i < n2; i++) { const c = journeys(i + 1, { idle: !!arg('idle'), sharp: !!arg('sharp'), week: +arg('week', 0), kind }, +arg('max', 60)); console.log(JSON.stringify({ journeys: c.journeys, done: c.done, mins: c.mins, stages: c.stages, camp: c.camp, stars: c.stars })); console.log(' reached: ' + c.reach.join(' ')); }
  } else if (arg('daily')) {
    let tot = 0, wins = 0, logn = 0, hurt = 0, stars = 0, taps = 0, wv = 0, blocks = 0; const days = +arg('daily', 20);
    for (let d = 0; d < days; d++) { const dt = new Date(Date.UTC(2026, 11, 1 + d)); const k = 'D' + dt.toISOString().slice(0, 10).replace(/-/g, ''); const st = play(k, {}); tot += st.score; if (st.won) wins++; stars += st.stars; taps += st.taps; wv += Math.max(1, st.wave); blocks += st.blocks; logn += st.log.join(',').length; hurt += st.hurt; console.log(k, 'chapter', st.stageN, 'hero', st.heroId, 'won', st.won, 'wave', st.waveClear, 'score', st.score); }
    console.log("daily win", wins + "/" + days, "avg score", Math.round(tot / days), "taps per wave", (taps / wv).toFixed(1));
  } else if (arg('all')) {
    const c = arg('camp', '-'), nn = +arg('n', 40), rows = stageFunnel(c, nn, { idle: !!arg('idle'), sharp: !!arg('sharp'), hero: arg('hero', 'k'), kind });
    console.log('journeys from 1-1 with camp ' + c + ' (' + kind + '), ' + nn + ' each: reached = got to the stage, kept = of those, won it');
    console.table([1, 4, 8, 9, 12, 16, 17, 20, 24, 25, 28, 32, 33, 36, 40].map(s => { const r = rows[s] || { reached: 0, kept: 0, lvIn: 0 };
      return { stage: s, reached: r.reached + '/' + nn, kept: r.reached ? (100 * r.kept / r.reached).toFixed(0) + '%' : '-', 'level on arrival': r.reached ? (r.lvIn / r.reached).toFixed(1) : '-' }; }));
  } else {
    if (+arg('stage', 1) > 1) console.error('(--stage starts a fresh level-1 keeper; the game reaches later stages only on a journey: see --all and --journey)');
    run(+arg('stage', 1), +arg('heat', 0), arg('hero', 'k'), arg('camp', '-'), n, false, { idle: !!arg('idle'), sharp: !!arg('sharp') });
  }
}
