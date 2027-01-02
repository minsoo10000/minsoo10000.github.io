import {CRAFT, KEYS, STEP, GIFTS, PERK, stopAt, stopName, stopX, create, near, reach, tap, step, pick, stats, price, empty, readRecord, buy, canUnlock, choose, settle, pay, contract, contractProgress, instruments} from './sky-engine.js';
import * as A from './sky-art.js';
import {play, setSound} from './sky-sound.js';
import {KO, say} from './i18n.js';

const KEY = 'skiffstamp-flight-v1', L = KO ? 'ko' : 'en', M = window.GameMusic || null, ADS = window.GameAds || null;
const store = () => window.GAMEBOX_STORE || window.localStorage, read = k => { try { return store().getItem(k); } catch { return null; } }, put = (k, v) => { try { store().setItem(k, v); return true; } catch { return false; } };
const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches, $ = id => document.getElementById(id), N = n => Math.floor(n).toLocaleString(L);
const canvas = $('scene'), c = canvas.getContext('2d'), ui = $('ui');

// ---------------------------------------------------------------- the record
let rec = empty(), receipt = null, writable = true, landedOld = null;
try { receipt = store().getItem(KEY); if (receipt !== null) { const r = readRecord(JSON.parse(receipt)); if (r) { landedOld = r.landedOld || null; delete r.landedOld; rec = r; } else writable = false; } } catch { writable = false; }
function commit(draft) {
  if (!writable) { $('warn').hidden = false; return false; }
  try { if (store().getItem(KEY) !== receipt) throw 0; const raw = JSON.stringify(draft); store().setItem(KEY, raw); rec = draft; receipt = raw; return true; }
  catch { writable = false; $('warn').hidden = false; return false; }
}
const keep = () => { if (run && (mode === 'fly' || mode === 'pick') && run.phase !== 'landed') { const d = structuredClone(rec); d.checkpoint = structuredClone(run); commit(d); } };
let sound = read('skiffstamp:sound') !== 'off';

// ---------------------------------------------------------------- the page
const UP = {launcher: ['Launcher', '발사대'], wing: ['Wings', '날개'], pilot: ['Co-pilot', '부조종사'], rider: ['Wind', '바람 타기']};
const ICON = {
  launcher: '<path d="M4 20 12 5l8 15M8 13h8" />', wing: '<path d="M3 15c6-9 12-10 18-9-2 7-8 11-18 9Zm4-1c4-1 7-3 10-6"/>', pilot: '<circle cx="12" cy="9" r="5"/><path d="M7 9h10M4 21c1-5 4-6 8-6s7 1 8 6"/>', rider: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9Z"/><path class="on" d="M16 9c2 2 2 4 0 6M18.5 6.5c4 3 4 8 0 11"/><path class="off" d="m16 9 5 6m0-6-5 6"/>', pause: '<path d="M8 5v14M16 5v14"/>', stamp: '<path d="M4 4h16v16H4z"/><path d="m7 16 4-6 3 4 2-2 1 4"/>', back: '<path d="M14 5 7 12l7 7"/>', coin: '<circle cx="12" cy="12" r="9" fill="#ffb02e" stroke="#ffe59a" stroke-width="2"/><circle cx="12" cy="12" r="4.5" stroke="#b56a00" stroke-width="2"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
ui.innerHTML = `
<div id="top" class="bar"><div id="dist"><b id="distN">0</b><small>m</small></div><div id="road"><div id="roadText"></div><i><em id="roadFill"></em></i></div><div class="chip" id="bag">${svg('coin')}<b id="bagN">0</b></div><button id="pause" class="round" aria-label="${say('Pause', '잠깐 멈추기')}">${svg('pause')}</button></div>
<div id="instruments" aria-label="${say('Flight instruments', '비행 계기')}"><div class="alt"><small>${say('Height', '고도')}</small><b id="altN">0 m</b></div><div class="vertical"><b id="verticalN">→ 0.0 m/s</b><span id="motionN"></span><small id="airN"></small></div><div class="speed"><small>${say('Speed', '속도')}</small><b id="speedN">0 m/s</b></div><p id="flightTask"></p></div>
<div id="combo" aria-hidden="true"></div><div id="cheer" role="status"></div><div id="gifts"></div>
<section id="title" class="screen"><nav><a id="gamebox-back" class="round wide" href="../" hidden>${svg('back')}<span>${say('Game Box', '게임 상자')}</span></a><span class="gap"></span><button id="lang" class="round wide">${KO ? 'English' : '한국어'}</button><button id="sound" class="round" aria-label="${say('Sound', '소리')}">${svg('sound')}</button></nav>
 <div class="name"><h1>${say('Moonlight Airmail', '달빛 우편선')}</h1><p>${say('One tap, a little farther, all the way to the moon.', '톡 잡고 휙 날아서, 달까지 편지를 전해요.')}</p></div>
 <div class="low"><p id="bestLine"></p><button id="play" class="go"></button><button id="book" class="soft">${svg('stamp')}<span></span></button></div></section>
<section id="ready"><button id="toTitle" class="round" aria-label="${say('Back to title', '처음 화면으로')}">${svg('back')}</button><p id="readyMission"></p><p id="readyTip"></p><button id="launch" class="go">${say('Launch', '발사')}</button></section>
<section id="pick" class="veil" role="dialog" aria-modal="true" aria-labelledby="pickTitle"><div class="sheet"><h2 id="pickTitle" tabindex="-1"></h2><p id="pickPay"></p><div id="cards"></div></div></section>
<section id="paused" class="veil" role="dialog" aria-modal="true" aria-labelledby="pauseTitle"><div class="sheet small"><h2 id="pauseTitle">${say('Paused', '잠깐 쉬어요')}</h2><button id="resume" class="go">${say('Keep flying', '이어 날기')}</button><button id="land" class="soft">${say('Land now and get paid', '여기서 내리고 코인 받기')}</button><button id="quit" class="soft">${say('Save and go to title', '저장하고 처음 화면으로')}</button></div></section>
<section id="result" class="veil" role="dialog" aria-modal="true" aria-labelledby="rKick rDist"><div class="sheet"><div class="head"><p id="rKick"></p><h2 id="rDist"></h2><p id="rWhy"></p><div id="rStamps"></div></div><div class="shop"><div class="wallet"><span>${say('Upgrade for the next flight', '다음 비행을 위해 강화하기')}</span><b class="chip">${svg('coin')}<span id="coins"></span></b></div><div id="ups"></div><button id="upAll" class="soft"></button><div id="career"></div><div id="planes"></div></div><div class="foot"><button id="twice" class="soft" hidden></button><button id="again" class="go">${say('Fly again', '다시 날리기')}</button><button id="home" class="soft">${say('Title', '처음 화면')}</button></div></div></section>
<section id="album" class="veil" role="dialog" aria-modal="true" aria-labelledby="albumTitle"><div class="sheet"><h2 id="albumTitle">${say('Stamp book', '우표책')}</h2><p id="albumLine"></p><div id="stamps"></div><button id="albumClose" class="go">${say('Close', '닫기')}</button></div></section>
<div id="warn" role="alert" hidden>${say('This flight can’t be saved right now. Another tab may have it open. Reload to go on.', '지금은 저장할 수 없어요. 다른 탭에서 열려 있을 수 있으니 새로 고쳐 주세요.')}</div>`;
canvas.setAttribute('aria-label', say('Tap or press Space when something is on the plane. P pauses.', '비행기에 겹칠 때 화면을 누르거나 스페이스를 눌러요. P는 일시정지예요.'));
try { if (window.top === window.self && !matchMedia('(display-mode: standalone)').matches && !navigator.standalone && /^(localhost|127\.0\.0\.1|minsoo10000\.github\.io)$/.test(location.hostname)) $('gamebox-back').hidden = false; } catch { /* framed */ }

// ---------------------------------------------------------------- state of the screen
let mode = 'title', run = null, W = 0, H = 0, D = 1, clock = 0, scroll = 0, last = 0, acc = 0, saveIn = 0, view = {ppm: 3, y: 0, tilt: 0}, look = {from: 0, to: 0, u: 1};
let bits = [], notes = [], trail = [], drag = null, pull = {x: 0, y: 0}, taught = 0, shownRecord = false, guard = 0, flash = 0, hopT = 9, result = null, wideTop = 0;
const activeDialog = () => ['pick', 'paused', 'result', 'album'].includes(mode) ? $(mode) : null;
function setMode(m) {
  mode = m; document.body.dataset.mode = m; ADS?.setPlaying(m === 'fly');
  // The picture/HUD can stay visible behind a sheet, but cannot receive focus.
  const covered = !!activeDialog(); canvas.inert = covered; $('top').inert = covered;
  M?.mood(m === 'title' || m === 'album' ? 'menu' : m === 'fly' ? (run?.dash > 0 ? 'tense' : 'play') : 'calm');
}
// A pull belongs to the canvas geometry where it began, not the rotated launcher.
function resize() { const r = canvas.getBoundingClientRect(); if (r.width !== W || r.height !== H) cancelPull(); W = Math.max(1, r.width); H = Math.max(1, r.height); D = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); }
new ResizeObserver(resize).observe(canvas); resize();
const tall = () => H > W, ground = () => H * (tall() ? .8 : .86), planeX = () => W * (tall() ? .27 : .25), size = () => Math.min(H * .17, W * (tall() ? .25 : .13));
const padX = () => planeX() + (tall() ? W * .16 : W * .06), padY = () => ground() - H * .16;

// ---------------------------------------------------------------- screens
const GIFT_COINS = [30, 45, 60, 80, 100, 130, 260];
function paintTitle() {
  const cp = rec.checkpoint;
  $('play').textContent = cp ? say(`Resume at ${N(cp.dist)} m`, `${N(cp.dist)}m에서 이어 날기`) : say('Fly', '날리기');
  $('bestLine').textContent = rec.best ? say(`Best ${N(rec.best)} m · ${rec.flights} flight${rec.flights === 1 ? '' : 's'}`, `최고 ${N(rec.best)}m · ${rec.flights}번 날았어요`) : cp ? say('Land once to set your first record.', '착륙하면 첫 기록이 남아요.') : say('First flight. No rush, a missed ring costs nothing.', '첫 비행이에요. 놓쳐도 괜찮으니 편하게 날아요.');
  $('book').lastElementChild.textContent = say(`Stamp book ${Math.min(rec.stops, 12)}/12`, `우표책 ${Math.min(rec.stops, 12)}/12`);
  // the daily present: coins for coming back
  window.GameGift?.card($('play').parentNode, {key: 'skiff', before: $('bestLine'), lang: () => L, show: () => rec.flights > 0 && writable, label: day => say(`+${N(GIFT_COINS[day - 1])} coins`, `코인 +${N(GIFT_COINS[day - 1])}`),
    onClaim: day => { const d = structuredClone(rec); d.coins += GIFT_COINS[day - 1]; if (commit(d)) play('letter', 1); }});
}
function title() { cancelPull(); run = null; look = {from: 0, to: 0, u: 1}; setMode('title'); paintTitle(); if (clock) $('play').focus({preventScroll: true}); }
function ready() {
  run = null; pull = {x: 0, y: 0}; drag = null; bits = []; notes = []; trail = []; view.tilt = 0; look = {from: 0, to: 0, u: 1};
  // each part of the task stays whole, so a second line starts at a new part
  $('readyMission').textContent = (craftName(rec.craft) + say(' mission', ' 임무') + ': ' + taskText(contract(rec))).split(' · ').map(p => { const [a, b] = p.includes(': ') ? p.split(': ') : ['', p], keep = b.length > 24 ? b : b.replace(/ /g, '\u00a0'); return a ? a + ': ' + keep : keep; }).join('\u00a0· '); $('readyMission').title = taskHint(contract(rec));
  $('readyTip').textContent = say('Tap to fly, or drag and let go for a stronger start.', '톡 누르면 출발, 끌었다 놓으면 더 세게!'); setMode('ready'); $('launch').focus({preventScroll: true});
}
function launch(p = .8, angle = .5) {
  if (mode !== 'ready') return; const from = {x: padX() + pull.x, y: padY() + pull.y};
  run = create({seed: crypto.getRandomValues(new Uint32Array(1))[0], levels: rec.levels, id: rec.next, craft: rec.craft, pull: p, angle, first: rec.flights === 0});
  const d = structuredClone(rec); d.next++; d.checkpoint = structuredClone(run); commit(d);
  view = {ppm: scale(), y: from.y, x: from.x, tilt: -.5}; begin(); play('launch'); M?.duck?.(.4); burst(from.x, from.y, 16, ['#fff6df', '#ffd27a']);
}
function scale() { return (W - planeX()) / (run.spd * (tall() ? 2.15 : 2.7)); }
function begin() { acc = 0; saveIn = 3; shownRecord = false; look = {from: Math.max(0, run.stop - (run.phase === 'pick' ? 1 : 0)), to: Math.max(0, run.stop), u: 1}; paintGifts(); if (run.phase === 'pick') openPick(); else { setMode('fly'); canvas.focus({preventScroll: true}); } hud(); }
function resumeSaved() { run = structuredClone(rec.checkpoint); view = {ppm: 0, y: 0, x: planeX(), tilt: 0}; view.ppm = scale(); view.y = yOf(run.alt); begin(); if (mode === 'fly') pause(); }
function pause() { if (mode !== 'fly') return; keep(); setMode('paused'); $('resume').focus({preventScroll: true}); }
function openPick() {
  setMode('pick'); guard = performance.now() + 420; const n = run.stop - 1;
  $('pickTitle').textContent = say(`Welcome to ${stopName(n, 'en')}`, `${stopName(n, 'ko')} 도착`); $('pickPay').textContent = say('Mail delivered. Pick one gift for this flight.', '편지를 전했어요. 이번 비행에 쓸 선물을 하나 골라요.');
  $('cards').replaceChildren(...run.offer.map((k, i) => {
    const b = document.createElement('button'), a = document.createElement('canvas'), have = run.gifts[k] || 0; b.className = 'card'; b.dataset.gift = k; a.width = a.height = 144; gift(a.getContext('2d'), k, 144);
    b.append(a); b.insertAdjacentHTML('beforeend', `<span><strong>${GIFTS[k][L][0]}${have ? ` <i>${say('Lv ', '')}${have + 1}${say('', '단계')}</i>` : ''}</strong><small>${GIFTS[k][L][1]}</small></span><kbd>${i + 1}</kbd>`); b.onclick = () => take(i); return b;
  }));
  // Focus the announcement, not a gift that could receive a held flight key.
  $('pickTitle').focus();
  keep();
}
function take(i) {
  if (mode !== 'pick' || performance.now() < guard) return; const k = pick(run, i); if (!k) return;
  play('pick'); paintGifts(k); setMode('fly'); cheer(GIFTS[k][L][0]); burst(planeX(), view.y, 14, ['#ffe27a', '#9fe0ff', '#ffffff']); if (k === 'rocket') dashOn(); canvas.focus({preventScroll: true});
}
function paintGifts(fresh) { $('gifts').replaceChildren(...Object.entries(run.gifts).filter(([, n]) => n > 0).map(([k, n]) => { const s = document.createElement('span'), a = document.createElement('canvas'); a.width = a.height = 72; gift(a.getContext('2d'), k, 72); s.append(a); s.title = GIFTS[k][L].join(': '); if (n > 1) s.insertAdjacentHTML('beforeend', `<b>${n}</b>`); if (k === fresh) s.className = 'new'; return s; })); }
let bestBefore = 0;
function landed() {
  const d = structuredClone(rec), prev = bestBefore = rec.best, r = settle(d, run); result = r; if (r) commit(d); play(r?.record ? 'record' : 'land'); if (r?.record && prev) ADS?.happy();
  setMode('landing'); setTimeout(() => { if (mode === 'landing') openResult(prev); }, quiet ? 200 : 750);
}
function openResult(prev = 0) {
  const r = result || rec.last; if (!r) return title(); const far = stopX(rec.stops) - r.dist, next = stopName(rec.stops, L);
  $('rKick').textContent = r.old ? say('Your earlier flight has landed', '날고 있던 비행이 도착했어요') : r.record ? (prev ? say('New best!', '최고 기록!') : say('First flight done!', '첫 비행 성공!')) : say('Landed', '착륙했어요'); $('result').classList.toggle('best', !!r.record);
  $('rDist').textContent = N(r.dist) + ' m';
  const got = say(`+${N(r.coins + (r.bonus || 0))} coins`, `코인 +${N(r.coins + (r.bonus || 0))}`);
  $('rWhy').textContent = r.old ? got : r.record || far <= 0 ? say(`${got} · ${r.caught} caught, best combo ${r.top}`, `${got} · ${r.caught}개 잡음, 최고 콤보 ${r.top}`) : say(`${got} · ${N(far)} m short of ${next}`, `${got} · ${next}까지 ${N(far)}m 남았어요`);
  $('rStamps').replaceChildren(...(r.stamps || []).slice(-4).map(n => { const f = document.createElement('figure'), a = document.createElement('canvas'); a.width = a.height = 132; A.stamp(a.getContext('2d'), n, 132, true); f.append(a); f.insertAdjacentHTML('beforeend', `<figcaption>${stopName(n, L)}</figcaption>`); return f; }));
  if ((r.stamps || []).length) $('rWhy').textContent += say(' · New stamps', ' · 새 우표');
  if (r.certificate) $('rWhy').textContent += say(' · Route certificate!', ' · 항로 인증!');
  // each fact stays whole on its line
  $('rWhy').replaceChildren(...$('rWhy').textContent.split(' · ').flatMap((part, i) => { const n = document.createElement('span'); n.textContent = part; if (!i) return [n]; const dot = document.createElement('i'); dot.textContent = ' · '; return [dot, n]; }));
  // CrazyGames build only: a video doubles this flight's coins, once, and only when the player asks for it
  const offer = !!(ADS?.canOffer && r.coins >= 40 && !r.old && rec.flights > 1 && ADS.canOffer('double')); $('twice').hidden = !offer;
  if (offer) { $('twice').innerHTML = (window.CG?.AD_ICON || '') + say(`Watch a video: +${N(r.coins)} coins`, `영상 보고 코인 +${N(r.coins)}`); ADS.offerShown('double'); $('twice').onclick = () => { $('twice').disabled = true; ADS.rewarded('double', ok => { $('twice').disabled = false; $('twice').hidden = true; if (!ok) return; const d = structuredClone(rec); d.coins += r.coins; if (commit(d)) { play('record'); shop(); } }); }; }
  const tapping = performance.now() - lastCatch < 6000;
  setMode('result'); shop(); { const p = $('planes'), sel = p.querySelector('.can') || p.querySelector('.sel'); if (sel) p.scrollLeft = sel.offsetLeft - p.offsetLeft - (p.clientWidth - sel.offsetWidth) / 2; } $('again').focus({preventScroll: true}); if (r.record && !quiet) for (let i = 0; i < 60; i++) bits.push({x: Math.random() * W, y: -Math.random() * H * .4, vx: (Math.random() - .5) * 40, vy: 90 + Math.random() * 120, r: 3 + Math.random() * 4, t: 0, life: 4, col: ['#ffd23c', '#ff7f8f', '#9fe0ff', '#9dffd8'][i % 4], sq: true, g: 0});
  // counted from here: drawing the sheet can take a moment on a slow phone, and taps queued meanwhile must wait too
  hold = tapping ? performance.now() + 700 : 0;
}
// both numbers with as many digits as it takes to see them differ: past level 26 "Sinks 1.6 → 1.6" looked like an upgrade that does nothing
const grows = (a, b, d = 0) => { while (d < 4 && a.toFixed(d) === b.toFixed(d)) d++; return `${a.toFixed(d)} → ${b.toFixed(d)}`; };
const effect = k => { const a = stats(rec.levels, rec.craft), b = stats({...rec.levels, [k]: rec.levels[k] + 1}, rec.craft); return k === 'launcher' ? say('Speed ', '속도 ') + grows(a.cruise, b.cruise) : k === 'wing' ? say('Sinks ', '하강 ') + grows(a.sink, b.sink, 1) : k === 'pilot' ? say(`Saves ${grows(a.auto * 100, b.auto * 100)}% of misses`, `대신 잡기 ${grows(a.auto * 100, b.auto * 100)}%`) : say('Push ', '세기 ') + grows(a.wind * 100, b.wind * 100) + '%'; };
const cheapest = r => KEYS.map(k => [price(k, r.levels[k]), k]).sort((a, b) => a[0] - b[0])[0];
function shop(hit) {
  $('coins').textContent = N(rec.coins);
  $('ups').replaceChildren(...KEYS.map(k => { const b = document.createElement('button'), cost = price(k, rec.levels[k]), ok = rec.coins >= cost && writable; b.className = 'up' + (k === hit || hit === 'all' ? ' hit' : ''); b.dataset.up = k; b.disabled = !ok; b.innerHTML = `${svg(k)}<span><strong>${say(...UP[k])} <i>${rec.levels[k]}</i></strong><small>${effect(k).replace(/ → /, '\u00a0→\u00a0')}</small></span><b>${N(cost)}</b>`; b.onclick = () => { const d = structuredClone(rec); if (buy(d, k) && commit(d)) { play('buy'); shop(k); ($('ups').querySelector(`[data-up=${k}]:not(:disabled)`) || $('again')).focus({preventScroll: true}); } }; return b; }));
  const all = $('upAll'); let n = 0; { const d = structuredClone(rec); while (n < 200 && buy(d, cheapest(d)[1])) n++; }
  all.hidden = n < 2; all.textContent = say(`Upgrade ${n} times at once`, `한 번에 ${n}번 강화하기`); all.onclick = () => { const d = structuredClone(rec); for (let i = 0; i < n; i++) buy(d, cheapest(d)[1]); if (commit(d)) { play('buy'); shop('all'); $('again').focus({preventScroll: true}); } };
  paintCareer(); planes();
}
const craftName = i => say(CRAFT[i].en, i === 2 ? '복엽기' : i === 4 ? '제트기' : CRAFT[i].ko);
function taskText(t) {
  if (!t) return say('All four routes certified. Keep extending your record!', '항로 4단계 인증 완료. 최고 기록에 도전해요!');
  const p = N(t.progress), g = N(t.goal);
  return t.kind === 'distance' ? say(`Reach ${g}\u00a0m in one flight · best ${p}\u00a0m`, `한 번에 ${g}m 날기 · 현재 ${p}m`) : t.kind === 'route' ? say(`Catch ${t.mail} letter balloons and fly ${g} m in one flight · ${p} m`, `한 번에 편지 풍선 ${t.mail}개 잡고 ${g}m 날기 · ${p}m`) : t.kind === 'letters' ? say(`Catch ${g} letter balloons · ${p}/${g}`, `편지 풍선 누적 ${g}개 잡기 · ${p}/${g}`) : t.kind === 'rings' ? say(`Ride ${g} wind rings · ${p}/${g}`, `바람 고리 누적 ${g}개 타기 · ${p}/${g}`) : t.kind === 'climbed' ? say(`Climb ${g} m in total · ${p}/${g} m`, `실제 상승 고도 누적 ${g}m · ${p}/${g}m`) : t.kind === 'bounces' ? say(`Recover with Cloud Trampoline ${g} times · ${p}/${g}`, `구름 뜀틀로 누적 ${g}번 회복 · ${p}/${g}`) : t.kind === 'dash' ? say(`Dash for ${g} seconds in total · ${p}/${g} s`, `질주 누적 ${g}초 · ${p}/${g}초`) : say(`Catch ${g} shooting stars · ${p}/${g}`, `별똥별 누적 ${g}개 잡기 · ${p}/${g}`);
}
function taskHint(t, craft = rec.craft) {
  if (!t) return PERK[craft]?.[L] || say('A light, simple first plane.', '가볍고 단순한 첫 기체예요.');
  if (t.kind === 'climbed') return say('Catch rings in rising air. Feather Wings keeps the glider aloft; Warm Scarf increases thermal lift.', '상승기류에서 고리를 잡아요. 깃털 날개는 체공을, 따뜻한 목도리는 상승기류의 힘을 늘려요.');
  if (t.kind === 'bounces') return say('Your Cloud Trampoline recovers one low flight. Feather Wings helps it carry you farther after recovery.', '기본 구름 뜀틀로 저고도에서 한 번 회복해요. 깃털 날개로 회복 뒤 더 멀리 날아보세요.');
  if (t.kind === 'dash' || t.kind === 'stars') return say('Choose Star Whistle for more stars, Rocket Fuse for longer dashes; dashes catch mail on the way.', '별 부르는 휘파람으로 별을 늘리고 로켓 심지로 질주를 늘려요. 질주 중에는 편지를 자동으로 잡아요.');
  if (t.kind === 'rings') return say('Tap a ring over the plane for lift. Wide Rings makes timing easier; Tailwind Sail boosts the push.', '기체와 고리가 겹칠 때 눌러 상승해요. 넓은 고리는 타이밍을, 순풍 돛은 미는 힘을 도와요.');
  if (t.kind === 'letters') return say('Aim for envelope balloons. Wide Rings and Bird Friends help collect them; upgrades remain permanent.', '편지 풍선을 노려요. 넓은 고리와 새 친구가 수집을 도와주고, 강화는 계속 유지돼요.');
  return say('Balance Launcher speed with Wings endurance; choose flight gifts for distance and mail, not just coins.', '발사대의 속도와 날개의 체공을 균형 있게 강화하고, 코인보다 거리·편지에 맞는 선물을 골라요.');
}
function paintCareer() {
  const t = contract(rec), stage = rec.licenses?.[rec.craft]?.stage || 0, won = result?.certificate;
  $('career').innerHTML = `<strong>${craftName(rec.craft)} · ${say('Route certificate', '항로 인증')} ${stage}/4</strong><div class="seals" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="${i < stage ? 'done' : ''}">${i < stage ? '✓' : i + 1}</i>`).join('')}</div>${won ? `<small class="won">${say(`Certificate earned! +${won.reward} coins`, `항로 인증 성공! +${won.reward}코인`)}</small>` : ''}<p>${won && t ? say('Next: ', '다음 임무: ') : ''}${taskText(t)}</p><details><summary>${say('Flight tips', '조종 팁')}${t ? say(` · reward ${t.reward} coins`, ` · 보상 ${t.reward}코인`) : ''}</summary><p class="taskHint">${taskHint(t)}</p><small>${t ? say('One contract per flight, settled on landing', '비행마다 한 임무, 착륙 시 인증') : say('Owned planes and upgrades stay yours.', '기체와 강화는 계속 유지돼요.')}</small></details>`;
}
function planes() {
  const open = canUnlock(rec) || -1;
  $('planes').replaceChildren(...CRAFT.map((p, i) => {
    const b = document.createElement('button'), a = document.createElement('canvas'), own = i <= rec.unlocked, sel = i === rec.craft; a.width = 150; a.height = 84; { const q = a.getContext('2d'); if (!window.SK3?.on || !window.SK3.plane(q, i, 75, 44, 104)) A.plane(q, i, 78, 42, 100, -.08, 1, false); }
    b.className = 'plane' + (sel ? ' sel' : '') + (own ? '' : ' far') + (i === open ? ' can' : ''); b.dataset.craft = i; b.disabled = sel || !writable || (!own && i !== open); b.setAttribute('aria-pressed', String(sel));
    const name = craftName(i); b.title = name + (PERK[i] ? ': ' + PERK[i][L] : '');
    b.append(a); b.insertAdjacentHTML('beforeend', `<strong>${name}</strong><small>${sel ? say('Flying this', '타는 중') : own ? (PERK[i] ? PERK[i][L] : say('Light and simple', '가볍고 단순해요')) : i === open ? say(`Get it · ${p.fee} coins`, `${p.fee}코인에 받기`) : i > rec.unlocked + 1 ? say('After the one before', '앞 비행기 다음에') : (rec.licenses?.[rec.unlocked]?.stage || 0) < 4 ? say('Finish the last plane’s 4 missions', '앞 비행기 임무 4개 끝내기') : rec.best < p.need ? say(`Fly ${N(p.need)} m`, `${N(p.need)}m 날면 열려요`) : say(`${p.fee} coins`, `${p.fee}코인 필요`)}</small>`);
    b.onclick = () => { const d = structuredClone(rec); if (choose(d, i) && commit(d)) { play('pick'); shop(); $('again').focus({preventScroll: true}); } }; return b;
  }));
}
let albumFrom = 'title';
function album() { albumFrom = mode; $('albumLine').textContent = rec.stops ? say(`${Math.min(12, rec.stops)} of 12 places reached. Next: ${stopName(rec.stops, 'en')}, ${N(stopX(rec.stops))} m`, `열두 곳 가운데 ${Math.min(12, rec.stops)}곳에 갔어요. 다음은 ${stopName(rec.stops, 'ko')}, ${N(stopX(rec.stops))}m`) : say('Fly 400 m to reach the first stop.', '400m를 날면 첫 우표를 받아요.');
  $('stamps').replaceChildren(...Array.from({length: 12}, (_, n) => { const f = document.createElement('figure'), a = document.createElement('canvas'), got = n < rec.stops; a.width = a.height = 132; A.stamp(a.getContext('2d'), n, 132, got); f.append(a); if (!got) f.className = 'none'; f.insertAdjacentHTML('beforeend', `<figcaption>${got ? stopAt(n)[L] : N(stopX(n)) + ' m'}</figcaption>`); return f; })); setMode('album'); $('albumClose').focus({preventScroll: true}); }

const gift = (q, k, px) => { if (!window.SK3?.on || !window.SK3.gift(q, k, px)) A.gift(q, k, px); };

// ---------------------------------------------------------------- feedback
function burst(x, y, n, cols, v = 190) { if (quiet) n = Math.min(4, n); for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, q = v * (.35 + Math.random() * .8); bits.push({x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, r: 2 + Math.random() * 3.5, t: 0, life: .45 + Math.random() * .35, col: cols[i % cols.length], g: 160}); } }
const float = (text, x, y, col, big) => { notes.push({text, x, y, col, big, t: 0}); if (notes.length > 6) notes.shift(); };
let cheerT = 0; function cheer(text) { const e = $('cheer'); e.textContent = text; const i = $('instruments'); e.style.top = i.offsetHeight ? Math.max(H * .24, i.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + e.offsetHeight / 2 + 6) + 'px' : ''; /* under the flight's numbers, never on them */ e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); clearTimeout(cheerT); cheerT = setTimeout(() => e.classList.remove('show'), 1500); }
function dashOn() { play('star'); flash = quiet ? .15 : .5; cheer(say('Shooting star dash!', '별똥별 돌진!')); M?.mood('tense'); }
function comboUi() { const e = $('combo'); if (!run || run.combo < 2) { e.className = ''; return; } e.innerHTML = `<b>${run.combo}</b><span>${say('combo', '콤보')}</span>`; e.className = ''; void e.offsetWidth; e.className = 'show' + (run.combo >= 20 ? ' hot2' : run.combo >= 10 ? ' hot' : ''); }
function handle(ev) {
  const x = planeX(), y = view.y;
  for (const e of ev) {
    if (e.type === 'catch') {
      const fine = e.grade === 'perfect', ex = x + (e.x - run.dist) * view.ppm; if (e.by === 'you') taught++;
      if (e.kind === 'star') { dashOn(); burst(ex, y, 26, ['#ffe27a', '#ff9de0', '#fff'], 280); }
      else if (e.kind === 'letter') { play('letter', e.combo); burst(ex, y, 7, ['#fff8e6', '#e0556a']); float(`+${N(e.coins)}`, ex, y - size() * .6, '#ffe27a', fine); }
      else { play('ring', e.combo, fine); burst(ex, y, fine ? 16 : 9, fine ? ['#fff', '#ffe27a'] : ['#ffc24a', '#ffe27a']); if (fine || e.by !== 'you') float(e.by === 'pilot' ? say('Co-pilot!', '부조종사!') : e.by === 'birds' ? say('Birds!', '새 친구!') : e.by === 'dash' ? '' : say('Perfect!', '정중앙!'), ex, y - size() * .6, fine ? '#fff' : '#9fe0ff', fine); }
      hopT = 0; comboUi();
    } else if (e.type === 'miss') { play('miss'); comboUi(); } else if (e.type === 'whiff') play('whiff');
    else if (e.type === 'warm') { warmFx = 1.1; } else if (e.type === 'bounce') { play('bounce'); burst(x, ground(), 24, ['#fff', '#cfe4ff'], 240); cheer(say('Boing!', '방방!')); }
    else if (e.type === 'stop') { look = {from: Math.max(0, e.n), to: e.n + 1, u: 0}; play('stop'); hud(); burst(x, y, 24, ['#fff8e6', '#ff7f8f', '#ffe27a'], 230); if (e.gift) openPick(); else { cheer(say(`${stopName(e.n, 'en')} · mail +${N(e.coins)}`, `${stopName(e.n, 'ko')} 배달 +${N(e.coins)}`)); keep(); } }
    else if (e.type === 'land') { burst(x, ground(), 18, ['#d8c6a6', '#fff'], 150); landed(); }
  }
}
let warmFx = 0;
// Catching rings is quick tapping in the middle of the screen, and the result sheet opens right under that finger: one more
// catch tap bought a pile of upgrades. After a flight with taps, its buttons wait for a short pause in the tapping.
let lastCatch = -1e9, hold = 0;
const act = () => { if (mode === 'fly') { lastCatch = performance.now(); handle(tap(run)); } };

// ---------------------------------------------------------------- hands
const local = e => { const r = canvas.getBoundingClientRect(); return {x: e.clientX - r.x, y: e.clientY - r.y}; };
canvas.addEventListener('pointerdown', e => {
  if (e.button) return; e.preventDefault(); if (mode === 'fly') return act();
  if (mode === 'landing') { lastCatch = performance.now(); return openResult(bestBefore); }
  if (mode === 'ready' && !drag) { const p = local(e); drag = {id: e.pointerId, x: p.x, y: p.y, far: 0}; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine without */ } }
});
// Any direction launches. Pulling back works like a sling; pushing up or forward throws the plane that way.
function thrown(x, y) { return y < 0 && x > y * .3; }
const lift = () => thrown(pull.x, pull.y) ? -pull.y : pull.y;
// touch-action alone does not stop an in-app browser from taking a drag for its own swipe
for (const name of ['touchstart', 'touchmove']) canvas.addEventListener(name, e => { if ((mode === 'ready' || mode === 'fly') && e.touches.length < 2 && e.cancelable) e.preventDefault(); }, {passive: false});
function updatePull(e) { const p = local(e), lim = size() * 1.35; let x = p.x - drag.x, y = Math.min(lim * .8, p.y - drag.y); if (!thrown(x, y)) y = Math.max(-lim * .4, y); const q = Math.hypot(x, y); if (q > lim) { x *= lim / q; y *= lim / q; } pull = {x, y}; drag.far = Math.max(drag.far, Math.hypot(p.x - drag.x, p.y - drag.y)); }
window.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) updatePull(e); });
window.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; updatePull(e); const q = Math.hypot(pull.x, pull.y) / (size() * 1.35), a = .5 + lift() / (size() * 2.2), tapped = drag.far < Math.max(10, size() * .27); drag = null;
  // a plain tap, or one with a small slip of the finger, launches like the button does; a pull that was brought back to where it began is a change of mind
  if (tapped || q < .15) { pull = {x: 0, y: 0}; if (tapped) launch(); return; } launch(Math.max(.35, q), a); });
function cancelPull() { const id = drag?.id; drag = null; pull = {x: 0, y: 0}; if (id !== undefined) try { canvas.releasePointerCapture(id); } catch { /* already released */ } }
window.addEventListener('pointercancel', e => { if (drag?.id === e.pointerId) cancelPull(); });
canvas.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId) cancelPull(); });
// Tab moves between all currently available sheet controls. Keep the browser's
// normal focus behavior outside the sheets (including the title and launcher).
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  const dialog = activeDialog(); if (!dialog) return;
  // Do not intercept Tab for an external dialog (for example, an ad SDK).
  if (e.target !== document.body && e.target !== document.documentElement && !e.target?.closest?.('#game')) return;
  const controls = [...dialog.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]')].filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
  if (!controls.length) return;
  const i = controls.indexOf(document.activeElement), n = controls.length;
  e.preventDefault(); controls[i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + (e.shiftKey ? n - 1 : 1)) % n].focus();
});
const BIG = {title: 'play', result: 'again', paused: 'resume'};
window.addEventListener('keydown', e => {
  const k = e.key;
  // Focused controls own their native activation; flight shortcuts belong to the playfield.
  if (e.defaultPrevented || e.isComposing) return;
  if (e.ctrlKey || e.metaKey || e.altKey) {
    // A visible game's sheet button can now retain focus while the canvas is inert.
    // Block native activation by a modified Enter/Space on that button only;
    // browser shortcuts, editable input and links outside the sheet remain native.
    if ((k === ' ' || k === 'Enter') && ['pick', 'paused', 'result', 'album'].includes(mode) &&
        !e.target?.isContentEditable && e.target?.closest?.('button') && e.target?.closest?.('#' + mode)) e.preventDefault();
    return;
  }
  if ((k === ' ' || k === 'Enter') && (e.target?.isContentEditable || e.target?.closest?.('button,a[href],input,select,textarea,summary,[role="button"],[role="link"]'))) {
    // Enter held while a newly focused button replaces the old one must not activate it.
    if (e.repeat && e.target?.closest?.('#game') && e.target?.closest?.('button,a[href],summary,[role="button"],[role="link"]')) e.preventDefault();
    return;
  }
  if ((k === ' ' || k === 'Enter') && mode === 'fly') { e.preventDefault(); if (!e.repeat) act(); }
  else if ((k === ' ' || k === 'Enter') && mode === 'ready' && !e.repeat && (k === ' ' || !document.activeElement?.matches('button'))) { e.preventDefault(); launch(); }
  // with nothing focused, Enter or Space presses the big button of the screen that is open
  else if ((k === ' ' || k === 'Enter') && !e.repeat && BIG[mode] && !document.activeElement?.matches('button,a,input,summary')) { e.preventDefault(); $(BIG[mode]).click(); }
  // A digit held before delivery is not a new gift choice.
  else if (mode === 'pick' && /^[123]$/.test(k) && !e.repeat) take(+k - 1);
  else if (mode === 'pick' && (k === 'ArrowRight' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowUp')) {
    const b = [...$('cards').children], n = b.length;
    if (!n) return;
    const i = b.indexOf(document.activeElement), forward = k === 'ArrowRight' || k === 'ArrowDown';
    // The announcement owns initial focus. Enter the row at the corresponding edge.
    b[i < 0 ? (forward ? 0 : n - 1) : (i + (forward ? 1 : n - 1)) % n].focus();
    e.preventDefault();
  }
  else if (!e.repeat && (k === 'Escape' || k === 'p' || k === 'P' || (e.code === 'KeyP' && !/^[a-z]$/i.test(k)))) { if (mode === 'fly') pause(); else if (mode === 'paused') resume(); else if (mode === 'album') closeAlbum(); else if (mode === 'ready') title(); }
});
document.addEventListener('contextmenu', e => { if (e.target === canvas) e.preventDefault(); });
function resume() { setMode('fly'); acc = 0; last = 0; canvas.focus({preventScroll: true}); }
const closeAlbum = () => { setMode(albumFrom); if (albumFrom === 'title') $('book').focus({preventScroll: true}); };
$('play').onclick = () => { play('tick'); rec.checkpoint ? resumeSaved() : ready(); }; $('launch').onclick = () => launch(); $('toTitle').onclick = title; $('pause').onclick = pause; $('resume').onclick = resume;
$('land').onclick = () => { run.phase = 'landed'; run.offer = null; landed(); }; $('quit').onclick = () => { keep(); title(); }; $('again').onclick = () => { const go = () => ready(); ADS && rec.flights > 2 ? ADS.breakAt('next', 'flight', go) : go(); }; $('home').onclick = title; $('book').onclick = album; $('albumClose').onclick = closeAlbum;
$('result').addEventListener('click', e => { const now = performance.now(); if (now >= hold) return; e.preventDefault(); e.stopPropagation(); hold = now + 500; }, true);
$('lang').onclick = () => { keep(); if (put('gamebox:lang', KO ? 'en' : 'ko')) location.reload(); };
function paintSound() { $('sound').classList.toggle('mute', !sound); $('sound').setAttribute('aria-pressed', String(sound)); setSound(sound); M?.sound(sound); }
$('sound').onclick = () => { sound = !sound; put('skiffstamp:sound', sound ? 'on' : 'off'); paintSound(); if (sound) play('pick'); };
window.addEventListener('blur', () => { cancelPull(); pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelPull(); if (mode === 'fly') pause(); else keep(); } }); window.addEventListener('pagehide', keep);

// ---------------------------------------------------------------- drawing
// the numbers lie across the sky: the highest flight still stays under them (measured, because their words can wrap)
let skyAt = '', skyLow = 0;
function skyTop() {
  const e = $('instruments'), k = W + 'x' + H + ':' + e.offsetHeight;
  if (k !== skyAt && e.offsetHeight) { skyAt = k; skyLow = e.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top; }
  const flat = W > H && H <= 520;   // a phone on its side: room for a balloon's top between the numbers and the highest flight
  return Math.min(H * (flat ? .46 : .37), Math.max(H * .17, skyLow ? skyLow + size() * (H > W ? .42 : flat ? .66 : .3) : 0));
}
const yOf = h => { const top = skyTop(), g = ground() - size() * .22, ref = run ? stats(run.levels, run.craft).height * 1.15 : 80; return top + (g - top) * Math.exp(-h / ref * 1.05); };
let hudT = 0;
function hud() {
  if (!run) return;
  const v = instruments(run), dir = {up: '↑', down: '↓', level: '→'}[v.direction];
  $('instruments').dataset.direction = v.direction; $('instruments').classList.toggle('near-ground', v.low);
  $('altN').textContent = N(v.altitude) + ' m';
  $('verticalN').textContent = dir + ' ' + (v.vertical >= 0 ? '+' : '−') + (Math.abs(v.vertical) < 10 ? Math.abs(v.vertical).toFixed(1) : N(Math.abs(v.vertical))) + ' m/s'; $('instruments').classList.toggle('long', v.speed >= 1000 || v.altitude >= 1000);
  $('motionN').textContent = v.source === 'ground' ? say('Landed', '착륙') : v.low ? say('Descending · ground near', '하강 중 · 지면 가까움') : v.direction === 'up' ? say('Climbing', '상승 중') : v.direction === 'down' ? say('Descending', '하강 중') : say('Level flight', '수평 비행');
  $('airN').textContent = {ground: say('On the ground', '지면에 도착'), dash: say('Star dash', '별똥별 질주'), thermal: say('In rising air', '상승기류 통과 중'), lift: say('Remaining lift', '남아 있는 상승력'), glide: say('Natural glide', '자연 활공')}[v.source];
  $('speedN').textContent = N(v.speed) + ' m/s';
  const task = contractProgress(rec, run); $('flightTask').textContent = task ? (task.done ? say('✓ Contract ready · land to certify', '✓ 임무 달성 · 착륙하면 인증') : taskText(task)) : say('All routes certified · beat your best', '항로 인증 완료 · 최고 기록에 도전');
  $('distN').textContent = N(run.dist); $('bagN').textContent = N(pay(run));
  const a = run.stop ? stopX(run.stop - 1) : 0, b = stopX(run.stop), left = Math.max(0, b - run.dist); $('roadText').textContent = say(`Next: ${stopName(run.stop, 'en')}, ${N(left)} m`, `다음은 ${stopName(run.stop, 'ko')}, ${N(left)}m`); $('roadFill').style.transform = `scaleX(${Math.max(0, Math.min(1, (run.dist - a) / (b - a)))})`;
  if (!shownRecord && rec.best && run.dist > rec.best) { shownRecord = true; cheer(say('Farther than ever!', '최고 기록을 넘었어요!')); play('record'); burst(planeX(), view.y, 26, ['#ffd23c', '#9dffd8', '#ff9de0'], 260); }
}
function text(s, x, y, px, col, align = 'center') { c.font = `800 ${px}px system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif`; c.textAlign = align; c.lineJoin = 'round'; c.lineWidth = px * .26; c.strokeStyle = '#141d45cc'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
// a word over something near the edge of the picture stays whole inside it
function inside(s, x, px) { c.font = `800 ${px}px system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif`; const h = c.measureText(s).width / 2 + 8; return Math.max(h, Math.min(W - h, x)); }
function sling(px, py) { // the launcher: two posts and a band
  const x = padX(), g = ground() + H * .03, s = size(), y = padY(); c.lineCap = 'round';
  c.strokeStyle = '#5a3324'; c.lineWidth = s * .13; c.beginPath(); c.moveTo(x + s * .18, g); c.lineTo(x + s * .18, y + s * .32); c.lineTo(x + s * .42, y - s * .1); c.stroke();
  c.strokeStyle = '#e0556a'; c.lineWidth = s * .06; c.beginPath(); c.moveTo(x + s * .42, y - s * .08); c.lineTo(px - s * .3, py + s * .06); c.lineTo(x - s * .02, y - s * .08); c.stroke();
  return () => { c.strokeStyle = '#8a5236'; c.lineWidth = s * .14; c.beginPath(); c.moveTo(x + s * .18, y + s * .32); c.lineTo(x - s * .02, y - s * .1); c.stroke(); A.disc(c, x - s * .02, y - s * .1, s * .09, '#ffd27a'); A.disc(c, x + s * .42, y - s * .1, s * .08, '#ffd27a'); };
}
// the same picture for sky3d.js: what is where, in page pixels
function scene3(G, s) {
  const o = {W, H, G, s, t: quiet ? 2 : clock, look, scroll, quiet, bits, warm: warmFx, fresh: run ? run.id : 'home', home: mode === 'title' || mode === 'album'};
  if (!run) {
    const show = mode === 'ready', bob = Math.sin(clock * 1.8) * H * .008, x = show ? padX() + pull.x : W * (tall() ? .5 : .77), y = show ? padY() + pull.y + bob * .3 : H * (tall() ? .5 : .46) + bob * 2;
    o.air = !show; o.plane = {id: rec.craft, x, y, s: show ? s : s * 1.5, rot: show ? (pull.x || pull.y ? Math.atan2(-lift(), Math.max(1, Math.abs(pull.x))) * .7 : -.12) : -.1 + Math.sin(clock * 1.3) * .04}; if (show) o.sling = {x: padX(), y: padY()};
    else o.mail = Array.from({length: tall() ? 5 : W < 1100 ? 2 : 3}, (_, i) => ({x: x - s * (1.1 + i * .62), y: y + Math.sin(clock * 2 - i * .7) * s * .2 + i * 4, s: s * (.42 - i * .035), r: Math.sin(clock + i) * .4})); return o;
  }
  o.land = x => { let n = 0; const d = run.dist + (x - view.x) / Math.max(.02, view.ppm); while (n < 11 && stopX(n) <= d) n++; return n; };   // which of the twelve lands lies at this place of the picture
  const px = view.x, y = view.y, ppm = view.ppm, X = m => px + (m - run.dist) * ppm, hot = mode === 'fly' ? near(run) : null, hop = hopT < .25 && !quiet ? Math.sin(hopT / .25 * Math.PI) * .14 : 0;
  o.stops = []; for (let n = Math.max(0, run.stop - 1); n < run.stop + 2; n++) { const x = X(stopX(n)); if (x > -s * 2 && x < W + s * 2) o.stops.push({x, done: n < run.stop}); }
  if (rec.best > 0 && X(rec.best) > 0 && X(rec.best) < W) o.best = X(rec.best); o.dash = run.dash > 0; if (!quiet) o.trail = trail.map(q => ({x: X(q.d), y: q.y})); if (run.gifts.birds) o.birds = Math.min(8, 2 + run.gifts.birds);
  o.things = []; for (const t of run.things) { const [x, ty, dim] = place(t, px, y, ppm, s); if (x > W + s || x < -s) continue; const is = hot?.thing === t; o.things.push({kind: t.kind, n: t.n, x, y: ty, s: s * (t.kind === 'ring' ? .95 : .8), hot: is, sweet: is && hot.sweet, dim}); }
  o.plane = {id: run.craft, x: px, y, s: s * (1 + hop), rot: view.tilt, dash: run.dash > 0}; return o;
}
function place(t, px, y, ppm, s) { const d = t.x - run.dist, off = Math.max(0, Math.min(1, (Math.abs(d) - reach(run).open) / (run.spd * 1.3))); return [px + d * ppm, y + Math.sin(t.n * 2.1) * H * .07 * off, d < -reach(run).open * .9]; }
// a place's name stands on the ground under its houses, clear of the plane and the rings, and is never cut by the edge it comes in from
function stopSign(name, x, y, px, passed, taken) {
  c.font = `800 ${px}px system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif`; const w = c.measureText(name).width + px * 1.5, h = px * 1.8, left = Math.min(x - w / 2, W - w - 8);
  // a fast plane has several places in view at once: a name that would lie on another one stays away
  if (left + w < 0 || taken.some(t => left < t[1] + 6 && left + w > t[0] - 6)) return; taken.push([left, left + w]); c.fillStyle = passed ? '#2c6a5ccc' : '#141d45cc'; c.beginPath(); if (c.roundRect) c.roundRect(left, y - h * .68, w, h, h / 2); else c.rect(left, y - h * .68, w, h); c.fill();
  c.textAlign = 'center'; c.fillStyle = passed ? '#c8ffe8' : '#fff0c7'; c.fillText(name, left + w / 2, y);
}
function draw(dt) {
  c.setTransform(D, 0, 0, D, 0, 0); const G = ground(), s = size(), three = !!window.SK3?.on && window.SK3.frame(canvas, scene3(G, s)); if (three) c.clearRect(0, 0, W, H); else {
  A.backdrop(c, W, H, G, {...look, scroll, t: clock, speed: run && mode === 'fly' ? Math.min(2, run.spd / 90 + (run.dash > 0 ? .8 : 0)) : .2, quiet}); }
  if (!run) {
    const show = mode === 'ready', bob = Math.sin(clock * 1.8) * H * .008, x = show ? padX() + pull.x : W * (tall() ? .5 : .77), y = show ? padY() + pull.y + bob * .3 : H * (tall() ? .5 : .46) + bob * 2;
    if (show) { const front = three ? () => {} : sling(x, y); if (pull.x || pull.y) for (let i = 1; i < 9; i++) { const q = i / 9, k = Math.hypot(pull.x, pull.y) / s; A.disc(c, padX() + q * s * 3.5 * k, padY() - (q * (1.1 + lift() / s) - q * q * .7) * s * 2 * k, 4 - q * 2, `rgba(255,240,190,${.9 - q * .7})`); } if (!three) A.plane(c, rec.craft, x, y, s, pull.x || pull.y ? Math.atan2(-lift(), Math.max(1, Math.abs(pull.x))) * .7 : -.12, clock, false); front(); if (!pull.x && !pull.y && !quiet) { const u = clock * .7 % 1; c.globalAlpha = Math.sin(u * Math.PI) * .8; A.disc(c, x - s * .2 - u * s * .9, y + s * .55 + u * s * .3, s * .1, '#fff'); c.globalAlpha = 1; } }
    else if (!three) { for (let i = 0; i < (tall() ? 5 : W < 1100 ? 2 : 3); i++) A.envelope(c, x - s * (1.1 + i * .62), y + Math.sin(clock * 2 - i * .7) * s * .2 + i * 4, s * (.3 - i * .025), Math.sin(clock + i) * .4); A.plane(c, rec.craft, x, y, s * 1.5, -.1 + Math.sin(clock * 1.3) * .04, clock, false); }
  } else {
    const px = view.x, y = view.y, ppm = view.ppm, X = m => px + (m - run.dist) * ppm;
    const unit = Math.max(25, 25 * Math.pow(2, Math.floor(Math.log2(stats(run.levels, run.craft).height / 62))));
    if (mode !== 'result' && mode !== 'pick') for (const metres of [0, unit, unit * 2, unit * 4]) {   // the marks do not shine through a sheet
      const ay = metres ? yOf(metres) : ground(); if (ay < H * .24 || ay > H * .87) continue;
      c.save(); c.strokeStyle = '#e9f1ff3a'; c.lineWidth = 1; c.setLineDash([3, 9]); c.beginPath(); c.moveTo(W * .7, ay); c.lineTo(W - 12, ay); c.stroke(); c.restore();
      if (metres || H >= 420) text(metres ? N(metres) + ' m' : say('Ground · 0 m', '지면 · 0 m'), W - 16, ay - 5, 13, '#e9f1ff', 'right');   // on a phone's side the place names stand on that very line
    }
    const coach = mode === 'fly' && taught < 3 && rec.flights < 2;
    // stops ahead: a post house with a flag
    const named = []; for (const n of [run.stop, run.stop + 1, run.stop - 1]) { if (n < 0) continue; const x = X(stopX(n)); if (x < -s * 2 || x > W + s * 2) continue; if (three) { stopSign(stopName(n, L), x, G + H * (tall() ? .05 : coach && H < 620 ? .015 : .045), Math.max(14, Math.min(19, s * .2)), n < run.stop, named); continue; } c.fillStyle = '#e9d5a3'; c.fillRect(x - 2, G - s * 1.5, 4, s * 1.5 + H * .02); A.poly(c, [x, G - s * 1.5, x + s * .85, G - s * 1.28, x, G - s * 1.05], n < run.stop ? '#9dffd8' : '#ff7f8f', '#28304f', 2); A.envelope(c, x + s * .27, G - s * 1.28, s * .26, 0); text(stopName(n, L), x, G - s * 1.62, Math.max(14, s * .2), '#fff'); }
    if (rec.best > 0) { const x = X(rec.best); if (x > 0 && x < W) { if (three) { if (!shownRecord) text(say('Best', '최고'), x, Math.max(H * .16 - 6, skyLow + 18), 14, '#9dffd8'); } else { c.strokeStyle = '#9dffd8aa'; c.setLineDash([8, 8]); c.lineWidth = 2; c.beginPath(); c.moveTo(x, H * .16); c.lineTo(x, G); c.stroke(); c.setLineDash([]); if (!shownRecord) text(say('Best', '최고'), x, H * .16 - 6, 14, '#9dffd8'); } } }
    if (warmFx > 0 && !three) { c.save(); c.globalAlpha = Math.min(1, warmFx) * .55; const g = c.createLinearGradient(0, G, 0, y - s); g.addColorStop(0, '#ffb34700'); g.addColorStop(.5, '#ffcf7a99'); g.addColorStop(1, '#ffcf7a00'); c.fillStyle = g; c.fillRect(px - s * .7, y - s, s * 1.4, G - y + s); c.restore(); }
    if (!quiet && !three) { c.lineCap = 'round'; for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i], q = i / trail.length; c.strokeStyle = run.dash > 0 ? `rgba(255,${170 + q * 60},110,${q * .7})` : `rgba(255,248,225,${q * .4})`; c.lineWidth = q * s * (run.dash > 0 ? .3 : .09); c.beginPath(); c.moveTo(X(a.d), a.y); c.lineTo(X(b.d), b.y); c.stroke(); } }
    const hot = mode === 'fly' ? near(run) : null;
    if (!three) for (const t of run.things) { const [x, ty, dim] = place(t, px, y, ppm, s); if (x > W + s || x < -s) continue; const is = hot?.thing === t; if (dim) c.globalAlpha = .4; if (t.kind === 'ring') A.ring(c, x, ty, s * .95, is, is && hot.sweet, clock); else if (t.kind === 'letter') { if (is) A.glow(c, x, ty, s * .8, '255,240,190', .6); A.balloon(c, x, ty + s * .12, s * .8, clock + t.n); } else A.comet(c, x, ty, s * .8, clock); c.globalAlpha = 1; }
    if (run.gifts.birds && !three) for (let i = 0; i < 2 + run.gifts.birds; i++) { const bx = px - s * (.75 + i * .3), by = y - s * (.35 + (i % 2) * .3) + Math.sin(clock * 3 + i) * 5, f = Math.sin(clock * 14 + i) * s * .06; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(bx - s * .11, by - f); c.lineTo(bx, by); c.lineTo(bx + s * .11, by - f); c.stroke(); }
    hopT += dt; const hop = hopT < .25 && !quiet ? Math.sin(hopT / .25 * Math.PI) * .14 : 0;
    if (!three) { A.oval(c, px, G + H * .03, s * .4 * Math.max(.3, 1 - (G - y) / H), s * .06, '#0a122f44'); A.plane(c, run.craft, px, y, s * (1 + hop), view.tilt, clock, run.dash > 0); }
    if (coach) { const t = run.things[0]; if (t) { const on = !!hot; text(on ? say('Now, tap!', '지금 톡!') : say('Tap as a ring or letter arrives', '고리나 편지가 닿을 때 톡 눌러요'), on ? Math.max(px, 70) : W / 2, on ? (y - s * .95 - 26 > Math.max(skyLow, tall() ? 0 : 64) ? y - s * .95 : y + s * 1.25) : tall() ? H * .915 : H < 620 ? H - 9 : H * .95, on ? 26 : H < 420 && !tall() ? 17 : Math.min(20, W * .048), on ? '#fff' : '#ffe9b8'); } }
    if (mode === 'fly' && run.alt < stats(run.levels, run.craft).height * .16 && run.vy < 0 && !notes.length && !(coach && hot)) text(say('Low!', '낮아요!'), px, y - s * .75, 18, '#ffb0a0');
  }
  for (const b of bits) { c.globalAlpha = Math.max(0, 1 - b.t / b.life); if (b.sq) { c.fillStyle = b.col; c.fillRect(b.x, b.y, b.r * 1.5, b.r * (1 + Math.sin(b.t * 9))); } else if (!three) A.disc(c, b.x, b.y, b.r * (1 - b.t / b.life * .6), b.col); } c.globalAlpha = 1;
  for (const n of notes) { c.globalAlpha = Math.max(0, Math.min(1, 2.2 - n.t * 2.5)); text(n.text, inside(n.text, n.x, n.big ? 23 : 18), Math.max(n.y - n.t * 46, mode === 'fly' && tall() ? skyLow + 16 : 0), n.big ? 23 : 18, n.col); } c.globalAlpha = 1;
  if (flash > 0) { c.fillStyle = `rgba(255,240,200,${flash * .5})`; c.fillRect(0, 0, W, H); }
}
function frame(now) {
  requestAnimationFrame(frame); const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; clock += dt;
  if (mode === 'fly') {
    acc += dt; let ev = []; while (acc >= STEP && run.phase === 'flying') { acc -= STEP; ev = ev.concat(step(run, STEP)); }
    const e = 1 - Math.exp(-dt * 4), before = run.dash > 0; view.ppm += (scale() - view.ppm) * (1 - Math.exp(-dt * 2)); view.x += (planeX() - view.x) * e; const ty = yOf(run.alt); view.y += (ty - view.y) * (1 - Math.exp(-dt * 7)); view.tilt += (Math.max(-.45, Math.min(.32, -run.vy * .022)) - view.tilt) * e;
    scroll += run.spd * dt * view.ppm * .9; trail.push({d: run.dist - size() * .5 / view.ppm, y: view.y}); if (trail.length > 34) trail.shift();
    if (ev.length) handle(ev); M?.mood(mode !== 'fly' ? 'calm' : before ? 'tense' : 'play'); if ((saveIn -= dt) < 0) { saveIn = 3; keep(); } if ((hudT -= dt) < 0) { hudT = .08; hud(); }
  } else if (mode === 'landing') { scroll += 40 * dt; } else if (mode === 'title') scroll += quiet ? 0 : 60 * dt;
  look.u = Math.min(1, look.u + dt / 2.5); if (run && look.u >= 1) look.from = look.to; warmFx = Math.max(0, warmFx - dt); flash = Math.max(0, flash - dt * 1.6);
  for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; b.vx *= .985; } bits = bits.filter(b => b.t < b.life); for (const n of notes) n.t += dt; notes = notes.filter(n => n.t < .9);
  if (mode !== 'paused') draw(dt); else draw(0);
}
M?.start('skiff'); paintSound(); ADS?.hooks?.({pause() { M?.hold(true); setSound(false); }, resume() { M?.hold(false); setSound(sound); }});
if (!writable) $('warn').hidden = false;
if (landedOld) { const d = structuredClone(rec); d.last = {dist: landedOld.dist, coins: landedOld.coins, bonus: 0, stamps: [], record: false, old: true}; if (commit(d)) { result = d.last; openResult(rec.best); } else title(); } else title();
requestAnimationFrame(frame);
window.__sky = {get run() { return run; }, get mode() { return mode; }, get rec() { return rec; }};
