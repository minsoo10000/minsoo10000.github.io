'use strict';
const A = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const pw = require(process.env.NIGHT_PW || 'playwright-core');
const root = path.resolve(process.env.NIGHT_GAME_ROOT || path.resolve(__dirname, '../../..'));
const E = require(path.join(root, 'games/night-stall/src/engine.js'));
const evidence = process.env.NIGHT_EVIDENCE || path.join(os.tmpdir(), 'night-layout-evidence');

function legacySave(night = 9) {
  const run = E.create(12, night, {}, {quality: 2});
  run.coins = 5000;
  return JSON.stringify({v: 1, lang: 'en', stats: {best: 100, nights: night - 1}, tour: E.boundary(run)});
}
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(root, '.' + (name.endsWith('/') ? name + 'index.html' : name));
  if (file !== root && !file.startsWith(root + path.sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'application/octet-stream');
    res.end(fs.readFileSync(file));
  } catch { res.writeHead(404).end(); }
});
const state = page => page.evaluate(() => NightStall.state());
async function activate(locator, mobile) {
  await locator.waitFor({state: 'visible'});
  if (mobile) await locator.tap();
  else { await locator.focus(); await locator.press('Enter'); }
}
async function assertFits(page) {
  A.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no document horizontal scroll');
  A.equal(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true, 'no document vertical scroll');
}
async function assertHit(locator, page) {
  const box = await locator.boundingBox();
  A.ok(box && box.width >= 43 && box.height >= 43, 'equipment action has a touch-size target');
  A.equal(await locator.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }), true, 'equipment action is not obstructed');
  A.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= await page.evaluate(() => innerWidth) + 1);
}
async function boot(browser, viewport, raw, managementRaw = null, start = true) {
  const mobile = viewport.width < 900;
  const context = await browser.newContext({viewport, hasTouch: mobile, isMobile: mobile, locale: 'en-US'});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(value => {
    if (!sessionStorage.getItem('layout-fixture')) {
      localStorage.setItem('nst.save', value.raw);
      if (value.managementRaw != null) localStorage.setItem('nst.management.save', value.managementRaw);
      sessionStorage.setItem('layout-fixture', '1');
    }
  }, {raw, managementRaw});
  await page.goto('http://127.0.0.1:' + server.address().port + '/games/');
  await activate(page.locator('a[href="night-stall/"]').first(), mobile);
  if (start) {
    await activate(page.locator('#main'), mobile);
    A.equal((await state(page)).run.quality, 3);
  }
  return {context, page, errors, mobile};
}

function item(run, uid) {
  return run.stations.find(value => String(value.uid) === String(uid)) || run.layout?.stored.find(value => String(value.uid) === String(uid));
}
function owned(run) {
  return [...run.stations, ...(run.layout?.stored || [])].map(value => [value.uid, value.id]).sort((a, b) => a[0] - b[0]);
}
async function checkRaw(page, raw, managementRaw) {
  A.equal(await page.evaluate(() => localStorage.getItem('nst.save')), raw, 'older user save remains byte-identical');
  if (managementRaw != null) A.equal(await page.evaluate(() => localStorage.getItem('nst.management.save')), managementRaw, 'previous management save remains byte-identical');
}
async function openEditor(page, mobile) {
  await activate(page.locator('#routes'), mobile);
  A.equal(await page.locator('#panel').getAttribute('data-kind'), 'equipment');
  A.equal((await state(page)).paused, true, 'editor pauses shift');
  const time = (await state(page)).run.time;
  await page.waitForTimeout(180);
  A.equal((await state(page)).run.time, time, 'shift does not advance behind equipment editor');
  await assertFits(page);
}
async function select(page, uid, mobile, stored = false) {
  const card = page.locator('[data-layout-id="' + uid + '"]' + (stored ? '[data-stored="true"]' : ':not([data-stored="true"])'));
  await activate(card, mobile);
  A.equal(await card.getAttribute('aria-pressed'), 'true', 'selected equipment is explicitly identified');
  return card;
}
async function chooseSlot(page, mobile, avoid = null) {
  const slots = page.locator('[data-layout-slot]');
  A.equal(await slots.count(), 12, 'small, fixed, understandable placement grid');
  const ids = await page.locator('[data-layout-slot]:not(:disabled)').evaluateAll(elements => elements.map(el => Number(el.dataset.layoutSlot)));
  const choice = ids.find(id => !avoid || E.layoutSlots[id].x !== avoid[0] || E.layoutSlots[id].y !== avoid[1]);
  A.ok(Number.isInteger(choice), 'there is a different legal highlighted empty slot');
  const usable = page.locator('[data-layout-slot=\"' + choice + '\"]');
  A.ok(await page.locator('[data-layout-slot]:disabled').count(), 'occupied slots are unavailable');
  await usable.scrollIntoViewIfNeeded();
  await usable[mobile ? 'tap' : 'click']({trial: true});
  if((await state(page)).run.quality===3)A.match(await usable.textContent(), /Aisle clear.*workers re-route/i, 'touch users can read actual route safety, not a fictitious auto-service timer');else A.match(await usable.textContent(), /\d.*(?:→|->).*\d/, 'touch users can read the candidate delivery-time effect before committing');
  await assertHit(usable, page);
  await activate(usable, mobile);
}
async function layoutCase(browser, engine, viewport) {
  const oldRun = E.create(12, 9, {}, {quality: 2});
  oldRun.coins = 5000;
  const raw = JSON.stringify({v: 1, lang: 'en', stats: {best: 100, nights: 8}, tour: E.boundary(oldRun)});
  const {context, page, errors, mobile} = await boot(browser, viewport, raw, null, false);
  try {
    await activate(page.locator('#panel [data-equipment]'), mobile);
    A.equal(await page.locator('#panel').getAttribute('data-kind'), 'equipment');
    A.equal((await state(page)).paused, true);
    A.equal((await state(page)).run.frame, 0, 'safe layout preparation is before the clock starts');
    let run = (await state(page)).run;
    A.ok(run.stations.every(value => Number.isSafeInteger(value.uid) && value.uid > 0), 'owned stations have distinct stable IDs');
    A.equal(new Set(run.stations.map(value => value.uid)).size, run.stations.length);
    const first = run.stations.find(value => value.id === 'odeng').uid;
    await select(page, first, mobile);
    const beforeAdd = (await state(page)).run;
    const additionCost = E.stationQuote(beforeAdd, 'odeng');
    await activate(page.locator('[data-layout-action=\"add\"]'), mobile);
    run = (await state(page)).run;
    A.equal(run.stations.filter(value => value.id === 'odeng').length, 2, 'adds a paid second station through its equipment card');
    A.equal(run.coins, beforeAdd.coins - additionCost, 'addition deducts the exact price once');
    const second = run.stations.find(value => !beforeAdd.stations.some(prior => prior.uid === value.uid)).uid;
    const originalOwnership = owned(run);

    await select(page, second, mobile);
    const upgrade = page.locator('[data-layout-action="upgrade"]');
    await upgrade.scrollIntoViewIfNeeded();
    await assertHit(upgrade, page);
    const priorUpgrade = (await state(page)).run;
    const quoted = E.quote(priorUpgrade, 'fire');
    await activate(upgrade, mobile);
    run = (await state(page)).run;
    A.equal(run.lv.fire, priorUpgrade.lv.fire + 1, 'selected station upgrade changes real production equipment');
    A.equal(run.coins, priorUpgrade.coins - quoted, 'upgrade charges exactly the visible engine price once');
    A.deepEqual(owned(run), originalOwnership, 'upgrade does not create or discard a paid station');

    await select(page, second, mobile);
    const beforeMove = (await state(page)).run;
    await activate(page.locator('[data-layout-action="move"]'), mobile);
    A.match(await page.locator('[data-layout-preview]').textContent(), /(?:delivery|distance)/i, 'placement preview explains the real operational effect');
    await chooseSlot(page, mobile, [item(beforeMove, second).x, item(beforeMove, second).y]);
    run = (await state(page)).run;
    A.notDeepEqual([item(run, second).x, item(run, second).y], [item(beforeMove, second).x, item(beforeMove, second).y], 'chosen equipment visibly moves to the selected place');
    A.equal(run.coins, beforeMove.coins, 'moving does not charge money');
    A.deepEqual(owned(run), originalOwnership);

    await select(page, second, mobile);
    const beforeStore = (await state(page)).run;
    await activate(page.locator('[data-layout-action="store"]'), mobile);
    run = (await state(page)).run;
    A.ok(run.layout.stored.some(value => value.uid === second), 'removal keeps paid item in storage');
    A.equal(run.stations.some(value => value.uid === second), false);
    A.equal(run.coins, beforeStore.coins, 'storage is not a hidden sell/refund');
    A.deepEqual(owned(run), originalOwnership);
    await select(page, first, mobile);
    A.equal(await page.locator('[data-layout-action="store"]').isDisabled(), true, 'cannot remove the last essential cooking station');
    await select(page, 'c0', mobile);
    A.equal(await page.locator('[data-layout-action="store"]').isDisabled(), true, 'essential serving counter cannot be removed');

    await select(page, second, mobile, true);
    A.equal(await page.locator('[data-layout-action=\"upgrade\"]').isDisabled(), true, 'stored equipment cannot be invisibly upgraded');
    await activate(page.locator('[data-layout-action="restore"]'), mobile);
    await chooseSlot(page, mobile);
    run = (await state(page)).run;
    A.ok(run.stations.some(value => value.uid === second));
    A.equal(run.layout.stored.some(value => value.uid === second), false);
    A.deepEqual(owned(run), originalOwnership, 'restoring returns the same owned object, not a duplicate');
    A.equal(run.coins, beforeStore.coins);
    await select(page, 'c0', mobile);
    const beforeCounter = (await state(page)).run;
    await activate(page.locator('[data-layout-action=\"move\"]'), mobile);
    await chooseSlot(page, mobile, [beforeCounter.counters[0].x, beforeCounter.counters[0].y]);
    const movedCounter = (await state(page)).run;
    A.notDeepEqual(movedCounter.counters[0], beforeCounter.counters[0], 'serving counter moves in the actual engine state');
    A.equal(movedCounter.coins, beforeCounter.coins);
    await select(page, 'c0', mobile);
    await activate(page.locator('[data-layout-action=\"upgrade\"]'), mobile);
    const upgradedCounter = (await state(page)).run;
    A.equal(upgradedCounter.lv.staff, movedCounter.lv.staff + 1, 'counter upgrade improves the real service layout');
    A.equal(upgradedCounter.coins, movedCounter.coins - E.quote(movedCounter, 'staff'));
    A.deepEqual(owned(upgradedCounter), originalOwnership);
    await checkRaw(page, raw);
    const committed = await state(page);
    const exactLayout = committed.run.layout;
    const exactStations = committed.run.stations.map(value => [value.uid, value.id, value.x, value.y]);
    const exactCounters = committed.run.counters;
    A.ok(await page.evaluate(() => localStorage.getItem('nst.director.save')), 'new layout save is separate from old saves');
    await page.screenshot({path: path.join(evidence, engine + '-' + viewport.width + '-layout.png')});

    await page.reload();
    await activate(page.locator('#panel [data-equipment]'), mobile);
    A.equal(await page.locator('#panel').getAttribute('data-kind'), 'equipment');
    const resumed = await state(page);
    A.deepEqual(resumed.run.layout, exactLayout, 'stored arrangement survives actual reload');
    A.deepEqual(resumed.run.stations.map(value => [value.uid, value.id, value.x, value.y]), exactStations);
    A.deepEqual(resumed.run.counters, exactCounters, 'counter placement survives reload');
    A.equal(resumed.run.lv.staff, committed.run.lv.staff);
    A.equal(resumed.run.lv.fire, committed.run.lv.fire, 'paid upgrade is neither lost nor re-granted');
    A.deepEqual(owned(resumed.run), originalOwnership);
    A.equal(resumed.run.frame, 0, 'pre-opening preparation does not advance the shift');
    A.equal(resumed.run.coins, committed.run.coins, 'pre-opening changes retain paid costs exactly');
    await checkRaw(page, raw);
    await activate(page.locator('#main'), mobile);
    A.equal((await state(page)).paused, false);
    const graphic = await page.evaluate(id => {
      const canvas = document.getElementById('scene'), r = canvas.getBoundingClientRect();
      const spot = NSTRender.equipmentSpots(NightStall.state().run, r.width, r.height).find(value => String(value.id) === String(id));
      if (!spot) return null;
      const x = r.x + spot.x, y = r.y + spot.y;
      return {x, y, unobstructed: document.elementFromPoint(x, y) === canvas};
    }, second);
    A.ok(graphic && graphic.unobstructed, 'the paid duplicate has a visible selectable graphic: ' + JSON.stringify(graphic));
    if (mobile) await page.touchscreen.tap(graphic.x, graphic.y); else await page.mouse.click(graphic.x, graphic.y);
    A.equal((await state(page)).run.ops.ownerStation,String(second),'normal station touch assigns work at that exact stove');
    A.equal((await state(page)).paused,false,'normal station touch does not interrupt business');
    await activate(page.locator('#liveArrange'),mobile);
    if(mobile)await page.touchscreen.tap(graphic.x,graphic.y);else await page.mouse.click(graphic.x,graphic.y);
    A.equal(await page.locator('#liveEquipment').inputValue(),String(second),'live arrange touch selects the exact visible paid equipment');
    await activate(page.locator('#liveLayout button'),mobile);
    const protectedStore=await page.evaluate(id=>{const s=NightStall._run(),before=JSON.stringify(NSTEngine.boundary(s)),ok=NSTEngine.storeEquipment(s,id);return {ok,before,after:JSON.stringify(NSTEngine.boundary(s))};},second);
    A.equal(protectedStore.ok,false,'put-away is unavailable while business continues');
    A.equal(protectedStore.after,protectedStore.before,'rejected live storage cannot lose paid equipment');
    A.equal(await page.locator('[data-layout-action="store"]:visible').count(),0);
    const crewBefore = (await state(page)).run;
    for (const [role, cost] of [['cook', 12], ['service', 20], ['service', 28]]) {
      const hire = page.locator('[data-tile="hire-' + role + '"]');
      await page.waitForFunction(({role,cost})=>document.querySelector('[data-tile="hire-'+role+'"]').textContent.endsWith(String(cost)),{role,cost});A.match(await hire.textContent(),new RegExp(String(cost)));
      await assertHit(hire, page);
      await activate(hire, mobile);
    }
    run = (await state(page)).run;
    A.equal(run.ops.crew.cook, crewBefore.ops.crew.cook + 1);
    A.equal(run.ops.crew.service, crewBefore.ops.crew.service + 2);
    A.equal(run.ops.wages, 60);
    await page.waitForFunction(()=>document.querySelector('[data-tile="hire-cook"]').disabled);A.equal(await page.locator('[data-tile="hire-cook"]').isDisabled(), true);
    A.equal(await page.locator('[data-tile="hire-service"]').isDisabled(), true);
    await checkRaw(page, raw);
    await assertFits(page);
    A.deepEqual(errors, []);
    console.log('LAYOUT_NATIVE_PASS', engine, viewport.width, viewport.height);
  } catch (error) {
    await page.screenshot({path: path.join(evidence, engine + '-' + viewport.width + '-failure.png')}).catch(() => {});
    throw error;
  } finally { await context.close(); }
}

async function resultCase(browser, engine) {
  const old = legacySave(9);
  const pending = E.create(9, 2, {}, {quality: 3});
  pending.coins = 5000;
  const managementRaw = JSON.stringify({v: 1, lang: 'en', stats: {best: 80, nights: 1}, pending: {tour: E.boundary(pending), revenue: 80, served: 20, lost: 0, stars: 2, rumorChoice: null, boss: null, wages: 0, wait: {cook: 30, service: 40}}});
  const {context, page, errors} = await boot(browser, {width: 390, height: 844}, old, managementRaw);
  try {
    A.equal(await page.locator('#panel').getAttribute('data-kind'), 'result');
    const initial = (await state(page)).run;
    await activate(page.locator('#panel [data-equipment]'), true);
    A.equal(await page.locator('#panel').getAttribute('data-kind'), 'equipment');
    A.equal((await state(page)).paused, true);
    A.equal((await state(page)).run.phase, 'result');
    const uid = (await state(page)).run.stations.find(value => value.id === 'odeng').uid;
    await select(page, uid, true);
    const beforeMove = (await state(page)).run;
    await activate(page.locator('[data-layout-action=\"move\"]'), true);
    await chooseSlot(page, true, [item(beforeMove, uid).x, item(beforeMove, uid).y]);
    await select(page, uid, true);
    await activate(page.locator('[data-layout-action="upgrade"]'), true);
    const paid = (await state(page)).run;
    A.equal(paid.lv.fire, initial.lv.fire + 1);
    A.equal(paid.coins, initial.coins - E.quote(initial, 'fire'));
    await activate(page.locator('#main'), true);
    A.equal(await page.locator('#panel').getAttribute('data-kind'), 'result', 'equipment close returns to result, not a new shift');
    const beforeReload = await page.evaluate(() => JSON.parse(localStorage.getItem('nst.director.save')));
    await checkRaw(page, old, managementRaw);
    await page.reload();
    await activate(page.locator('#main'), true);
    A.equal(await page.locator('#panel').getAttribute('data-kind'), 'result');
    const reloaded = (await state(page)).run;
    A.equal(reloaded.night, initial.night);
    A.equal(reloaded.coins, paid.coins, 'pending-result editor charge persists exactly once');
    A.equal(reloaded.lv.fire, paid.lv.fire);
    A.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('nst.director.save')).stats), beforeReload.stats);
    await activate(page.locator('#main'), true);
    A.equal((await state(page)).run.night,initial.night+1);
    A.equal((await state(page)).paused,false,'next shift opens normally; real-time arrange remains available');
    await activate(page.locator('#liveArrange'),true);A.equal(await page.locator('#liveLayout').count(),1);A.equal((await state(page)).paused,false);await activate(page.locator('#liveLayout button'),true);
    await checkRaw(page, old, managementRaw);
    await assertFits(page);
    A.deepEqual(errors, []);
    console.log('LAYOUT_RESULT_RETURN_AND_RELOAD_PASS', engine);
  } catch (error) {
    await page.screenshot({path: path.join(evidence, engine + '-result-failure.png')}).catch(() => {});
    throw error;
  } finally { await context.close(); }
}

async function prepaidCase(browser, engine) {
  const raw=legacySave(9),prepared=E.create(12,9,{}, {quality:3});prepared.coins=5000;for(const role of ['cook','service','service'])A.ok(E.hire(prepared,role));const prior=JSON.stringify({v:1,lang:'en',stats:{best:100,nights:8},tour:E.boundary(prepared)});
  const {context,page,errors}=await boot(browser,{width:390,height:844},raw,prior,false);
  try{
    const enter=()=>activate(page.locator('#panel [data-equipment]:visible'),true);await enter();
    const check=async()=>{const {run}=await state(page);A.deepEqual(run.ops.crew,{cook:1,service:2});A.equal(run.ops.wages,60);A.equal(run.coins,5000-60);};
    await check();
    await page.reload();
    await enter();
    await check();
    await activate(page.locator('#main'), true);
    await check();
    await page.waitForFunction(()=>document.querySelector('[data-tile="hire-cook"]').disabled);A.equal(await page.locator('[data-tile="hire-cook"]').isDisabled(), true);
    await checkRaw(page, raw, prior);
    A.deepEqual(errors, []);
    console.log('LAYOUT_PREPAID_RELOAD_PASS', engine);
  } finally { await context.close(); }
}
async function ownedPricingCase(browser, engine) {
  const raw = legacySave(9);
  const {context, page, errors} = await boot(browser, {width:390,height:844}, raw, null, false);
  try {
    const enter = () => activate(page.locator('#panel [data-equipment]:visible'), true);
    await enter();
    const initial = (await state(page)).run;
    const first = initial.stations.find(z=>z.id==='odeng').uid;
    const tteok = initial.stations.find(z=>z.id==='tteok').uid;
    await select(page, first, true);
    await activate(page.locator('[data-layout-action="add"]'), true);
    const paid = (await state(page)).run.stations.at(-1).uid;
    await activate(page.locator('[data-layout-action="store"]'), true);
    await select(page, first, true);
    A.match(await page.locator('[data-layout-action="add"]').textContent(), /144/);
    await select(page, tteok, true);
    await activate(page.locator('[data-layout-action="store"]'), true);
    const savedCash = (await state(page)).run.coins;
    await page.reload();
    await enter();
    await select(page,tteok,true,true);A.equal(await page.locator('[data-layout-action="restore"]').isEnabled(),true);await activate(page.locator('[data-layout-action="restore"]'),true);
    A.equal(await page.locator('[data-layout-id][aria-pressed="true"]').getAttribute('data-layout-id'),String(tteok));
    await chooseSlot(page, true);
    A.equal((await state(page)).run.coins, savedCash);
    A.match(await page.locator('[data-layout-action="add"]').textContent(), /120/);
    await activate(page.locator('[data-layout-action="store"]'), true);
    await activate(page.locator('#main'), true);
    await page.waitForFunction(()=>NightStall.state().run.frame>0);
    const liveCash=(await state(page)).run.coins;await activate(page.locator('#liveArrange'),true);await page.selectOption('#liveEquipment',String(tteok));
    const target=await page.evaluate(id=>{const el=document.getElementById('scene'),r=el.getBoundingClientRect(),q=NSTStage.layoutSpots(NightStall._run(),r.width,r.height,String(id)).find(q=>q.ok);return q&&{x:r.x+q.x,y:r.y+q.y};},tteok);A.ok(target,'a stored recipe has a safe actual live destination');await page.touchscreen.tap(target.x,target.y);
    A.ok((await state(page)).run.stations.some(z=>z.uid===tteok));A.equal((await state(page)).run.coins,liveCash);await activate(page.locator('#liveLayout button'),true);
    A.ok((await state(page)).run.layout.stored.some(z=>z.uid===paid));
    A.deepEqual(errors, []);
    console.log('LAYOUT_OWNED_PRICING_PASS', engine);
  } finally { await context.close(); }
}
async function dailyCase(browser, engine) {
  const context = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, locale: 'en-US'});
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto('http://127.0.0.1:' + server.address().port + '/games/');
    await page.locator('a[href="night-stall/"]').first().tap();
    await page.locator('#secondary').tap();
    const current = await state(page);
    A.equal(current.run.mode, 'daily');
    A.equal(current.run.quality, 3);
    A.equal(current.run.layout, undefined, 'Daily starts without a persisted Tour layout');
    A.equal(await page.locator('[data-equipment]:visible').count(), 0);
    A.equal(await page.locator('[data-layout-action]:visible').count(), 0);
    A.deepEqual(errors, []);
    console.log('LAYOUT_DAILY_PHYSICAL_RULES_PASS', engine);
  } finally { await context.close(); }
}
(async () => {
  A.equal(fs.readFileSync(path.join(root, 'games/night-stall/index.html'), 'utf8'), require(path.join(root, 'games/night-stall/tools/build.js')).html(), 'tests use the actual generated production artifact');
  fs.mkdirSync(evidence, {recursive: true});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    for (const engine of ['chromium', 'webkit']) {
      const browser = await pw[engine].launch();
      try {
        for (const viewport of [{width: 320, height: 568}, {width: 390, height: 844}, {width: 1280, height: 800}]) await layoutCase(browser, engine, viewport);
        await resultCase(browser, engine);
        await prepaidCase(browser, engine);
        await ownedPricingCase(browser, engine);
        await dailyCase(browser, engine);
      } finally { await browser.close(); }
    }
    console.log('DIRECTOR_LAYOUT_UI_PASS', 14);
  } finally { await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
