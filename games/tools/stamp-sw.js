// Keeps the offline caches' names in step with the files they hold.
//   node tools/stamp-sw.js          rewrite the cache names in sw.js and skiffstamp/sw.js if any cached file changed
//   node tools/stamp-sw.js --check  fail (exit 1) if a cached file changed but its cache name did not (npm test in hub/ runs this)
// A cache name ends with a short fingerprint of every file in that worker's list (and of the worker itself), so a
// release that changes a cached file always gets a new cache: the old one is deleted and offline players get the new files.
// Each game's tools/build.js runs this after writing index.html. Line endings are ignored, so a Windows checkout agrees.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const GAMES = path.resolve(__dirname, '..');
const TEXT = /\.(html|js|mjs|cjs|css|json|webmanifest|svg|txt)$/i;

const WORKERS = [
  { // the Game Box worker: const VERSION = '<date>.<fingerprint>'
    file: 'sw.js', list: /const CORE = \[([\s\S]*?)\];/, line: /const VERSION = '([^']*)';/,
    make: (date, fp) => "const VERSION = '" + date + '.' + fp + "';"
  },
  { // Moonlight Airmail's own worker: const CACHE='skiffstamp-courier-v1.<fingerprint>'
    file: 'skiffstamp/sw.js', list: /const ASSETS=\[([\s\S]*?)\]/, line: /const CACHE='([^']*)';/,
    make: (date, fp) => "const CACHE='skiffstamp-courier-v1." + fp + "';"
  }
];

function read(file) {
  const buf = fs.readFileSync(file);
  return TEXT.test(file) ? Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n')) : buf;
}

// The files a worker caches, as paths inside games/ ('./x/' means './x/index.html').
function cached(w, source) {
  const m = w.list.exec(source);
  if (!m) throw new Error(w.file + ': cached file list not found');
  const dir = path.dirname(path.join(GAMES, w.file));
  return Array.from(m[1].matchAll(/'([^']+)'/g), q => {
    const rel = q[1].endsWith('/') ? q[1] + 'index.html' : q[1];
    const abs = path.resolve(dir, rel);
    if (!abs.startsWith(GAMES + path.sep)) throw new Error(w.file + ': ' + q[1] + ' is outside games/');
    return abs;
  });
}

function fingerprint(w, source) {
  const h = crypto.createHash('sha256');
  // the worker itself counts too, without its own cache-name line
  h.update(source.replace(/\r\n/g, '\n').replace(w.line, ''));
  for (const abs of cached(w, source)) {
    h.update('\0' + path.relative(GAMES, abs).split(path.sep).join('/') + '\0');
    h.update(read(abs));
  }
  return h.digest('hex').slice(0, 8);
}

function today() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

// Returns [{ file, ok, was, now }]; writes the files unless check is true.
function stamp(opts) {
  const check = !!(opts && opts.check), date = (opts && opts.date) || today();
  return WORKERS.map(w => {
    const file = path.join(GAMES, w.file), source = fs.readFileSync(file, 'utf8');
    const m = w.line.exec(source);
    if (!m) throw new Error(w.file + ': cache name line not found');
    const fp = fingerprint(w, source), ok = m[1].endsWith('.' + fp);
    const now = ok ? m[0] : w.make(date, fp);
    if (!ok && !check) fs.writeFileSync(file, source.replace(w.line, () => now));
    return { file: w.file, ok, was: m[0], now };
  });
}

module.exports = { stamp, fingerprint, cached, WORKERS };

if (require.main === module) {
  const check = process.argv.includes('--check'), res = stamp({ check });
  for (const r of res) console.log((r.ok ? 'ok      ' : check ? 'STALE   ' : 'stamped ') + r.file + (r.ok ? '' : ': ' + r.now));
  if (check && res.some(r => !r.ok)) {
    console.error('A cached file changed but its offline cache name did not: run node games/tools/stamp-sw.js and commit sw.js');
    process.exit(1);
  }
}
