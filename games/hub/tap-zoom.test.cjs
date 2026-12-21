const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const games = ['tower-defense', 'idle-adventure', 'auto-battle', 'bounce-brigade', 'skiffstamp'];
for (const game of games) {
  const dir = path.join(root, game);
  const css = fs.readFileSync(path.join(dir, game === 'skiffstamp' ? 'style.css' : 'src/style.css'), 'utf8');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.match(css, /html\s*\{\s*touch-action:\s*manipulation\s*;/, game + ': document policy');
  assert.match(css, /:where\(body, body \*\)\s*\{\s*touch-action:\s*manipulation/, 'nested scroll ports inherit the low-specificity tap policy');
const viewport = html.match(/<meta\s+name="viewport"[^>]*>/i)?.[0] || '';
  assert.doesNotMatch(viewport, /user-scalable\s*=\s*(?:no|0)|maximum-scale/i, game + ': deliberate zoom remains available');
  if (game !== 'skiffstamp') assert.ok(html.includes(css), game + ': generated page contains current source');
}
console.log('PASS touch policy: five game roots, accessible viewport and source/build parity');
