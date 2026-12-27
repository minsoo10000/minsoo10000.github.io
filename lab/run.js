// screenshots of a play-through, printed into the log as base64 (removed before the pull request)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright-core');
const root = path.resolve(__dirname, '..'), dd = path.join(root, 'dice-dungeon');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
console.log('##LAB');
// several plays in one machine: 'a;b;c'
if (process.argv[2].includes(';')) { for (const one of process.argv[2].split(';')) { console.log('## ' + one); require('child_process').spawnSync(process.execPath, [__filename, one], { stdio: 'inherit', env: { ...process.env, LAB_S: process.env.LAB_S || '150' }, timeout: 200000 }); } console.log('##FIN'); process.exit(0); }
const srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); let f = path.join(root, u); if (f.endsWith('/')) f += 'index.html'; else if (!path.extname(f)) f += '/index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b || ''); }); });
const V = { p: { width: 390, height: 664 }, P: { width: 390, height: 844 }, l: { width: 844, height: 340 }, d: { width: 1440, height: 800 }, dc: { width: 907, height: 510 }, s: { width: 375, height: 553 }, h: { width: 1920, height: 1080 }, t: { width: 768, height: 954 }, tl: { width: 1024, height: 698 }, a: { width: 360, height: 560 }, dn: { width: 1366, height: 650 }, m: { width: 430, height: 932 }, q: { width: 412, height: 800 }, z: { width: 360, height: 760 } };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port, RAW = process.argv[2], [name, OV, OL0] = RAW.split('~'), FL = /F$/.test(OL0 || ''), OL = (OL0 || '').replace(/F$/, ''), screenAudit = require('../games/tests/screen-audit.js');
  const browser = await pw.chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const sleep = ms => new Promise(r => setTimeout(r, ms)); let n = 0; const t0 = Date.now();
  async function open(url, o = {}) { o = { ...o }; if (OV) o.v = OV; if (OL) o.lang = OL === 'en' ? 'en-US' : 'ko-KR'; if (OV) o.dpr = /d|h/.test(OV) ? 1 : 2;
    const c = await browser.newContext({ viewport: V[o.v || 'p'], deviceScaleFactor: o.dpr || 2, isMobile: !/d|h|x/.test(o.v || 'p'), hasTouch: !/d|h|x/.test(o.v || 'p'), locale: o.lang || 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block', storageState: o.state });
    c.setDefaultTimeout(15000); await c.addInitScript(`window.__T0=${+new Date(o.time || '2026-12-28T20:00:00+09:00')};` + fs.readFileSync(path.join(__dirname, 'clock.js'), 'utf8')); if (o.init) await c.addInitScript(o.init);
    const p = await c.newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
    await p.goto(base + url + (o.flat || FL ? '?flat' : '?3d=1'), { timeout: 70000, waitUntil: 'domcontentloaded' }); await sleep(o.wait || 2500);
    p.shot = async (label, q = 72) => { if (!p.held) for (const x of await p.evaluate(screenAudit).catch(() => [])) console.log('AUDIT ' + RAW + ' ' + label + ' | ' + x); if (FL && !p.pics) return; const b = await p.screenshot({ type: 'jpeg', quality: q, timeout: 60000, caret: 'hide' }).catch(e => { console.log('SHOTFAIL', label, e.message.slice(0, 100)); return null; }); if (!b) return; const id = RAW.replace(/[^\w~]/g, '_') + '-' + String(++n).padStart(2, '0') + '-' + label; console.log('@@IMG ' + id + ' ' + ((Date.now() - t0) / 1000 | 0) + 's'); const s = b.toString('base64'); for (let i = 0; i < s.length; i += 6000) console.log('@@' + s.slice(i, i + 6000)); console.log('@@END'); };
    p.tap = async (sel, o2 = {}) => { const t1 = Date.now(); for (;;) { const b = await p.evaluate(([s]) => { const m = /^(.*?) >> nth=(\d+)$/.exec(s), l = [...document.querySelectorAll(m ? m[1] : s)].filter(e => e.getClientRects().length); const e = l[m ? +m[2] : 0]; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); return { x, y, ok: !!t && (e.contains(t) || t.contains(e)), off: !!e.disabled }; }, [sel]); if (b && b.ok && !b.off) { await p.mouse.click(b.x, b.y); await sleep(o2.wait == null ? 600 : o2.wait); return true; } if (Date.now() - t1 > (o2.t || 5000)) { console.log('TAPFAIL', sel, JSON.stringify(b)); return false; } await sleep(150); } };
    // the game goes on for ms without drawing 3D, then draws a few frames
    p.ff = async (ms, until) => { const c = await p.evaluate(([m, u]) => window.__ff(m, u ? new Function('return ' + u) : null), [ms, until || '']); await sleep(80); return c; };
    p.hold = v => (p.held = v, p.evaluate(v => { window.__hold = v; }, v));
    // n pictures, ms apart in the game's own time
    p.seq = async (label, n, ms, clip) => { await p.hold(1); for (let i = 0; i < n; i++) { await p.evaluate(m => window.__step(m), ms); await p.shot(label + '-' + (i + 1) * ms, 66); } await p.hold(0); };
    p.vis = sel => p.locator(sel).first().isVisible().catch(() => false);
    // what can be pressed and read right now
    p.ui = async label => { const r = await p.evaluate(() => {
      const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.opacity < .05) return null; const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)), t = document.elementFromPoint(x, y); return { r, top: t && (e === t || e.contains(t) || t.contains(e)) }; };
      const b = [...document.querySelectorAll('button,a[href],[role=button],input,select')].map(e => { const v = vis(e); return v && v.top ? (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().split(/\s+/).join('.') : '')) + (e.disabled ? '(off)' : '') + ' [' + [v.r.left, v.r.top, v.r.width, v.r.height].map(Math.round) + '] ' + (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 70) : null; }).filter(Boolean);
      const small = {}; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = w.currentNode, s = t.nodeValue.trim(); if (!s || !t.parentElement) continue; const v = vis(t.parentElement); if (!v || !v.top) continue; const f = parseFloat(getComputedStyle(t.parentElement).fontSize); if (f < 12) (small[f.toFixed(1)] = small[f.toFixed(1)] || []).push(s.slice(0, 24)); }
      return { b, small, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }; }); console.log('UI ' + label + ' sw' + r.sw + ' sh' + r.sh + '\n  ' + r.b.join('\n  ') + '\n  small: ' + JSON.stringify(r.small)); };
    return p;
  }
  setTimeout(() => { console.log('DEADLINE'); console.log('##FIN'); process.exit(0); }, 1000 * (+process.env.LAB_S || 280)).unref();
  try { await require('./s/' + name.split(':')[0] + '.js')({ open, sleep, browser, arg: name.split(':')[1], V, base, ov: OV }); } catch (e) { console.log('SCRIPTFAIL', e.stack); process.exitCode = 1; }
  await browser.close(); srv.close(); console.log('##FIN'); process.exit();
})();
