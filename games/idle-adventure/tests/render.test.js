// Draws real fights with every companion through a strict fake canvas: any NaN/Infinity coordinate,
// unknown drawing call or thrown error fails. Also draws every hat in the portrait size. node tests/render.test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
let calls = 0, bad = [], cooldownMarks = null;
const OK = new Set(['save', 'restore', 'translate', 'scale', 'rotate', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'arcTo', 'quadraticCurveTo', 'bezierCurveTo',
  'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'drawImage', 'setTransform', 'createLinearGradient', 'createRadialGradient', 'rect', 'clip', 'measureText', 'setLineDash']);
function ctx() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k !== 'string') return undefined;
      if (!OK.has(k)) { bad.push('unknown call ' + k); return () => {}; }
      return (...a) => { if (cooldownMarks && k === 'fillRect' && t.fillStyle === 'rgba(255,220,120,.9)') cooldownMarks.push([a[0]+17,a[1]]); calls++; a.forEach((v, i) => { if (typeof v === 'number' && !isFinite(v)) bad.push(k + ' arg ' + i + ' = ' + v); });
        if (k.startsWith('create')) return grad; if (k === 'measureText') return { width: 10 }; };
    },
    set(t, k, v) { if (typeof v === 'number' && !isFinite(v)) bad.push('set ' + String(k) + ' = ' + v); if (typeof v === 'string' && /NaN|undefined/.test(v)) bad.push('set ' + String(k) + ' = ' + v); t[k] = v; return true; }
  });
}
const canvas = () => ({ width: 320, height: 200, style: {}, getContext: () => ctx(), getBoundingClientRect: () => ({ width: 320, height: 200 }), clientWidth: 320, clientHeight: 200 });
const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, addEventListener() {}, appendChild(c) { return c; }, setAttribute() {}, getAttribute() { return null; }, querySelectorAll() { return []; }, querySelector() { return null; }, innerHTML: '', textContent: '' });
const doc = { getElementById: () => Object.assign(el(), canvas()), createElement: t => t === 'canvas' ? canvas() : el(), querySelectorAll: () => [], addEventListener() {}, body: el() };
const win = { document: doc, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { hash: '', pathname: '/', href: 'https://x/' }, navigator: {},
  setTimeout: () => 0, clearTimeout() {}, addEventListener() {}, console, Math, Date, JSON, Object, Array, String, Number, Promise, Error, devicePixelRatio: 2 };
// Modern browsers use a bounded offscreen pose atlas; model tests separately check raw XYZ drawing.
win.OffscreenCanvas = function(w,h){const c=canvas();c.width=w;c.height=h;return c;};
win.window = win; vm.createContext(win); vm.runInContext(js, win, { filename: 'index.html' });
const IA = win.IA, IAR = win.IAR, IAS = win.IAS, HEROES = win.IAD.HEROES;
let pass = 0, fail = 0;
function test(name, fn) { bad = []; try { fn(); if (bad.length) throw new Error(bad.slice(0, 5).join('; ')); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '-', e.message); } }
IAR.init(canvas());
test('moonlit title renders in both motion modes and reuses its still layer', () => {
  const c = canvas(), create = doc.createElement;
  let stills = 0; doc.createElement = t => { if (t === 'canvas') stills++; return create(t); };
  try {
    IAR.setReduce(true); IAR.title(c, .1, ['bori','doto']);
    IAR.title(c, .1, ['bori','doto']);
    IAR.setReduce(false); IAR.title(c, .1, ['bori','doto']);
    if (stills !== 1) throw Error('title background painted ' + stills + ' times');
  } finally { doc.createElement = create; IAR.setReduce(false); }
});
test('painted battle art has regional and night layers, with no new canvases every frame', () => {
  const original = doc.createElement, paint = win.IALandscape.paint, marks = [];
  let made = 0;
  doc.createElement = t => { if (t === 'canvas') made++; return original(t); };
  win.IALandscape.paint = (g, reg, night, h) => { marks.push(reg.id + ':' + night + ':' + h); paint(g, reg, night, h); };
  try {
    const d = IAS.migrate(null), cv = canvas(); d.best = d.runBest = 1001;
    const G = IA.session(d);
    cv.clientWidth = 320; cv.clientHeight = 420; IAR.init(cv); IAR.setReduce(true);
    win.IAD.ORDER.forEach((k, i) => {
      IA.setFloor(G, i * 10 + 1); IAR.frame(G, 0); IAR.frame(G, .04); IAR.frame(G, .04);
    });
    IA.setFloor(G,1001); IAR.frame(G,.04); IAR.frame(G,.04);
    d.returns = 2; IA.setFloor(G,1); IAR.frame(G,.04); IAR.frame(G,.04);
    const art = marks.filter(x => x.endsWith(':0'));
    for (const id of win.IAD.ORDER.concat('path')) if (!art.includes(id + ':false:0')) throw Error('missing region ' + id + ': ' + art);
    if (!art.includes('dew:true:0')) throw Error('night did not draw its own layer');
    if (made !== marks.length || new Set(marks).size !== marks.length) throw Error('battle repaints a still layer per frame');
  } finally { doc.createElement = original; win.IALandscape.paint = paint; IAR.init(canvas()); IAR.setReduce(false); }
});
test('fractional DPR rounds both static layers before comparing their real backing sizes', () => {
  const create = doc.createElement, oldDpr = win.devicePixelRatio;
  const cv = canvas(), d = IAS.migrate(null); d.best = d.runBest = 74;
  let count = 0;
  doc.createElement = t => {
    if (t !== 'canvas') return create(t);
    const mock = canvas(); let w = 0, h = 0;
    Object.defineProperties(mock, {
      width: { get: () => w, set: x => { w = Math.trunc(x); } },
      height: { get: () => h, set: x => { h = Math.trunc(x); } }
    });
    count++; return mock;
  };
  try {
    cv.clientWidth = 312; cv.clientHeight = 413;
    for (const dpr of [1.1,1.33]) {
      win.devicePixelRatio=dpr; IAR.init(cv);
      const G=IA.session(d); IA.setFloor(G,71);
      const pre=count; IAR.frame(G,0);
      if (count-pre !== 1) throw Error('expected one continuous landscape per scale');
      for (let i=0;i<55;i++) IAR.frame(G,.014);
      if (count-pre !== 1) throw Error('fractional DPR ' + dpr + ' repainted cached scenery');
    }
  } finally { win.devicePixelRatio=oldDpr; doc.createElement=create; IAR.init(canvas()); }
});
test('wide desktop stage rasterises crisply at bounded density and reuses still layers', () => {
  const create = doc.createElement, oldDpr = win.devicePixelRatio;
  const cv = canvas(), d = IAS.migrate(null); let made = 0;
  doc.createElement = t => { if (t === 'canvas') made++; return create(t); };
  try {
    cv.clientWidth=878; cv.clientHeight=672; win.devicePixelRatio=1; IAR.init(cv);
    if (cv.width < 878 || cv.width > 1080) throw Error('desktop vector backing is undersized or unbounded');
    const G=IA.session(d), pre=made; IAR.frame(G,0); const painted=made;
    if (painted-pre !== 1) throw Error('expected exactly one continuous desktop scene');
    for(let i=0;i<60;i++) IAR.frame(G,.014);
    if(made!==painted)throw Error('desktop scene allocated a cache per frame');
    win.devicePixelRatio=3; IAR.resize();
    if(cv.width!==1080)throw Error('desktop backing must cap at 3x local width');
  } finally { win.devicePixelRatio=oldDpr; doc.createElement=create; IAR.init(canvas()); }
});

test('combat float groups use real sums, safe lanes, separate meanings and short real-time dwell', () => {
  const d = IAS.migrate(null), mage = HEROES.find(h=>h.role==='mage').id;
  d.heroes[mage] = { lv: 1, st: 1, g: { w: null, a: null, c: null } }; d.party.push(mage);
  const G = IA.session(IAS.migrate(JSON.stringify(d))), b = G.b;
  const f = (v, extra) => Object.assign({ k:'hit',side:'f',i:0,from:0,v }, extra || {});
  IAR.setReduce(false); IAR.reset(); IAR.frame(G,0);
  const packet = [f(400e9), f(500e9), f(1e12,{crit:true}), f(3.4e6,{from:2}),
    { k:'heal',i:0,from:0,v:1.2e5 }, { k:'hit',side:'h',i:0,from:0,v:1.15e12 },
    { k:'skill',i:1,role:'warrior',sig:'rush',id:'doto',r:1 },
    { k:'skill',i:0,role:'tank',sig:'bulwark',id:'bori',r:1 }];
  IAR.onEvents(G,packet); IAR.frame(G,.02,.02);
  const pk=IAR.peek();
  for (const kind of ['hit','crit','magic','heal','ward']) if (!pk.impacts.includes(kind)) throw Error('no real impact style '+kind);
  const hit=pk.numbers.find(x=>x.kind==='hit'), crit=pk.numbers.find(x=>x.kind==='crit');
  if (!hit || hit.value!==9e11 || hit.hits!==2 || hit.text!=='900B' || !crit || crit.text!=='1T!') throw Error(JSON.stringify(pk.numbers));
  if (!pk.numbers.some(x=>x.text==='+120K') || !pk.numbers.some(x=>x.text==='−1.15T')) throw Error('heal/incoming meaning');
  const bounds = ns => ns.forEach((a,i)=>{
    if (a.x<7 || a.x+a.w>353 || a.y<50-Math.max(0,Math.min(40,IAR.peek().TOP-12)) || a.y+a.h>205)   // a taller picture lends its extra sky
      throw Error('float outside lanes '+JSON.stringify(a));
    ns.slice(i+1).forEach(c=>{if (a.x<c.x+c.w && c.x<a.x+a.w && a.y<c.y+c.h && c.y<a.y+a.h) throw Error('float overdraw');});
  });
  bounds(pk.numbers);
  if (!pk.cutin || pk.labels.length !== 1) throw Error('slot 1 has the cut-in, slot 0 alone gets a local skill name');
  const incoming = pk.numbers.find(x=>x.kind==='incoming'), heal = pk.numbers.find(x=>x.kind==='heal'), label = pk.labels[0];
  const overlap = (a,b) => a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h;
  // Incoming damage owns the default row. The heal's first free alternative would cover the same slot's skill name.
  if (!incoming || !heal) throw Error('same-slot fixture missing heal or damage');
  for(const actor of pk.actors) if(overlap(label,actor)) throw Error('skill label covered a protected character');
  if (overlap(heal,label) || overlap(heal,incoming)) throw Error('heal was not routed clear of the hit and local skill name');
  for (const num of pk.numbers) for(const actor of pk.actors) if(overlap(num,actor)) throw Error('combat label covered a protected character');
  for (const a of pk.numbers) if (overlap(a,label)) throw Error('damage obscured the local skill name');
  IAR.frame(G,1.4,.1); if (!IAR.peek().numbers.length) throw Error('2x battle speed removed a real-time label');
  IAR.frame(G,0,.55); if (IAR.peek().numbers.length) throw Error('labels lingered too long');
  IAR.setReduce(true); IAR.reset(); IAR.frame(G,0); IAR.onEvents(G,[f(1e300)]); IAR.frame(G,.04,.04);
  const first=IAR.peek().numbers[0]; if (!first || first.text!=='1e300' || IAR.peek().impacts.length) throw Error('calm visual still required');
  IAR.frame(G,0,.12); if (IAR.peek().numbers[0].y!==first.y) throw Error('reduced-motion numbers moved');
  for(let i=0;i<600;i++){ IAR.onEvents(G,[f(410e9 + i,{crit:!!(i%2)})]); IAR.frame(G,.01,.01); bounds(IAR.peek().numbers); }
  if (IAR.peek().kinds.filter(k=>k==='num').length>8) throw Error('damage FX budget');
  IAR.setReduce(false);IAR.reset();
});
test('every hat and body size draws cleanly', () => {
  HEROES.forEach(h => { if (!h.hat || !(h.size > 0.8 && h.size < 1.3)) throw new Error(h.id + ' look'); [1, 30, 120].forEach(lv => IAR.drawHero(ctx(), { id: h.id, role: h.role, lv }, 54, 98, 1, 1.55)); });
  if (new Set(HEROES.map(h => h.hat)).size !== HEROES.length) throw new Error('hats not unique');
});
test('2.5: a sparkling friend draws its shimmer and glints, also with motion reduced', () => {
  let glints = 0; const g = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k === 'quadraticCurveTo' ? () => { glints++; } : k === 'measureText' ? () => ({ width: 10 }) : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const h = HEROES[0]; IAR.drawHero(g, { id: h.id, role: h.role, lv: 1 }, 54, 98, 1, 1.55); const plain = glints;
  IAR.drawHero(g, { id: h.id, role: h.role, lv: 1, shiny: true }, 54, 98, 1, 1.55); if (glints - plain < plain + 16) throw new Error('no glints: ' + (glints - plain) + ' vs ' + plain);
  IAR.setReduce(true); IAR.drawHero(ctx(), { id: h.id, role: h.role, lv: 1, shiny: true }, 54, 98, 1, 1.55); IAR.setReduce(false);
});
for (let g = 0; g < HEROES.length; g += 4) {
  const ids = HEROES.slice(g, g + 4).map(h => h.id);
  test('fight with ' + ids.join(', ') + ': skills, labels and lasting effects draw', () => {
    const d = IAS.migrate(null); d.tut = true;
    ids.forEach(id => { d.heroes[id] = { lv: 40, st: 13, g: { w: null, a: null, c: null } }; if (!d.order.includes(id)) d.order.push(id); });
    d.party = ids.slice(); d.best = d.runBest = 30; d.cur = 30; d.auto = false; d.started = true;
    const G = IA.session(d); IAR.reset();
    const seen = new Set(); let frames = 0;
    for (let i = 0; i < 1800; i++) { IA.step(G, 0.1); const ev = G.ev; G.ev = []; if (G.log) G.log.length = 0; ev.forEach(e => { if (e.k === 'skill') seen.add(e.sig); }); IAR.onEvents(G, ev); IAR.frame(G, 0.1); frames++; }
    const want = ids.map(id => win.IA.HERO[id].sig.k);
    if (want.filter(k => seen.has(k)).length < 3) throw new Error('too few skills drawn: ' + [...seen].join(','));
    if (calls < frames * 20) throw new Error('scene barely drew');
  });
}
test('2.3: a boss floor plays like a game: run-ups, slashes, spells, coins, the boss landing and skill banners', () => {
  ['warrior', 'mage'].forEach(() => {});
  [false, true].forEach(calm => {
    IAR.setReduce(calm); IAR.reset();
    const d = IAS.migrate(null); d.tut = true; const ids = ['bori', 'doto', 'saebyeok', 'morae', 'noeul'];
    ids.forEach((id, i) => { d.heroes[id] = { lv: 22, st: 9, g: { w: null, a: null, c: null } }; if (!d.order.includes(id)) d.order.push(id); });
    d.awake = { bori: 3, doto: 12 }; d.gift = { bori: { k: 'blade', t: 5 }, doto: { k: 'keen', t: 9 }, saebyeok: { k: 'spark', t: 3 } };
    d.party = ids.slice(0, 4); d.best = d.runBest = 30; d.cur = 10; d.auto = false; d.started = true;
    const G = IA.session(d); const seen = new Set(); let intro = false, cut = false, dash = false, skills = 0;
    for (let i = 0; i < 2400; i++) { IA.step(G, 0.033); const ev = G.ev; G.ev = []; if (G.log) G.log.length = 0; if (ev.some(e => e.k === 'skill')) skills++; IAR.onEvents(G, ev); IAR.frame(G, 0.033);
      const pk = IAR.peek(); pk.kinds.forEach(k => seen.add(k)); intro = intro || pk.intro; cut = cut || pk.cutin; dash = dash || pk.dash; }
    ['slash', 'puff', 'coinFly', 'num'].forEach(k => { if (!seen.has(k)) throw new Error((calm ? 'calm: ' : '') + 'no ' + k + ' in ' + [...seen].join(',')); });
    if (!intro) throw new Error('no boss arrival'); if (!cut) throw new Error('no skill banner, skills ' + skills + ' floor ' + G.b.n + ' wipes ' + d.wipes + ' clears ' + d.clears);
    if (!calm && !dash) throw new Error('warriors never ran up'); if (calm && dash) throw new Error('calm mode should not run');
    if (!seen.has('orb') && !seen.has('arrow')) throw new Error('nothing flew');
  });
  IAR.setReduce(false); IAR.reset();
});
test('2.2: a night region, the season region with its guests, and outfits draw cleanly', () => {
  const d = IAS.migrate(null); d.tut = true; d.returns = 10; ['bori', 'doto'].forEach(id => { d.heroes[id].lv = 3000; });
  win.IAD.OUTFITS.forEach((o, i) => { const h = HEROES[i % HEROES.length]; IAR.drawHero(ctx(), { id: h.id, role: h.role, lv: 60, fit: o.id }, 54, 98, 1, 1.55); });
  d.fit = { bori: 'aurora', doto: 'dawn' }; d.best = d.runBest = 100;
  const se = IA.seasonAt(Date.now()); d.cur = IA.seasonStage(se);
  ['spring', 'summer', 'autumn', 'winter', null].forEach(k => {
    IAR.setSeasonLook(k); d.cur = IA.seasonStage(se); const G = IA.session(d); if (!G.b.season) throw new Error('not in season ' + JSON.stringify([se.oi, d.cur, G.b.n, G.b.mode, G.b.place.oi]));
    for (let i = 0; i < 120; i++) { IA.step(G, 0.1); const ev = G.ev; G.ev = []; IAR.onEvents(G, ev); IAR.frame(G, 0.1); }
  });
  d.cur = 5; const G2 = IA.session(d); if (!IA.isNight(d, G2.b.place)) throw new Error('not night'); for (let i = 0; i < 60; i++) { IA.step(G2, 0.1); IAR.frame(G2, 0.1); }
  IAR.reset();
});
test('2.4: golden monsters of every kind draw, and a golden kill shows its burst', () => {
  Object.keys(win.IAD.MOBS).forEach(m => [false, true].forEach(fl => IAR.drawFoe(ctx(), { mob: m, slot: 0, golden: true, boss: false, alive: true }, 200, 150, 1, fl, 0.5)));
  const d = IAS.migrate(null); d.tut = true; const G = IA.session(d); IAR.reset();
  G.b.F.forEach(f => { f.golden = true; });
  let seen = false;
  for (let i = 0; i < 900 && !seen; i++) { IA.step(G, 0.1); const ev = G.ev; G.ev = []; IAR.onEvents(G, ev); IAR.frame(G, 0.1); if (IAR.peek().kinds.filter(k => k === 'coinFly').length >= 10) seen = true; }
  if (!seen) throw new Error('no golden coin burst');
});
test('2.4.1: a tall phone grows the sky, keeps the ground, and a full party of five stands inside the picture', () => {
  const tall = Object.assign(canvas(), { clientWidth: 370, clientHeight: 514 }); IAR.init(tall);
  const d = IAS.migrate(null); d.tut = true;
  const five = HEROES.slice(0, 5).map(h => h.id); five.forEach(id => { d.heroes[id] = { lv: 20, st: 3, g: { w: null, a: null, c: null } }; if (!d.order.includes(id)) d.order.push(id); });
  d.party = five.slice(); d.camp.seat = 1;
  const G = IA.session(d); IAR.reset();
  for (let i = 0; i < 400; i++) { IA.step(G, 0.1); const ev = G.ev; G.ev = []; IAR.onEvents(G, ev); IAR.frame(G, 0.1); }
  const pk = IAR.peek(); if (pk.H < 490 || pk.TOP !== pk.H - 210) throw new Error('tall scene ' + pk.H + '/' + pk.TOP);
  if (G.b.H.length < 5) throw new Error('only ' + G.b.H.length + ' in the fight');
  if (Math.min(...pk.heroX) < 24) throw new Error('leftmost friend at x ' + Math.min(...pk.heroX));
  IAR.init(canvas());
});
test('calm mode draws too', () => { IAR.setReduce(true); const d = IAS.migrate(null); d.tut = true; const G = IA.session(d); for (let i = 0; i < 300; i++) { IA.step(G, 0.1); const ev = G.ev; G.ev = []; IAR.onEvents(G, ev); IAR.frame(G, 0.1); } IAR.setReduce(false); });
test('choreographed strikes never alter combat, queued events or save data', () => {
  for (const calm of [false,true]) {
    const d = IAS.migrate(null); d.tut = true;
    const G = IA.session(d); IAR.reset(); IAR.setReduce(calm); IAR.frame(G,0);
    const before = JSON.stringify(G);
    IAR.onEvents(G,[{k:'act',side:'h',i:0,to:0,kind:'melee'},
      {k:'act',side:'f',i:0,to:0,kind:'melee'}, {k:'hit',side:'f',i:0,from:0,v:10}]);
    for(let i=0;i<45;i++) IAR.frame(G,1/60);
    if(JSON.stringify(G)!==before) throw Error('render mutated the game in calm='+calm);
  }
  IAR.setReduce(false); IAR.reset();
});
test('hero cooldown markers follow the painted actor through a real renderer dash', () => {
  IAR.init(canvas()); IAR.reset(); IAR.setReduce(false);
  const d=IAS.migrate(null);d.tut=true; const G=IA.session(d);
  IAR.frame(G,0); const origins=IAR.peek().heroX.slice();
  IAR.onEvents(G,[{k:'act',side:'h',i:0,to:0,kind:'melee'}]); let moved=false;
  try { for(let i=0;i<40;i++) {
    cooldownMarks=[]; IAR.frame(G,1/60);
    const actors=IAR.peek().actors;
    if(!cooldownMarks.length) throw Error('missing actor markers');
    cooldownMarks.forEach(([x,y],j)=>{
      const body=actors[j];
      // the actor's size follows how many friends share the road, and the bar keeps its place over the head
      const k=body&&body.h/107;
      if(!body || Math.abs(x-body.x-body.w/2)>1e-6 || Math.abs(y-(body.y+101*k+6-83*k))>1e-6) throw Error('detached actor marker');
      moved ||= Math.abs(x-origins[j])>16;
    });
  }} finally { cooldownMarks=null; IAR.reset(); }
  if(!moved) throw Error('fixture did not observe a dash');
});
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
