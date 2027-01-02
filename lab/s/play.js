// plays each game the way a first-timer would for many steps; a picture whenever the screen changes in kind
module.exports = async ({ open, sleep, arg }) => {
  const urls = { dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/' };
  const deep = arg.endsWith('+'); if (deep) arg = arg.slice(0, -1);
  const p = await open(urls[arg], { wait: 3500 });
  const seen = new Map(); let shots = 0; const t0 = Date.now();
  const vis = async sel => p.evaluate(s => {
    for (const e of document.querySelectorAll(s)) {
      const r = e.getBoundingClientRect(), st = getComputedStyle(e);
      if (r.width < 6 || r.height < 6 || st.visibility === 'hidden' || +st.opacity < .05 || e.disabled) continue;
      const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      const t = document.elementFromPoint(x, y); if (!t || !(e.contains(t) || t.contains(e))) continue;
      return { x, y, t: (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 50) };
    } return null; }, sel);
  const press = async (sel, w = 700) => { const a = await vis(sel); if (!a) return false; await p.mouse.click(a.x, a.y); await sleep(w); return a.t || sel; };
  const look = async label => {
    const sig = await p.evaluate(() => { const heads = [...document.querySelectorAll('h1,h2,h3,[role=dialog] b,#tipText,#banner')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().width).map(e => e.textContent.replace(/[0-9]+/g, '').trim().slice(0, 24)); return [...new Set(heads)].join('|'); });
    const n = seen.get(sig) || 0; seen.set(sig, n + 1);
    if (shots < (deep ? 44 : 34) && (n === 0 || (!deep && n === 6))) { shots++; await p.shot(label); }
  };
  const drag = async (x1, y1, x2, y2) => { await p.mouse.move(x1, y1); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(x1 + (x2 - x1) * i / 8, y1 + (y2 - y1) * i / 8); await sleep(30); } await p.mouse.up(); };
  const vw = await p.evaluate(() => innerWidth), vh = await p.evaluate(() => innerHeight);
  const S = {
    dd: async k => (await press('#coachNext')) || (await press('#coachSkip')) || (await press('#playBtn', 1500))
      || (await press('#ov.on .cards.pick .card:not(.no)', 1200)) || (await press('#ov.on .node:not([disabled])', 1200)) || (await press('#ov.on #againBtn, #ov.on .btn.primary, #ov.on .primary, #ov.on button:not([id*=lose]):not([id*=Close]):not(#homeBtn):not(#quitBtn)', 1200))
      || (await press('#stMap .node:not([disabled]), #map .node:not([disabled])', 1200))
      || (await press('#autoPlace', 2500)) || (await (async () => { if (await press('[data-die]:not(.used):not(.sealed)', 300)) { if (await press('[data-card]:not(.used):not(.no)', 900)) return 'die+card'; await press('#clearSelected', 100); } return false; })()) || (await press('#endBtn', 2500)),
    td: async k => (await press('#tipSkip')) || (await press('#btnPlay', 1500)) || (await press('#newStart')) || (await press('#headFull')) || (await press('#pickList > *', 900)) || (await press('#lgContinue')) || (await press('#eNext, #eRetry', 2000))
      || (await press('#tpMerge', 500)) || (k % 5 < 3 && await press('#bSummon', 500)) || (k % 11 === 7 && await press('#bKup') && await press('#kupList button:not([disabled])') && await press('#kupClose'))
      || (await press('#callBtn', 500)) || (await press('#tpClose', 300)) || (await press('#pageOv button, #wbookClose, #pResume', 500)),
    ab: async k => (await press('#btnPlay', 1500)) || (await press('#offerCards .ocard', 900)) || (await press('#btnChestTake, #btnAgain, #btnRetry, .primary:not(#btnPlay)', 1500))
      || (await press('#btnLog.teachMe', 600)) || (await press('#btnFlare', 300)) || (await press('#btnTutOk')) || (await press('#btnAuto.off, #btnAuto:not(.on)', 300) && false) || (k % 4 === 0 && await press('#btnLog', 300)) || (k === 30 && await press('#btnAuto')),
    ia: async k => (await press('#titleGo', 1500)) || (k % 5 === 4 && await (async () => { const names = ['동료', '가방', '지도', '캠프', '귀환', '도감']; const n = names[(k / 5 | 0) % 6]; const a = await p.evaluate(n => { const b = [...document.querySelectorAll('button')].find(e => e.innerText.trim() === n); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, n); if (!a) return false; await p.mouse.click(a.x, a.y); await sleep(900); await p.shot('tab-' + n + k); await press('.x, .close, [aria-label="닫기"]', 400); return 'tab'; })())
      || (await press('.modal .primary, .sheet .primary, .pop .primary, .btn-primary, .primary, .btn.big, .modal .big', 900)) || (k % 3 === 0 && await (async () => { const a = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => /^(모두 키우기|Level everyone)/.test(e.innerText.trim()) && !e.disabled); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); if (!a) return false; await p.mouse.click(a.x, a.y); await sleep(300); return 'grow'; })()) || (await press('.x, .close, [aria-label="닫기"]', 500)),
    ns: async k => (await press('#main:not([disabled])', 1200)) || (await press('#planChoices button, #rumors button, .choice:not([disabled]), [data-plan]:not([disabled])', 700)) || (k % 5 === 1 && await press('#buyAll:not([disabled]), .buyall:not([disabled]), #upAll:not([disabled])', 300))
      || (k % 3 === 0 && await (async () => { const a = await vis('.bubble, [data-guest]'); if (a) { await p.mouse.click(a.x, a.y); return 'guest'; } await p.mouse.click(vw * .5 + (k % 7 - 3) * vw * .11, vh * .42 + (k % 5) * 12); await sleep(200); return 'tapfield'; })())
      || (await press('#buyAll:not([disabled]), .buyall:not([disabled])', 300)),
    bb: async k => (await press('#btnPlay', 1500)) || (await press('.ov.on .primary, .modal .primary, .btn.primary, button.primary', 1200))
      || (await (async () => { const xs = [.2, .8, .35, .65, .5, .12, .9]; await drag(vw * .5, vh * .8, vw * xs[k % xs.length], vh * .52); await sleep(900); return 'shot'; })()),
    sk: async k => (k === 200 && await (async () => { await p.shot('res'); return false; })()) || (await press('#upAll:not([disabled])', 500) && false) || (await press('#play, #again, .primary', 1200)) || (await (async () => { await p.mouse.click(vw * .5, vh * .45); await sleep(450); return 'tap'; })()),
  }[arg];
  let last = 0;
  for (let k = 0; k < (deep ? 4000 : 400) && Date.now() - t0 < (deep ? 520000 : 215000) && shots < (deep ? 44 : 34); k++) {
    if (deep && Date.now() - last > 22000) { last = Date.now(); shots++; await p.shot('t' + String(k).padStart(4, '0')); }
    let did = false; try { did = await S(k); } catch (e) { console.log('STEPFAIL', e.message.slice(0, 120)); }
    if (k < 4 || k % 2 === 0 || !did) await look('s' + String(k).padStart(3, '0'));
    if (arg === 'bb' || arg === 'sk') await p.ff(arg === 'bb' ? (deep ? 7000 : 3500) : 700); else await p.ff(deep ? (did ? 5000 : 12000) : (did ? 1600 : 4000));
  }
  console.log('SEEN ' + [...seen.entries()].map(([k, v]) => k.slice(0, 60) + ' x' + v).join(' / '));
};
