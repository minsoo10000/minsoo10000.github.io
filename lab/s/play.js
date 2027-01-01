// a newcomer's first session: press what a player would press, take a picture whenever a new window shows up
const G = { td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/', dd: '/dice-dungeon/' };
// the first of these that can be pressed right now
const can = (p, list) => p.evaluate(list => {
  for (const sel of list) for (const e of document.querySelectorAll(sel)) {
    if (e.disabled || !e.getClientRects().length) continue;
    const s = getComputedStyle(e); if (s.visibility === 'hidden' || +s.opacity < .3 || s.pointerEvents === 'none') continue;
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const t = document.elementFromPoint(x, y); if (!t || !(e.contains(t) || t.contains(e))) continue;
    return { sel, x, y, id: e.id || e.className, text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 40) };
  }
  return null;
}, list);
const seen = (p, list) => p.evaluate(list => list.filter(sel => { const e = document.querySelector(sel); if (!e || !e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && +s.opacity > .2; }).join(' '), list);
const C = {
  td: { start: '#btnPlay', ff: 2500, windows: ['#tip', '#pickOv', '#headOv', '#legendOv', '#endOv', '#kupPanel', '#towerPanel', '#banner', '#pageOv', '#newOv'],
    press: ['#wbookClose', '#endOv #eNext', '#legendOv #lgContinue', '#pickList button', '#headOv #headSkip', '#pageList button', '#tpMerge', '#bSummon', '#callBtn', '#endOv #eNext', '#endOv #eRetry'] },
  ia: { start: '#titleGo', ff: 5000, windows: ['#ovSheet', '#ovAway', '#ovJoin', '#ovHero', '#ovPick', '#ovDone', '#ovDrill', '#toast', '#battleNotes'],
    press: ['#doneBody button', '#joinBody button', '#heroBody button', '#pickBody button', '#awayBody button', '#btnMain', '#btnRetry'] },
  ab: { start: '#btnPlay', ff: 4000, windows: ['#tut', '#offer', '#result', '#banner', '#evoMoment', '#praise', '#bossBar', '#teach', '#chestBox'],
    press: ['#btnTutOk', '#btnChestTake', '#offerCards button', '#btnLog.teachMe', '#btnFlare.teachMe', '#btnAgain', '#btnResSkip'], ready: ['#btnFlare', '#btnLog'] },
  bb: { start: '#btnPlay', ff: 2500, windows: ['#tut', '#pick', '#melt', '#ask', '#result', '#bossReadout', '#gift'],
    press: ['#btnTutOk', '#pickCards button', '#btnMelt', '#btnAdvance', '#btnAgain'], aim: '#arena' },
  ns: { start: '#main', ff: 1200, windows: ['#panel[open]', '#coach', '#notice'], press: ['#investAll', '#panel[open] #planChoices button', '#panel[open] #main'], guests: true },
  sk: { start: '#play', ff: 450, windows: ['.sheet', '#result', '.modal', 'dialog[open]', '.result', '.paused'], press: ['button#again', 'button#next'], tap: true },
  dd: { start: '#playBtn', ff: 1500, windows: ['.coach', '#banner', '.sheet', '.modal', '#ov', '.reward', '.map'],
    press: ['#coachNext', '.stCard button', '#stPlay', '.door', '.opt', '#skipRew', '#autoPlace', '#endBtn', '#upgBtn', '#upgClose', '.sheet button.primary', '#leaveBtn', '#againBtn'] }
};
module.exports = async ({ open, sleep, arg }) => {
  const [g, nStr] = arg.split('-'), c = C[g], N = +(nStr || 40);
  const MAX = 18, EVERY = Math.max(10, Math.round(N / 8));
  const p = await open(G[g], { wait: 3500 });
  await p.tap(c.start, { wait: 1500 });
  await p.shot(g + '-start'); await p.ui(g + '-start');
  let last = '', shots = 0;
  for (let i = 0; i < N; i++) {
    const w = await seen(p, c.windows), ids = await p.evaluate(() => [...document.querySelectorAll('.coach,.sheet,.modal,dialog[open],[role=dialog]')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => e.id || String(e.className)).join('|'));
    const sig = w + '/' + ids;
    if (sig !== last && shots < MAX) { await sleep(500); await p.shot(g + '-i' + i); shots++; if (shots < 8) await p.ui(g + '-i' + i); console.log('WIN ' + g + ' i' + i + ' ' + sig); last = sig; }
    else if (i % EVERY === 5) { await p.shot(g + '-i' + i); shots++; }
    let hit = await can(p, c.press);
    if (!hit && c.ready) { const r = await p.evaluate(l => l.find(s => { const e = document.querySelector(s); return e && !e.disabled && !/재충전|Recharg/i.test(e.innerText) && e.getClientRects().length; }) || null, c.ready); if (r) hit = await can(p, [r]); }
    if (hit) { console.log('PRESS ' + i + ' ' + hit.sel + ' ' + hit.text); await p.mouse.click(hit.x, hit.y); await sleep(250); }
    if (c.aim && !hit) {
      const b = await p.locator(c.aim).boundingBox().catch(() => null);
      if (b) { const x = b.x + b.width / 2, y = b.y + b.height * .9, dx = [(-60), 40, -20, 70, -80, 10][i % 6]; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y - 120, { steps: 4 }); if (i === 2) await p.shot(g + '-aiming'); await p.mouse.up(); await sleep(350); if (i === 2 || i === 9) await p.shot(g + '-flying' + i); }
    }
    if (g === 'td' && i % 3 === 2) {
      const pt = await p.evaluate(k => { const b = document.querySelector('#board').getBoundingClientRect(); return { x: b.left + b.width * (.2 + (k * 37 % 60) / 100), y: b.top + b.height * (.2 + (k * 53 % 60) / 100) }; }, i);
      await p.mouse.click(pt.x, pt.y); await sleep(300); const m = await can(p, ['#tpMerge']); if (m) { if (shots < MAX) { await p.shot(g + '-panel' + i); shots++; } await p.mouse.click(m.x, m.y); await sleep(200); }
    }
    if (c.guests) {
      const q = await p.evaluate(() => {
        if (!window.NightStall || !window.NightStall._run || document.querySelector('#panel[open]')) return null;
        const run = window.NightStall._run(), s = document.querySelector('#scene'), b = s.getBoundingClientRect(), S = window.NSTStage;
        for (const kind of ['coin', 'gull', 'guest']) for (let y = 20; y < b.height; y += 14) for (let x = 12; x < b.width; x += 14) { const h = S.hit(run, b.width, b.height, x, y); if (h && h.kind === kind) return { x: b.left + x, y: b.top + y + 6, kind }; }
        return null;
      });
      if (q) { await p.mouse.click(q.x, q.y); await sleep(200); }
    }
    if (c.tap) { const v = p.viewportSize(); if (i === 1) { await p.mouse.move(v.width / 2, v.height * .55); await p.mouse.down(); await p.mouse.move(v.width / 2 - 60, v.height * .68, { steps: 5 }); await p.shot(g + '-pull'); await p.mouse.up(); } else await p.mouse.click(v.width / 2, v.height * .45); await sleep(120); }
    await p.ff(c.ff); await sleep(120);
  }
  await p.shot(g + '-last'); await p.ui(g + '-last');
};
