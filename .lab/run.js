'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.resolve(__dirname, '..'), dice = path.join(root, 'dice'), host = 'https://minsoo10000.github.io';
const audit = require(path.join(root, 'games/tests/screen-audit.js'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const P = {
  land: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' },
  tab: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'en-US' },
  ko: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' },
  en: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US' },
  sko: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' },
  sen: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US' },
  pko: { viewport: { width: 1440, height: 900 }, locale: 'ko-KR' },
  pen: { viewport: { width: 1440, height: 900 }, locale: 'en-US' },
};
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'run.json'), 'utf8'));
const OUT = path.join(root, 'lab-out'); fs.mkdirSync(OUT, { recursive: true });
async function one(browser, name, prof) {
  const tag = name + '-' + prof, log = [], say = s => log.push(s);
  const c = await browser.newContext(Object.assign({ serviceWorkers: 'block' }, P[prof]));
  await c.route('**/*', async r => {
    const u = new URL(r.request().url()); if (u.origin !== host) return r.abort();
    const isDice = u.pathname.startsWith('/dice-dungeon/'), base = isDice ? dice : root;
    let f = path.resolve(base, '.' + (isDice ? u.pathname.slice('/dice-dungeon'.length) : u.pathname));
    if (f.startsWith(base) && fs.existsSync(f)) { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (fs.existsSync(f)) return r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); }
    return r.fulfill({ status: 404, body: '' });
  });
  const page = await c.newPage();
  if (/3d/.test(name)) await page.addInitScript(() => { window.G3D_FORCE = true; });
  if (/flat/.test(name)) await page.addInitScript(() => { localStorage.setItem('gamebox:flat', '1'); });
  const until = Date.now() + (cfg.budget || 480) * 1000;
  page.on('pageerror', e => say('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') say('CONSOLE ' + m.text().slice(0, 300)); });
  let n = 0;
  const h = {
    prof, page, say, phone: P[prof].viewport.width < 600, w: P[prof].viewport.width, h: P[prof].viewport.height,
    go: p => page.goto(host + p),
    wait: ms => { if (Date.now() > until) throw new Error('time budget used up'); return page.waitForTimeout(ms); },
    async shot(label) { const f = tag + '-' + String(++n).padStart(2, '0') + '-' + label + '.jpg'; await page.screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 78 }); say('SHOT ' + f); try { const a = await page.evaluate(audit); if (a.length) say('AUDIT ' + label + '\n   ' + a.slice(0, 12).join('\n   ')); } catch (e) { say('audit failed ' + e.message); } },
    async dump(label) { const d = await page.evaluate(() => [...document.querySelectorAll('button,a[href],input,select,summary,[role=button],[role=tab]')].filter(e => { const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3 || r.bottom < 0 || r.top > innerHeight) return false; const t = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))); return t && (t === e || e.contains(t)); }).map(e => { const r = e.getBoundingClientRect(); return (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0]) + ' "' + (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 60) + '" ' + [r.left, r.top, r.width, r.height].map(Math.round).join(',') + (e.disabled ? ' off' : '') + [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => ' ' + a.name + '=' + a.value).join(''); })); say('DUMP ' + label + '\n   ' + d.slice(0, 60).join('\n   ')); },
    async tap(sel, opt) { try { const l = page.locator(sel).first(); if (h.phone) await l.tap(Object.assign({ timeout: 4000 }, opt)); else await l.click(Object.assign({ timeout: 4000 }, opt)); return true; } catch (e) { say('TAPFAIL ' + sel + ' ' + e.message.split('\n')[0] + ' | ' + (e.message.match(/<[^>]+>[^\n]*intercepts[^\n]*/) || [''])[0]); return false; } },
    async at(x, y) { if (h.phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); },
    async drag(x1, y1, x2, y2, hold) { if (h.phone) { const s = await c.newCDPSession(page); await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] }); for (let i = 1; i <= 8; i++) { await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 8, y: y1 + (y2 - y1) * i / 8 }] }); await page.waitForTimeout(25); } if (hold) await hold(); await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await s.detach(); } else { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 10 }); if (hold) await hold(); await page.mouse.up(); } },
    box: async sel => page.locator(sel).first().boundingBox(),
    vis: async sel => page.evaluate(sel => { for (const e of document.querySelectorAll(sel)) { const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3 || e.disabled) continue; if (r.bottom < 0 || r.top > innerHeight) e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(), t = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, q.left + q.width / 2)), Math.min(innerHeight - 1, Math.max(0, q.top + q.height / 2))); if (t && (t === e || e.contains(t))) { e.setAttribute('data-lab', ''); return true; } } return false; }, sel),
    async press(sel) { if (!(await h.vis(sel))) return false; try { await page.evaluate(() => { const e = document.querySelector('[data-lab]'); e.removeAttribute('data-lab'); window.__labEl = e; }); const b = await page.evaluate(() => { const r = window.__labEl.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await h.at(b[0], b[1]); return true; } catch (e) { say('PRESSFAIL ' + sel + ' ' + e.message.split('\n')[0]); return false; } },
    ev: (f, a) => page.evaluate(f, a),
  };
  try { await require(path.join(__dirname, 's', name + '.js'))(h); }
  catch (e) { say('SCENARIO ERROR ' + e.stack.slice(0, 600)); try { await h.shot('error'); } catch (_) {} }
  fs.writeFileSync(path.join(OUT, tag + '.log'), log.join('\n') + '\n');
  await c.close();
  console.log('done', tag);
}
(async () => {
  const jobs = []; for (const [name, profs] of cfg.jobs) for (const p of profs.split(' ')) jobs.push([name, p]);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let i = 0; await Promise.all(Array.from({ length: cfg.par || 3 }, async () => { while (i < jobs.length) { const j = jobs[i++]; await one(browser, ...j); } }));
  await browser.close();
})();
