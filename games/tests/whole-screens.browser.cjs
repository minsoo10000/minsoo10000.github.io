'use strict';
// The fault that kept coming back in every round of looking at the games with fresh eyes: words and buttons cut off, covered, or past
// the edge of the window, mostly on a phone held sideways, on a low computer window and in English. The everyday screens of
// each game are gone through at those sizes and every text and button on them is measured (tests/screen-audit.js).
const A = require('assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core'), audit = require('./screen-audit.js');
const root = path.resolve(__dirname, '../..');
const srv = http.createServer((q, r) => { try { let f = path.join(root, new URL(q.url, 'http://local').pathname); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); r.setHeader('Content-Type', f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8'); r.end(fs.readFileSync(f)); } catch { r.writeHead(404).end(); } });
const VIEWS = process.env.SCREENS === 'tall' ? [['tall phone', 390, 844, 'en-US'], ['low tablet', 768, 954, 'ko-KR']] : [['phone', 390, 664, 'ko-KR'], ['phone', 390, 664, 'en-US'], ['sideways', 844, 340, 'ko-KR'], ['sideways', 844, 340, 'en-US'], ['computer', 1440, 800, 'ko-KR'], ['low window', 1366, 650, 'en-US'],
  ['portal window', 907, 510, 'en-US'], ['opened foldable', 690, 760, 'ko-KR'], ['tablet', 820, 1106, 'en-US'], ['laptop', 1536, 864, 'ko-KR'], ['big monitor', 1920, 1080, 'en-US'],
  ['small phone', 375, 553, 'en-US'], ['narrow phone', 360, 560, 'ko-KR'], ['tablet on its side', 1080, 740, 'en-US'], ['low computer', 1280, 640, 'ko-KR']];
// somebody with a run under way. The way back to the hub shows on the real site only, so it is shown here by hand; the picture of a title may lie under it, never over it
async function home(p, look) {
  await p.click('#btnPlay'); await p.waitForTimeout(500); await p.reload(); await p.waitForTimeout(500); await p.evaluate(() => { for (const a of document.querySelectorAll('[data-gamebox-back]')) a.hidden = false; }); await p.waitForTimeout(150); await look('the way back is shown');
  A.deepEqual(await p.evaluate(() => { const all = document.createElement('style'); all.textContent = '*{pointer-events:auto!important}'; document.head.append(all); const out = [...document.querySelectorAll('#title [data-gamebox-back], #title .topBar > *, #title .ttop > *, #title .hud > *')].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || r.top < 0 || r.bottom > innerHeight) return false; const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(h && (e.contains(h) || h.contains(e) && !h.matches('.art, .hero, svg, canvas'))); }).map(e => e.innerText || e.id); all.remove(); return out; }), [], 'nothing is painted over the row at the top');
}
// somebody who has played before and has today's present waiting: every door of the title stands whole beside it (round 11)
const back = key => async (p, look) => {
  await p.click('#btnPlay'); await p.waitForTimeout(500); await p.evaluate(() => dispatchEvent(new Event('pagehide'))); await p.waitForTimeout(100);
  await p.addInitScript(key => { try { const d = JSON.parse(localStorage.getItem(key)); if (d) { d.runs = 3; d.run = null; if ('stageTop' in d) d.stageTop = 2; /* 통통 원정대 shows its sixth door after the first stage */ localStorage.setItem(key, JSON.stringify(d)); } } catch (e) { /* an empty store */ } }, key); await p.reload(); await p.waitForTimeout(500);
  await p.locator('#title .gbgift button').waitFor(); await look('a present waits');
  A.deepEqual(await p.evaluate(() => { const g = document.querySelector('#title .gbgift').getBoundingClientRect(), over = b => g.left < b.right - 1 && b.left < g.right - 1 && g.top < b.bottom - 1 && b.top < g.bottom - 1; return [...document.querySelectorAll('#title button, #title .gbgift')].filter(e => { const r = e.getBoundingClientRect(), own = e.closest('.gbgift'); if (!r.width) return false; const cut = innerHeight < innerWidth && innerHeight < 430 && (own || ['btnPlay', 'btnCamp', 'btnCodex', 'btnDaily', 'btnShop', 'btnMap', 'btnSettings'].includes(e.id)) && r.bottom > innerHeight + 1; return cut || (!own && over(r)); }).map(e => e.id || e.className); }), [], 'every door stands whole beside the present');
};
const GAMES = {
  'tower-defense/': async (p, look) => { await p.click('#btnPlay'); await p.waitForTimeout(500); await look('first lesson'); A.deepEqual(await p.evaluate(() => ['#bSummon', '#bKup', '#callBtn'].filter(s => { const e = document.querySelector(s); if (!e) return true; const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.left + r.width / 2, r.bottom - 6); return r.bottom > innerHeight || !(x && e.contains(x)); })), [], 'the buttons the first lesson speaks of stand whole'); },
  // the ten stages of a chapter lie apart, and Escape leaves the page
  'tower-defense/#map': async (p, look, view) => {
    await p.click('#btnMap'); await p.waitForTimeout(400); await look('the map'); A.deepEqual(await p.evaluate(() => { const b = [...document.querySelectorAll('#maps button')].filter(e => /^(\d+-\d+|보스|Boss)/.test(e.innerText.trim())).map(e => [e.innerText.trim().slice(0, 4), e.getBoundingClientRect()]), out = []; if (b.length < 10) out.push('only ' + b.length + ' stages'); b.forEach(([n, r], i) => b.slice(i + 1).forEach(([m, q]) => { const d = Math.hypot(r.left + r.width / 2 - q.left - q.width / 2, r.top + r.height / 2 - q.top - q.height / 2); if (d < (r.width + q.width) / 2 - 1) out.push(n + ' on ' + m); })); return out; }), [], 'no stage lies on another');
    A.ok(await p.evaluate(() => { const r = document.getElementById('mapsPlay').getBoundingClientRect(); return r.height > 0 && r.bottom <= innerHeight + 1; }), 'the way in stands in the window with the map');
    if (view[1] < view[2]) A.ok(await p.evaluate(() => document.querySelector('#mapList .mapcard').getBoundingClientRect().bottom <= document.getElementById('mapsPlay').getBoundingClientRect().top + 1), 'the chosen place stands whole above the way in');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); A.ok(await p.locator('#btnPlay').isVisible(), 'Escape leaves the map');
  },
  // the settings: the way out is whole and on top, at the first line and at the last (round 14)
  'tower-defense/#settings': async (p, look) => {
    await p.evaluate(() => document.getElementById('btnSettings').click()); await p.waitForTimeout(500);
    for (const end of [false, true]) { if (end) { await p.evaluate(() => { document.querySelector('#setOv .dialog').scrollTop = 1e4; }); await p.waitForTimeout(150); }
      A.deepEqual(await p.evaluate(() => { const b = document.getElementById('sClose').getBoundingClientRect(), d = document.querySelector('#setOv .dialog').getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return [b.height >= 40, b.bottom <= Math.min(innerHeight, d.bottom) + 1, !!t && t.id === 'sClose']; }), [true, true, true], 'Close is whole' + (end ? ' at the last line' : '')); }
    await p.click('#sClose'); await p.waitForTimeout(200); await look('back at the title');
  },
  // somebody who knows the game: the row of saved layouts leaves the four big buttons whole above the edge (round 14)
  'tower-defense/#layouts': async (p, look) => {
    await p.evaluate(() => localStorage.setItem('lantern-garden:v1', JSON.stringify({ schema: 4, cleared: { s1: 1 }, stars: {}, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, tutorial: true, shards: 5, meta: {}, run: null, bestStage: 1, recipes: {}, runs: 3 }))); await p.reload(); await p.waitForTimeout(300);
    await p.click('#btnPlay'); await p.waitForTimeout(600); A.ok(await p.locator('#formationPanel').isVisible(), 'the row is there'); await look('placing');
    A.deepEqual(await p.evaluate(() => ['bSummon', 'bSummon10', 'bKup', 'callBtn'].filter(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.height && r.bottom > innerHeight - 5; })), [], 'the big buttons stand clear of the edge');
    A.ok(await p.evaluate(() => { const e = document.getElementById('pityText'); return !e.offsetWidth || e.scrollWidth <= e.clientWidth; }), 'the summon button says its third line to the end');
  },
  // a chosen lantern on a computer: its page is read to the end, no line cut in half over the buttons (round 17)
  'tower-defense/#chosen': async (p, look, view) => {
    await p.click('#btnPlay'); await p.waitForTimeout(400); await p.evaluate(() => { const st = LGUI.G.st; st.gold = 9999; for (let k = 0; k < 6; k++) LGUI.doSummon(); const r = document.getElementById('board').getBoundingClientRect(), T = LGUI.G.r.T, on = () => document.getElementById('towerPanel').classList.contains('on'); for (let y = r.top + T / 2; y < r.bottom && !on(); y += T) for (let x = r.left + T / 2; x < r.right && !on(); x += T) LGUI.boardTap(x, y); }); await p.waitForTimeout(500); await look('a chosen lantern');
    if (view[1] >= 1400 && view[2] >= 800) { A.ok(await p.locator('#towerPanel').isVisible(), 'its page is open'); A.deepEqual(await p.evaluate(() => { const e = document.getElementById('tpStats'); return e.scrollHeight - e.clientHeight > 2 ? [e.scrollHeight, e.clientHeight] : []; }), [], 'every line of it'); }
  },
  'tower-defense/#later': async (p, look) => {
    await p.evaluate(() => localStorage.setItem('lantern-garden:v1', JSON.stringify({ schema: 4, cleared: {}, stars: {}, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, tutorial: true, shards: 50000, meta: { pow: 60, gold: 60 }, run: null, bestStage: 24, recipes: {}, runs: 9 }))); await p.reload(); await p.waitForTimeout(400);
    await p.click('#btnPlay'); await p.waitForTimeout(400); A.ok(await p.locator('#headSkip').isVisible()); await look('where to begin');
  },
  // the five doors of the title: every name in one piece, every small line to its end (or none), for a new player and for one who comes back (round 16)
  'tower-defense/#doors': async (p, look) => {
    const cut = () => p.evaluate(() => [...document.querySelectorAll('#title .mode')].filter(e => e.getClientRects().length).flatMap(m => { const out = [], b = m.querySelector('b'), i = m.querySelector('i'), g = document.createRange(); g.selectNodeContents(b);
      if (b.innerText.trim().indexOf(' ') < 0 && new Set([...g.getClientRects()].map(r => Math.round(r.top))).size > 1) out.push('broken name: ' + b.innerText); if (i.getClientRects().length && i.innerText.trim() && !i.querySelector('[style*="clip-path"]') && i.scrollHeight > i.clientHeight + 6) out.push('cut line: ' + i.innerText + ' ' + [i.scrollHeight, i.clientHeight, i.clientWidth]); return out; }));
    A.deepEqual(await cut(), [], 'a new player'); await p.evaluate(() => localStorage.setItem('lantern-garden:v1', JSON.stringify({ schema: 4, cleared: { 's1-1': 1 }, stars: {}, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, tutorial: true, shards: 120, meta: {}, run: null, bestStage: 6, recipes: {}, runs: 4 }))); await p.reload(); await p.waitForTimeout(500);
    for (let k = 0; k < 6 && (await cut()).length; k++) await p.waitForTimeout(300); A.deepEqual(await cut(), [], 'somebody who comes back'); await look('the doors');
  },
  // a pair that is ready moves inside its row, which cuts what sticks out; and a small note leaves the name of a newborn lantern alone (round 16)
  'tower-defense/#ready-chip': async (p) => {
    await p.emulateMedia({ reducedMotion: 'no-preference' }); await p.click('#btnPlay'); await p.waitForTimeout(400);
    A.deepEqual(await p.evaluate(async () => { const r = document.getElementById('ready'), rail = r.closest('.lanternRail'), out = []; r.classList.add('on'); for (const k of ['recipe', 'recipe wonder']) { const c = document.createElement('button'); c.className = 'rchip ' + k; c.textContent = '★2'; r.prepend(c); let up = 0; for (let i = 0; i < 24; i++) { await new Promise(q => setTimeout(q, 50)); up = Math.max(up, rail.getBoundingClientRect().top - c.getBoundingClientRect().top); } if (getComputedStyle(rail).overflowY !== 'visible' && c.getClientRects().length && up > .6) out.push(k + ' sticks out by ' + up); c.remove(); } return out; }), [], 'the button keeps its upper edge');
    A.equal(await p.evaluate(async () => { document.getElementById('legendOv').classList.add('on'); const t = document.getElementById('toast'); t.textContent = 'x'; t.classList.add('on'); await new Promise(q => setTimeout(q, 400)); return getComputedStyle(t).opacity; }), '0', 'no note over the newborn');
  },
  // somebody coming back: the present, the start button and every door of the menu stand in the window at once, before and after it is taken
  'tower-defense/#return': async (p, look) => {
    await p.evaluate(() => localStorage.setItem('lantern-garden:v1', JSON.stringify({ schema: 4, cleared: {}, stars: {}, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, tutorial: true, shards: 120, meta: {}, run: null, bestStage: 24, recipes: {}, runs: 9 }))); await p.reload(); await p.waitForTimeout(500);
    const cut = s => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.bottom > innerHeight + 1 || r.top < -1 || r.right > innerWidth + 1); }).map(e => e.id || e.className), s);
    await p.locator('#title .gbgift button').waitFor(); await look('a present waits'); A.deepEqual(await cut('#title .gbgift,#btnPlay,#title .mode'), [], 'the present and every door stand whole');
    await p.locator('#title .gbgift button').click(); await p.waitForTimeout(400); await look('the present is taken'); A.deepEqual(await cut('#btnPlay,#title .mode'), [], 'every door stands whole after the present');
  },
  // eight kinds of lanterns going along to the next garden: no name runs into its neighbour
  'tower-defense/#carry': async (p, look) => {
    await p.click('#btnPlay'); await p.waitForTimeout(400);
    await p.evaluate(() => { const en = document.documentElement.lang === 'en', o = document.getElementById('endOv'), c = document.getElementById('carryParty'), names = en ? ['Dandelion Sniper ★5', 'Golden Honeypot ★4', 'Crescent Scythe ★4', 'Acorn Cannon ★3 ×2', 'Ember Sprout ★3', 'Frost Bloom ★2', 'Honey Hive ★2', 'Sun Lens ★1 ×3'] : ['민들레 저격수 ★5', '황금 꿀단지 ★4', '초승달 낫 ★4', '도토리 포 ★3 ×2', '불씨 싹 ★3', '서리꽃 ★2', '꿀벌집 ★2', '햇살 렌즈 ★1 ×3'];
      c.hidden = false; const row = document.createElement('div'); row.className = 'carry-lanterns many'; row.innerHTML = names.map(n => '<span class="carry-unit"><canvas width="36" height="36"></canvas><small>' + n + '</small></span>').join(''); c.replaceChildren(row); o.classList.add('on'); o.style.display = 'flex'; });
    await p.waitForTimeout(300); A.deepEqual(await p.evaluate(() => { const r = [...document.querySelectorAll('#carryParty small')].map(e => { const g = document.createRange(); g.selectNodeContents(e); return [e.textContent, g.getBoundingClientRect()]; }), out = []; if (!r[0][1].width) out.push('not shown'); r.forEach(([n, a], i) => r.slice(i + 1).forEach(([m, b]) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 2 && b.top < a.bottom - 2) out.push(n + ' on ' + m); })); return out; }), [], 'the names lie apart');
  },
  // the end of a stage with twelve kinds of lanterns going along, all its words filled in: the way home stands whole under them
  'tower-defense/#home-again': async (p, look, view) => {
    await p.click('#btnPlay'); await p.waitForTimeout(400);
    await p.evaluate(() => { const en = document.documentElement.lang === 'en', $ = id => document.getElementById(id), o = $('endOv'), c = $('carryParty'); c.hidden = false; c.innerHTML = '<b>' + (en ? 'Coming along' : '다음 정원으로 함께 가요') + '</b><div class="carry-lanterns many">' + Array.from({ length: 12 }, (_, i) => '<span class="carry-unit"><canvas width="36" height="36"></canvas><small>' + (i % 2 ? en ? 'Acorn Cannon' : '도토리 포' : en ? 'Dandelion Sniper' : '민들레 저격탑') + ' ★' + (i % 5 + 1) + (i % 3 ? '' : ' ×2') + '</small></span>').join('') + '</div><p>x</p>';
      $('eKicker').textContent = en ? 'Garden secured' : '정원 방어 완료'; $('eTitle').textContent = en ? 'Stage 1-1 saved!' : '1-1 지켰어요!'; $('eStars').innerHTML = '<span>★</span><span>★</span><span>★</span>'; $('eText').innerHTML = en ? 'Your lanterns, gold and upgrades come along<br>The next stage starts with <b>66</b> heart lights' : '등불·골드·강화가 그대로 이어져요<br>다음 단계는 등불 심장 <b>66</b>개로 시작해요';
      $('eRoute').hidden = false; $('eRouteName').textContent = en ? 'Sunny stream' : '햇살 물길'; $('eRouteNote').textContent = en ? 'Chapter 1 / Stage 2' : '챕터 1 / 스테이지 2'; $('eNext').textContent = en ? 'Next stage 1-2' : '다음 단계 1-2'; $('eRetry').style.display = 'none'; o.classList.add('on'); });
    await p.waitForTimeout(400); A.deepEqual(await p.evaluate(() => { const d = document.querySelector('#endOv .dialog').getBoundingClientRect(); return ['eNext', 'eMaps'].filter(id => { const r = document.getElementById(id).getBoundingClientRect(); return !r.height || r.bottom > Math.min(d.bottom, innerHeight) + 1; }); }), [], 'on and home stand whole');
  },
  // the friend who opens the practice ground brings a second small button: all of the card stands in the window (round 10)
  'idle-adventure/#join': async (p, look) => {
    A.equal(await p.locator('#titleWeek').isVisible(), false, 'the very first start speaks of no week yet'); await p.click('#titleGo'); await p.evaluate(() => { IAUI.d().heroes.morae = IAUI.d().heroes.morae || { ...Object.values(IAUI.d().heroes)[0] }; IAUI._showJoin('morae'); }); await p.waitForTimeout(500); await look('a friend joins');
    for (const stars of [3, 5]) { await p.evaluate(n => { if (n > 3) { document.getElementById('joinBody').classList.add('grand'); const r = document.querySelector('#joinBody>.reveal'); if (!r.querySelector('b')) r.insertAdjacentHTML('beforeend', '<br><b>' + (document.documentElement.lang === 'en' ? 'Your first friend this bright!' : '이렇게 빛나는 동료는 처음이에요!') + '</b>'); } }, stars); await p.waitForTimeout(100);
      A.equal(await p.evaluate(() => { const [a, b, c] = ['.arrivalPortrait', '.reveal', '.joinMore'].map(s => document.querySelector('#joinBody>' + s).getBoundingClientRect()), over = (x, y) => x.left < y.right && y.left < x.right && x.top < y.bottom - 1 && y.top < x.bottom - 1; return over(b, c) || over(a, b) ? [a, b, c].map(r => [r.left, r.top, r.right, r.bottom].map(Math.round).join(' ')).join(' | ') : ''; }), '', 'the stars lie on neither the picture nor the button, ' + stars); }
    A.deepEqual(await p.evaluate(() => { const s = document.getElementById('joinBody').getBoundingClientRect(); return [...document.querySelectorAll('#joinBody button')].filter(e => { const r = e.getBoundingClientRect(); return r.height && (r.bottom > s.bottom + 1 || r.bottom > innerHeight + 1); }).map(e => e.innerText); }), [], 'every button of the card stands whole');
  },
  // a window opened a second time starts at its first line again (round 10)
  'auto-battle/#again': async (p, look) => {
    await p.click('#btnCodex'); await p.waitForTimeout(300); const top = () => p.evaluate(() => Math.max(0, ...[document.getElementById('codex'), ...document.querySelectorAll('#codex *')].map(e => e.scrollTop)));
    await p.evaluate(() => { for (const e of [document.getElementById('codex'), ...document.querySelectorAll('#codex *')]) e.scrollTop = 1e4; }); A.ok(await top() > 0, 'the book is long'); await p.click('#btnCodexClose'); await p.click('#btnCodex'); await p.waitForTimeout(300); A.equal(await top(), 0, 'the book opens at its first line');
  },
  // the title of a window in the middle keeps clear of its close button, however long it is
  'idle-adventure/#sheet': async (p, look) => {
    await p.click('#titleGo'); await p.waitForTimeout(300);
    A.deepEqual(await p.evaluate(() => { const o = document.createElement('div'); o.className = 'overlay on'; o.innerHTML = '<div class="sheet center"><div class="sheetHead slim"><button class="round">✕</button></div><h2>A chest from the Whispering Willow Woods!</h2></div>'; document.getElementById('app').append(o); const h = o.querySelector('h2'), g = document.createRange(); g.selectNodeContents(h); const b = o.querySelector('button').getBoundingClientRect(), hit = [...g.getClientRects()].filter(r => r.right > b.left && r.left < b.right && r.top < b.bottom && r.bottom > b.top).length; o.remove(); return hit; }), 0, 'the title keeps clear of the close button');
  },
  // somebody who left a garden, or a run, half way and comes back the next day: the saved run and the present stand on the title together, with every door in the window (round 13)
  'tower-defense/#return-with-run': async (p, look, view) => {
    await p.click('#btnPlay'); await p.waitForTimeout(400); await p.evaluate(() => { LGUI.doSummon(); LGUI.doSummon(); dispatchEvent(new Event('pagehide')); }); await p.waitForTimeout(100);
    await p.addInitScript(() => { const k = 'lantern-garden:v1', d = JSON.parse(localStorage.getItem(k) || '{"schema":4}'); if (!d.runs) { d.runs = 3; d.bestStage = 2; d.shards = 20; localStorage.setItem(k, JSON.stringify(d)); } }); await p.reload(); await p.waitForTimeout(500);
    await p.evaluate(() => { for (const a of document.querySelectorAll('[data-gamebox-back]')) a.hidden = false; }); await p.locator('#title .gbgift button').waitFor(); if (view[2] > 430) A.ok(await p.locator('#runPreview').isVisible(), 'the saved garden is told'); await look('a saved garden and a present');
    A.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#title .gbgift,#btnPlay,#title .mode')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.bottom > innerHeight + 1 || r.top < -1); }).map(e => e.id || e.className)), [], 'every door stands in the window');
    A.deepEqual(await p.evaluate(() => { if (innerWidth > innerHeight) return []; const y = document.querySelector('#title .hero').getBoundingClientRect().bottom, g = document.querySelector('#title .gbgift').getBoundingClientRect(), m = document.querySelector('#title .modes').getBoundingClientRect(); return [document.querySelector('#title .logo').getBoundingClientRect().top < y - 12 ? 'the name lies on the picture' : '', g.top > m.top ? 'the present stands under the doors' : ''].filter(Boolean); }), [], 'picture, name, way in, present, doors');
    A.ok(await p.evaluate(() => innerWidth > innerHeight || document.querySelector('#title .hero').getBoundingClientRect().height >= 48), 'some of the picture is left');
  },
  'bounce-brigade/#return-with-run': async (p, look, view) => {
    await p.click('#btnPlay'); await p.waitForTimeout(500); await p.evaluate(() => dispatchEvent(new Event('pagehide'))); await p.waitForTimeout(100);
    await p.addInitScript(() => { const k = 'bounce-brigade:v1', d = JSON.parse(localStorage.getItem(k)); if (d) { d.runs = 3; if ('stageTop' in d) d.stageTop = 2; localStorage.setItem(k, JSON.stringify(d)); } }); await p.reload(); await p.waitForTimeout(500);
    await p.locator('#title .gbgift button').waitFor(); await look('a saved run and a present');
    A.deepEqual(await p.evaluate(() => { const out = [...document.querySelectorAll('#title .gbgift,#btnPlay,#title .iconRow .ibtn')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.bottom > innerHeight + 1 || r.top < -1); }).map(e => e.id || e.className); const b = document.getElementById('btnPlay'); if (b.scrollHeight > b.clientHeight + 1 || b.clientHeight < 40) out.push('a squeezed way in'); const c = document.getElementById('titleArt'); if (innerHeight > innerWidth && Math.abs(c.clientWidth / c.clientHeight - 2) > .1) out.push('a stretched picture'); return out; }), [], 'every door stands in the window');
  },
  // a phone on its side: a pair that can be merged shows its button inside the panel, right under summon and upgrade (round 13)
  'tower-defense/#pair': async (p, look, view) => {
    if (view[1] < view[2] || view[2] > 430) return; await p.click('#btnPlay'); await p.waitForTimeout(300); if (await p.locator('#tipSkip').isVisible()) await p.click('#tipSkip'); await p.evaluate(() => { LGUI.G.st.gold = 9999; }); for (let k = 0; k < 24 && !await p.locator('#ready.on .rchip:not(.goal):not(.dim)').first().isVisible(); k++) { await p.evaluate(() => LGUI.doSummon()); await p.waitForTimeout(120); } await p.waitForTimeout(400);
    A.deepEqual(await p.evaluate(() => { const b = document.querySelector('#ready.on .rchip:not(.goal):not(.dim)'); if (!b) return ['no pair']; const r = b.getBoundingClientRect(), q = b.closest('#mainPanel').parentElement.getBoundingClientRect(); return r.bottom <= Math.min(innerHeight, q.bottom) + 1 ? [] : [r.bottom, q.bottom, innerHeight]; }), [], 'the merge button is seen without scrolling');
  },
  // a lost first stage tells of the foes that were met, and the number of the next stage is never broken in two (round 13)
  'auto-battle/#lost': async (p, look) => {
    await p.click('#btnPlay'); await p.waitForTimeout(400); const said = await p.evaluate(() => { const s = EKUI.state(); if (s.phase === 'offer') EKUI.pick(0); s.pressure = { heavy: 0, pair: 0, other: 74, blocked: 0 }; s.hp = .001; for (let k = 0; k < 4000 && !s.over; k++) { if (s.phase === 'offer') EKUI.pick(0); s.hp = Math.min(s.hp, .001); s.pressure = { heavy: 0, pair: 0, other: 74, blocked: 0 }; EKUI.tick(10); } return s.over && { met: s.pressure.heavy + s.pressure.pair + s.pressure.blocked }; }); A.ok(said, 'the fire went out');
    await p.locator('#btnAgain').waitFor(); await p.waitForTimeout(600); await look('a lost stage'); if (!said.met) A.doesNotMatch(await p.locator('#resNews').innerText(), /파수꾼|entinel/, 'no sentinel is counted that never came');
  },
  'auto-battle/#return': back('ember-keeper:v1'), 'bounce-brigade/#return': back('bounce-brigade:v1'),
  // a camp upgrade brings a fourth choice: it stands beside the others, not half under the buttons below (round 11)
  'auto-battle/#four': async (p, look, view) => {
    await p.click('#btnPlay'); await p.evaluate(() => { const s = EKUI.state(); s.skills.bolt = 2; s.skills.might = 1; s.order = ['bolt', 'might']; s.phase = 'offer'; s.offer = { kind: 'skill', ch: ['might', 'orbit', 'armor', 'bolt'], left: 0 }; EKUI.tick(0); });
    await p.locator('#offerCards .ocard').nth(3).waitFor(); await p.waitForTimeout(500); if (view[1] < 700 || view[1] < view[2]) return; await look('four choices');
    A.deepEqual(await p.evaluate(() => { const t = document.getElementById('offerTools').getBoundingClientRect().top; return [...document.querySelectorAll('#offerCards .ocw')].filter(e => e.getBoundingClientRect().bottom > t + 1).length; }), 0, 'every choice stands above the buttons');
    if (view[0] === 'sideways') { await p.click('#btnBuild'); await p.waitForTimeout(200); const r = await p.evaluate(() => { const o = document.getElementById('offer'), r = document.getElementById('buildBox').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, over: o.scrollHeight - o.clientHeight }; }); A.ok(r.bottom - r.top > 10 && r.bottom <= view[2] + 1, 'my build opens inside the window ' + JSON.stringify(r)); }   // round 18
  },
  // the way home stays at the foot of its window: no words show through underneath it; and a notice over the picture never lies on the present's button (round 11)
  'idle-adventure/#way-home': async (p, look) => {
    await p.click('#titleGo'); await p.evaluate(() => { const d = IAUI.d(); d.runBest = Math.max(d.runBest || 0, 60); d.best = Math.max(d.best || 0, 60); IAUI.openSheet('home'); }); await p.waitForTimeout(500);
    A.deepEqual(await p.evaluate(() => { const b = document.querySelector('#sheetBody [data-act=home]'); if (!b) return ['no way home']; const hit = document.createElement('style'); hit.textContent = '*::after{pointer-events:auto!important}'; document.head.append(hit); const r = b.getBoundingClientRect(), out = []; for (const x of [.2, .5, .8]) for (const y of [4, 9, 13]) { if (r.bottom + y > innerHeight - 1) continue; const e = document.elementFromPoint(r.left + r.width * x, r.bottom + y); if (e && e !== b && !e.contains(b) && !b.contains(e) && e.innerText) out.push(e.innerText.slice(0, 40)); } return out; }), [], 'nothing reads under the button');
    await p.reload(); await p.waitForTimeout(500); if (await p.locator('#titleGo').isVisible()) await p.click('#titleGo'); await p.waitForTimeout(300);
    A.equal(await p.evaluate(() => { const st = document.querySelector('.stage'), c = document.getElementById('cheer'); if (!document.querySelector('.stage>.gbgift')) GameGift.card(st, { key: 'look', lang: () => 'en', label: () => 'Embers +2', onClaim() {} }); c.className = 'cheer on'; c.innerHTML = '<div class="ch"><div class="chText"><b>A sparkling friend appeared!</b><div class="small">Dotori power ×1.15, for good</div></div></div>'; const a = c.firstChild.getBoundingClientRect(), b = document.querySelector('.stage>.gbgift button').getBoundingClientRect(); return !!(a.width && a.height && b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom); }), false, 'a notice keeps off the present');
  },
  'auto-battle/#home': home, 'bounce-brigade/#home': home, 'tower-defense/#home': home,
  // four friends, a goal, a wall and "try again" at the same time: the fullest everyday screen
  'idle-adventure/': async (p, look, view) => {
    await p.click('#titleGo'); await p.evaluate(() => { for (let i = 0; i < 60; i++) { const G = IAUI.G(); for (let k = 0; k < 400; k++) IA.step(G, .1); document.getElementById('btnMain').click(); } });
    for (let k = 0; k < 14; k++) { await p.waitForTimeout(250); if (!await p.evaluate(() => { const o = [...document.querySelectorAll('[id^=ov]')].find(e => e.getClientRects().length); if (!o) return false; const b = [...o.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.disabled), x = b.find(e => /반가워|닫기|확인|좋아|×|✕|Close|Nice|Welcome|OK/.test(e.innerText + (e.getAttribute('aria-label') || ''))) || b[b.length - 1]; x.click(); return true; })) break; }
    await p.waitForTimeout(700); await look('four friends before a wall');
    // before a guardian, with "try again" beside the training: the row of doors at the bottom stands whole on a tall phone too (round 17)
    if (view[0].endsWith('phone')) A.deepEqual(await p.evaluate(() => { document.querySelector('.retryRail').classList.remove('quiet', 'hidden'); document.getElementById('btnRetry').classList.remove('hidden'); return [...document.querySelectorAll('.dock button')].filter(e => e.getClientRects().length && e.getBoundingClientRect().bottom > innerHeight + 1).map(e => e.innerText); }), [], 'the doors stand in the window');
    if (view[1] < view[2]) A.ok(await p.evaluate(() => { const n = document.getElementById('need'); return !n.getClientRects().length || document.querySelector('.stage').getBoundingClientRect().bottom <= n.getBoundingClientRect().top + 1; }), 'the picture ends above the line about the next stage');
    // the picture keeps its shape on the smallest phone, and every door under it stands whole (round 12)
    A.deepEqual(await p.evaluate(() => { const c = document.getElementById('scene'), out = []; if (innerWidth <= 480 && innerHeight > innerWidth && c.clientWidth / c.clientHeight > 360 / 210 * 1.12) out.push('flat picture ' + c.clientWidth + 'x' + c.clientHeight); for (const b of document.querySelectorAll('.dock button')) if (b.getBoundingClientRect().bottom > innerHeight + 1) out.push('cut ' + b.innerText); return out; }), [], 'picture and doors');
    // big numbers: level and star of five friends inside their plates, no empty chip in the top row, and a notice leaves the line about the next stage alone (round 12)
    A.deepEqual(await p.evaluate(async () => { const d = IAUI.d(), all = Object.keys(d.heroes); d.gold = 1.45e8; d.embers = 146; d.star = 6000; for (const id of all) d.heroes[id].lv = 146; await new Promise(r => setTimeout(r, 1300));
      const out = [], q = document.getElementById('squad'); if (q.getClientRects().length && q.children.length) { while (q.children.length < 5) q.append(q.children[0].cloneNode(true)); for (const e of q.querySelectorAll('.sqT span')) { const l = e.closest('.sq').getBoundingClientRect(); for (const i of e.querySelectorAll('i')) { const g = document.createRange(); g.selectNodeContents(i); const r = g.getBoundingClientRect(); if (r.width && (r.left < l.left || r.right > l.right || r.bottom > l.bottom)) out.push('friend ' + i.textContent); } } }
      const h = document.getElementById('hRegion'); if (h.getClientRects().length && h.scrollWidth > h.clientWidth) out.push('empty chip');
      const c = document.getElementById('cheer'), n = document.getElementById('need'), keep = [c.className, c.innerHTML]; c.className = 'cheer on'; c.innerHTML = '<div class="ch"><div class="chText"><b>A sparkling friend appeared!</b><div class="small">Power ×1.15, for good</div></div></div>'; const a = c.firstChild.getBoundingClientRect(), b = n.getBoundingClientRect(); if (a.width > 20 && a.height > 8 && b.height && a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('a notice on the goal'); [c.className, c.innerHTML] = keep; return [...new Set(out)]; }), [], 'big numbers');
    // the words of a banner stay on its plate, and the training ground keeps the shape of its picture
    const shape = await p.evaluate(() => { const s = document.createElement('div'); s.className = 'sheet drillSheet'; s.innerHTML = '<canvas id="drillScene" width="720" height="420"></canvas>'; const o = document.createElement('div'); o.className = 'overlay on'; o.append(s); document.getElementById('app').append(o); const r = s.firstChild.getBoundingClientRect(); o.remove(); return r.width / r.height; }); A.ok(Math.abs(shape - 12 / 7) < .05, 'the training ground is not pressed flat: ' + shape);
  },
  'auto-battle/': async (p, look) => {
    await p.click('#btnPlay'); await p.evaluate(() => { const s = EKUI.state(); s.skills.bolt = 2; s.skills.might = 1; s.order = ['bolt', 'might']; s.phase = 'offer'; s.offer = { kind: 'skill', ch: ['might', 'orbit', 'armor'], left: 0 }; EKUI.tick(0); });
    await p.locator('#offerCards .ocard').first().waitFor(); await p.waitForTimeout(500); await look('level up'); A.equal(await p.locator('#toast.on:not(.top)').count(), 0, 'no note lies on the cards');
    // three choices and the way to draw again stand in the window at once, whatever its size
    A.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#offerCards .ocard, #btnReroll')].filter(e => e.getBoundingClientRect().bottom > innerHeight + 1).length), 0, 'every choice is in the window');
  },
  'auto-battle/#chest': async (p, look) => {
    await p.click('#btnPlay'); await p.evaluate(() => { const s = EKUI.state(); s.phase = 'offer'; s.offer = { kind: 'chest', big: true, left: 0, rw: ['G', 'H', 'R', 'L:bolt', 'L:might'] }; EKUI.tick(0); });
    await p.locator('.chestPic.open').waitFor(); await p.waitForTimeout(400); await look('a full chest'); A.ok(await p.evaluate(() => document.getElementById('btnChestTake').getBoundingClientRect().bottom <= innerHeight + 1), 'the chest can be taken without scrolling');
  },
  'bounce-brigade/': async (p, look, view) => {
    await p.click('#btnPlay'); await p.waitForTimeout(300); if (await p.locator('#btnTutOk').isVisible()) await p.click('#btnTutOk'); await p.waitForTimeout(300); await look('aiming');
    if (view[0] === 'phone') return; const tops = () => p.evaluate(() => ['.hud', '.combatReadout', '.tools'].map(s => Math.round(document.querySelector('#play ' + s).getBoundingClientRect().top))), at = await tops();
    await p.evaluate(() => { document.getElementById('hHint').textContent = document.documentElement.lang === 'en' ? 'Almost there! Shoot when the dotted line ends at a yellow-framed brick' : '거의 다 깼어요! 점선이 노란 테두리 벽돌에 닿으면 쏘세요'; }); if (view[0] === 'sideways') A.deepEqual(await tops(), at, 'the side panels keep their places when the hint grows');
  },
  'bounce-brigade/#shop': async (p, look) => {
    await p.click('#btnShop'); await p.waitForTimeout(400); await look('the shop'); A.equal(await p.locator('#jshopList .shopPic svg').count(), 5, 'every upgrade has its picture');
    // a note during play lies over the board and hides none of the numbers beside it
    await p.reload(); await p.waitForTimeout(300); await p.click('#btnPlay'); await p.waitForTimeout(300); if (await p.locator('#btnTutOk').isVisible()) await p.click('#btnTutOk');
    await p.waitForTimeout(300); await p.evaluate(() => BBUI.note('도전 성공! 🍬 +120 · Challenge done!')); await p.waitForTimeout(100);
    A.deepEqual(await p.evaluate(() => { const a = document.getElementById('toast').getBoundingClientRect(); return !a.width ? ['no note'] : ['.combatReadout', '.hud', '.tools'].filter(s => { const b = document.querySelector('#play ' + s).getBoundingClientRect(); return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; }); }), [], 'the note covers no numbers');
  },
  // the switches of the break say On or Off beside their name, never a lone mark on a line of its own; and a returning keeper finds every door of the title in the window (round 16)
  'night-stall/#break': async (p, look) => {
    await p.click('#main'); await p.waitForTimeout(500); await p.click('#pause'); await p.waitForTimeout(400); await look('a break');
    A.deepEqual(await p.evaluate(() => { const l = [...document.querySelectorAll('#extra button')].filter(e => /·/.test(e.innerText)); return [l.length >= 3, l.filter(e => !/[·]\s?(켜짐|꺼짐|On|Off)$/.test(e.innerText) || /\n\s*(·|On|Off|켜짐|꺼짐)/.test(e.innerText)).map(e => e.innerText)]; }), [true, []], 'the switches say what they are');
    await p.evaluate(() => dispatchEvent(new Event('pagehide'))); await p.waitForTimeout(150); await p.reload(); await p.waitForTimeout(600); await look('back at the stall');
    A.deepEqual(await p.evaluate(() => { const f = document.getElementById('panel').getBoundingClientRect(); return [...document.querySelectorAll('#panel button')].filter(e => { const r = e.getBoundingClientRect(); return r.height && r.bottom > Math.min(innerHeight, f.bottom) + 1; }).map(e => e.innerText); }), [], 'every door of the title stands whole');
    A.deepEqual(await p.evaluate(() => { const g = document.querySelector('#panel .gbgift'); if (!g || !g.getClientRects().length || innerWidth < innerHeight) return []; const r = g.getBoundingClientRect(), f = document.getElementById('main').getBoundingClientRect(); return r.bottom > f.top + 1 ? [r.bottom, f.top] : []; }), [], 'the daily present stands whole over the buttons');   // round 18
  },
  'night-stall/': async (p, look) => { await p.click('#main'); await p.waitForTimeout(700); await look('first night'); await p.evaluate(() => { NightStall._run().coins = 999; }); await p.waitForTimeout(500); await look('both rows of buttons');
    A.deepEqual(await p.evaluate(() => { const out = [], t = document.querySelector('header h1'); [t, ...document.querySelectorAll('#quickChoices .tile b')].forEach(e => { if (e.getClientRects().length && e.scrollWidth > e.clientWidth + 1) out.push(e.innerText); }); document.querySelectorAll('#quickChoices .tile em').forEach(e => { if (!e.getClientRects().length) return; const keep = e.textContent; e.textContent = '1.54K'; const g = document.createRange(); g.selectNodeContents(e); if (g.getClientRects().length > 1 || e.scrollWidth > e.clientWidth + 1) out.push('price ' + keep); e.textContent = keep; }); return out; }), [], 'names and prices are read whole');
    A.deepEqual(await p.evaluate(() => { const h = document.querySelector('header h1'), was = h.textContent, en = document.documentElement.lang === 'en', out = []; for (const n of en ? ['Alley Market', 'Harbor Pier', 'Riverside Fireworks', 'Temple Trail', 'Snow Festival', 'Moon Market'] : ['골목 시장', '항구 부두', '강변 불꽃', '산사 가는 길', '눈 축제', '달 위의 장터']) { h.textContent = n; const g = document.createRange(); g.selectNodeContents(h); const a = g.getBoundingClientRect(); for (const b of document.querySelectorAll('header button')) { const r = b.getBoundingClientRect(); if (r.width && a.left < r.right - 1 && r.left < a.right - 1 && a.top < r.bottom - 1 && r.top < a.bottom - 1) out.push(n + ' under ' + b.innerText); } } h.textContent = was; return out; }), [], 'no street name runs under a button');
    await p.evaluate(() => { NightStall._run().coins = 0; }); await p.waitForTimeout(400); A.ok(await p.evaluate(() => { const e = document.getElementById('investAll'), g = document.createRange(); if (!e.getClientRects().length) return true; g.selectNodeContents(e); const a = g.getBoundingClientRect(), r = e.getBoundingClientRect(); return a.left >= r.left + 2 && a.right <= r.right - 2; }), 'the words of the big button keep off its edges: ' + await p.locator('#investAll').innerText()); await p.evaluate(() => { NightStall._run().coins = 999; }); await p.waitForTimeout(400);
    await p.click('#investAll'); await p.waitForTimeout(200); A.ok(await p.evaluate(() => { const e = document.getElementById('flowStatus'), g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(), r = e.getBoundingClientRect(); return b.right <= r.right + 1 && b.bottom <= r.bottom + 2; }), 'what was bought is read whole: ' + await p.locator('#flowStatus').textContent()); },
  'skiffstamp/': async (p, look, view) => {
    await p.evaluate(() => { const r = __sky.rec; for (const k in r.levels) r.levels[k] = 25; r.best = 9000; r.flights = 12; }); await p.click('#play'); await p.waitForTimeout(400); await look('on the sling'); await p.click('#launch'); await p.waitForTimeout(300);
    await p.evaluate(() => { for (const k of ['sail', 'rocket', 'bag', 'feather', 'scarf', 'gold']) __sky.run.gifts[k] = 1; }); await p.waitForTimeout(100); await look('in the air');
    // three-figure speeds: the three numbers stand apart (round 12)
    A.deepEqual(await p.evaluate(() => { const set = { altN: '49 m', verticalN: '↑ +14.2 m/s', speedN: '118 m/s' }, box = document.getElementById('instruments'), was = box.className; box.classList.remove('long'); const r = Object.entries(set).map(([id, t]) => { const e = document.getElementById(id); e.textContent = t; const g = document.createRange(); g.selectNodeContents(e.closest('.alt, .vertical, .speed') || e); return id === 'verticalN' ? (g.selectNodeContents(e), g.getBoundingClientRect()) : g.getBoundingClientRect(); }); box.className = was; return r[0].right > r[1].left + 1 || r[1].right > r[2].left + 1 ? r.map(q => [q.left, q.right].map(Math.round)) : []; }), [], 'the flight numbers stand apart');
    const place = await p.evaluate(() => { const e = document.getElementById('instruments'), at = () => { const s = getComputedStyle(e); return s.marginLeft + ' ' + s.display; }, was = e.className; e.classList.remove('near-ground'); const a = at(); e.classList.add('near-ground'); const b = at(); e.className = was; return [a, b]; }); A.equal(place[1], place[0], 'the instruments keep their place near the ground');
    if (view[1] >= 1300) { const tall = await p.evaluate(() => { const e = document.getElementById('instruments'), m = document.getElementById('motionN'), was = m.textContent, at = () => e.offsetHeight; m.textContent = 'Climbing'; const a = at(); m.textContent = 'Descending · ground near'; const b = at(), cut = m.scrollWidth > m.clientWidth + 1; m.textContent = was; return [b - a, cut]; }); A.deepEqual(tall, [0, false], 'the numbers keep one height whatever the plane does'); }
    if (view[2] < 600) A.ok(await p.evaluate(() => { const e = document.getElementById('instruments'), m = document.getElementById('motionN'), was = [m.textContent, e.className], h = e.offsetHeight; m.textContent = document.documentElement.lang === 'en' ? 'Descending · ground near' : '하강 중 · 지면 가까움'; e.classList.add('near-ground'); const g = document.createRange(); g.selectNodeContents(m); const ok = g.getClientRects().length <= 1 && e.offsetHeight <= h + 2; [m.textContent, e.className] = was; return ok; }), 'the warning near the ground stays on one line and the panel keeps its size');
    if (view[0] === 'sideways') { const r = await p.evaluate(() => { const g = document.getElementById('gifts'); g.replaceChildren(...Array.from({ length: 7 }, () => document.createElement('span'))); const b = g.getBoundingClientRect(), i = document.getElementById('instruments').getBoundingClientRect(); return { bottom: b.bottom, right: b.right, inst: i.left }; }); A.ok(r.bottom <= 100 && r.right <= r.inst + 1, 'seven gifts stay above the plane and beside the numbers: ' + JSON.stringify(r)); }
  },
  '#stamps': async (p, look) => {
    await p.evaluate(() => { localStorage.setItem('lantern-garden:v1', JSON.stringify({ schema: 4, cleared: { 's1-1': 1 }, stars: { 's1-1': 3 }, best: {}, daily: {}, weekly: {}, codex: {}, tutorial: true, shards: 20, meta: {}, run: null, bestStage: 6, recipes: {}, runs: 3 })); localStorage.setItem('diceDungeon.v1', JSON.stringify({ schema: 7, runs: 6, chainBest: 14, chainRuns: 6, stages: { '1-1': 7 } })); }); await p.reload(); await p.waitForTimeout(700);
    A.ok(await p.locator('#newPop').isVisible(), 'the new stamps are told'); await look('new stamps');
    A.deepEqual(await p.evaluate(() => { const a = document.getElementById('newPop').getBoundingClientRect(); return [...document.querySelectorAll('h1,.bars>*,main a')].filter(e => { const b = e.getBoundingClientRect(); return b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; }).map(e => e.innerText.slice(0, 30)); }), [], 'the stamp card lies on nothing');
  }
};
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); let bad = 0;
  for (const engine of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const b = await pw[engine].launch({ headless: true });
    try {
      // sixteen at a time: with more pages at once a slow machine leaves a button waiting past its half minute
      const todo = Object.entries(GAMES);
      await Promise.all(Array.from({ length: 16 }, async () => { for (let next; (next = todo.shift());) { const [dir, play] = next;
        for (const view of VIEWS) {
          const c = await b.newContext({ viewport: { width: view[1], height: view[2] }, locale: view[3], reducedMotion: 'reduce' }), p = await c.newPage(), at = [engine, dir, view.join(' ')].join(' · ');
          try {
            await p.goto('http://127.0.0.1:' + srv.address().port + '/games/' + dir.replace(/#.*/, '') + '?flat'); await p.waitForTimeout(400);
            await play(p, async what => { let f; for (let k = 0; k < 4; k++) { f = await p.evaluate(audit); if (!f.length) break; await p.waitForTimeout(400); } A.deepEqual(f, [], what); }, view); console.log('PASS', at);
          } catch (e) { bad++; console.error('FAIL', at, String(e.message).slice(0, 900)); } finally { await c.close(); }
        }
      } }));
    } finally { await b.close(); }
  }
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => srv.close());
