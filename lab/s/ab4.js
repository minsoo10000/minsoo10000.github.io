// a whole journey with the lessons answered; pictures of level-ups, crowds, evolutions, chests, the end
module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/auto-battle/', { v: arg || 'p' }); await p.tap('#btnPlay', { wait: 500 }); let offers = 0, shots = 0, last = '', ends = 0; const t0 = Date.now();
  for (let i = 0; i < 400 && shots < 22 && Date.now() - t0 < 190000; i++) {
    const st = await p.evaluate(() => { const v = id => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }; if (v('teach')) { document.getElementById('btnFlare').click(); const l = document.getElementById('btnLog'); l && l.click(); }
      EKUI.tick(150); const s = EKUI.state(); if (!s) return {}; const f = document.getElementById('btnFlare'); if (f && !f.disabled) f.click(); const l = document.getElementById('btnLog'); if (l && !l.disabled) l.click(); return { ph: s.phase, k: s.offer && s.offer.kind, w: s.wave, st: s.stage && s.stage.id, hp: s.hp | 0, lv: s.lv, over: s.over, foes: (s.foes || s.es || []).length }; });
    const shot = async l => { await p.ff(700); await sleep(900); await p.shot(l); shots++; console.log(l, JSON.stringify(st)); };
    if (st.over || await p.vis('#result')) { await p.ff(3000); await shot('end'); await p.ui('end'); if (++ends > 1) break; await p.tap('#btnResCamp', { wait: 900 }); await p.shot('camp'); await p.tap('#btnCampClose', { wait: 400 }); await p.tap('#btnAgain', { wait: 600, t: 1500 }); continue; }
    if (st.k === 'chest') { await shot('chest'); await p.evaluate(() => { EKUI.pick(0); EKUI.takeChest(); }); continue; }
    if (st.ph === 'offer') { offers++; if ([1, 4, 8, 13, 20, 30].includes(offers)) await shot('offer' + offers); await p.evaluate(() => EKUI.pick(0)); continue; }
    if (st.st !== last && last) await shot('stage' + st.st); last = st.st; if (st.foes > 9 && i % 9 === 0) await shot('crowd' + st.foes);
  }
};
