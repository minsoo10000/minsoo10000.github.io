// Balance bot for 모닥불 지킴이. Plays many runs with a sensible pick strategy and a few taps per wave (--idle: never taps).
// node tools/bot.js [--stage 1] [--heat 0] [--hero k] [--camp h2d2] [--n 200] [--all] [--daily 20]
'use strict';
const T = require('../src/engine.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const RELIC_PREF = ['star', 'shell', 'feather', 'bonfire', 'boots', 'lens', 'frostheart', 'map', 'crown', 'seed', 'purse'];
function scoreChoice(st, id) {
  if (id === 'heal') return st.hp < st.maxHp * 0.6 ? 6 : 0.5;
  if (id === 'coins') return 0.4;
  if (T.RELICS[id]) return 20 - RELIC_PREF.indexOf(id);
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
//  casual (default): leaves the buttons on auto, notices a gold shield spot only some of the time and a bit late,
//                    and now and then taps a chest or heart lying far from the fire.
//  sharp (--sharp):  answers almost every shield spot quickly, and presses the two buttons itself.
//  idle (--idle):    never taps the field at all (buttons on auto).
function mulberry(a) { return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function play(key, opts) {
  opts = opts || {};
  const st = T.newRun(key, opts.carry || null); st.noEv = true;
  const r = mulberry(T.hashS(key + '/bot'));
  const care = opts.sharp ? { miss: 0.05, d0: 3, d1: 8, loot: 0.6 } : { miss: 0.4, d0: 8, d1: 22, loot: 0.25 };
  const seen = new Map(), lootSeen = new Set();
  let autoSet = false, guard = 0, nextLoot = 0;
  while (!st.over && guard++ < 300000) {
    if (st.phase === 'offer') {
      const b = bestPick(st);
      if (b.s < 2 && st.rerolls > 0) T.reroll(st); else T.pick(st, b.i);
      continue;
    }
    if (!autoSet) { if (!opts.sharp) T.setAuto(st, true); autoSet = true; }
    if (!opts.idle) {
      // shield spots: decide once per warning whether and when to tap it
      let tapped = false;
      for (const w of st.warns) {
        if (w.bx == null) continue;
        let p = seen.get(w);
        if (!p) { p = { at: st.t + care.d0 + Math.floor(r() * (care.d1 - care.d0)), skip: r() < care.miss, done: false }; seen.set(w, p); }
        if (!p.done && !p.skip && st.t >= p.at && !tapped) {
          p.done = true;
          const there = Math.hypot(st.px - w.bx, st.py - w.by) < w.br - 6, going = st.tx >= 0 && Math.hypot(st.tx - w.bx, st.ty - w.by) < w.br - 6;
          if (!there && !going) { tapped = true; T.go(st, w.bx, w.by); }
        }
      }
      if (seen.size > 200) for (const k of seen.keys()) { if (!st.warns.includes(k)) seen.delete(k); }
      // far loot: a chest, or a heart when the fire is low, now and then
      if (!tapped && st.t >= nextLoot && st.phase === 'fight' && !st.warns.some(w => w.bx != null)) {
        for (const d of st.drops) {
          if (lootSeen.has(d)) continue;
          const far = Math.hypot(d.x - T.FIREX, d.y - T.FIREY) > T.PULLR;
          const want = d.k === 'chest' || (d.k === 'heart' && st.hp < st.maxHp * 0.7);
          if (!far || !want) continue;
          lootSeen.add(d);
          if (r() < care.loot) { T.go(st, d.x, d.y); nextLoot = st.t + 60; break; }
        }
      }
      if (opts.sharp) {
        if (T.canFlare(st) && T.nearFire(st, T.BURSTR) >= 3) T.flare(st);
        if (T.canLog(st) && st.hp < st.maxHp * 0.6) T.addLog(st);
      }
    }
    T.step(st);
  }
  return st;
}
function camp(str) { const c = {}; if (str && str !== '-') str.replace(/([a-z])(\d)/g, (_, a, b) => c[a] = +b); return c; }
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
// a whole journey: start with nothing, play stages in order, spend gold on the camp between tries
function campaign(seed, opts, upTo) {
  const S = require('../src/save.js'); const d = S.defaults(); const out = []; let tries = 0, secs = 0;
  for (let no = 1; no <= (upTo || T.NSTAGES); no++) {
    let t = 0, st;
    do {
      t++; tries++;
      st = play(T.freeKey(seed * 131 + tries * 7919, no, 0, bestHero(d), d.camp), opts || {});
      secs += st.t / 30; const sum = T.summary(st); S.recordRun(d, sum);
      while (true) { const c = T.CAMP.map(x => ({ id: x.id, k: S.campCost(d, x.id) })).filter(x => x.k && x.k <= d.gold).sort((a, b) => a.k - b.k)[0]; if (!c) break; S.buyCamp(d, c.id); }
    } while (!st.won && t < 30);
    out.push({ no, tries: t, stars: st.stars });
    if (!st.won) break;
  }
  return { stages: out, tries, mins: Math.round(secs / 60), camp: T.campStr(d.camp), gold: d.goldTotal };
}
function bestHero(d) { return 'k'; }
// one journey with a fixed camp: stages in a row from 1-1, carrying the keeper, until the fire goes out or 5-8 is kept
function journey(seed, campS, opts) {
  let carry = null, no = 1, secs = 0, taps = 0, waves = 0, logMax = 0;
  for (; no <= T.NSTAGES; no++) {
    const st = play(T.freeKey(seed * 7919 + no * 101, no, 0, (opts && opts.hero) || 'k', camp(campS)), Object.assign({}, opts || {}, { carry }));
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
  while (!done && n < (maxJ || 60)) {
    n++; S.startJourney(d, bestHero(d));
    while (d.journey) {
      const j = S.journeyNext(d), o = Object.assign({}, opts || {}, { carry: j.carry });
      const st = play(T.freeKey(seed * 131 + (++stages) * 7919, j.stage, 0, j.hero, j.camp), o);
      secs += st.t / 30; const out = S.recordRun(d, T.summary(st)); buyAll(S, d);
      if (out.journeyEnd) { reach.push(out.journeyReached); campAt.push(T.campStr(d.camp)); goldAt.push(d.goldTotal); if (out.journeyDone) done = true; }
    }
  }
  return { journeys: n, done, reach, campAt, goldAt, mins: Math.round(secs / 60), stages, camp: T.campStr(d.camp), gold: d.goldTotal, stars: S.starCount(d) };
}
module.exports = { play, run, campaign, journey, journeys };
if (require.main === module) {
  const n = +arg('n', 100);
  if (arg('journey')) {
    const n2 = +arg('journey', 3);
    for (let i = 0; i < n2; i++) { const c = journeys(i + 1, { idle: !!arg('idle'), sharp: !!arg('sharp') }, +arg('max', 60)); console.log(JSON.stringify({ journeys: c.journeys, done: c.done, mins: c.mins, stages: c.stages, camp: c.camp, stars: c.stars })); console.log(' reached: ' + c.reach.join(' ')); }
  } else if (arg('campaign')) {
    const n2 = +arg('campaign', 3), upTo = +arg('upto', 40);
    for (let i = 0; i < n2; i++) { const c = campaign(i + 1, { idle: !!arg('idle'), sharp: !!arg('sharp') }, upTo); console.log(JSON.stringify({ tries: c.tries, mins: c.mins, camp: c.camp, gold: c.gold, reached: c.stages.length })); console.log(' ' + c.stages.map(x => x.no + ':' + x.tries + (x.stars ? '*' + x.stars : '')).join(' ')); }
  } else if (arg('daily')) {
    let tot = 0, wins = 0, logn = 0, hurt = 0, stars = 0, taps = 0, wv = 0, blocks = 0; const days = +arg('daily', 20);
    for (let d = 0; d < days; d++) { const dt = new Date(Date.UTC(2026, 11, 1 + d)); const k = 'D' + dt.toISOString().slice(0, 10).replace(/-/g, ''); const st = play(k, {}); tot += st.score; if (st.won) wins++; stars += st.stars; taps += st.taps; wv += Math.max(1, st.wave); blocks += st.blocks; logn += st.log.join(',').length; hurt += st.hurt; console.log(k, 'chapter', st.stageN, 'hero', st.heroId, 'won', st.won, 'wave', st.waveClear, 'score', st.score); }
    console.log("daily win", wins + "/" + days, "avg score", Math.round(tot / days), "taps per wave", (taps / wv).toFixed(1));
  } else if (arg('all')) {
    const c = arg('camp', '-');
    for (const s of [1, 4, 8, 9, 12, 16, 17, 20, 24, 25, 28, 32, 33, 36, 40]) run(s, +arg('heat', 0), arg('hero', 'k'), c, n, false, { idle: !!arg('idle'), sharp: !!arg('sharp') });
  } else run(+arg('stage', 1), +arg('heat', 0), arg('hero', 'k'), arg('camp', '-'), n, false, { idle: !!arg('idle'), sharp: !!arg('sharp') });
}
