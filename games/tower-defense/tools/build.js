// Assemble src/* into a single self-contained index.html (no build step needed to serve).
//   node tools/build.js                 -> index.html (the github.io page)
//   node tools/build.js --crazygames    -> the CrazyGames page: games/crazygames/dist/tower-defense/index.html
//                                          (--out=<folder> to write somewhere else)
'use strict';
const fs = require('fs'), path = require('path');
// gift.js and 3d/ are shared by the games: they live beside them and are copied into the page
const src = p => fs.readFileSync(p === 'gift.js' ? path.join(__dirname, '..', '..', p) : path.join(__dirname, '..', 'src', p), 'utf8');
const FILES = ['gift.js', 'engine.js', 'planning.js', 'i18n.js', 'save.js', 'audio.js', 'view.js', 'garden-art.js', 'garden3d-models.js', 'garden3d.js', 'render.js', 'ads.js', 'ui.js'];
const shared = p => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');   // used by every game
const bundle = list => list.map(f => '/* ---- ' + f + ' ---- */\n' + (f === 'garden3d.js' ? shared('3d/load.js') + '\n' + shared('3d/props.js') + '\n' : '') + src(f)).join('\n');

function page() {
  let html = src('index.template.html');
  const pkg = require('../package.json');
  html = html.split('__VERSION__').join(pkg.version);
  return html.replace('/*CSS*/', () => src('style.css'));
}

function buildLive() {
  const js = bundle(FILES);
  const html = page().replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
  const out = path.join(__dirname, '..', 'index.html');
  fs.writeFileSync(out, html);
  console.log('wrote', out, (html.length / 1024).toFixed(1) + ' KB');
  require('../../tools/stamp-sw.js').stamp();   // the offline cache name follows the new page
  return html;
}

// ---- CrazyGames
const CG_OUT = require('../../crazygames/cg-build.js').defaultOut('tower-defense');
// cg-core.js gives window.GameAds, so ads.js stays out; cg.js (offers and breaks) goes in before ui.js
const CG_FILES = FILES.filter(f => f !== 'ads.js').reduce((a, f) => (f === 'ui.js' ? a.concat('cg.js', f) : a.concat(f)), []);
const CG_CSS = [
  // the rewarded offer on the result card: the ad button and "No thanks" side by side, same size and style
  '.cgoffer{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid #d9c27a80;border-radius:10px;background:#152b2ecc}',
  '.cgoffer p{margin:0;color:#f1e6c8;line-height:1.4}',
  '.cgrow{display:flex;gap:8px}',
  '.dialog .cgrow .ghost{flex:1 1 0;width:auto;min-width:0;min-height:44px;padding:9px 8px;font-size:14px;line-height:1.2}',
  '@media(max-height:500px){.cgoffer{padding:7px;gap:6px}.dialog .cgrow .ghost{min-height:40px;padding:7px 6px}}',
  // CrazyGames' default desktop frame is 821x462 (and 800x450 on landscape phones): a wider, tighter result card
  // so its buttons need less scrolling (the github.io page keeps its own look)
  '@media(max-height:520px) and (min-width:535px){#endOv{padding:8px}#endOv .dialog{width:min(100%,560px);gap:7px;padding:12px 16px}' +
    '#endOv .dialog h2{font-size:20px}#endOv .bigstars{font-size:30px;letter-spacing:4px}}',
  '@media(min-width:1500px) and (min-height:860px){#title,.overlay .dialog{zoom:1.35}}'
].join('\n');

// Code between /*<cg-strip>*/ and /*</cg-strip>*/ (the Game Box service worker and install links) is left out.
function stripCG(js) {
  const re = /\/\*<cg-strip>\*\/[\s\S]*?\/\*<\/cg-strip>\*\//g;
  if (!re.test(js)) throw new Error('build: cg-strip markers not found');
  return js.replace(re, '');
}

function buildCG(out) {
  const B = require('../../crazygames/cg-build.js');
  const js = stripCG(bundle(CG_FILES));
  // the Game Box back links point at /games/: CrazyGames allows no links out, so they are not in the page at all
  const html = page().replace(/<a class="gamebox-back"[^>]*>[\s\S]*?<\/a>/g, '');
  const result = B.make({
    html, js, out: out === null ? null : (out || CG_OUT),
    inline: { '../season.js': shared('season.js'), '../music.js': shared('music.js') },
    drop: ['../ads-config.js'],
    kernel: shared('3d/g3d.js'),
    css: CG_CSS,
    title: 'Lantern Garden',
    autoStart: { keys: ['lantern-garden:v1', 'lantern-garden:v1:run'], click: '#btnPlay' }
  });
  if (out !== null) console.log('wrote', path.join(out || CG_OUT, 'index.html'), (Buffer.byteLength(result) / 1024).toFixed(1) + ' KB');
  return result;
}

module.exports = { buildLive, buildCG, stripCG, FILES, CG_FILES, CG_OUT };

if (require.main === module) {
  const cg = process.argv.includes('--crazygames');
  if (cg) buildCG(require('../../crazygames/cg-build.js').outDir('tower-defense'));
  else buildLive();
}
