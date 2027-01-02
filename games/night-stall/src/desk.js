// The counter top: everything the owner decides during a night, one tap each, without stopping the shift.
// Also the closing card between nights. State lives in the engine; this file only shows it and calls it.
(function (g) {
  'use strict';
  const $ = id => document.getElementById(id), E = g.NSTEngine, N = n => g.NSTEcon.compact(n);
  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    fire: svg('<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z" fill="currentColor"/>'),
    staff: svg('<path d="M4 15c4 0 5-2 6-6l4 1c0 3 1 4 6 5v3H4z" fill="currentColor"/><path d="M2 8h5M3 11h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
    taste: svg('<path d="M4 11h16a8 8 0 0 1-16 0z" fill="currentColor"/><path d="M9 8c-1-2 1-2 0-4M14 8c-1-2 1-2 0-4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>'),
    tray: svg('<path d="M3 7h18v3H3zM3 15h18v3H3z" fill="currentColor"/><circle cx="8" cy="5" r="2" fill="currentColor"/><circle cx="15" cy="13" r="2" fill="currentColor"/>'),
    sign: svg('<path d="M4 4h16v10H4z" fill="currentColor"/><path d="M8 14v6M16 14v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
    cook: svg('<path d="M6 12a4 4 0 1 1 2-7 5 5 0 0 1 8 0 4 4 0 1 1 2 7v7H6z" fill="currentColor"/>'),
    service: svg('<circle cx="12" cy="6" r="3.4" fill="currentColor"/><path d="M5 20c0-6 3-9 7-9s7 3 7 9z" fill="currentColor"/>'),
    stall: svg('<path d="M3 9l2-5h14l2 5z" fill="currentColor"/><path d="M5 11v9M19 11v9M5 14h14" stroke="currentColor" stroke-width="2.4"/>'),
    walk: svg('<path d="M5 12a7 7 0 1 1 3 5.700M5 18v-5h5" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
    coin: svg('<circle cx="12" cy="12" r="8.500" fill="#ffd067"/><circle cx="12" cy="12" r="5.200" fill="none" stroke="#b98529" stroke-width="1.800"/>'),
    lamp: svg('<path d="M9 3h6v2H9z" fill="currentColor"/><ellipse cx="12" cy="12" rx="6" ry="7" fill="currentColor"/><path d="M9 19h6v2H9z" fill="currentColor"/>'),
    moon: svg('<path d="M15 3a9 9 0 1 0 6 12A8 8 0 0 1 15 3z" fill="currentColor"/>')
  };
  const TEXT = {
    ko: {
      up: { fire: ['화력', '요리가 빨라져요'], staff: ['발걸음', '더 빨리 내줘요'], taste: ['맛', '음식값이 올라요'], tray: ['진열대', '찰수록 값이 올라요'], sign: ['간판', '손님이 늘어요'] },
      hire: { cook: ['요리사', '오늘 밤 알바'], service: ['서빙', '오늘 밤 알바'] }, post: { balanced: '손님 응대', cook: '주방 돕기', service: '홀 돕기' },
      open: m => m, more: '새 매대', firstSub: n => '새 음식 · 하나에 ' + n, moreSub: m => m + ' 한 곳 더', full: '최대', crewFull: '세 명 다 찼어요', short: n => '동전 ' + n + '개 더 필요해요',
      invest: '한 번에 강화', investSub: n => n + '가지 가능', investHire: m => m + ' 먼저', investNext: (m, n) => m + '까지 ' + n, speed: ['빠르게', '느긋하게'],
      teach: '손님을 누르면 사장님이 만들어서 가져다줘요', cook: '요리가 밀려요. 주방을 도와주세요', service: '음식이 기다려요. 홀을 도와주세요', cookOn: '사장님이 주방을 돕고 있어요', serviceOn: '사장님이 홀을 돕고 있어요', idle: '장사가 잘돼요', shelf: n => '진열대가 든든해요. 음식값 +' + n + '%', shelfDaily: '미리 만들어 둬요', gull: '갈매기를 눌러 쫓아 주세요', coins: '떨어진 동전을 눌러 주우세요',
      bought: (m, l) => m + ' ' + l + '단계! ', hired: '알바가 왔어요', cover: { cook: '사장님은 주방으로!', service: '사장님은 홀로!' }, moreRow: '살 수 있는 게 늘었어요!', andMore: n => ' 외 ' + n + '가지', wages: n => '한 번에 강화는 내일 알바비 ' + n + '개를 남겨 둬요', back: '어제 알바가 다시 왔어요', star: n => '별 ' + n + '개 달성!', close: '별 셋 달성! 일찍 마감하기', closeOne: '목표 달성! 일찍 마감하기',
      left: '남은 밤', night: (a, b) => a + '-' + b, done: ['오늘은 아쉬웠어요', '별 하나!', '별 둘!', '별 셋!'], over: '이번 여행은 여기까지예요', overText: (n, k) => n + '번째 밤까지 왔어요. ' + (k ? '달조각 ' + k + '개로 강화하고 다시 떠나요.' : '다시 떠나면 더 멀리 갈 수 있어요.'), lost: n => '목표를 못 채워 등불 하나가 꺼졌어요. ' + n + '개 남았어요.',
      stat: ['번 돈', '받은 손님', '직접 대접', '놓친 손님'], goal: '목표', rumor: '손님들 소문 하나를 골라요', chosen: '골랐어요. 다음 밤에 바로 쓰여요', plan: '내일 장사 방식을 하나 골라요', shop: '동전으로 강화', meta: '달조각으로 영구 강화', metaAll: '한 번에', metaWhen: '산 강화는 새 여행을 시작할 때부터 쓰여요', ready: n => n + '가지 가능', arrange: '매대 배치', pick: '하나를 골라 주세요', next: '다음 밤',
      plans: { compact: ['짧은 길', '음식을 더 빨리 내줘요'], warm: ['보온 진열대', '음식이 오래 따뜻하고 팁이 늘어요'], tray: ['넓은 진열대', '두 그릇 더 만들어 둬요'] },
      metas: { startCoins: ['두둑한 주머니', '첫 동전 +15, 음식값\u00a0+6%'], sauce: ['비법 양념', '음식값 +18%'], regulars: ['단골 손님', '손님 +6%'], arms: ['큰 진열대', '진열 +1칸'] },
      advice: { cook: '서빙보다 조리가 늦었어요. 화력을 올리면 좋아요.', service: '조리보다 서빙이 늦었어요. 홀을 돕거나 발걸음을 올리면 좋아요.', even: '' },
      noHelp: { cook: '서빙보다 조리가 늦었어요. 요리사 알바를 부르면 좋아요.', service: '조리보다 서빙이 늦었어요. 서빙 알바를 부르거나 홀을 도와주세요.' },
      boss: (b, m, n) => b + ': ' + m + ' ' + n + '그릇을 기다려요', rehire: '어제 알바 다시 부르기', and: '과 ', book: '많이 낼수록 값이 올라요', served: n => n + '그릇', daily: '오늘의 한 밤', best: n => '오늘 최고 기록 ' + n
    },
    en: {
      up: { fire: ['Fire', 'Cooks faster'], staff: ['Speed', 'Serves faster'], taste: ['Taste', 'Higher prices'], tray: ['Shelf', 'Fuller, pays more'], sign: ['Sign', 'More guests'] },
      hire: { cook: ['Cook', 'Tonight only'], service: ['Server', 'Tonight only'] }, post: { balanced: 'Guests', cook: 'Kitchen', service: 'Serving' },
      open: m => m, more: 'Stall +1', firstSub: n => 'New food, ' + n + ' each', moreSub: m => 'One more ' + m, full: 'Max', crewFull: 'All three hired', short: n => n + ' more coins needed',
      invest: 'Upgrade all', investSub: n => n + (n === 1 ? ' ready' : ' ready'), investHire: m => m + ' first', investNext: (m, n) => n + ' for ' + m, speed: ['Faster', 'Easy pace'],
      teach: 'Tap a guest: the owner cooks and serves', cook: 'Cooking is behind. Help the kitchen', service: 'Food is waiting. Help serve', cookOn: 'You are helping the kitchen', serviceOn: 'You are helping serve', idle: 'Business is good', shelf: n => 'A full shelf: prices +' + n + '%', shelfDaily: 'More ready food', gull: 'Tap the gull to shoo it away', coins: 'Tap the dropped coins',
      bought: (m, l) => m + ' level ' + l + '! ', hired: 'Your helper is here', cover: { cook: 'You take the kitchen!', service: 'You take the floor!' }, moreRow: 'More things to buy!', andMore: n => ' and ' + n + ' more', wages: n => 'Upgrade all keeps ' + n + ' coins for tomorrow’s helpers', back: 'Last night’s crew is back', star: n => n + (n === 1 ? ' star!' : ' stars!'), close: 'Three stars! Close early', closeOne: 'Goal reached! Close early',
      left: 'Night left', night: (a, b) => a + '-' + b, done: ['Goal missed', 'One star!', 'Two stars!', 'Three stars!'], over: 'This tour ends here', overText: (n, k) => 'You reached night ' + n + '. ' + (k ? 'Spend ' + k + ' moon shards and set out stronger.' : 'You will get further next time.'), lost: n => 'The goal was missed, so one lantern went out. ' + n + ' left.',
      stat: ['Earned', 'Guests', 'You served', 'Walked away'], goal: 'Goal', rumor: 'Pick one rumour', chosen: 'Picked. It counts from the next night', plan: 'Pick how you run the stall', shop: 'Spend coins', meta: 'Permanent boosts', metaAll: 'All at once', metaWhen: 'Boosts count from the next tour you start', ready: n => n + ' ready', arrange: 'Arrange stalls', pick: 'Pick one first', next: 'Next night',
      plans: { compact: ['Short path', 'Serve faster'], warm: ['Warm shelf', 'Food stays warm, bigger tips'], tray: ['Wide shelf', 'Two more dishes ready'] },
      metas: { startCoins: ['Deep pockets', '+15 first coins, prices\u00a0+6%'], sauce: ['Secret sauce', 'Prices +18%'], regulars: ['Regulars', 'Guests +6%'], arms: ['Big shelf', 'Shelf +1'] },
      advice: { cook: 'Cooking held you back more than serving. Raise Fire.', service: 'Serving held you back more than cooking. Help serve, or raise Speed.', even: '' },
      noHelp: { cook: 'Cooking held you back more than serving. Hire a cook.', service: 'Serving held you back more than cooking. Hire a server, or help serve.' },
      boss: (b, m, n) => b + ' wants ' + n + ' × ' + m, rehire: 'Call last night’s crew back', and: ' and ', book: 'The more you serve, the more it sells for', served: n => n + ' served', daily: 'Tonight only', best: n => 'Best today ' + n
    }
  };
  const UPS = ['fire', 'taste', 'tray', 'sign', 'staff'], SHELF = ['fire', 'tray', 'taste', 'sign', 'staff'], LATER = ['taste', 'sign', 'staff', 'stall'], POSTS = ['cook', 'service', 'balanced'];
  let api = null, dock = null, wideRun = null, toast = '', toastAt = 0, starsSeen = 0, starsRun = null, starsPopped = null, tiles = new Map();
  const T = () => TEXT[api.lang()], run = () => api.run();
  function say(text) { toast = text; toastAt = performance.now(); }
  function tile(key, icon, onclick) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tile'; b.dataset.tile = key;
    b.innerHTML = '<i>' + icon + '</i><b></b><small></small><em></em>'; b.onclick = onclick;
    // hold to keep buying
    let hold = 0, rep = 0; const stop = () => { clearTimeout(hold); clearInterval(rep); hold = rep = 0; };
    b.onpointerdown = () => { stop(); hold = setTimeout(() => { rep = setInterval(() => { if (b.disabled || !b.isConnected) stop(); else onclick(); }, 130); }, 420); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.oncontextmenu = e => e.preventDefault();
    return b;
  }
  function put(b, name, sub, price, off, why, hot, pips) {
    const key = [name, sub, price, off, why, hot, pips, b.dataset.lang].join('|'); if (b.dataset.key === key) return; b.dataset.key = key;
    b.querySelector('b').textContent = name; b.querySelector('small').textContent = sub; b.querySelector('em').innerHTML = pips ? '' : ''; b.querySelector('em').append(...(price === null ? [] : [price]));
    b.disabled = off; b.title = off && why ? why : sub; b.toggleAttribute('data-hot', !!hot && !off); b.setAttribute('aria-label', name + ', ' + sub + (price === null ? '' : ', ' + price) + (off && why ? ', ' + why : ''));
  }
  // a tile can also be off because the stall is closed; only a real shortage names a number
  const lack = (w, cost, s) => cost > s.coins ? w.short(N(Math.ceil(cost - s.coins))) : '';
  // what one more level does, in plain numbers
  function upgradeTile(b, s, id) {
    const w = T(), level = s.lv[id], full = (id === 'tray' && E.displayCapacity(s) >= 64) || (id === 'staff' && level >= 20), cost = E.quote(s, id), off = full || s.coins < cost;
    put(b, w.up[id][0] + ' ' + level, upText(w, s, id), full ? w.full : N(cost), off, full ? w.full : lack(w, cost, s), b.dataset.want === '1');
  }
  // the daily night has no shelf bonus: every player meets the same rules there
  function upText(w, s, id) { return id === 'tray' && s.mode === 'daily' ? w.shelfDaily : w.up[id][1]; }
  function bump(b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  function buy(id, b) { const s = run(); if (!api.can()) return; if (E.buy(s, id)) { api.sound('upgrade'); const w = T(); say(id.startsWith('station:') || id === 'tteok' ? w.more + '!' : w.bought(w.up[id][0], s.lv[id]) + upText(w, s, id)); bump(b); api.changed(); } }
  // what the one button is about to buy, in the words of its tile
  function itemName(id) { const w = T(); return id === 'tteok' ? api.t().tteok : id.startsWith('hire-') ? w.hire[id.slice(5)][0] : w.up[id][0]; }
  function investAll(b) { const s = run(); if (!api.can()) return; const got = E.invest(s), list = Object.entries(got); if (!list.length) return; api.sound('chapter'); bump(b); const more = cover(), few = list.length > 3 || more && list.length > 1 ? (more ? 1 : 2) : list.length; say(list.slice(0, few).map(([id, n]) => itemName(id) + ' +' + n).join(', ') + (few < list.length ? T().andMore(list.length - few) : '') + more); api.changed(); }
  // one helper cannot run both sides: an idle owner steps in on the other one, and the line under the scene says so
  function cover() { const s = run(); return E.cover(s) ? ' · ' + T().cover[s.ops.focus] : ''; }
  // demand per menu decides which stall is worth doubling
  function busiest(s) { const n = {}; for (const c of s.customers) n[c.menu] = (n[c.menu] || 0) + 1; return s.stations.map(z => z.id).filter((id, i, a) => a.indexOf(id) === i).sort((a, b) => (n[b] || 0) - (n[a] || 0) || E.price(s, b) - E.price(s, a))[0]; }
  function build() {
    dock = $('managerDock'); if(!$('liveArrange')){const b=document.createElement('button');b.id='liveArrange';b.type='button';b.setAttribute('aria-pressed','false');b.onclick=()=>{if(api.live())api.arrange();};$('pause').before(b);} $('focusChoices').replaceChildren(); $('quickChoices').replaceChildren(); tiles = new Map();
    for (const id of POSTS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.focus = id; b.innerHTML = '<i>' + ICON[id === 'balanced' ? 'walk' : id] + '</i><span></span>'; b.onclick = () => { if (api.can() && E.focus(run(), id, true)) { api.sound('pickup'); askedNow = id === 'balanced'; } }; $('focusChoices').append(b); }
    const add = (key, icon, fn) => { const b = tile(key, icon, () => fn(b)); tiles.set(key, b); $('quickChoices').append(b); };
    for (const role of ['cook', 'service']) add('hire-' + role, ICON[role], b => { if (api.can() && E.hire(run(), role)) { api.sound('upgrade'); say(T().hired + cover()); bump(b); } });
    for (const id of SHELF) add(id, ICON[id], b => buy(id, b));
    add('stall', ICON.stall, b => { const s = run(); buy(s.stations.some(z => z.id === 'tteok') ? 'station:' + busiest(s) : 'tteok', b); });
    let foot = $('dockFoot'); if (!foot) { foot = document.createElement('div'); foot.id = 'dockFoot'; dock.append(foot); }
    const fast = $('interact'); foot.replaceChildren(); const all = document.createElement('button'); all.type = 'button'; all.id = 'investAll'; all.innerHTML = '<b></b><small></small>'; all.onclick = () => investAll(all); foot.append(all, fast);
    const hud = $('hud'); hud.innerHTML = '<span id="hud-shift"></span><span id="hud-coins">' + ICON.coin + '<b></b></span><span id="hud-lamps"></span><span id="hud-time">' + ICON.moon + '<i></i></span><span id="hud-goal"><i></i><u></u><u></u><u></u><b></b></span>'; hud.dataset.desk = '';
  }
  // the very first night of a new player, before a second row of tiles would mean anything
  function simple(s) { return s.night === 1 && s.mode !== 'daily' && !!api.fresh && api.fresh(); }
  function advice(s) {
    const w = T(), t = api.t(), o = s.ops, now = performance.now();
    if(api.layout?.())return [api.lang()==='ko'?'배치 중 · 밝은 칸 터치 → 장비 이동':'Arranging · tap a bright spot to move','calm'];
    if (toast && now - toastAt < 2400) return [toast, 'good'];
    const graph=g.NSTServiceFlow?.active(s)?g.NSTServiceFlow.layoutGraph(s):null,blocked=graph?graph.blockedStations.length+graph.blockedCounters.length:0;if(graph&&(!graph.entry||graph.seats.length<4))return [api.lang()==='ko'?'통로와 좌석이 부족해요 · 배치를 정리해 주세요':'Keep an entry aisle and dining space · Arrange to reopen','warn'];if(blocked)return [api.lang()==='ko'?'통로가 막힌 매대 '+blocked+'개 · 배치에서 옮겨 주세요':'Blocked stalls: '+blocked+' · Arrange to reopen the aisle','warn'];
    if(s.layout?.sharedQueues)return [api.lang()==='ko'?'공유 계산대로 두 줄 결제 · 빈 공간이 생기면 다음 밤에 확장해요':'Shared till for both queues · more room enables a second till next night','calm'];
    if (s.gulls.length) return [w.gull, 'warn'];
    if(!o.crew.cook&&!o.crew.service&&!o.errand&&o.focus==='balanced')return [w.teach,'teach'];
    if (api.teach()) return [w.teach, 'teach'];
    if (s.pickups.length > 1) return [w.coins, 'good'];
    const flow = E.bottleneck(s);
    if (s.customers.length > 2 && flow !== 'idle') return o.focus === flow ? [w[flow + 'On'], 'busy'] : [w[flow], 'warn', flow];
    if (s.boss && !s.boss.done) return [w.boss(t['boss.' + s.boss.id], s.boss.menus.slice(0, 2).map(id => t[id]).join(', ') + (s.boss.menus.length > 2 ? '…' : ''), s.boss.need - s.boss.served), 'busy'];
    const more = Math.round(E.shelfBonus(s) * 100);
    return [more >= 5 ? w.shelf(more) : w.idle, 'calm'];
  }
  // An owner with nothing to do does not stand and watch a guest wait: after a short pause he goes to the one whose
  // patience runs out first, exactly as if that guest had been tapped. A tap is still faster, and lines up three at once.
  const IDLE = 5; let idleRun = null, idleFrom = 0, askedNow = false;
  function lend(s) {
    const o = s.ops; if (idleRun !== s) { idleRun = s; idleFrom = s.time; }
    if (s.mode === 'daily' || !api.live() || o.focus !== 'balanced' || o.errand || s.player.moving && !askedNow) { idleFrom = s.time; askedNow = false; return; }
    if (!askedNow && s.time - idleFrom < IDLE) return;
    const c = s.customers.filter(q => q.left > 0 && q.arrived !== false).sort((a, b) => a.left - b.left)[0]; if (c && E.errand(s, c.id)) { idleFrom = s.time; askedNow = false; }
  }
  function update() {
    lend(run());
    const s = run(), w = T(), t = api.t(), o = s.ops, on = api.live(); dock = $('managerDock'); dock.hidden = false;
    if (!tiles.size || $('hud').dataset.desk === undefined) build();
    // Text is written only when it changes: Safari drops a click if the pressed button's text is replaced before release.
    const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
    set($('liveArrange'), api.lang() === 'ko' ? '배치' : 'Arrange'); $('liveArrange').hidden = s.mode === 'daily'; $('liveArrange').disabled = !on;
    set($('hud-shift'), w.night(Math.ceil(s.night / 8), (s.night - 1) % 8 + 1)); $('hud-shift').title = t[E.chapter(s.night).nameKey] || '';
    set($('title'), s.mode === 'daily' ? w.daily : t[E.chapter(s.night).nameKey] || t.title); $('hud-lamps').hidden = $('hud-shift').hidden = s.mode === 'daily';
    set($('hud-coins').querySelector('b'), N(Math.max(0, s.coins - g.NSTStage.due(s))));
    if ($('hud-lamps').dataset.n !== String(s.lanterns)) { $('hud-lamps').dataset.n = s.lanterns; $('hud-lamps').innerHTML = [0, 1, 2].map(i => '<i' + (i < s.lanterns ? ' data-lit' : '') + '>' + ICON.lamp + '</i>').join(''); $('hud-lamps').setAttribute('aria-label', t.lanterns + ' ' + s.lanterns); }
    $('hud-time').style.setProperty('--p', (1 - s.time / s.duration).toFixed(3)); $('hud-time').title = w.left;
    const goal = E.goal(s), r = s.revenue / goal, bar = $('hud-goal'), stars = r >= 2.2 ? 3 : r >= 1.5 ? 2 : r >= 1 ? 1 : 0;
    bar.style.setProperty('--p', Math.min(1, r / 2.2).toFixed(3)); if (bar.dataset.stars !== String(stars)) { bar.dataset.stars = stars; }
    set(bar.querySelector('b'), N(s.revenue) + ' / ' + N(goal * (stars === 0 ? 1 : stars === 1 ? 1.5 : 2.2)));
    if (starsRun !== s) { starsRun = s; starsSeen = stars; } else if (stars > starsSeen) { starsSeen = stars; say(w.star(stars)); api.sound('star'); bump(bar); }
    const early = $('closeOpening'); early.hidden = !on || !E.canCloseOpening(s); if (!early.hidden) set(early, s.night === 1 && stars < 3 ? w.closeOne : w.close);
    const [text, mood, flow] = advice(s), line = $('flowStatus'); set(line, text); line.dataset.flow = mood;
    for (const b of $('focusChoices').children) { const id = b.dataset.focus; set(b.querySelector('span'), w.post[id]); b.setAttribute('aria-pressed', String(o.focus === id)); b.toggleAttribute('data-hot', flow === id); b.disabled = !on; }
    const top = E.investPlan(s), full = o.crew.cook + o.crew.service >= 3;
    for (const role of ['cook', 'service']) { const cost = E.hireQuote(s, role), n = o.crew[role]; put(tiles.get('hire-' + role), w.hire[role][0] + (n ? ' ' + n : ''), full ? w.crewFull : w.hire[role][1], full ? '✓' : N(cost), !on || full || s.coins < cost, full ? w.crewFull : lack(w, cost, s), !full && (!n || top?.id === 'hire-' + role) && s.coins >= cost); }
    for (const id of UPS) { tiles.get(id).dataset.want = top?.id === id ? '1' : ''; upgradeTile(tiles.get(id), s, id); }
    const first = !s.stations.some(z => z.id === 'tteok'), menu = first ? 'tteok' : busiest(s), cost = first ? E.firstTteokQuote(s) : E.stationQuote(s, menu); put(tiles.get('stall'), first ? w.open(t.tteok) : w.more, first ? w.firstSub(N(E.price(s, 'tteok'))) : w.moreSub(t[menu]), cost === null ? w.full : N(cost), !on || cost === null || s.coins < cost, cost === null ? w.full : lack(w, cost, s), first && s.coins >= 40);
    // A newcomer meets one row first. The second row comes for good as soon as one of its things can be bought.
    if (wideRun !== s && (!simple(s) || LATER.some(id => !tiles.get(id).disabled))) { if (simple(s)) { say(w.moreRow); for (const id of LATER) { const b = tiles.get(id); b.classList.add('join'); b.onanimationend = () => b.classList.remove('join'); } } wideRun = s; }
    for (const id of LATER) tiles.get(id).hidden = wideRun !== s;
    const all = $('investAll'), purse = E.spendable(s), can = UPS.filter(id => purse >= E.quote(s, id)).length + (first && purse >= 40 ? 1 : 0), name = top && itemName(top.id), hireNow = top?.ready && !!top.role;
    set(all.querySelector('b'), w.invest); set(all.querySelector('small'), hireNow ? w.investHire(name) : can ? w.investSub(can) : top ? w.investNext(name, N(Math.ceil(top.short))) : w.full); all.disabled = !on || !(can || hireNow);
    $('interact').disabled = !on; set($('interact'), o.speed === 1 ? '▶▶ ' + w.speed[0] : '▶ ' + w.speed[1]); $('interact').setAttribute('aria-pressed', String(o.speed === 2));
  }
  // ---- the closing card
  function cards(wrap, list) { wrap.replaceChildren(); for (const q of list) { const b = document.createElement('button'); b.type = 'button'; b.className = 'pickCard'; Object.assign(b.dataset, q.data); const n = document.createElement('b'), d = document.createElement('span'); n.textContent = q.name; d.textContent = q.text; b.append(n, d); if (q.on) b.setAttribute('aria-pressed', 'true'); b.disabled = !!q.off; b.onclick = q.pick; wrap.append(b); } }
  function result(saved, redraw) {
    const s = run(), w = T(), t = api.t(), daily = s.mode === 'daily', over = !s.lanterns && !daily, el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
    $('panelTitle').textContent = over ? w.over : w.night(Math.ceil(s.night / 8), (s.night - 1) % 8 + 1) + ' · ' + (s.night % 8 === 0 && s.stars ? t.chapterDone : w.done[s.stars]);
    const slow = s.ops.reportKnown === false ? 'even' : Math.abs(s.ops.stalled.cook - s.ops.stalled.service) < 8 ? 'even' : s.ops.stalled.cook > s.ops.stalled.service ? 'cook' : 'service';
    const tip = slow === 'even' ? '' : !s.ops.crew[slow] ? w.noHelp[slow] : w.advice[slow];
    $('panelText').textContent = over ? w.overText(s.night, saved.meta.shards) : !s.stars ? w.lost(s.lanterns) + (tip ? ' ' + tip : '') : s.stars < 3 ? tip : '';
    $('panelText').hidden = !$('panelText').textContent;
    $('stars').innerHTML = ''; for (let i = 0; i < 3; i++) { const x = el('i', i < s.stars ? 'on' : '', '★'); x.style.setProperty('--i', i); if (starsPopped === s) x.style.animation = 'none'; $('stars').append(x); }
    starsPopped = s;   // buying or picking redraws the card: the stars pop only the first time
    const stats = [[w.stat[0], N(s.revenue)], [w.goal, N(E.goal(s))], [w.stat[1], s.served], [w.stat[2], s.ops.cared || 0], [w.stat[3], s.lost]]; for (const [k, v] of stats) { const x = el('div'); x.append(el('small', '', k), el('b', '', String(v))); $('stats').append(x); }
    if (daily) { $('panelTitle').textContent = w.daily + ' · ' + w.done[s.stars]; $('panelText').hidden = false; $('panelText').textContent = w.best(N(saved.daily.bestWork?.[s.day] || s.revenue))+(saved.daily.best[s.day]!=null?' / '+(api.lang()==='ko'?'예전 방식 최고 기록 ':'Best under the old rules: ')+N(saved.daily.best[s.day]):'');if(s.serviceRules!==2)$('panelText').textContent=(api.lang()==='ko'?'예전 방식 기록 ':'Old-rules result: ')+N(s.revenue); $('main').disabled = false; $('main').textContent = t.dailyAgain; $('secondary').hidden = false; $('secondary').textContent = t.backTitle; return; }
    if (!over) {
      const shop = $('shop'), head = el('h3', '', w.shop), purse = el('span', 'purse'); purse.innerHTML = ICON.coin; purse.append(N(s.coins)); head.append(purse); const all = el('button', 'allBtn', w.invest); all.type = 'button'; all.disabled = !UPS.some(id => E.spendable(s) >= E.quote(s, id)); all.title = w.wages(E.WAGES); all.onclick = () => { investAll(all); redraw(); }; head.append(all); shop.append(head);
      // why the one button is grey while single upgrades are bright has to be said, not hidden with it
      const silent = () => !UPS.some(id => run().coins >= E.quote(run(), id));
      const grid = el('div', 'tileGrid'); for (const id of UPS) { const b = tile(id, ICON[id], () => { buy(id, b); purse.lastChild.textContent = N(run().coins); for (const q of grid.children) upgradeTile(q, run(), q.dataset.tile); all.disabled = !UPS.some(k => E.spendable(run()) >= E.quote(run(), k)); if (grid.nextSibling) grid.nextSibling.hidden = silent(); }); b.dataset.upgrade = id; upgradeTile(b, s, id); grid.append(b); } shop.append(grid); const note = el('p', 'wageNote', w.wages(E.WAGES)); note.hidden = silent(); shop.append(note);
      const p = el('p', 'pickHead', s.night === 1 ? w.plan : s.rumorChoice ? w.rumor : w.chosen); $('rumors').append(p);
      if (s.night === 1) cards($('planChoices'), ['compact', 'warm', 'tray'].map(id => ({ data: { plan: id }, name: w.plans[id][0], text: w.plans[id][1], on: s.plan === id, off: !!s.plan && s.plan !== id, pick: () => { if (E.choosePlan(run(), id)) { api.sound('upgrade'); api.changed(); redraw(); } } })));
      else if (s.rumorChoice) { const row = el('div', 'cardRow'); cards(row, s.rumorChoice.map(id => ({ data: { card: id }, ...rumorWords(s, id), pick: () => { if (E.choose(run(), id)) { api.sound('upgrade'); api.changed(); redraw(); } } }))); $('rumors').append(row); }
    }
    meta(saved, over, redraw);
    const wait = !over && (s.night === 1 ? !s.plan : !!s.rumorChoice); $('main').disabled = wait; $('main').textContent = over ? t.restart : wait ? w.pick : w.next; $('main').title = '';
  }
  function rumorWords(s, id) {
    const t = api.t(), w = T(), key = g.NSTContent.rumors.find(x => x.id === id).key, raw = id === 'tray' ? w.up.tray[0] + ' +1' : id === 'staffSpeed' ? w.up.staff[0] + ' +20%' : id === 'padDiscount' ? (api.lang() === 'ko' ? '강화 값 −10%' : 'Upgrades −10%') : t[key] || id;
    const two = raw.split(/ · |; /); if (two.length === 2) return { name: two[0], text: two[1] };
    const cut = raw.search(/[+−]\s?\d/), name = cut > 0 ? raw.slice(0, cut).trim() : raw, text = cut > 0 ? raw.slice(cut) : ''; return { name, text };
  }
  function meta(saved, open, redraw) {
    // what carries the next tour furthest comes first: many people simply press the first tile
    const w = T(), ids = ['sauce', 'regulars', 'startCoins', 'arms'], cost = id => Math.round(g.NSTEcon.cap(6 * g.NSTEcon.pow(1.25, saved.meta.lv[id] || 0))), can = id => saved.meta.shards >= cost(id) && !(id === 'arms' && (saved.meta.lv.arms || 0) >= 32), wrap = $('metaShop'); wrap.replaceChildren();
    const n = ids.filter(can).length, d = document.createElement('details'), h = document.createElement('summary'), name = document.createElement('span'), badge = document.createElement('b'), grid = document.createElement('div'); name.textContent = w.meta + ' · ' + saved.meta.shards; badge.textContent = n ? w.ready(n) : ''; h.append(name, badge); d.open = !!open; grid.className = 'metaGrid';
    const take = id => { if (!can(id)) return false; saved.meta.shards -= cost(id); saved.meta.lv[id] = (saved.meta.lv[id] || 0) + 1; return true; }, after = () => { api.sound('upgrade'); api.save(); meta(saved, true, redraw); };
    for (const id of ids) { const b = document.createElement('button'), a = document.createElement('b'), c = document.createElement('small'), e = document.createElement('em'); b.type = 'button'; b.dataset.meta = id; a.textContent = w.metas[id][0] + ' ' + (saved.meta.lv[id] || 0); c.textContent = w.metas[id][1]; e.textContent = (id === 'arms' && (saved.meta.lv.arms || 0) >= 32) ? w.full : cost(id); b.append(a, c, e); b.disabled = !can(id); b.onclick = () => { if (take(id)) after(); }; grid.append(b); }
    const when = document.createElement('p'); when.className = 'wageNote'; when.textContent = w.metaWhen; d.append(h, grid, when); if (n) { const all = document.createElement('button'); all.type = 'button'; all.className = 'allBtn'; all.dataset.metaAll = ''; all.textContent = w.metaAll; all.onclick = () => { let k = 0, best; while (k++ < 300 && (best = ids.filter(can).sort((x, y) => cost(x) - cost(y))[0])) take(best); after(); }; d.append(all); }
    wrap.append(d);
  }
  function map(wrap, saved) {
    const t = api.t(), box = document.createElement('div'); box.className = 'mapRows';
    g.NSTContent.chapters.forEach((c, k) => { const row = document.createElement('div'), n = document.createElement('b'), cells = document.createElement('span'), got = saved.stars.slice(k * 8, k * 8 + 8), sum = document.createElement('em'); n.textContent = t[c.nameKey]; got.forEach((v, i) => { const x = document.createElement('i'); x.dataset.stars = v; x.textContent = i + 1; x.title = (k + 1) + '-' + (i + 1) + ' · ' + v + '★'; cells.append(x); }); sum.textContent = got.reduce((a, b) => a + b, 0) + '/24'; row.append(n, cells, sum); box.append(row); }); wrap.append(box);
  }
  function menus(wrap, saved) {
    const t = api.t(), box = document.createElement('div'); box.className = 'menuRows';
    for (const m of g.NSTEcon.menus) { const n = saved.meta.mastery[m.id] || 0, d = document.createElement('div'), c = document.createElement('canvas'), b = document.createElement('b'), k = document.createElement('small'); c.width = c.height = 96; const x = c.getContext('2d'); x.translate(48, 50); x.scale(1.7, 1.7); if (!n) x.globalAlpha = .35; if (!(g.NST3 && g.NST3.icon(x, 0, 0, m.id, 1))) g.NSTArt.food(x, 0, 0, m.id, 1); b.textContent = t[m.id]; k.textContent = T().served(n); d.append(c, b, k); box.append(d); } wrap.append(box);
  }
  g.NSTDesk = { meta, map, menus, mount(x) { api = x; }, build, update, result, say, cover, words: () => T(), icon: ICON };
})(globalThis);
