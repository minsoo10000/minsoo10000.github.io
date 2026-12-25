/* Runs the real-browser tests of every game and of the hub (Chromium and WebKit through Playwright) and prints a summary.
 * No packages live in this repository, so install Playwright anywhere and point NODE_PATH at it:
 *   npm install --prefix /tmp/pw --no-save playwright@1.66.1 && npx --prefix /tmp/pw playwright install chromium webkit   (once)
 *   NODE_PATH=/tmp/pw/node_modules node games/tools/run-browser-tests.js             every browser test
 *   ... run-browser-tests.js --shard 2/8         one of eight parts of about equal length (CI runs them in parallel)
 *   ... run-browser-tests.js skiffstamp tap-zoom only files whose path contains one of these words
 *   ... run-browser-tests.js --quarantined       also the files listed in tests/browser-tests.json as known to fail
 *   ... run-browser-tests.js --retries 1         run a failing file once more; a pass on the retry is reported as FLAKY
 *   ... run-browser-tests.js --list              only print which files would run
 * Each file gets its own Node process and up to 8 minutes. The exit code is 1 if any file that is not quarantined fails. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const GAMES = path.join(__dirname, '..'), SITE = path.join(GAMES, '..'), LIMIT = 12 * 60 * 1000;
const CONFIG = path.join(GAMES, 'tests', 'browser-tests.json');

// every *.browser.cjs and *-browser.cjs under games/, as paths like "skiffstamp/tests/sky.browser.cjs"
function find(dir = GAMES, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'dist' || e.name[0] === '.') continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) find(f, out); else if (/[.-]browser\.cjs$/.test(e.name)) out.push(path.relative(GAMES, f).split(path.sep).join('/'));
  }
  return out.sort();
}
// Longest first, each to the part with the least work so far. A file without a recorded time counts as a minute.
function split(files, n, seconds) {
  const parts = Array.from({ length: n }, () => ({ s: 0, files: [] })), cost = f => seconds[f] || 60;
  for (const f of files.slice().sort((a, b) => cost(b) - cost(a) || (a < b ? -1 : 1))) {
    const p = parts.reduce((a, b) => b.s < a.s ? b : a);
    p.s += cost(f); p.files.push(f);
  }
  return parts.map(p => p.files.sort());
}
module.exports = { find, split, CONFIG, GAMES };
if (require.main === module) main();

async function main() {
  const args = process.argv.slice(2), words = [];
  let shard = null, withQuarantined = false, retries = 0, list = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--shard') { const m = /^(\d+)\/(\d+)$/.exec(args[++i] || ''); if (!m || +m[1] < 1 || +m[1] > +m[2]) throw new Error('--shard needs i/n, like 2/8'); shard = [+m[1], +m[2]]; }
    else if (args[i] === '--quarantined') withQuarantined = true;
    else if (args[i] === '--list') list = true;
    else if (args[i] === '--retries') { retries = Number(args[++i]); if (!(retries >= 0 && retries <= 3)) throw new Error('--retries needs 0 to 3'); }
    else words.push(args[i]);
  }
  const { quarantine, seconds, webkit3d, chromiumOnly } = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  for (const f of Object.keys(quarantine).concat(webkit3d, chromiumOnly)) if (!find().includes(f)) throw new Error('tests/browser-tests.json names a missing file: ' + f);
  let files = find().filter(f => !words.length || words.some(w => f.includes(w)));
  const skipped = withQuarantined ? [] : files.filter(f => quarantine[f]);
  files = files.filter(f => !skipped.includes(f));
  if (shard) files = split(files, shard[1], seconds)[shard[0] - 1];
  if (!files.length && !skipped.length) { console.error('no browser tests matched'); process.exit(1); }
  if (list) { console.log(files.join('\n')); return; }

  // The tests take the Playwright package name from any of these; point them all at the same one unless set.
  const env = Object.assign({}, process.env);
  for (const k of ['PLAYWRIGHT_MODULE', 'PLAYWRIGHT_PATH', 'PLAYWRIGHT_ROOT', 'NIGHT_PW']) if (!env[k]) env[k] = 'playwright-core';
  // A few skiffstamp tests expect a running web server and take its address as their argument.
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const server = http.createServer((q, r) => {
    let f = path.join(SITE, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); }
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b || ''); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const once = f => new Promise(done => {
    const file = path.join(GAMES, f), t0 = Date.now(), wantsServer = /process\.argv\[2\]\s*\|\|\s*'http/.test(fs.readFileSync(file, 'utf8'));
    const p = spawn(process.execPath, ['--require', path.join(__dirname, 'webkit-picture.js'), file].concat(wantsServer ? [base] : []), { cwd: SITE, env: Object.assign({}, env, { WEBKIT_3D: webkit3d.includes(f) ? '1' : '' }, chromiumOnly.includes(f) && !env.BROWSERS ? { BROWSERS: 'chromium' } : {}), stdio: 'inherit' });
    let late = false; const timer = setTimeout(() => { late = true; p.kill('SIGKILL'); }, LIMIT);
    p.on('error', e => { clearTimeout(timer); done({ ok: false, s: 0, why: String(e) }); });
    p.on('exit', (code, sig) => { clearTimeout(timer); done({ ok: code === 0, s: Math.round((Date.now() - t0) / 1000), why: late ? 'over 12 minutes' : sig ? 'signal ' + sig : code ? 'exit ' + code : '' }); });
  });
  const results = [];
  for (const f of files) {
    console.log(`\n===== ${f}`);
    let r = await once(f), tries = 1;
    while (!r.ok && tries <= retries) { console.log(`\n===== ${f} (retry ${tries}, after ${r.why})`); r = await once(f); tries++; }
    results.push(Object.assign(r, { f, known: !!quarantine[f], flaky: r.ok && tries > 1 }));
  }
  server.close();
  console.log('\n===== browser tests' + (shard ? ` (part ${shard[0]} of ${shard[1]})` : ''));
  for (const r of results) console.log(`${r.ok ? (r.known ? 'PASS (quarantined: take it out of tests/browser-tests.json)' : r.flaky ? 'FLAKY (passed on a retry)' : 'PASS') : r.known ? 'KNOWN FAIL' : 'FAIL'} ${r.f} ${r.s}s${r.ok ? '' : ' (' + r.why + ')'}`);
  if (!shard || shard[0] === 1) for (const f of skipped) console.log(`SKIP ${f} (quarantined: ${quarantine[f]})`);
  const bad = results.filter(r => !r.ok && !r.known).length;
  console.log(bad ? `${bad} of ${results.length} failed` : `all ${results.filter(r => r.ok || !r.known).length} required passed`);
  process.exitCode = bad ? 1 : 0;
}
