// Assemble src/* into one self-contained index.html (no build step needed to serve).
'use strict';
const fs = require('fs'), path = require('path');
// gift.js and 3d/ are shared by the games: they live beside them and are copied into the page
const src = p => fs.readFileSync(p === 'gift.js' || p.startsWith('3d/') ? path.join(__dirname, '..', '..', p) : path.join(__dirname, '..', 'src', p), 'utf8');
const shared = p => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');   // used by every game
const FILES = ['gift.js', 'data.js', 'i18n.js', 'engine.js', 'auto-merge.js', 'save.js', 'audio.js', 'ads.js', 'landscape.js', 'figures.js', 'combat-fx.js', 'mix-fx.js', '3d/load.js', '3d/props.js', 'cast3d.js', 'camp3d.js', 'render.js', 'pad.js', 'drill.js', 'plan.js', 'decisions.js', 'ui.js'];
function build() {
  const js = FILES.map(f => '/* ---- ' + f + ' ---- */\n' + src(f)).join('\n');
  return src('index.template.html').replace('/*CSS*/', () => src('style.css')).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
}
// CrazyGames build (node tools/build.js --crazygames [--out=<folder>]): one self-contained page for the CrazyGames upload.
// Same game code without ads.js (../../crazygames/cg-core.js provides window.GameAds and the SDK), ../season.js inside
// the page, no ../ads-config.js, no Game Box links. The github.io index.html above is not touched by this.
const CG_OUT = require('../../crazygames/cg-build.js').defaultOut('idle-adventure');
const CG_CSS = [
  // a rewarded offer and its plain choice side by side, the same size and style
  '.cgPair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:stretch}',
  '.cgPair .big{margin-top:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:11px 8px;font-size:16px;line-height:1.25;white-space:normal}',
  '.cgPair .big small{display:block;font-size:12px;font-weight:700;opacity:.8;margin-top:2px}',
  '.cgBoost .btn small{display:block}',
  '.hudDetail .cgBoostT{color:var(--gold);font-weight:800;font-variant-numeric:tabular-nums}',
  // saves live in the CrazyGames account (SDK data), so the file backup rows are not shown there
  'html[data-cg] #ovSettings [data-t="set.backup"],html[data-cg] #ovSettings [data-t="set.backupNote"],html[data-cg] #ovSettings .row,html[data-cg] #ioMsg{display:none!important}',
  '@media(min-width:1500px) and (min-height:860px){.titleBox{zoom:1.35}}'
].join('\n');
function buildCrazyGames(outDir) {
  const cgb = require(path.join(__dirname, '..', '..', 'crazygames', 'cg-build.js'));
  const js = FILES.filter(f => f !== 'ads.js').map(f => '/* ---- ' + f + ' ---- */\n' + src(f).replace(/^[ \t]*\/\/.*\n/gm, '')).join('\n');   // whole-line comments stay out of this page: it has a size limit
  // the Game Box back links (href="/games/") do not belong inside CrazyGames; ui.js copes with their absence
  const page = src('index.template.html').replace('/*CSS*/', () => src('style.css')).replace(/<div class="gamebox-nav">[\s\S]*?<\/div>/g, '');
  return cgb.make({
    html: page, js, out: outDir === null ? null : (outDir || CG_OUT),
    inline: { '../season.js': shared('season.js'), '../music.js': shared('music.js') },
    kernel: shared('3d/g3d.js'), drop: ['../ads-config.js'], css: CG_CSS, title: 'Campfire Company',
    autoStart: { keys: ['idle-adventure:v2', 'idle-adventure:v1'], click: '#titleGo' }
  });
}
if (require.main === module && process.argv.includes('--crazygames')) {
  const dir = require('../../crazygames/cg-build.js').outDir('idle-adventure');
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
