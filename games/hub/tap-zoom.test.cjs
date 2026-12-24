const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const games = {
  'tower-defense': ':is(#bSpeed,#bSound)',
  'idle-adventure': ':is(#autoChip,#btnMain)',
  'auto-battle': ':is(#btnLog,#btnAuto,#btnSpeed,#btnFlare)',
  'bounce-brigade': '#btnSpeed',
  skiffstamp: ':is(#sound,#pause)',
  'night-stall': '#app[data-quality="3"][data-playing="true"] :is(#interact,#focusChoices button,#quickChoices button)'
};
function checkPolicy(css, html, label) {
  assert.match(css, /html\s*(?:,\s*:where\(body,\s*body\s*\*\))?\s*\{\s*touch-action:\s*manipulation/, label + ': document policy');
  assert.match(css, /:where\(body,\s*body\s*\*\)\s*\{\s*touch-action:\s*manipulation/, label + ': nested surface policy');
  const viewport = html.match(/<meta\s+name="viewport"[^>]*>/i)?.[0] || '';
  assert.ok(viewport, label + ': viewport present');
  assert.doesNotMatch(viewport, /user-scalable\s*=\s*(?:no|0)|maximum-scale/i, label + ': deliberate zoom remains available');
}
const hub = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
checkPolicy(hub, hub, 'hub');
for (const [game, selector] of Object.entries(games)) {
  const dir = path.join(root, game);
  const css = fs.readFileSync(path.join(dir, game === 'skiffstamp' ? 'style.css' : 'src/style.css'), 'utf8');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  checkPolicy(css, html, game);
  assert.ok(css.includes('(any-pointer: coarse)'), game + ': fixed control policy limited to touch');
  assert.ok(css.includes(selector + ', ' + selector + ' * { touch-action: none; }'), game + ': fixed control and actual nested hit target');
  if (game === 'idle-adventure') assert.ok(css.includes('(min-width:560px), (any-pointer: coarse) and (min-width:320px) and (min-height:501px)'), 'compact scroll layout excluded');
  if (game !== 'skiffstamp') assert.ok(html.includes(css), game + ': generated page contains current source');
}
console.log('PASS touch policy: hub, six game roots, fixed controls, accessible viewport and source/build parity');
