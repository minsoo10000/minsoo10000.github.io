// 글자 단축키는 한글 입력 상태·Caps Lock에서도 먹고, 마우스로 이어 하면 Space가 다시 멈춤을 누르지 않는다.
// 옛 규칙으로 저장된 오늘의 판도 두 번 누르면 새로 시작할 수 있다.
'use strict';
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  let file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (file.endsWith(path.sep)) file += 'index.html';
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  res.end(fs.readFileSync(file));
});
const press = (p, key, code) => p.evaluate(([key, code]) => {
  const at = document.activeElement || document.body;
  at.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }));
}, [key, code]);
const isOn = (p, id) => p.evaluate(id => document.getElementById(id).classList.contains('on'), id);

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    for (const kind of ['chromium', 'webkit']) {
      const browser = await pw[kind].launch({ headless: true });
      const open = async (game, seed) => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'ko-KR', serviceWorkers: 'block', reducedMotion: 'reduce' });
        const p = await context.newPage(), errors = [];
        p.on('pageerror', e => errors.push(e.message));
        if (seed) await p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, seed);
        await p.goto(base + '/' + game + '/');
        return { p, done: async () => { assert.deepEqual(errors, [], game + ' ' + kind); await context.close(); } };
      };
      try {
        for (const game of ['auto-battle', 'bounce-brigade']) {
          const { p, done } = await open(game);
          await p.locator('#btnPlay').click();
          await p.locator('#btnPause').click();
          assert.ok(await isOn(p, 'pause'), game + ': 멈춤');
          await p.locator('#btnResume').click();
          assert.ok(!await isOn(p, 'pause'), game + ': 이어 하기');
          await p.keyboard.press('Space');
          assert.ok(!await isOn(p, 'pause'), game + ': 마우스로 이어 한 뒤 Space는 멈춤이 아니다');
          // 두벌식 ㅔ 자리가 P다. 단추에 초점이 있어도 먹는다.
          await p.locator('#btnSpeed').focus();
          await press(p, 'ㅔ', 'KeyP');
          assert.ok(await isOn(p, 'pause'), game + ': 한글 입력 상태의 P');
          await p.keyboard.press('Escape');
          assert.ok(!await isOn(p, 'pause'));
          assert.equal(await p.evaluate(() => document.activeElement.id), 'btnPause', game + ': 키보드로 이어 하면 초점은 멈춤 단추');
          await press(p, 'P', 'KeyP');
          assert.ok(await isOn(p, 'pause'), game + ': Caps Lock의 P');
          await done();
          console.log('PASS', kind, game);
        }
        {
          const { p, done } = await open('tower-defense');
          await p.locator('#btnPlay').click();
          await p.waitForFunction(() => LGUI.G.st);
          // 놓지 않은 등불이 있으면 새로 뽑지 않으므로, 멈춤으로 확인한다.
          for (const [key, code] of [['P', 'KeyP'], ['ㅔ', 'KeyP']]) {
            await press(p, key, code);
            assert.ok(await isOn(p, 'pauseOv'), '등불 정원 ' + key + ' 멈춤');
            await press(p, key, code);
            assert.ok(!await isOn(p, 'pauseOv'), '등불 정원 ' + key + ' 이어 하기');
          }
          // 가로 화면의 소환 단추는 세 줄이 모두 단추 안에 들어온다.
          const over = await p.locator('#bSummon').evaluate(b => {
            const box = b.getBoundingClientRect();
            return [...b.querySelectorAll('b, span, i')].filter(e => e.getClientRects().length && e.textContent).map(e => e.getBoundingClientRect())
              .filter(r => r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5).length;
          });
          assert.equal(over, 0, '소환 단추 글자가 잘리지 않는다');
          // 마우스로 소환이나 배속을 누른 뒤의 Space는 그 단추를 다시 누르지 않고, 안내대로 웨이브를 시작한다.
          await p.evaluate(() => { LGUI.G.tut = -1; LGUI.prog().autoWave = false; LGUI.G.st.gold = 500; document.querySelector('#tip').classList.remove('on'); });
          await p.locator('#bSummon').click();
          const lamps = () => p.evaluate(() => LGUI.G.st.towers.length + LGUI.G.st.hand.length), had = await lamps();
          await p.keyboard.press('Space');
          assert.equal(await lamps(), had, '등불 정원: Space가 소환을 다시 누르지 않는다');
          assert.equal(await p.evaluate(() => LGUI.G.st.wave), 1, '등불 정원: Space는 다음 웨이브');
          await done();
          console.log('PASS', kind, 'tower-defense');
        }
        {
          const old = { key: 'D20261219', log: '', t: 0, ch: null, rs: 1, carry: null };
          const { p, done } = await open('auto-battle', ['ember-keeper:v1', JSON.stringify({ schema: 6, tut: true, runs: 3, dailyRun: old })]);
          await p.locator('#btnDaily').click();
          await p.locator('#btnDailyPreview').click();
          assert.equal(await p.evaluate(() => EKUI.data().dailyRun.key), old.key, '첫 번째는 그대로 두고 알린다');
          assert.match(await p.locator('#toast').innerText(), /한 번 더/);
          await p.locator('#btnDailyPreview').click();
          assert.ok(await isOn(p, 'play'), '두 번째에 오늘의 판이 시작된다');
          assert.equal(await p.evaluate(() => EKUI.data().staleRuns[0].run.key), old.key, '옛 판은 저장에 따로 남는다');
          await done();
          console.log('PASS', kind, 'stale daily');
        }
      } finally { await browser.close(); }
    }
    console.log('PASS shortcuts');
  } finally { server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
