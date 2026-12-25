module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/dice-dungeon/', { v: 'p' }); await p.tap('#playBtn', { wait: 1500 }); let shots = 0, last = '', turns = 0; await p.tap('button.die', { wait: 800 }); await p.shot('coach2'); await p.tap('button.card', { wait: 900 }); await p.shot('coach3'); await p.tap('#coachSkip', { t: 1000 });
  for (let i = 0; i < 260 && shots < 24; i++) {
    const st = await p.evaluate(() => { const s = DDUI.state(); return { m: s.mode, b: s.busy, ph: s.S && s.S.phase, hp: s.S && s.S.p.hp, f: s.S && s.S.floor, t: s.S && s.S.turn, st: s.S && s.S.stage }; }); const key = st.m + st.ph; if (key !== last) console.log(i, JSON.stringify(st));
    if (st.m !== 'play' && key !== last) { await p.clock.runFor(1200); await sleep(900); await p.shot(st.m + '-' + st.ph); shots++; if (shots < 12) await p.ui(key); }
    last = key;
    if (st.b) { await p.clock.runFor(600); continue; }
    if (st.ph === 'turn') { const did = await p.evaluate(() => { const S = DDUI.state().S, D = window.DD || window.DDE; const di = S.dice.findIndex(d => !d.used && !d.seal); if (di < 0) { DDUI.doEnd(); return 'end'; } for (let ci = 0; ci < S.cards.length; ci++) { const b = S.dice.map((d, i) => i).filter(i => !S.dice[i].used && D.canPlace(S, i, ci)); if (b.length) { b.sort((x, y) => S.dice[y].v - S.dice[x].v); DDUI.selectDie(b[0]); DDUI.placeOn(ci); return 'p'; } } DDUI.doEnd(); return 'end'; }).catch(e => { console.log(e.message.slice(0, 200)); return 'x'; }); await p.clock.runFor(700); if (did === 'end' && ++turns % 6 === 2) { await sleep(900); await p.shot('battle' + turns); shots++; } if (did === 'x') break; continue; }
    // any other screen: press its first bright button
    const ok = await p.evaluate(() => { const v = e => e.getClientRects().length && !e.disabled; const o = [...document.querySelectorAll('.overlay, .ov, [role=dialog]')].filter(v).pop() || document; const b = [...o.querySelectorAll('button')].filter(v).filter(e => !/menuBtn|muteBtn/.test(e.id)); const g = b.find(e => /primary|go|gold/.test(e.className)) || b[0]; if (g) { g.click(); return (g.id || g.className) + ' ' + g.innerText.slice(0, 20); } }); if (key !== last || i % 10 === 0) console.log('press', ok); await p.clock.runFor(700);
  }
};
