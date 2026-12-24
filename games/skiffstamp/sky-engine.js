// Moonlight Airmail, the brisk flight: something to catch every two seconds, a stop with a gift to pick every ten,
// and a flight that never runs much past a minute however strong the plane grows. Pure rules, no screen, no dice of its own.
import {CRAFT as LEGACY_CRAFT, KEYS, readRecord as readOld, restore as restoreOld, step as stepOld, snapshot} from './flight-engine.js';
export {KEYS};
// Career prices belong to the brisk flight, not the preserved classic/daily rules.
export const CRAFT = LEGACY_CRAFT.map((c, i) => ({...c, need: [0, 900, 2400, 5000, 9000, 16000][i], fee: [0, 80, 180, 350, 650, 1000][i]}));
const ENTRY = [400, 1100, 2600, 5200, 9000, 15000], ROUTE = [900, 2400, 5000, 9000, 16000, 26000], MAIL = [3, 5, 7, 8, 10, 12];
export const CONTRACTS = CRAFT.map((_, i) => [
  {kind: 'distance', goal: ENTRY[i], reward: 40 + i * 25},
  {kind: 'letters', goal: [6, 10, 14, 18, 24, 32][i], reward: 60 + i * 35},
  {kind: ['rings', 'climbed', 'bounces', 'rings', 'dash', 'stars'][i], goal: [8, 30, 2, 18, 10, 4][i], reward: 80 + i * 45},
  {kind: 'route', goal: ROUTE[i], mail: MAIL[i], reward: i < 5 ? CRAFT[i + 1].fee : 1500}
]);
const licenses = v => CRAFT.map((_, i) => ({stage: clamp(whole(v?.[i]?.stage), 0, 4), progress: Math.max(0, num(v?.[i]?.progress, 0))}));
export function contract(r, craft = r.craft) {
  const l = r.licenses?.[craft] || {stage: 0, progress: 0}, task = CONTRACTS[craft]?.[l.stage];
  return task ? {...task, stage: l.stage, progress: Math.min(task.goal, l.progress)} : null;
}
export function contractProgress(r, s) {
  const task = contract(r, s.craft); if (!task) return null;
  const log = s.log || {};
  const value = task.kind === 'distance' ? s.dist : task.kind === 'route' ? (s.letters >= task.mail ? s.dist : 0) : task.kind === 'letters' ? s.letters : task.kind === 'bounces' ? s.bounced : log[task.kind] || 0;
  const progress = Math.min(task.goal, ['distance', 'route'].includes(task.kind) ? Math.max(task.progress, value) : task.progress + value);
  return {...task, progress, done: progress >= task.goal};
}
// No invented direction: thermals may merely slow a descent, so source and motion are separate.
export function instruments(s) {
  const landed = s.phase === 'landed', vy = !landed && Number.isFinite(s.vy) ? s.vy : 0;
  return {altitude: Math.max(0, s.alt), vertical: vy, speed: landed ? 0 : Math.max(0, s.spd), direction: vy > .4 ? 'up' : vy < -.4 ? 'down' : 'level', source: landed ? 'ground' : s.dash > 0 ? 'dash' : s.warm > 0 ? 'thermal' : s.gust > 4 ? 'lift' : 'glide', low: s.alt < stats(s.levels, s.craft).height * .2 && vy < -.4};
}
export const STEP = 1 / 60;
export const TUNE = {cruise: 56, speedUp: 1.05, height: 62, heightUp: 1.03, sink: 6.1, sinkUp: 1.05, tire: 18, tirePow: .26, ring: 7.6, push: 7, decay: 1.6, beat: 1.6, price: 1.24, coin: 9};
// the stops of the mail route: a name, and how the sky looks there. After the last one the route goes on among the stars.
export const STOPS = [
  {id: 'village', en: 'Lantern Village', ko: '등불 마을'}, {id: 'river', en: 'Willow River', ko: '버드나무 강'}, {id: 'harbor', en: 'Quiet Harbor', ko: '고요한 항구'},
  {id: 'light', en: 'Lighthouse Isle', ko: '등대섬'}, {id: 'maple', en: 'Maple Ridge', ko: '단풍 고개'}, {id: 'windmill', en: 'Windmill Hill', ko: '풍차 언덕'},
  {id: 'snow', en: 'Snow Peaks', ko: '눈 봉우리'}, {id: 'hotspring', en: 'Steam Valley', ko: '온천 골짜기'}, {id: 'desert', en: 'Moon Dunes', ko: '달빛 사막'},
  {id: 'cloud', en: 'Cloud Pier', ko: '구름 나루'}, {id: 'aurora', en: 'Aurora Gate', ko: '오로라 문'}, {id: 'moon', en: 'Moon Post Office', ko: '달 우체국'}
];
export const stopAt = n => STOPS[Math.min(n, STOPS.length - 1)];
export const stopName = (n, lang) => { const s = stopAt(n), more = n - STOPS.length + 1; return s[lang] + (more > 0 ? ' ' + (more + 1) : ''); };
// how far the n-th stop is: 400 m, then a little further apart each time
export function stopX(n) { let x = 400, gap = 480; for (let i = 0; i < n; i++) { x += gap; gap *= i < 11 ? 1.2 : 1.12; } return Math.round(x / 10) * 10; }
// gifts of the wind, one of three at every stop, for this flight only
export const GIFTS = {
  gust: {en: ['Tailwind Sail', 'Rings push you 45% harder'], ko: ['순풍 돛', '고리가 45% 더 세게 밀어줘요']},
  feather: {en: ['Feather Wings', 'You sink 18% slower'], ko: ['깃털 날개', '18% 천천히 내려가요']},
  bag: {en: ['Big Mailbag', 'Letters pay double'], ko: ['커다란 우편 가방', '편지 값이 두 배예요']},
  wide: {en: ['Wide Rings', 'Catching is 30% easier'], ko: ['넓은 고리', '30% 더 넉넉하게 잡혀요']},
  star: {en: ['Star Whistle', 'Shooting stars come three times as often'], ko: ['별 부르는 휘파람', '별똥별이 세 배 자주 와요']},
  warm: {en: ['Warm Scarf', 'Warm air lifts twice as high'], ko: ['따뜻한 목도리', '따뜻한 바람이 두 배로 띄워줘요']},
  echo: {en: ['Echo Wind', 'Every catch pushes once more'], ko: ['메아리 바람', '잡을 때마다 한 번 더 밀어줘요']},
  birds: {en: ['Bird Friends', 'Birds catch every third thing for you'], ko: ['새 떼 친구', '세 번에 한 번은 새들이 대신 잡아요']},
  rocket: {en: ['Rocket Fuse', 'Dash right now, and longer every time'], ko: ['로켓 심지', '지금 바로 돌진하고, 돌진이 길어져요']},
  trail: {en: ['Golden Trail', 'Distance pays 50% more'], ko: ['금빛 꼬리', '날아간 거리만큼 코인이 50% 더 나와요']},
  net: {en: ['Cloud Trampoline', 'Bounce back up once when you touch down'], ko: ['구름 방방', '땅에 닿으면 한 번 튕겨 올라요']},
  ribbon: {en: ['Combo Ribbon', 'A miss no longer breaks your combo, and combos count more'], ko: ['콤보 리본', '놓쳐도 콤보가 줄지 않고 더 세져요']}
};
export const GIFT_ORDER = Object.keys(GIFTS);
// each plane brings something of its own
export const PERK = [null, {en: 'Sinks 15% slower', ko: '15% 천천히 내려가요'}, {en: 'Starts with a Cloud Trampoline', ko: '구름 방방을 달고 출발해요', gift: 'net'}, {en: 'Rings push 30% harder', ko: '고리가 30% 더 세게 밀어줘요'}, {en: 'Starts with a dash', ko: '돌진하며 출발해요'}, {en: 'Starts with a Star Whistle', ko: '별 휘파람을 불며 출발해요', gift: 'star'}];

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), num = (x, d) => Number.isFinite(x) ? x : d;
const lvl = v => Number.isInteger(v) && v > 0 ? Math.min(v, 9999) : 0;
export const levels = (v = {}) => Object.fromEntries(KEYS.map(k => [k, lvl(v[k])]));
export const price = (kind, level) => Math.round({launcher: 40, wing: 50, pilot: 60, rider: 55}[kind] * Math.pow(TUNE.price, level));
export function stats(l, craft = 0) {
  l = levels(l); const c = CRAFT[craft] || CRAFT[0];
  return {
    height: (TUNE.height + c.h * 1.2) * Math.pow(TUNE.heightUp, l.launcher), cruise: (TUNE.cruise + c.v * 1.5) * Math.pow(TUNE.speedUp, l.launcher),
    sink: TUNE.sink * (craft === 1 ? .85 : 1) / Math.pow(TUNE.sinkUp, l.wing), auto: 1 - Math.pow(.95, l.pilot), wind: (1 + .07 * l.rider) * (craft === 3 ? 1.3 : 1)
  };
}
function rnd(s) { let t = s.rng = (s.rng + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const g = (s, k) => s.gifts[k] || 0;

export function create({seed = 1, levels: l = {}, id = 1, craft = 0, pull = .8, angle = .5, first = false} = {}) {
  l = levels(l); craft = CRAFT[craft] ? craft : 0; pull = clamp(num(pull, .8), 0, 1); angle = clamp(num(angle, .5), 0, 1);
  const p = stats(l, craft);
  const s = {v: 4, id, seed: seed >>> 0, rng: seed >>> 0, first: !!first, levels: l, craft, pull, angle, phase: 'flying', t: 0, dist: 0, alt: p.height * (.72 + pull * .28), spd: p.cruise * (.9 + pull * .55), vy: 0, gust: 6 + pull * 9 + angle * 7,
    log: {rings: 0, climbed: 0, dash: 0, stars: 0}, things: [], n: 0, warmX: 260, warm: 0, combo: 0, top: 0, caught: 0, perfect: 0, missed: 0, letters: 0, coins: 0, gifts: {}, dash: craft === 4 ? 1.6 : 0, echo: 0, stop: 0, picked: 0, offer: null, bounced: 0};
  if (PERK[craft]?.gift) s.gifts[PERK[craft].gift] = 1;
  fill(s); return s;
}
function fill(s) {
  const pace = Math.min(s.spd, stats(s.levels, s.craft).cruise * 1.15);   // a dash must not leave an empty stretch behind it
  while (s.things.length < 4) {
    const last = s.things.length ? s.things[s.things.length - 1].x : s.dist, beat = TUNE.beat * (.88 + rnd(s) * .3), n = s.n++;
    const r = rnd(s), star = .05 * (1 + 2 * g(s, 'star'));
    let kind = r < star ? 'star' : r < star + .33 ? 'letter' : 'ring';
    if (n < 3) kind = n === 1 ? 'letter' : 'ring'; else if (n === 6 && s.first) kind = 'star';
    s.things.push({n, kind, x: last + Math.max(50, pace * beat) * (n === 0 ? .95 : 1)});
  }
}
// how close counts: always the same time on the clock, however fast the plane is
export function reach(s) { return {open: s.spd * .4 * (1 + .3 * g(s, 'wide')), sweet: s.spd * .12 * (1 + .3 * g(s, 'wide'))}; }
export function near(s) {
  const r = reach(s); let best = null;
  for (const t of s.things) { const d = t.x - s.dist; if (Math.abs(d) <= r.open && (!best || Math.abs(d) < Math.abs(best.d))) best = {thing: t, d, sweet: Math.abs(d) <= r.sweet}; }
  return best;
}
export const letterPay = s => Math.round((4 + 2 * s.stop) * (1 + g(s, 'bag')) * comboPay(s));
export const comboPay = s => 1 + Math.min(3, s.combo * .06 * (1 + g(s, 'ribbon')));
function take(s, t, grade, by, ev) {
  s.things.splice(s.things.indexOf(t), 1);
  s.combo++; s.top = Math.max(s.top, s.combo); s.caught++; if (grade === 'perfect') s.perfect++;
  const p = stats(s.levels, s.craft), power = (grade === 'perfect' ? 1.4 : 1) * p.wind * (1 + Math.min(.6, s.combo * .015 * (1 + g(s, 'ribbon')))); let coins = 0;
  if (s.log) { if (t.kind === 'ring') s.log.rings++; if (t.kind === 'star') s.log.stars++; }
  if (t.kind === 'ring') { s.gust += TUNE.ring * power * (1 + .45 * g(s, 'gust')); s.spd += p.cruise * .13 * Math.min(2, power); }
  else if (t.kind === 'letter') { s.letters++; coins = letterPay(s) * (grade === 'perfect' ? 2 : 1); s.coins += coins; s.gust += TUNE.ring * .4 * power; }
  else { s.dash = Math.max(s.dash, 1.7 + .8 * g(s, 'rocket')); s.gust += TUNE.ring * power; }
  if (g(s, 'echo')) s.echo = .45;
  ev.push({type: 'catch', kind: t.kind, grade, by, combo: s.combo, coins, x: t.x, n: t.n});
}
// one button: take whatever is on the plane right now. Too early or too late costs nothing.
export function tap(s) {
  const ev = []; if (s.phase !== 'flying') return ev; const o = near(s);
  if (!o) { ev.push({type: 'whiff'}); return ev; }
  take(s, o.thing, o.sweet ? 'perfect' : 'good', 'you', ev); fill(s); return ev;
}
export function step(s, dt = STEP) {
  const ev = []; if (s.phase !== 'flying') return ev; dt = clamp(dt, 0, .05);
  const p = stats(s.levels, s.craft); s.t += dt;
  const dashing = s.dash > 0; if (dashing) s.dash = Math.max(0, s.dash - dt);
  s.spd += ((dashing ? p.cruise * 2.1 : p.cruise) - s.spd) * dt * (dashing ? 5 : .55);
  if (s.echo > 0) { s.echo -= dt; if (s.echo <= 0) { s.gust += TUNE.ring * .55 * p.wind * g(s, 'echo'); s.spd += p.cruise * .07; ev.push({type: 'echo'}); } }
  // warm air every now and then, no input needed
  if (s.dist > s.warmX) { s.warm = 1.1; s.warmX += s.spd * (6.5 + rnd(s) * 4); ev.push({type: 'warm'}); }
  if (s.warm > 0) { s.warm -= dt; s.gust += 5.6 * dt * p.wind * (1 + g(s, 'warm')); }
  s.gust *= Math.exp(-TUNE.decay * dt);
  // the plane tires: a strong one still lands within about a minute, it just gets much further
  const sink = p.sink * Math.pow(.82, g(s, 'feather')) * (1 + TUNE.tirePow * Math.pow(s.t / TUNE.tire, 3) + Math.pow(s.t / 34, 6)), top = p.height * 2.1 + 40;
  s.vy = s.gust * (s.alt > top ? .15 : 1) - (dashing ? 0 : sink); s.alt += s.vy * dt; s.dist += s.spd * dt;
  if (s.log) { s.log.climbed += Math.max(0, s.vy) * dt; if (dashing) s.log.dash += dt; }
  s.coins += s.spd * dt / TUNE.coin * (1 + .5 * g(s, 'trail')) * (1 / Math.pow(1.012, s.levels.launcher));
  const r = reach(s);
  for (const t of s.things.slice()) {
    const d = t.x - s.dist;
    if (d <= 0 && dashing) { take(s, t, 'good', 'dash', ev); continue; }
    if (d < 0 && g(s, 'birds') && t.n % Math.max(1, 4 - g(s, 'birds')) === 0) { take(s, t, 'good', 'birds', ev); continue; }
    if (d < -r.open) {
      if (rnd(s) < p.auto) { take(s, t, 'good', 'pilot', ev); continue; }
      s.things.splice(s.things.indexOf(t), 1); s.missed++; if (!g(s, 'ribbon')) s.combo = Math.floor(s.combo / 2); ev.push({type: 'miss', kind: t.kind});
    }
  }
  fill(s);
  if (s.dist >= stopX(s.stop)) {
    // stops can come close together for a fast plane: a gift is offered at most every eight seconds, the rest is mail dropped in passing
    const n = s.stop++, pay = Math.round((14 + 9 * n) * comboPay(s)), gift = n === 0 || s.t - s.picked >= 8; s.coins += pay; s.gust += 5;
    if (gift) {
      s.picked = s.t; s.phase = 'pick'; s.offer = [];
      const pool = GIFT_ORDER.filter(k => !(k === 'ribbon' && g(s, k)) && !(k === 'birds' && g(s, k) > 2));
      while (s.offer.length < 3) { const k = pool[Math.floor(rnd(s) * pool.length)]; if (!s.offer.includes(k)) s.offer.push(k); }
    }
    ev.push({type: 'stop', n, coins: pay, gift});
  }
  // touching down on the very step that reaches a stop: the gift comes first, the plane is lifted off the ground for it
  if (s.alt <= 0 && s.phase === 'pick') s.alt = 1;
  if (s.alt <= 0) {
    if (g(s, 'net') > s.bounced) { s.bounced++; s.alt = 1; s.gust = Math.max(s.gust, 0) + 26; ev.push({type: 'bounce'}); }
    else { s.alt = 0; s.phase = 'landed'; s.offer = null; ev.push({type: 'land'}); }
  }
  return ev;
}
export function pick(s, i) {
  if (s.phase !== 'pick' || !s.offer?.[i]) return null;
  const k = s.offer[i]; s.gifts[k] = g(s, k) + 1; s.offer = null; s.phase = 'flying';
  if (k === 'rocket') s.dash = Math.max(s.dash, 1.7 + .8 * s.gifts.rocket);
  // what was already flying toward the plane stays; the plane gets a breath after choosing
  s.gust += 4; return k;
}
export const pay = s => Math.floor(s.coins);

// ---------------------------------------------------------------- the record (same storage key as before)
export function empty() { return {version: 4, coins: 0, levels: levels(), flights: 0, best: 0, craft: 0, unlocked: 0, next: 1, settled: 0, stops: 0, letters: 0, combo: 0, licenses: CRAFT.map(() => ({stage: 0, progress: 0})), checkpoint: null, last: null}; }
const whole = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.floor(v) : d;
// Reads any earlier version. A flight that was in the air under the old rules is landed for the player and paid (landedOld).
export function readRecord(v) {
  if (!v || typeof v !== 'object') return null;
  if (v.version === 4) {
    if (!v.levels || !Number.isFinite(v.coins)) return null;
    const unlocked = clamp(whole(v.unlocked), 0, CRAFT.length - 1);
    const cp = v.checkpoint && v.checkpoint.v === 4 && Array.isArray(v.checkpoint.things) && ['flying', 'pick'].includes(v.checkpoint.phase) && ['dist', 'alt', 'spd', 'gust', 'coins', 't', 'rng'].every(k => Number.isFinite(v.checkpoint[k])) && v.checkpoint.id > whole(v.settled) ? structuredClone(v.checkpoint) : null;
    if (cp?.log && (typeof cp.log !== 'object' || !['rings', 'climbed', 'dash', 'stars'].every(k => Number.isFinite(cp.log[k]) && cp.log[k] >= 0))) delete cp.log;
    return {...empty(), ...v, coins: whole(v.coins), levels: levels(v.levels), flights: whole(v.flights), best: whole(v.best), unlocked, craft: clamp(whole(v.craft), 0, unlocked), next: Math.max(1, whole(v.next, 1)), settled: whole(v.settled), stops: whole(v.stops), letters: whole(v.letters), combo: whole(v.combo), licenses: licenses(v.licenses), checkpoint: cp};
  }
  const old = readOld(v); if (!old) return null;
  const r = {...empty(), coins: old.coins, levels: levels(old.levels), flights: old.flights, best: Math.floor(old.best), craft: old.craft, unlocked: old.unlocked, next: old.next, settled: old.settled, last: null};
  const run = old.checkpoint ? restoreOld(old.checkpoint) : null;
  if (run) {
    for (let i = 0; i < 12000 && run.phase === 'flying'; i++) stepOld(run);
    const dist = Math.floor(run.distance), coins = Math.max(1, Math.floor(dist / 12)) + run.climbs * 8;
    r.coins += coins; r.best = Math.max(r.best, dist); r.flights++; r.settled = run.id; r.landedOld = {dist, coins};
  }
  while (stopX(r.stops) <= r.best) r.stops++;   // places already flown past keep their stamps
  return r;
}
export function buy(r, kind) { if (!KEYS.includes(kind)) return false; const c = price(kind, r.levels[kind]); if (r.coins < c) return false; r.coins -= c; r.levels[kind]++; return true; }
export const canUnlock = r => { const n = r.unlocked + 1, c = CRAFT[n]; return c && r.best >= c.need && (r.licenses?.[r.unlocked]?.stage || 0) >= 4 && r.coins >= c.fee ? n : 0; };
export function choose(r, id) {
  if (!CRAFT[id]) return false;
  if (id > r.unlocked) { if (id !== canUnlock(r)) return false; r.coins -= CRAFT[id].fee; r.unlocked = id; }
  r.craft = id; return true;
}
export const stampPay = n => 30 + 25 * n;
// pays the flight once; first visits to a stop also pay a stamp
export function settle(r, s) {
  if (s.phase !== 'landed' || s.id <= r.settled) return null;
  const dist = Math.floor(s.dist), earned = pay(s) + (r.flights === 0 ? 30 : 0), stamps = []; let bonus = 0;
  for (let n = r.stops; n < s.stop; n++) { stamps.push(n); bonus += stampPay(n); }
  const task = contractProgress(r, s); let certificate = null;
  r.licenses = licenses(r.licenses);
  if (task) {
    const l = r.licenses[s.craft]; l.progress = task.progress;
    if (task.done) { l.stage++; l.progress = 0; bonus += task.reward; certificate = {craft: s.craft, stage: task.stage, reward: task.reward}; }
  }
  const record = dist > r.best; r.stops = Math.max(r.stops, s.stop); r.coins += earned + bonus; r.flights++; r.best = Math.max(r.best, dist); r.letters += s.letters; r.combo = Math.max(r.combo, s.top); r.settled = s.id; r.next = Math.max(r.next, s.id + 1); r.checkpoint = null;
  return r.last = {id: s.id, dist, coins: earned, bonus, stamps, record, caught: s.caught, perfect: s.perfect, letters: s.letters, top: s.top, time: Math.round(s.t * 10) / 10, certificate};
}
