// opens every menu that can be reached from the first screen, and shows top and bottom of each
const URLS = { dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/' };
const MENUS = {
  dd: ['#mapBtn', '#dailyBtn', '#weekBtn', '#achBtn', '#codexBtn', '#helpBtn', '#setBtn', '#seaChip'],
  td: ['#btnShop', '#btnGuide', '#btnMap', '#btnSettings'],
  ia: ['#titleGo|[data-sheet="party"]', '#titleGo|[data-sheet="camp"]', '#titleGo|[data-sheet="codex"]', '#titleGo|[data-sheet="home"]', '#titleGo|[data-sheet="bag"]', '#titleGo|#btnSettings'],
  ab: ['#btnCamp', '#btnCodex', '#btnDaily', '#btnSettings'],
  bb: ['#btnMap', '#btnShop', '#btnDaily', '#btnCodex', '#btnSettings'],
  ns: ['#main|text=휴식|text=Take a break|text=장사 순회|text=Tour map', '#main|text=휴식|text=Take a break|text=메뉴|text=Menu book'],
  sk: ['#book'],
};
module.exports = async ({ open, sleep, arg, ov }) => {
  const p = await open(URLS[arg]);
  const url = p.url();
  const press = async sel => {
    const hit = await p.evaluate(s => {
      let e = null;
      if (s.startsWith('text=')) e = [...document.querySelectorAll('button,[role=button],summary')].find(x => x.getClientRects().length && x.innerText.replace(/\s+/g, ' ').includes(s.slice(5)));
      else e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length);
      if (!e) return false; e.click(); return true;
    }, sel);
    await sleep(500); await p.ff(900); return hit;
  };
  console.log('NAV ' + JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('button')].map(b => (b.id || '') + ':' + Object.keys(b.dataset).map(k => k + '=' + b.dataset[k]).join(',')).filter(s => s !== ':').slice(0, 60))));
  let n = 0;
  for (const path of MENUS[arg]) {
    await p.goto(url); await sleep(2200);
    let ok = true;
    for (const sel of path.split('|')) { const h = await press(sel); if (!h && !sel.startsWith('text=') && sel !== '#titleGo') { ok = false; console.log('MISS', path, sel); break; } }
    if (!ok) continue;
    const label = 'm' + (n++);
    await p.shot(label, 62);
    const more = await p.evaluate(() => { let best = null; for (const e of [document.scrollingElement, ...document.querySelectorAll('*')]) { if (e.scrollHeight > e.clientHeight + 20 && (e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY)) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden') { if (!best || e.clientHeight > best.clientHeight) best = e; } } if (!best) return false; window.__sc = best; return true; });
    if (more) for (let i = 1; i <= 2; i++) { await p.evaluate(() => { window.__sc.scrollTop += window.__sc.clientHeight * .9; }); await sleep(250); await p.shot(label + '-' + i, 58); }
  }
};
