// arg = camp levels; the middle and the end of a long journey, action included
module.exports = async ({ open, sleep, arg }) => {
  const m = +(arg || 12); const p = await open('/games/auto-battle/', { v: 'p' }); await p.evaluate(m => { const d = EKUI.data(); d.tut = true; d.gold = 99999; d.cleared = 20; for (const c of EK.CAMP) d.camp[c.id] = c.id === 's' ? 2 : m; d.journey = null; }, m);
  const A = require('./_auto.js')(p, sleep, { max: 22, log: 0 }); await p.tap('#btnPlay', { wait: 700 }); let last = '', n = 0; const t0 = Date.now();
  for (let i = 0; i < 900 && A.shots < 22 && Date.now() - t0 < 215000; i++) {
    const st = await p.evaluate(() => { const v = id => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }; EKUI.tick(220); const s = EKUI.state(); if (!s) return {}; const f = document.getElementById('btnFlare'); if (f && !f.disabled) f.click(); const l = document.getElementById('btnLog'); if (l && !l.disabled) l.click(); return { ph: s.phase, k: s.offer && s.offer.kind, w: s.wave, st: s.stage && s.stage.id, hp: s.hp | 0, lv: s.lv, over: s.over, foes: (s.foes || s.es || s.en || []).length, evo: s.offer && s.offer.evo, t: Object.keys(s).join().slice(0, 0) }; });
    if (st.st !== last) { console.log(JSON.stringify(st)); last = st.st; }
    if (st.over || await p.vis('#result')) { n++; if (n <= 2 || st.st % 8 === 0) await A.shot('end' + st.st, 3000); if (await p.tap('#btnResSkip', { t: 200 })) { } if (!await p.tap('#btnAgain', { wait: 300, t: 1500 })) { await p.ui('stuck'); break; } continue; }
    if (st.k === 'chest') { if (!A.c || st.st % 5 === 0) { A.c = 1; await A.shot('chest' + st.st); } await p.evaluate(() => { EKUI.pick(0); EKUI.takeChest(); }); continue; }
    if (st.ph === 'offer') { if (!A['o' + (st.lv / 10 | 0)]) { A['o' + (st.lv / 10 | 0)] = 1; await A.shot('offerlv' + st.lv); } await p.evaluate(() => { const c = [...document.querySelectorAll('#offerCards .ocard')], k = c.findIndex(e => /진화|남음|left|evol/i.test(e.innerText)); EKUI.pick(k < 0 ? 0 : k); }); continue; }
    if (st.foes > 6 && i % 11 === 0) await A.shot('fight' + st.st + 'w' + st.w + 'lv' + st.lv, 250);
  }
};
