/* Screens, buttons, touch and keys. The rules live in core.mjs; nothing here decides what happens in a run. */
import * as C from './core.mjs';
import * as M from './meta.mjs';
import * as Art from './art.mjs';
import { createRenderer, cellAt, toScreen, screenSide } from './render.mjs';
import * as Sfx from './sfx.mjs';
import { initLang, setLang, currentLang, t, placeName, placeNote, wallName } from './i18n.mjs';

const $ = id => document.getElementById(id);
const META_KEY = 'walls-at-dawn.v2', RUN_KEY = 'walls-at-dawn.run.v2', OLD_KEY = 'walls-at-dawn.solo.v1', SOUND_KEY = 'walls-at-dawn.sound';
const SPEED_KEY = 'walls-at-dawn.speed', AUTO_KEY = 'walls-at-dawn.auto';
const board = $('board'), renderer = createRenderer(board);

// ---------------------------------------------------------------- storage
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
let warned = false;
function write(k, v) {
  try { localStorage.setItem(k, v); } catch { if (!warned) warned = true, toast(t('noSave')), $('homeMessage').textContent = t('noSave'); }
}
const erase = k => { try { localStorage.removeItem(k); } catch { /* nothing to do */ } };
let meta = M.newMeta(), metaBroken = false;
function loadMeta() {
  const raw = read(META_KEY);
  if (!raw) return;
  try { meta = M.restoreMeta(JSON.parse(raw)); } catch { metaBroken = true; write(META_KEY + '.broken', raw); }
}
const saveMeta = () => write(META_KEY, JSON.stringify(meta));
function savedRun() {
  const raw = read(RUN_KEY);
  if (!raw) return null;
  try { return C.restore(JSON.parse(raw)); } catch { return null; }
}
function saveRun() {
  if (!run || run.phase === 'lost') return;
  write(RUN_KEY, JSON.stringify(C.snapshot(run)));
}

// ---------------------------------------------------------------- state of the screen
let run = null, tool = 'wall', picked = null, hover = null, cursor = null, speed = [1, 2, 3].includes(+read(SPEED_KEY)) ? +read(SPEED_KEY) : 1, autoRebuild = read(AUTO_KEY) !== '0', knownBoss = 0, frameAt = 0, acc = 0, savedAt = 0,
  paused = false, press = null, chosen = 0, soundOn = read(SOUND_KEY) !== '0', toastTimer = 0, hudKey = '', result = null;

const dialogs = ['perk', 'end', 'menu', 'help', 'confirm'].map($);
const anyDialog = () => dialogs.some(d => d.open);
function open(d) { if (!d.open) d.showModal(); }
function shut(d) { if (d.open) d.close(); }

function toast(text, ms = 2200) {
  $('toast').textContent = text; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, ms);
}
function ask(text, then) {
  $('confirmText').textContent = text;
  $('confirmYes').onclick = () => { shut($('confirm')); then(); };
  open($('confirm'));
}
$('confirmNo').onclick = () => shut($('confirm'));

// ---------------------------------------------------------------- words and sound
function paintWords() {
  document.documentElement.lang = currentLang();
  document.title = currentLang() === 'en' ? 'Walls at Dawn · 성벽의 새벽' : '성벽의 새벽 · Walls at Dawn';
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  $('langButton').textContent = t('otherLang');
  $('soundHome').textContent = $('soundMenu').textContent = t(soundOn ? 'soundOn' : 'soundOff');
  $('autoMenu').textContent = t(autoRebuild ? 'autoOn' : 'autoOff');
  $('menuButton').setAttribute('aria-label', t('menu'));
  $('pauseButton').setAttribute('aria-label', t('pause'));
  $('closePicked').setAttribute('aria-label', t('close'));
  board.setAttribute('aria-label', t('board'));
  $('helpBody').replaceChildren(...t('helpBody').flatMap(([a, b]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; return [dt, dd]; }));
}
function music(mood) { window.GameMusic?.mood(mood); }
function applySound() {
  Sfx.setSound(soundOn); window.GameMusic?.sound(soundOn);
}
function toggleSound() {
  soundOn = !soundOn; write(SOUND_KEY, soundOn ? '1' : '0'); applySound(); Sfx.wake(); paintWords();
}
$('soundHome').onclick = $('soundMenu').onclick = toggleSound;
$('autoMenu').onclick = () => { autoRebuild = !autoRebuild; write(AUTO_KEY, autoRebuild ? '1' : '0'); paintWords(); };
$('langButton').onclick = () => { setLang(currentLang() === 'en' ? 'ko' : 'en'); paintWords(); renderHome(); };
$('helpHome').onclick = $('helpMenu').onclick = () => open($('help'));
addEventListener('pointerdown', () => Sfx.wake(), { capture: true });
addEventListener('keydown', () => Sfx.wake(), { capture: true });

// ---------------------------------------------------------------- home
function renderHome() {
  if (!M.unlocked(meta, chosen)) chosen = 0;
  $('places').replaceChildren(...C.STAGES.map((stage, i) => {
    const b = document.createElement('button'), open_ = M.unlocked(meta, i);
    b.type = 'button'; b.className = 'place'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === chosen)); b.disabled = !open_;
    const name = document.createElement('strong'), note = document.createElement('small'), stars = document.createElement('span'), best = document.createElement('span');
    name.textContent = `${i + 1}. ${placeName(stage.id)}`; note.textContent = open_ ? placeNote(stage.id) : t('locked');
    stars.className = 'stars'; stars.textContent = '★'.repeat(meta.stars[i]) + '☆'.repeat(3 - meta.stars[i]);
    best.className = 'best'; best.textContent = !open_ ? '' : meta.best[i] ? t('best', { n: meta.best[i] }) : t('untried');
    b.append(name, stars, note, best);
    b.onclick = () => { chosen = i; renderHome(); };
    return b;
  }));
  $('light').textContent = t('light', { n: M.light(meta) });
  $('upgrades').replaceChildren(...C.UPGRADES.map(id => {
    const row = document.createElement('div'), text = document.createElement('div'), name = document.createElement('strong'), effect = document.createElement('small'), buy = document.createElement('button');
    row.className = 'upgrade';
    const per = { gold: 30, wall: 12, tower: 12, mine: 12, repair: 15 }[id], lv = meta.up[id], price = M.upgradePrice(lv);
    name.textContent = `${t('up_' + id)} ${lv || ''}`.trim(); effect.textContent = `${t(`up_${id}_e`, { n: per * lv })} → ${id === 'gold' ? '+' + per * (lv + 1) : '+' + per * (lv + 1) + '%'}`;
    buy.type = 'button'; buy.dataset.up = id; buy.textContent = t('buy', { n: price }); buy.disabled = M.light(meta) < price;
    buy.onclick = () => { if (M.buyUpgrade(meta, id)) { saveMeta(); Sfx.play('upgrade'); renderHome(); } };
    text.append(name, effect); row.append(text, buy); return row;
  }));
  const saved = savedRun();
  $('resumeSolo').hidden = !saved;
  if (saved) $('resumeSolo').textContent = t(saved.phase === 'night' ? 'resume' : 'resumeDay', { place: placeName(C.STAGES[saved.stage].id), n: saved.night });
  $('startSolo').textContent = t('start', { place: placeName(C.STAGES[chosen].id) });
  $('startSolo').classList.toggle('primary', !saved);
  $('homeMessage').textContent = metaBroken || read(RUN_KEY) && !saved ? t('badSave') : !saved && !meta.runs && read(OLD_KEY) ? t('oldSave') : '';
}

/** The little picture on the front: a walled keep and what is coming for it. */
function paintScene(now) {
  const canvas = $('scene'), c = canvas.getContext('2d'), s = 76;
  c.setTransform(1, 0, 0, 1, 0, 0);
  Art.drawGround(c, s, 10, 5, 'meadow', (x, y) => (x === 0 && y < 2) || (x === 9 && y > 2) ? 3 : x === 8 && y === 0 ? 1 : 0);
  const at = (x, y) => [(x + .5) * s, (y + .5) * s];
  const walls = [[2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [2, 2], [7, 2], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3]];
  const has = (x, y) => walls.some(w => w[0] === x && w[1] === y);
  const draw = ([x, y]) => Art.drawWall(c, s, ...at(x, y), x < 5 ? 3 : 4, [[0, -1], [1, 0], [0, 1], [-1, 0]].reduce((m, [dx, dy], n) => has(x + dx, y + dy) ? m | 1 << n : m, 0));
  walls.filter(w => w[1] === 1).forEach(draw);
  walls.filter(w => w[1] === 2).forEach(draw);
  Art.drawTower(c, s, ...at(3, 2), 'arrow', 3, 'a', now); Art.drawKeep(c, s, ...at(4.5, 2.05), 2, now); Art.drawTower(c, s, ...at(6, 2), 'cannon', 3, 'a', now);
  walls.filter(w => w[1] === 3).forEach(draw);
  Art.drawBuilder(c, s, ...at(5.5, 2.4), now, true, false);
  const foe = (k, x, y, id) => Art.drawEnemy(c, s, { k, id, slow: 0 }, ...at(x, y), now);
  const step = Math.sin(now * .0012) * .15;
  foe('shade', 1.1 + step, 2, 1); foe('shade', .4 + step, 3.1, 4); foe('brute', 8.4 - step, 2.1, 2); foe('wolf', 4.3, 4.1 - step, 3); foe('bat', 8.2 - step, .9, 5);
  const dusk = c.createRadialGradient(5 * s, 2.4 * s, s, 5 * s, 2.4 * s, 6 * s);
  dusk.addColorStop(0, 'rgba(255,176,80,.06)'); dusk.addColorStop(1, 'rgba(14,20,58,.62)');
  c.fillStyle = dusk; c.fillRect(0, 0, canvas.width, canvas.height);
}

function showHome() {
  if (run && run.phase === 'lost') M.settle(meta, run), saveMeta();
  run = null; picked = null; dialogs.forEach(shut);
  $('game').hidden = true; $('home').hidden = false;
  renderHome(); music('menu'); window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- a run
function enter(state, resumed) {
  run = state; tool = 'wall'; picked = null; hover = null; cursor = null; acc = 0; hudKey = ''; result = null; knownBoss = 0;
  paused = resumed && run.phase === 'night';
  dialogs.forEach(shut);
  $('home').hidden = true; $('game').hidden = false;
  renderer.reset(); resize(); paintTools(); hud(true);
  music(run.phase === 'night' ? 'play' : 'calm');
  if (paused) open($('menu'));
  if (run.phase === 'perk' || run.phase === 'relic') showPerks();
  if (run.phase === 'won') finish();
}
function startNew() {
  const old = savedRun();
  const begin = () => {
    if (old) { M.settle(meta, old); erase(RUN_KEY); }
    const state = C.createRun(chosen, meta.up, `${chosen}-${Date.now()}`);
    meta.runs++; saveMeta();
    enter(state, false); saveRun();
  };
  if (old) ask(t('replaceAsk'), begin); else begin();
}
$('startSolo').onclick = startNew;
$('resumeSolo').onclick = () => { const s = savedRun(); if (s) enter(s, true); else renderHome(); };

/** The run is over (or has just been won): pay for it and say how it went. */
function finish() {
  const won = run.phase === 'won', before = M.unlocked(meta, run.stage + 1);
  result = M.settle(meta, run); saveMeta();
  if (won) saveRun(); else erase(RUN_KEY);
  picked = null; shut($('menu'));
  $('endTitle').textContent = won ? t('won', { place: placeName(C.STAGES[run.stage].id) }) : t('lost');
  $('endSub').textContent = won ? t('wonSub') : t('lostSub', { n: result.lasted });
  $('endStars').replaceChildren(...C.STAR_NIGHTS.map(n => {
    const span = document.createElement('span'); span.textContent = t('starNight', { n });
    if (result.lasted >= n) span.className = 'got';
    return span;
  }));
  $('endLight').textContent = t('gained', { n: result.gained });
  $('endStats').textContent = `${t('kills', { n: run.stats.kills })} · ${t('lostWalls', { n: run.stats.lost })}`;
  $('endNews').textContent = !before && M.unlocked(meta, run.stage + 1) && C.STAGES[run.stage + 1] ? t('opened', { place: placeName(C.STAGES[run.stage + 1].id) }) : '';
  $('endGoOn').hidden = !won;
  music('menu'); Sfx.play(won ? 'win' : 'lose');
  open($('end'));
}
$('endGoOn').onclick = () => { shut($('end')); act({ type: 'endless' }); };
$('endAgain').onclick = () => { chosen = run.stage; erase(RUN_KEY); shut($('end')); run = null; startNew(); };
$('endHome').onclick = () => { erase(RUN_KEY); showHome(); };

/** The choice at dawn: a relic after a chapter's boss, and then a supply. */
function showPerks() {
  const relic = run.phase === 'relic';
  $('perkTitle').textContent = relic ? t('relicTitle', { n: C.chapterOf(run.night) }) : t('perkTitle');
  $('perkSub').textContent = relic ? t('relicSub') : t('perkSub', { n: run.dawnGold || 0 });
  $('perkCards').replaceChildren(...(relic ? run.relicOffers : run.offers).map(id => {
    const b = document.createElement('button'), name = document.createElement('strong'), note = document.createElement('small');
    b.type = 'button'; b.className = relic ? 'perk relic' : 'perk'; b.dataset[relic ? 'relic' : 'perk'] = id;
    name.textContent = relic ? t('r_' + id) : t('p_' + id) + (run.perks[id] ? ` ×${run.perks[id] + 1}` : '');
    note.textContent = relic ? t(`r_${id}_d`) : t(`p_${id}_d`, { n: 110 + 25 * run.night });
    b.append(name, note);
    b.onclick = () => { shut($('perk')); act({ type: relic ? 'relic' : 'perk', id }); if (run?.phase === 'perk') showPerks(); };
    return b;
  }));
  const price = C.rerollCost(run);
  $('rerollButton').hidden = relic || run.rerolled;
  $('rerollButton').textContent = t('reroll', { n: price }); $('rerollButton').disabled = run.gold < price;
  open($('perk'));
}
$('rerollButton').onclick = () => { if (act({ type: 'reroll' }).ok) showPerks(); };

/** Every command goes through here so that sound, effects, saving and the screen stay in step. */
function act(command, quiet) {
  if (!run) return { ok: false };
  const before = picked && run.cells[C.idx(picked.x, picked.y)]?.lv, night = run.night;
  const awoke = () => run.cells.reduce((n, c) => n + (c && C.awake(c) ? 1 : 0), 0), woken = awoke();
  const r = C.command(run, command);
  if (!r.ok) {
    if (!quiet) { toast(t({ gold: 'e_gold', ground: 'e_ground', edge: 'e_edge', taken: 'e_taken', foe: 'e_foe', whole: 'e_whole' }[r.error] || 'e_other')); Sfx.play('deny'); }
    return r;
  }
  const now = performance.now(), { type, x, y } = command;
  if (type === 'build') Sfx.play('build');
  if (type === 'rebuild') Sfx.play('build');
  if (type === 'sell' || type === 'repair') Sfx.play('build');
  if (type === 'upgrade') {
    const cell = run.cells[C.idx(x, y)], keep = x === C.KEEP.x && y === C.KEEP.y;
    const evolved = cell?.br && (cell.lv === C.BRANCH_LEVEL && before === C.BRANCH_LEVEL - 1 || cell.lv === C.AWAKEN_LEVEL);
    Sfx.play(evolved ? 'evolve' : 'upgrade');
    renderer.burst(x, y, evolved ? '#8fe3ff' : '#ffd45c', now);
    renderer.say(x, y, keep ? t('lv', { n: run.keepLevel }) : cell.br && cell.lv === C.AWAKEN_LEVEL ? t('woke') : evolved ? t(`b_${cell.k}_${cell.br}`) : cell.k === 'wall' ? wallName(cell.lv) : t('lv', { n: cell.lv }), '#fff0b8', now);
  }
  if (type === 'upgradeTowers') {
    Sfx.play(awoke() > woken ? 'evolve' : 'upgrade');
    for (const i of r.cells) renderer.burst(i % C.W, Math.floor(i / C.W), awoke() > woken ? '#fff0a8' : '#ffd45c', now);
    toast(awoke() > woken ? t('woke') : t('towersRaised', { n: r.count, lv: r.lv }));
  }
  if (type === 'bell') Sfx.play('bell');
  if (type === 'relic') Sfx.play('evolve');
  if (type === 'upgradeWalls') {
    Sfx.play('upgrade');
    let first = true;
    run.cells.forEach((c, i) => { if (c?.k === 'wall' && c.lv === r.lv) { renderer.burst(i % C.W, Math.floor(i / C.W), '#ffd45c', now); if (first) first = false; } });
    toast(`${wallName(r.lv)} ×${r.count}`);
  }
  if (type === 'night') {
    picked = null;
    const boss = C.bossOf(run.night);
    Sfx.play(boss ? 'boss' : 'night'); music(boss ? 'tense' : 'play');
    toast(boss ? t('bossCame', { n: run.night, name: t('e_' + boss) }) : t('night', { n: run.night }), boss ? 2600 : 1500);
  }
  if (type === 'perk') {
    music('calm');
    if (autoRebuild && Object.keys(run.rubble).length) C.command(run, { type: 'rebuild' });
  }
  if (type === 'endless') showPerks();
  if (night !== run.night) acc = 0;
  saveRun(); hud(true);
  return r;
}

// ---------------------------------------------------------------- the panels
function paintTools() {
  $('palette').replaceChildren(...C.BUILD_ORDER.map((kind, n) => {
    const b = document.createElement('button'), icon = document.createElement('canvas'), name = document.createElement('span'), price = document.createElement('em');
    b.type = 'button'; b.className = 'tool'; b.dataset.tool = kind; b.title = `${t('d_' + kind)} (${n + 1})`;
    icon.width = icon.height = 96;
    const c = icon.getContext('2d');
    if (kind === 'wall') Art.drawWall(c, 88, 48, 60, 1, 10);
    else if (kind === 'mine') Art.drawMine(c, 84, 48, 52, 1);
    else Art.drawTower(c, 84, 48, 60, kind, 1, '');
    name.textContent = t(kind);
    b.append(icon, name, price);
    b.onclick = () => {
      if (!C.unlockedKind(run, kind)) { toast(t('e_locked', { n: C.KINDS[kind].after + 1 })); Sfx.play('deny'); return; }
      tool = kind; toast(t('d_' + kind)); hud(true);
    };
    return b;
  }));
}
const pickedCell = () => picked && run.cells[C.idx(picked.x, picked.y)];
const isKeep = p => p.x === C.KEEP.x && p.y === C.KEEP.y;

function actionButton(id, label, note, onClick, off) {
  return { id, label, note, onClick, off };
}
let actionKey = '';
function paintPicked() {
  const p = picked, cell = pickedCell();
  if (p && !cell && !isKeep(p)) picked = null;
  $('picked').hidden = !picked; $('tools').hidden = !!picked;
  if (!picked) { actionKey = ''; return; }
  const list = [], { x, y } = picked;
  if (isKeep(picked)) {
    const price = C.keepCost(run);
    $('pickedName').textContent = `${t('keepName')} · ${t('lv', { n: run.keepLevel })}`;
    $('pickedInfo').textContent = `${t('hp', { a: Math.ceil(run.keepHp), b: C.keepMax(run) })} · ${t('perSec', { n: 1.5 + run.keepLevel - 1 })}`;
    list.push(actionButton('raise', t('raise', { n: price }), '', () => act({ type: 'upgrade', x, y }), run.gold < price));
  } else {
    const max = C.maxHp(run, cell.k, cell.lv), mend = C.repairCost(run, cell);
    $('pickedName').textContent = `${cell.k === 'wall' ? wallName(cell.lv) : cell.br ? t(`b_${cell.k}_${cell.br}`) : t(cell.k)} · ${t('lv', { n: cell.lv })}`;
    let info = t('hp', { a: Math.ceil(cell.hp), b: max });
    if (cell.k === 'mine') info += ' · ' + t('perSec', { n: C.mineIncome(run, cell, C.idx(x, y)).toFixed(1) });
    if (cell.k === 'wall' && (cell.lv >= 5 || run.perks.thorns)) info += ' · ' + t('thornsInfo');
    $('pickedInfo').textContent = info;
    const price = C.upgradeCost(cell, run);
    if (cell.br) $('pickedInfo').textContent += ' · ' + (C.awake(cell) ? t('awakeInfo') : t('awakeAt', { n: C.AWAKEN_LEVEL }));
    if (C.KINDS[cell.k].tower && cell.lv + 1 === C.BRANCH_LEVEL) {
      for (const br of ['a', 'b']) list.push(actionButton('raise-' + br, `${t(`b_${cell.k}_${br}`)} ${price}`, t(`b_${cell.k}_${br}_d`), () => act({ type: 'upgrade', x, y, br }), run.gold < price));
    } else list.push(actionButton('raise', t('raise', { n: price }), cell.k === 'wall' ? `→ ${wallName(cell.lv + 1)}` : '', () => act({ type: 'upgrade', x, y }), run.gold < price));
    if (mend && run.phase === 'night') list.push(actionButton('mend', t('mend', { n: mend }), '', () => act({ type: 'repair', x, y }), run.gold < mend));
    list.push(actionButton('sell', t('sell', { n: C.sellValue(run, cell) }), '', () => { if (act({ type: 'sell', x, y }).ok) picked = null, hud(true); }));
  }
  // buttons are rebuilt only when what they say changes, so that a press is never lost mid-air
  const key = JSON.stringify(list.map(a => [a.id, a.label, a.note, !!a.off, x, y, currentLang()]));
  if (key === actionKey) return;
  actionKey = key;
  $('pickedActions').replaceChildren(...list.map(a => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.action = a.id; b.textContent = a.label; b.disabled = !!a.off;
    if (a.note) { const s = document.createElement('small'); s.textContent = a.note; b.append(s); }
    b.onclick = a.onClick;
    return b;
  }));
}
$('closePicked').onclick = () => { picked = null; hud(true); };
$('nightButton').onclick = () => act({ type: 'night' });
$('wallsButton').onclick = () => act({ type: 'upgradeWalls' });
$('towersButton').onclick = () => act({ type: 'upgradeTowers' });
$('bellButton').onclick = () => { act({ type: 'bell' }); hud(true); };
$('rebuildButton').onclick = () => act({ type: 'rebuild' });

/** The first day of a first run: where walls are still missing from the fence. */
function guideCells() {
  if (meta.runs > 1 || run.stage || run.night || run.phase !== 'day') return null;
  const gaps = [[0, -2], [-2, 0], [1, 2]].map(([dx, dy]) => ({ x: C.KEEP.x + dx, y: C.KEEP.y + dy })).filter(p => !run.cells[C.idx(p.x, p.y)]);
  return gaps.length ? gaps : null;
}
function sideNames() { const L = renderer.layout(); return [...new Set(run.sides.map(d => t('side')[screenSide(L, d)]))].join(', '); }
function lineText() {
  const first = meta.runs <= 1 && !run.stage;
  if (run.phase === 'night') {
    const boss = C.bossOf(run.night);
    if (boss) return t('h_' + boss);
    if (run.twist) return `${t('tw_' + run.twist)} · ${t('left', { n: run.enemies.length + run.queue.length })}`;
    return first && run.night === 1 ? t('guideMend') : t('left', { n: run.enemies.length + run.queue.length });
  }
  if (first && !run.night) {
    if (guideCells()) return t('guideGap');
    if (!run.cells.some(c => c?.k === 'arrow')) return t('guideTower');
  }
  if (C.openPath(run)) return { text: t('gap'), alert: true };
  const next = run.night + 1, boss = C.bossOf(next);
  if (boss) return { text: t('bossNext', { name: t('e_' + boss) }), alert: true };
  if (run.twist) return { text: `${t('tw_' + run.twist)}. ${t(`tw_${run.twist}_d`)}`, alert: true };
  const newcomer = Object.keys(C.FIRST_NIGHT).find(k => C.FIRST_NIGHT[k] === next && t('h_' + k) !== 'h_' + k);
  if (newcomer) return `${t('newFoe', { name: t('e_' + newcomer) })}. ${t('h_' + newcomer)}`;
  if (next === C.ELITE_NIGHT) return t('eliteNext');
  if (next === C.KINDS.storm.after + 1) return t('stormOpen');
  return first && !run.night ? t('guideNight') : t('from', { sides: sideNames() });
}

/** A button of two lines: what it does, and for how much. */
function label(b, head, note, off) {
  const key = head + '|' + note;
  if (b.dataset.words !== key) { const small = document.createElement('small'); small.textContent = note; b.replaceChildren(head, small); b.dataset.words = key; }
  b.disabled = off;
}
/** How many of these prices, cheapest first, the gold in hand covers, and what they come to. */
function affordable(prices) {
  let k = 0, n = 0;
  for (const p of prices) { if (n + p > run.gold) break; n += p; k++; }
  return { k, n };
}
function hud(force) {
  if (!run) return;
  const day = run.phase !== 'night';
  const left = Math.max(0, Math.ceil((run.dawnAt - run.tick) / C.TPS));
  $('nightText').textContent = !run.night && day ? t('day') : run.night > C.NIGHTS ? t('endless', { n: run.night }) : t('nightOf', { n: run.night, m: C.NIGHTS });
  $('clockText').textContent = day ? (run.night ? t('chapterDay', { n: C.chapterOf(run.night + 1) }) : placeName(C.STAGES[run.stage].id)) : left ? t('toDawn', { t: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` }) : t('sunrise');
  $('gold').textContent = Math.floor(run.gold);
  $('rate').textContent = t('rateShort', { n: +C.income(run).toFixed(1) });
  $('keepFill').style.width = Math.max(0, Math.min(100, run.keepHp / C.keepMax(run) * 100)) + '%';
  $('speedButton').textContent = speed + '×';
  $('speedButton').setAttribute('aria-label', t('speed', { n: speed }));
  for (const b of $('palette').children) {
    const kind = b.dataset.tool, locked = !C.unlockedKind(run, kind), price = C.buildCost(run, kind);
    b.setAttribute('aria-pressed', String(kind === tool));
    b.classList.toggle('locked', locked);
    b.classList.toggle('poor', !locked && run.gold < price);
    const shown = locked ? t('fromNight', { n: C.KINDS[kind].after + 1 }) : String(price);
    if (b.lastChild.textContent !== shown) b.lastChild.textContent = shown;
  }
  const rubble = Object.entries(run.rubble).filter(([i]) => !run.cells[i]);
  $('rebuildButton').hidden = !rubble.length;
  if (rubble.length) {
    const prices = rubble.map(([, r]) => C.rubbleCost(r)).sort((a, b) => a - b), can = affordable(prices);
    label($('rebuildButton'), t('rebuild'), t('countCost', can.k ? can : { k: 1, n: prices[0] }), !can.k);
  }
  for (const [id, word, is] of [['wallsButton', 'raiseWalls', k => k === 'wall'], ['towersButton', 'raiseTowers', k => !!C.KINDS[k].tower]]) {
    const list = C.raisable(run, is), prices = list.map(i => C.upgradeCost(run.cells[i], run)), can = affordable(prices);
    $(id).hidden = !list.length;
    if (list.length) label($(id), t(word), t('countCost', can.k ? can : { k: 1, n: prices[0] }), !can.k);
  }
  $('bellButton').hidden = run.phase !== 'night';
  if (run.phase === 'night') label($('bellButton'), t('bell'), t(run.bells ? 'bellReady' : 'bellUsed', { n: run.bells }), !run.bells || !run.enemies.length);
  $('nightButton').hidden = run.phase !== 'day';
  paintPicked();
  const key = [run.phase, run.night, currentLang(), Object.keys(run.rubble).length, run.cells.filter(Boolean).length, renderer.layout().turned].join();
  if (force || !day || key !== hudKey) {
    hudKey = key;
    const line = lineText(), alert = typeof line === 'object';
    $('line').textContent = alert ? line.text : line;
    $('line').classList.toggle('alert', alert);
  }
}

// ---------------------------------------------------------------- touch, mouse, keys
function resize() {
  const box = $('field').getBoundingClientRect();
  if (box.width && box.height) renderer.resize(box.width, box.height);
  if (run) hud(true);
}
new ResizeObserver(resize).observe($('field'));

function cellFrom(e) {
  const r = board.getBoundingClientRect(), L = renderer.layout();
  return cellAt(L, (e.clientX - r.left) * L.width / r.width, (e.clientY - r.top) * L.height / r.height);
}
/** One press on one cell: look at what is there, or build the chosen thing. */
function tap(p) {
  if (!run || anyDialog() || !p || !['day', 'night'].includes(run.phase)) return;
  const i = C.idx(p.x, p.y), cell = run.cells[i];
  if (cell || isKeep(p)) {
    picked = { ...p };
    if (cell && run.phase === 'night' && cell.hp < C.maxHp(run, cell.k, cell.lv)) act({ type: 'priority', ...p }, true);
    hud(true); return;
  }
  if (picked) { picked = null; hud(true); return; }
  const r = run.rubble[i];
  if (r && r.k === tool) { act({ type: 'rebuild', ...p }); return; }
  act({ type: 'build', kind: tool, ...p });
}
board.addEventListener('pointerdown', e => {
  if (!run || e.button > 0 || !e.isPrimary) return;
  const p = cellFrom(e);
  press = { id: e.pointerId, from: p, last: p, painting: false };
  hover = p; cursor = null;
  try { board.setPointerCapture(e.pointerId); } catch { /* a synthetic event */ }
});
board.addEventListener('pointermove', e => {
  if (!run) return;
  const p = cellFrom(e);
  if (e.pointerType === 'mouse') hover = p, cursor = null;
  if (!press || press.id !== e.pointerId || !p) return;
  if (p.x === press.last?.x && p.y === press.last?.y) return;
  hover = p;
  // dragging with the wall in hand lays a line of wall
  if (tool === 'wall' && !picked && press.from && !run.cells[C.idx(press.from.x, press.from.y)] && !isKeep(press.from)) {
    const lay = q => { if (!run.cells[C.idx(q.x, q.y)] && !isKeep(q)) act(run.rubble[C.idx(q.x, q.y)]?.k === 'wall' ? { type: 'rebuild', ...q } : { type: 'build', kind: 'wall', ...q }, true); };
    if (!press.painting) press.painting = true, lay(press.from);
    // walk cell by cell so that the line has no diagonal holes
    const q = { ...press.last };
    while (q.x !== p.x || q.y !== p.y) { if (Math.abs(p.x - q.x) >= Math.abs(p.y - q.y)) q.x += Math.sign(p.x - q.x); else q.y += Math.sign(p.y - q.y); lay(q); }
  }
  press.last = p;
});
board.addEventListener('pointerup', e => {
  if (!press || press.id !== e.pointerId) return;
  const p = cellFrom(e), was = press; press = null;
  if (e.pointerType !== 'mouse') hover = null;
  if (!was.painting && p && was.from && p.x === was.from.x && p.y === was.from.y) tap(p);
});
board.addEventListener('pointercancel', () => { press = null; hover = null; });
board.addEventListener('pointerleave', () => { if (!press) hover = null; });
board.addEventListener('contextmenu', e => e.preventDefault());

function togglePause() {
  if (!run || !['day', 'night'].includes(run.phase)) return;
  if ($('menu').open) { shut($('menu')); return; }
  open($('menu'));
  hud(true); // show the moment it stopped at, not the reading of a fifth of a second before
}
$('pauseButton').onclick = $('menuButton').onclick = togglePause;
$('goOn').onclick = () => shut($('menu'));
$('menu').addEventListener('close', () => { paused = false; });
$('saveOut').onclick = () => { saveRun(); showHome(); };
$('giveUp').onclick = () => ask(t('giveUpAsk'), () => { M.settle(meta, run); saveMeta(); erase(RUN_KEY); showHome(); });
// the dawn choice and the result are not to be waved away
for (const d of [$('perk'), $('end')]) d.addEventListener('cancel', e => e.preventDefault());
for (const d of [$('perk'), $('end')]) d.addEventListener('close', () => {
  const due = () => run && (d === $('perk') ? run.phase === 'perk' || run.phase === 'relic' : run.phase === 'lost' || run.phase === 'won');
  if (due()) setTimeout(() => { if (due() && !d.open) open(d); });
});
$('speedButton').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; write(SPEED_KEY, String(speed)); hud(true); };

addEventListener('keydown', e => {
  if (!run || anyDialog() || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), move = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }[k];
  if (move) {
    e.preventDefault();
    const L = renderer.layout(), from = cursor || { x: C.KEEP.x, y: C.KEEP.y - 2 };
    const [sx, sy] = toScreen(L, from.x, from.y);
    const nx = Math.max(0, Math.min(L.cols - 1, sx + move[0])), ny = Math.max(0, Math.min(L.rows - 1, sy + move[1]));
    const [x, y] = toScreen(L, nx, ny);
    cursor = { x, y }; hover = null; board.focus();
  } else if ((k === ' ' || k === 'enter') && (document.activeElement === board || document.activeElement === document.body)) {
    e.preventDefault(); if (cursor && !e.repeat) tap(cursor);
  } else if (/^[1-6]$/.test(k)) { const kind = C.BUILD_ORDER[+k - 1]; if (C.unlockedKind(run, kind)) tool = kind; picked = null; hud(true); }
  else if (k === 'n') act({ type: 'night' });
  else if (k === 'w') act({ type: 'upgradeWalls' });
  else if (k === 't') act({ type: 'upgradeTowers' });
  else if (k === 'b') act({ type: 'bell' });
  else if (k === 'r') act({ type: 'rebuild' });
  else if (k === 'u' && picked) $('pickedActions').querySelector('[data-action^="raise"]')?.click();
  else if (k === 'f') $('speedButton').click();
  else if (k === 'escape') { e.preventDefault(); if (picked) picked = null, hud(true); else togglePause(); }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  saveRun(); press = null;
  if (run?.phase === 'night' && !anyDialog()) open($('menu'));
});
addEventListener('pagehide', saveRun);

// ---------------------------------------------------------------- the clock
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, now - (frameAt || now)); frameAt = now;
  if (!run) { if (!$('home').hidden && Math.floor(now / 90) !== Math.floor((now - dt) / 90)) paintScene(now); return; } // the front picture needs no more than this
  if (run.phase === 'night' && !anyDialog() && !paused) {
    acc += dt * speed;
    const per = 1000 / C.TPS;
    while (acc >= per && run.phase === 'night') {
      C.step(run); acc -= per;
      for (const e of run.shots) { const sound = { zap: 'zap', arrow: 'arrow', ball: 'cannon', frost: 'frost', hit: 'hit', break: 'break', die: 'die', burst: 'cannon' }[e.t]; if (sound) Sfx.play(sound); }
    }
    if (run.phase !== 'night') {
      acc = 0; picked = null; hud(true);
      // a breath to see the last of the night before the next screen
      const ended = run, won = run.phase !== 'lost';
      if (won) Sfx.play('dawn'), music('calm'), saveRun();
      else erase(RUN_KEY);
      setTimeout(() => {
        if (run !== ended) return;
        if (run.phase === 'perk' || run.phase === 'relic') showPerks(); else if (run.phase === 'won' || run.phase === 'lost') finish();
      }, won ? 1200 : 900);
    } else if (now - savedAt > 2000) savedAt = now, saveRun();
  }
  renderer.draw(run, { now, dt, tool, hover: overlay(), selected: picked, alpha: Math.min(1, acc / (1000 / C.TPS)), guide: guideCells(), still: matchMedia('(prefers-reduced-motion: reduce)').matches });
  if (Math.floor(now / 200) !== Math.floor((now - dt) / 200)) hud(false);
}
function overlay() {
  const p = cursor || hover;
  if (!p || picked || !['day', 'night'].includes(run.phase)) return null;
  const taken = run.cells[C.idx(p.x, p.y)] || isKeep(p);
  return { ...p, error: taken ? null : C.buildError(run, tool, p.x, p.y) };
}

// ---------------------------------------------------------------- open
initLang(); loadMeta(); paintWords(); applySound(); paintScene(0);
window.GameMusic?.start('walldawn');
chosen = Math.max(0, C.STAGES.findLastIndex((_, i) => M.unlocked(meta, i)));
renderHome();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.pathname.includes('/games/wall-dawn/')) navigator.serviceWorker.register('../sw.js').catch(() => {});
