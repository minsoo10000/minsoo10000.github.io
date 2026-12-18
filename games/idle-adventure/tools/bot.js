// Pacing bot for 모닥불 원정대. Plays the real rules with no screen and reports when each boss falls.
//   node tools/bot.js                 active player: checks in every 2 minutes of play
//   node tools/bot.js --idle          returns 3 times a day (morning, lunch, night) and only uses time away
//   node tools/bot.js --hours 72      how long to run
//   node tools/bot.js --home          also goes home (prestige) when progress stalls for an hour
//   node tools/bot.js --fit           prints the power at each first clear, to tune needPower
'use strict';
const IA = require('../src/engine.js'), S = require('../src/save.js'), L = require('../src/i18n.js'), D = IA.D;
L.setLang(has0('--en') ? 'en' : 'ko');
function has0(f) { return process.argv.includes(f); }
const args = process.argv.slice(2), has = f => args.includes(f), val = (f, v) => { const i = args.indexOf(f); return i >= 0 ? +args[i + 1] : v; };
const HOURS = val('--hours', has('--idle') ? 24 * 7 : 30), IDLE = has('--idle');

function pickParty(d) {
  const ids = d.order.slice(), seats = IA.seats(d), st = id => IA.heroStats(d, id, ids);
  const score = id => { const s = st(id); return s.atk / s.spd * 6 + s.hp / 8; };
  const best = role => ids.filter(id => IA.HERO[id].role === role).sort((a, b) => score(b) - score(a))[0];
  const p = [];
  ['tank', 'healer'].forEach(r => { const x = best(r); if (x) p.push(x); });
  ids.filter(id => !p.includes(id)).sort((a, b) => score(b) - score(a)).forEach(id => { if (p.length < seats) p.push(id); });
  // the tank stands in front, the healer at the back
  p.sort((a, b) => order(IA.HERO[a].role) - order(IA.HERO[b].role));
  d.party = p;
}
function order(r) { return { tank: 0, warrior: 1, bard: 2, ranger: 3, mage: 4, healer: 5 }[r]; }
const PRIO = ['tutor', 'seat', 'purse', 'drill', 'fire', 'lantern', 'cart', 'luck'];
function manage(d) {
  for (let k = 0; k < 200; k++) { const opts = PRIO.map(id => ({ id, c: IA.campCost(d, id) })).filter(o => o.c && o.c <= d.embers).sort((a, b) => a.c - b.c); if (!opts.length) break; IA.buyCamp(d, opts[0].id); }
  if (d.camp.tutor) d.tutorOn = true;
  pickParty(d); IA.autoEquip(d); IA.sellSpare(d); IA.train(d, 1000); pickParty(d);
}

const d = S.migrate(null); d.created = 1; d.lastSeen = 0; d.tut = true;
const marks = [], fit = []; let lastBest = 0, t = 0, lastGain = 0, homes = 0;
function report(tsec) {
  if (d.runBest > lastBest) lastGain = tsec;
  while (lastBest < d.runBest) {
    lastBest++;
    if (d.runBest === d.best || lastBest > d.best - 1) fit.push([lastBest, IA.power(d)]);
    if (lastBest % 10 === 0 && lastBest >= (marks.length ? marks[marks.length - 1].n : 0)) marks.push({ n: lastBest, boss: L.floorName(lastBest), h: (tsec / 3600).toFixed(2), lv: Math.max(...d.party.map(id => d.heroes[id].lv)), heroes: Object.keys(d.heroes).length, star: d.star, power: L.fmt(IA.power(d)) });
  }
  if (has('--home') && IA.canReturn(d) && tsec - lastGain > 3600) {
    IA.goHome(d); homes++; lastBest = 0; lastGain = tsec; return true;
  }
  return false;
}
if (!IDLE) {
  let G = IA.session(d); G.quiet = true;
  while (t < HOURS * 3600) {
    IA.step(G, 120); t += 120; G.log.length = 0;
    manage(d); if (report(t)) { G = IA.session(d); G.quiet = true; manage(d); }
  }
  console.log('active play, ' + HOURS + ' h');
} else {
  // three visits a day, 5 minutes each; everything else is time away
  const day = [8, 12.5, 22];
  let now = 1.7e12; d.lastSeen = now;
  for (let dd = 0; dd < HOURS / 24; dd++) {
    day.forEach(hh => {
      const at = 1.7e12 + (dd * 24 + hh) * 3600e3;
      if (at <= now) return;
      IA.away(d, at); now = at; manage(d); report((at - 1.7e12) / 1000);
      const G = IA.session(d); G.quiet = true; IA.step(G, 300); manage(d); now += 300e3; d.lastSeen = now; report((now - 1.7e12) / 1000);
    });
  }
  console.log('three visits a day, ' + HOURS / 24 + ' days');
}
console.table(marks);
if (has('--fit')) { const pts = fit.filter(p => p[0] >= 5); const n = pts.length, sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + Math.log(p[1]), 0), sxx = pts.reduce((a, p) => a + p[0] * p[0], 0), sxy = pts.reduce((a, p) => a + p[0] * Math.log(p[1]), 0); const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n; console.log('fit: power at first clear of stage n ~ ' + Math.exp(a + b).toFixed(1) + ' * ' + Math.exp(b).toFixed(4) + '^(n-1)'); console.log(pts.filter(p => p[0] % 10 === 0).map(p => p[0] + ':' + p[1]).join(' ')); }
console.log('best floor', d.best, L.floorName(Math.max(1, d.best)) + ' | trips home ' + homes + ' star ' + d.star, '| companions', Object.keys(d.heroes).length, '| gold', Math.round(d.gold), '| embers', d.embers, '| camp', JSON.stringify(d.camp));
console.log('party', d.party.map(id => L.nm(IA.HERO[id]) + ' ' + d.heroes[id].lv).join(', '), '| kills', d.kills, '| wipes', d.wipes, '| bag', d.inv.length, '| best rarity', d.rare);
console.log('tokens', d.rk.map((k, i) => L.nm(D.REGIONS[i]) + ':' + Math.floor(k / 10)).join(' '));
