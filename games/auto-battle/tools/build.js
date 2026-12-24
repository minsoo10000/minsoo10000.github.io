// Assemble src/* into one self-contained index.html (no build step needed to serve).
'use strict';
const fs = require('fs'), path = require('path');
// gift.js, hold.js and 3d/ are shared by the games: they live beside them and are copied into the page
const src = p => fs.readFileSync(p === 'gift.js' || p === 'hold.js' || p.startsWith('3d/') ? path.join(__dirname, '..', '..', p) : path.join(__dirname, '..', 'src', p), 'utf8');
const shared = p => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');   // used by every game
const SHARED3D = ['3d/load.js', '3d/props.js'];   // the 3D kernel itself (../3d/g3d.js) is fetched after the page is usable
const FILES = ['gift.js', 'hold.js', 'ads.js', 'engine.js', 'save.js', 'i18n.js', 'audio.js', ...SHARED3D, 'ember3d-models.js', 'ember3d.js', 'render.js', 'drill.js', 'ui.js'];
function build() {
  const js = FILES.map(f => '/* ---- ' + f + ' ---- */\n' + src(f)).join('\n');
  return src('index.template.html').replace('/*CSS*/', () => src('style.css')).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
}
// CrazyGames build: one self-contained page for the CrazyGames upload (node tools/build.js --crazygames [--out=<folder>]).
// The same sources without ads.js (cg-core.js provides window.GameAds), ../season.js inside the page, no ../ads-config.js,
// no Game Box back links. The live index.html above is not touched by this.
const CG_OUT = require('../../crazygames/cg-build.js').defaultOut('auto-battle');
const CG_CSS = [
  '#pauseFull{display:none!important}',
  '.cgOffer{display:flex;flex-direction:column;gap:8px;flex:none;width:100%;max-width:560px;align-self:center;padding:10px;border:1px solid #8a6a46;border-radius:12px;background:#251d1a}',
  '.cgOffer p{margin:0;text-align:center;line-height:1.5}.cgOffer .cgGot{color:#ffd34d}',
  '.cgRow{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
  '.cgBtn{display:flex;align-items:center;justify-content:center;min-height:48px;padding:8px 10px;border-radius:12px;font-weight:700;font-size:15px;line-height:1.2;border:1px solid #7a6656;background:#2c2a33;color:#f3e6d6}',
  '.cgBtn.cgYes{border-color:#ffb46b;color:#ffe2bd}.cgBtn:disabled{opacity:.55}',
  '#verifyOut button{display:block;margin:10px auto 0;min-height:44px;padding:8px 18px}',
  '@media(min-width:1500px) and (min-height:860px){#title.on>*{zoom:1.3}}'
].join('\n');
function buildCrazyGames(outDir) {
  const make = require(path.join(__dirname, '..', '..', 'crazygames', 'cg-build.js')).make;
  const js = FILES.filter(f => f !== 'ads.js').map(f => '/* ---- ' + f + ' ---- */\n' + src(f)).join('\n');
  let html = src('index.template.html').replace('/*CSS*/', () => src('style.css'));
  // the Game Box back links point at /games/ on github.io; there is no such page inside CrazyGames
  html = html.replace(/<div class="gamebox-nav"><a [^>]*data-gamebox-back[\s\S]*?<\/a><\/div>/g, '');
  return make({
    html, js, out: outDir === null ? null : (outDir || CG_OUT), title: 'I Am the Campfire',
    inline: { '../season.js': shared('season.js'), '../music.js': shared('music.js') },
    kernel: shared('3d/g3d.js'), drop: ['../ads-config.js'], css: CG_CSS, autoStart: { keys: ['ember-keeper:v1'], click: '#btnPlay' }
  });
}
if (require.main === module && process.argv.includes('--crazygames')) {
  const dir = require('../../crazygames/cg-build.js').outDir('auto-battle');
  const html = buildCrazyGames(dir);
  console.log('wrote', path.join(dir, 'index.html'), (Buffer.byteLength(html) / 1024).toFixed(1) + ' KB');
} else if (require.main === module) {
  const out = path.join(__dirname, '..', 'index.html'), html = build();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
    if (cur !== html) { console.error('index.html is out of date: run node tools/build.js'); process.exit(1); }
    console.log('index.html is up to date');
  } else { fs.writeFileSync(out, html); console.log('wrote', out, (html.length / 1024).toFixed(1) + ' KB'); require('../../tools/stamp-sw.js').stamp(); }
}
module.exports = { build, FILES, buildCrazyGames, CG_OUT };
