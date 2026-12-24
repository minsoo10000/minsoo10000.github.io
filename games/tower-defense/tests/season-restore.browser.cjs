'use strict';

const assert = require('assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname, '../../..');
const out = process.env.LG_SEASON_EVIDENCE || path.join(os.tmpdir(), 'lantern-season-restore-evidence');
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((req, res) => {
  let file = path.join(root, new URL(req.url, 'http://local').pathname);
  try {
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    res.setHeader('Content-Type', file.endsWith('.js') ? 'application/javascript' : file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain');
    res.end(fs.readFileSync(file));
  } catch { res.writeHead(404).end(); }
});
const saved = { id:'winter', key:'winter-2026', stat:'hp', mult:1.1 };
const winterEn = 'Winter: Starting heart lights +10%';
const winterKo = '\uaca8\uc6b8: \uc2dc\uc791 \ubaa9\uc228 +10%';
const fallback = 'Saved season effect: Starting heart lights +10%';

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const results = [];
  for (const [name, engine] of Object.entries({chromium, webkit})) {
    const browser = await engine.launch({headless:true});
    try {
      const ctx = await browser.newContext({viewport:{width:390,height:844}, locale:'en-US', reducedMotion:'reduce', serviceWorkers:'block'});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const rail = page.locator('#seasonResource');
      const openRun = () => page.locator('#btnPlay').click();
      const waitLabel = text => page.waitForFunction(s => {
        const e = document.getElementById('seasonResource');
        return !e.hidden && e.textContent === s;
      }, text);
      const stopTutorial = () => page.evaluate(() => {
        LGUI.G.tut=-1; LGUI.G.tm=0; LGUI.G.dirty=true; document.getElementById('tip').classList.remove('on'); LGUI.prog().autoWave=false;
      });

      await page.clock.setFixedTime(new Date('2026-12-17T12:00:00Z'));
      await page.goto('http://127.0.0.1:'+srv.address().port+'/games/tower-defense/');
      await openRun(); await waitLabel(winterEn); await stopTutorial();
      assert.deepEqual(await page.evaluate(()=>LGUI.G.st.sea),saved);
      assert.equal(await page.evaluate(()=>LGUI.G.st.maxLives),22);
      await page.locator('#bPause').click(); await page.locator('#pQuit').click();
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem(LGS.RUN_SLOTS.adventure)).sea),saved);

      await page.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
      await page.reload();
      assert.equal(await page.locator('#seaName').textContent(),'Winter Lights','title promotes today, not the saved modifier');
      await openRun(); await waitLabel(winterEn);
      assert.deepEqual(await page.evaluate(()=>LGUI.G.st.sea),saved);
      assert.equal(await page.evaluate(()=>LGUI.G.st.maxLives),22);
      await page.evaluate(()=>LGUI.setLang('ko')); await waitLabel(winterKo);
      await page.screenshot({path:path.join(out,name+'-winter-restored-ko.png')});
      await page.evaluate(()=>LGUI.setLang('en')); await waitLabel(winterEn);
      await page.screenshot({path:path.join(out,name+'-winter-restored-en.png')});

      // Calendar omitted (standalone/blocked network): the save still supplies the real effect.
      await stopTutorial(); await page.locator('#bPause').click(); await page.locator('#pQuit').click();
      await page.route('**/games/season.js', route => route.abort());
      await page.reload(); assert.equal(await page.evaluate(()=>!!window.GameSeason),false);
      await openRun(); await waitLabel(fallback);
      assert.deepEqual(await page.evaluate(()=>LGUI.G.st.sea),saved);
      await page.unroute('**/games/season.js'); await page.reload(); await openRun(); await waitLabel(winterEn);

      // Unknown / absent historical IDs are not inferred from the key or today.
      // A changed numeric modifier is rendered from the saved value, not calendar copy.
      const cases = [
        [{id:'mystery',key:'winter-2026',stat:'gold',mult:1.34},'Saved season effect: Combat gold +34%'],
        [{key:'winter-2026',stat:'xp',mult:1.11},'Saved season effect: Adventure light shards +11%'],
        [{id:'winter',key:'winter-2026',stat:'hp',mult:1.3},'Winter: Starting heart lights +30%'],
        [{id:'newyear',stat:'luck',mult:1.2},'New Year Festival: Luck +2 levels'],
        [{id:'summer',stat:'speed',mult:1.1},'Summer: Attack rate +10%'],
        [{id:'spooky',stat:'drops',mult:1.2},'Spooky Week: Adventure light shards +20%'],
        [{id:'winter',stat:'hp',mult:1},''],
        [{id:'winter',stat:'unknown',mult:1.2},''],
        [null,'']
      ];
      for (const [season, expected] of cases) {
        await page.evaluate(season=>{
          const st=LG.createGame(0,{seed:23,rules:11,season}); st.adv=1; LGUI.startGame(st);
        },season);
        if (expected) await waitLabel(expected);
        else { assert(await rail.isHidden()); assert.equal(await rail.textContent(),''); }
      }

      // Starting a new regular run during the festival uses the actual current modifier; both show correctly.
      await page.evaluate(()=>LGUI.startStage(0,null,11));
      await waitLabel('Winter Lights: Combat gold +20%');
      assert.deepEqual(await page.evaluate(()=>LGUI.G.st.sea),{id:'lights',key:'winter-2026',stat:'gold',mult:1.2});
      await stopTutorial();
      await page.locator('#bSummon').click(); await page.locator('#bSummon').click();
      await page.locator('#callBtn').click();
      await page.waitForFunction(()=>LGUI.G.st.wave===1 && document.querySelector('#seasonResource').hidden);
      await page.evaluate(()=>LGUI.startDaily()); assert(await rail.isHidden());
      assert.deepEqual(errors,[]);
      results.push({name, saved, winterEn, winterKo, fallback, cases:cases.length, waveOneHidden:true, dailyHidden:true});
      await ctx.close();
    } finally { await browser.close(); }
  }
  fs.writeFileSync(path.join(out,'season-restore-results.json'),JSON.stringify(results,null,2));
  console.log('PASS saved season rail',results.length,'Chromium/WebKit, cross-date reload, bilingual, optional calendar, historic modifiers, no-effect and wave hide');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>srv.close());
