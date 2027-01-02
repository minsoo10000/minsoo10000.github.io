// a first-time player who keeps pressing the most prominent thing: picture + buttons after each press
module.exports = async ({ open, sleep, arg }) => {
  const urls = { dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/' };
  const p = await open(urls[arg], { wait: 3500 });
  const tried = {};
  for (let k = 0; k < 14; k++) {
    const pick = await p.evaluate(tried => {
      const bad = /게임 상자|설정|도감|한국어|English|^EN$|소리|음악|처음부터|지우|초기화|개인정보|상점|야영지|지도|업적|하는 법|오늘|이번 주|우표책|그만|포기|나가기|처음 화면|타이틀|메뉴|쉬기|일시정지|❚❚|닫고 나가/;
      const list = [...document.querySelectorAll('button,[role=button]')].map(e => {
        const r = e.getBoundingClientRect(), s = getComputedStyle(e);
        if (r.width < 8 || r.height < 8 || s.visibility === 'hidden' || +s.opacity < .05 || e.disabled) return null;
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
        const t = document.elementFromPoint(x, y); if (!t || !(e.contains(t) || t.contains(e))) return null;
        const txt = (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
        if (bad.test(txt) || bad.test(e.getAttribute('aria-label') || '')) return null;
        const key = (e.id || e.className) + '|' + txt.slice(0, 20);
        return { x, y, key, txt, score: r.width * r.height / (1 + 4 * (tried[key] || 0)) ** 2 };
      }).filter(Boolean).sort((a, b) => b.score - a.score);
      return list[0] || null;
    }, tried);
    if (!pick) { await p.ff(6000); await sleep(700); await p.shot('wait' + k); await p.ui('wait' + k); continue; }
    tried[pick.key] = (tried[pick.key] || 0) + 1;
    console.log('PRESS ' + k + ' ' + pick.txt.slice(0, 60) + ' @' + Math.round(pick.x) + ',' + Math.round(pick.y));
    await p.mouse.click(pick.x, pick.y);
    await sleep(900);
    await p.shot('k' + String(k).padStart(2, '0'));
    await p.ff(2500); await sleep(500);
    await p.shot('k' + String(k).padStart(2, '0') + 'b');
    await p.ui('k' + k);
  }
};
