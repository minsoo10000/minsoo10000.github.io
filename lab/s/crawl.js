// plays by pressing what is on screen; one picture for every screen not seen before
const URLS = { dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/' };
const PRI = {
  dd: [/playBtn/, /^#?(claim|continue|next|ok|take)/i, /die|dice|주사위/, /card/, /end|마치기|End/, /node|room/, /reward|보상/],
  td: [/btnPlay/, /summon|뽑/i, /btnWave|wave|웨이브|시작/i, /merge|합치/i, /cell|slot/, /card|pick|choice/i, /next|다음|계속|Continue/i],
  ia: [/titleGo/, /claim|받기|Collect/i, /equip|장착|Equip/i, /next|다음|계속/i, /boss|보스/i, /summon|draw|뽑/i, /up|강화|Level/i],
  ab: [/btnPlay/, /burst|폭발|Burst/i, /card|choice|pick/i, /next|다음|계속|Continue/i, /claim|받기/i],
  bb: [/btnPlay/, /card|choice|pick/i, /next|다음|계속|Continue|Next/i, /claim|받기/i],
  ns: [/#main/, /upgrade|강화|Upgrade/i, /cook|server|요리|서빙/i, /next|다음|계속|Continue|Next/i],
  sk: [/play/, /next|다음|계속|again|다시|Next/i],
};
const NOPE = /gamebox-back|#lang\b|btnLang|게임 상자|Game Box|개인정보|Privacy|^한국어|^English|초기화|지우|Reset|Erase|백업|Backup|불러오|Import|내보내|Export|share|공유|Share|Delete|삭제/i;
module.exports = async ({ open, sleep, arg, ov }) => {
  const [g, steps = '90'] = arg.split(':');
  const p = await open(URLS[g]); const seen = new Map(), used = new Map(); let shots = 0, rnd = 7;
  const R = n => (rnd = (rnd * 48271) % 2147483647) % n;
  const t0 = Date.now();
  for (let i = 0; i < +steps && shots < 34 && Date.now() - t0 < 230000; i++) {
    const s = await p.evaluate(() => {
      const out = [];
      for (const e of document.querySelectorAll('button,a[href],[role=button],[data-act],[data-action],[data-slot],[data-die],[data-i]')) {
        const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
        const st = getComputedStyle(e); if (st.visibility === 'hidden' || +st.opacity < .1 || st.pointerEvents === 'none' || e.disabled || e.getAttribute('aria-disabled') === 'true') continue;
        const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        const h = document.elementFromPoint(x, y); if (!h || !(e === h || e.contains(h))) continue;
        out.push({ k: (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').trim().split(/\s+/)[0]), t: (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 30), x, y });
      }
      return out;
    }).catch(() => []);
    const key = s.map(b => b.k).sort().filter((v, j, a) => a[j - 1] !== v).join(',');
    if (!seen.has(key) || i % 22 === 21) { seen.set(key, i); shots++; await p.shot('s' + i, 60); console.log('BTN s' + i + ' ' + s.map(b => b.k + '=' + b.t).join(' | ').slice(0, 900)); }
    const ok = s.filter(b => !NOPE.test(b.k + ' ' + b.t) && !NOPE.test(b.t));
    let pick = null;
    // mostly the way forward, now and then something else
    if (R(6)) for (const re of PRI[g]) { const m = ok.filter(b => re.test(b.k + ' ' + b.t)); if (m.length) { m.sort((a, b) => (used.get(a.k + a.t) || 0) - (used.get(b.k + b.t) || 0)); if ((used.get(m[0].k + m[0].t) || 0) < 40) { pick = m[0]; break; } } }
    if (!pick && ok.length) { const m = ok.slice().sort((a, b) => (used.get(a.k + a.t) || 0) - (used.get(b.k + b.t) || 0)); pick = m[R(Math.min(3, m.length))]; }
    if (pick) { used.set(pick.k + pick.t, (used.get(pick.k + pick.t) || 0) + 1); await p.mouse.click(pick.x, pick.y); }
    const W = await p.evaluate(() => [innerWidth, innerHeight]);
    if (g === 'bb' && !R(2)) { await p.mouse.move(W[0] / 2, W[1] * .82); await p.mouse.down(); await p.mouse.move(W[0] * (.2 + R(60) / 100), W[1] * .5, { steps: 4 }); await p.mouse.up(); }
    if ((g === 'td' || g === 'ns') && !R(2)) await p.mouse.click(W[0] * (.1 + R(80) / 100), W[1] * (.15 + R(60) / 100));
    if (g === 'sk') for (let k = 0; k < 4; k++) { await p.mouse.click(W[0] / 2, W[1] * .45); await p.ff(500); }
    await sleep(250); await p.ff(g === 'ia' || g === 'ns' || g === 'ab' ? 6000 : 2500);
  }
  await p.shot('end', 60);
};
