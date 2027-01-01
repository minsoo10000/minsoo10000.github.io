'use strict';
// Temporary screenshot lab: serves both repos, plays scenarios in .lab/s, saves pictures + layout notes.
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium, webkit, devices } = require('playwright');
const SITE = process.cwd(), DICE = path.join(SITE, '.dice'), OUT = path.join(SITE, 'lab-out');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]), root = SITE;
  if (u.startsWith('/dice-dungeon/')) { root = DICE; u = u.slice(13); }
  if (u.endsWith('/')) u += 'index.html';
  fs.readFile(path.join(root, u), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(u)] || 'application/octet-stream' }); r.end(b); });
});
const VIEWS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true },
  small: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true },
  small2: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  small3: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  land: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true },
  pc: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  wide: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
};
const URLS = { td: '/games/tower-defense/', idle: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/', dd: '/dice-dungeon/', hub: '/games/' };

function audit() {
  const out = [], W = innerWidth, H = innerHeight;
  const vis = el => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null; if (r.bottom <= 0 || r.right <= 0 || r.top >= H || r.left >= W) return null;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.1) return null; } return r; };
  const name = el => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : ''));
  const txt = el => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50);
  const modal = [...document.querySelectorAll('dialog[open],[aria-modal="true"],.modal,.overlay,.sheet')].filter(vis);
  for (const el of document.querySelectorAll('body *')) {
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    const isBtn = el.matches('button,a[href],[role="button"],input,select,summary');
    if (!own && !isBtn) continue;
    const r = vis(el); if (!r) continue;
    const s = getComputedStyle(el);
    const covered = () => { const x = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(H - 1, Math.max(0, r.top + r.height / 2)); const t = document.elementFromPoint(x, y); return t && t !== el && !el.contains(t) && !t.contains(el) ? t : null; };
    const c = covered();
    if (modal.length && !modal.some(m => m.contains(el))) continue;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && s.overflowX !== 'visible' && s.overflowX !== 'auto' && s.overflowX !== 'scroll') out.push(`CUT-X ${name(el)} "${txt(el)}" ${el.scrollWidth}>${el.clientWidth}`);
    if (own && el.scrollHeight > el.clientHeight + 3 && el.clientHeight > 0 && (s.overflowY === 'hidden' || s.overflowY === 'clip')) out.push(`CUT-Y ${name(el)} "${txt(el)}" ${el.scrollHeight}>${el.clientHeight}`);
    if (own && (r.left < -1 || r.right > W + 1)) out.push(`OFF-X ${name(el)} "${txt(el)}" ${Math.round(r.left)}..${Math.round(r.right)}/${W}`);
    if (own && parseFloat(s.fontSize) < 11) out.push(`TINY ${name(el)} "${txt(el)}" ${s.fontSize}`);
    if (isBtn && !el.disabled) {
      if (matchMedia('(pointer: coarse)').matches && (r.height < 36 || r.width < 36)) out.push(`SMALL-TAP ${name(el)} "${txt(el)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (c && r.top >= 0 && r.bottom <= H) out.push(`COVERED ${name(el)} "${txt(el)}" by ${name(c)} "${txt(c)}"`);
    }
    if (own && document.documentElement.lang.startsWith('en') && /[가-힣]/.test(txt(el)) && txt(el) !== '한국어') out.push(`KO-IN-EN ${name(el)} "${txt(el)}"`);
  }
  if (document.documentElement.scrollWidth > W + 1) out.push(`PAGE-SCROLL-X ${document.documentElement.scrollWidth}>${W}`);
  return [...new Set(out)].slice(0, 40);
}
function buttons() {
  const W = innerWidth, H = innerHeight, res = []; let i = 0;
  for (const el of document.querySelectorAll('button,a[href],[role="button"],summary,[data-act],[data-a]')) {
    el.removeAttribute('data-lab');
    const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8 || el.disabled) continue;
    const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > W || y > H) continue;
    const t = document.elementFromPoint(x, y); if (!t || !(t === el || el.contains(t))) continue;
    el.setAttribute('data-lab', i);
    const s = getComputedStyle(el), bg = s.backgroundColor + ' ' + s.backgroundImage;
    res.push({ i: i++, id: el.id, cls: String(el.className).slice(0, 40), t: (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), primary: /primary|main|start|big|cta|go\b/i.test(el.className + ' ' + el.id), href: el.getAttribute('href'), bg: bg.slice(0, 60) });
  }
  return res;
}
(async () => {
  await new Promise(r => server.listen(4173, r));
  const only = process.env.ONLY;
  const files = fs.readdirSync(path.join(SITE, '.lab/s')).filter(f => f.endsWith('.js') && (!process.env.PART || f.startsWith(process.env.PART))).sort();
  const browsers = {};
  const notes = [];
  for (const f of files) {
    const sc = require(path.join(SITE, '.lab/s', f));
    for (const run of sc.runs) {
      const [game, view, lang, engine = 'chromium'] = run.split(':');
      const tag = `${path.basename(f, '.js')}-${game}-${view}-${lang}${engine === 'webkit' ? '-wk' : ''}`;
      if (only && !tag.includes(only)) continue;
      browsers[engine] = browsers[engine] || await (engine === 'webkit' ? webkit.launch() : chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }));
      const opts = Object.assign({ locale: lang === 'en' ? 'en-US' : 'ko-KR', serviceWorkers: 'block' }, VIEWS[view]);
      if (engine === 'webkit') delete opts.isMobile, opts.isMobile = !!VIEWS[view].isMobile;
      const ctx = await browsers[engine].newContext(opts), page = await ctx.newPage();
      const log = m => notes.push(`[${tag}] ${m}`);
      page.on('pageerror', e => log('PAGEERROR ' + e.message));
      page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log('CONSOLE ' + m.text().slice(0, 200)); });
      page.on('response', r => { if (r.status() >= 400) log('HTTP ' + r.status() + ' ' + r.url()); });
      let n = 0, seen = new Set();
      const api = {
        page, game, view, lang, log,
        touch: !!VIEWS[view].hasTouch,
        wait: ms => page.waitForTimeout(ms),
        async open(hash = '') { await page.goto('http://localhost:4173' + URLS[game] + hash, { waitUntil: 'load' }); await page.waitForTimeout(1200); },
        async shot(label) {
          const num = String(++n).padStart(2, '0');
          await page.screenshot({ path: `${OUT}/${tag}-${num}-${label}.jpg`, type: 'jpeg', quality: 70 });
          const a = await page.evaluate(audit);
          for (const line of a) { const k = line.replace(/\d+/g, '#'); if (!seen.has(k)) { seen.add(k); log(`${num}-${label}: ${line}`); } }
        },
        buttons: () => page.evaluate(buttons),
        async press(b) { const el = page.locator(`[data-lab="${b.i}"]`).first(); try { if (VIEWS[view].hasTouch) await el.tap({ timeout: 2000 }); else await el.click({ timeout: 2000 }); return true; } catch (e) { return false; } },
        async tap(sel) { const el = typeof sel === 'string' ? page.locator(sel).first() : sel; try { if (VIEWS[view].hasTouch) await el.tap({ timeout: 2500 }); else await el.click({ timeout: 2500 }); return true; } catch (e) { log('no-tap ' + sel + ' ' + e.message.split('\n')[0]); return false; } },
        async text(re) { const bs = await this.buttons(); const b = bs.find(b => re.test(b.t) || re.test(b.id)); if (!b) return false; return this.press(b); },
        async list(label) { const bs = await this.buttons(); log(`BUTTONS ${label}: ` + bs.map(b => `${b.id ? '#' + b.id : b.cls.split(' ')[0]}:"${b.t}"`).join(' | ')); return bs; },
      };
      const t0 = Date.now();
      try { await Promise.race([sc.play(api), new Promise((_, j) => setTimeout(() => j(new Error('scenario timeout')), sc.limit || 240000))]); }
      catch (e) { log('SCENARIO ' + e.message.split('\n')[0]); try { await api.shot('fail'); } catch {} }
      log(`done in ${Math.round((Date.now() - t0) / 1000)}s`);
      await ctx.close();
    }
  }
  fs.writeFileSync(`${OUT}/notes.txt`, notes.join('\n') + '\n');
  for (const b of Object.values(browsers)) await b.close();
  server.close(); process.exit(0);
})();
