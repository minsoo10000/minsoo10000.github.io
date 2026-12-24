// Assemble src/* into one self-contained index.html (no build step needed to serve).
'use strict';
const fs = require('fs'), path = require('path');
// gift.js, hold.js and 3d/ are shared by the games: they live beside them and are copied into the page
const src = p => fs.readFileSync(p === 'gift.js' || p === 'hold.js' || p.startsWith('3d/') ? path.join(__dirname, '..', '..', p) : path.join(__dirname, '..', 'src', p), 'utf8');
const FILES = ['gift.js', 'hold.js', 'ads.js', 'engine.js', 'save.js', 'audio.js', 'art.js', 'finish.js', 'party.js', '3d/load.js', '3d/props.js', 'arena3d.js', 'i18n.js', 'ui.js'];
function build() {
  const js = FILES.map(f => '/* ---- ' + f + ' ---- */\n' + src(f)).join('\n');
  return src('index.template.html').replace('/*CSS*/', () => src('style.css')).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
}
// CrazyGames build: one self-contained page for the CrazyGames upload (node tools/build.js --crazygames [--out=<folder>]).
// The same sources without ads.js (cg-core.js provides window.GameAds), ../season.js inside the page, no ../ads-config.js,
// no Game Box back links. The live index.html above is not touched by this.
const CG_OUT = require('../../crazygames/cg-build.js').defaultOut('bounce-brigade');
const CG_CSS = [
  '#pauseFull{display:none!important}',
  // rewarded offer on the result screen: two buttons of the same size, the ad one marked with the video icon
  '.cgOffer{width:100%;max-width:380px;flex:none;display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--acc2);border-radius:12px;background:rgba(165,215,191,.08)}',
  '.cgOffer p{margin:0}.cgOffer .row{max-width:none}.cgOffer .ghost{min-height:48px;display:flex;align-items:center;justify-content:center;line-height:1.25}',
  '.cgOffer .cgYes{border-color:var(--acc2)}.cgOffer .ghost:disabled{opacity:.55}',
  // the play screen uses the game's own landscape layout (src/ui.js sizeArena + style.css), shared with github.io
  // short wide frames: the result screen flows into two columns instead of scrolling the main button away
  '@media(max-height:640px){html.cg-wide #result.on{flex-wrap:wrap;align-content:center;column-gap:28px}html.cg-wide #result>*{max-width:min(44vw,420px)}html.cg-wide #resScore{font-size:40px}}',
  // large desktop frames (1920x1080 fullscreen): the title and result screens at a comfortable size
  '@media(min-width:1500px) and (min-height:860px){#title.on>*,#result.on>*{zoom:1.3}}',
  // no text under 11px (CrazyGames requirement)
  '@media(max-width:500px){.combatReadout span{font-size:11px}}',
  // the three upgrade cards side by side, so the pick screen fits a short frame without scrolling
  'html.cg-wide #pickCards{flex-direction:row;align-items:stretch;max-width:min(96vw,1040px)}',
  'html.cg-wide #pickCards .pcard{flex:1 1 0;min-width:0;align-content:flex-start}'
].join('\n');
function buildCrazyGames(outDir) {
  const make = require(path.join(__dirname, '..', '..', 'crazygames', 'cg-build.js')).make;
  const js = FILES.filter(f => f !== 'ads.js').map(f => '/* ---- ' + f + ' ---- */\n' + src(f)).join('\n');
  let html = src('index.template.html').replace('/*CSS*/', () => src('style.css'));
  // the Game Box back links point at /games/ on github.io; there is no such page inside CrazyGames
  html = html.replace(/<div class="gamebox-nav"><a [^>]*data-gamebox-back[\s\S]*?<\/a><\/div>/g, '');
  return make({
    html, js, out: outDir === null ? null : (outDir || CG_OUT), title: 'Bounce Brigade',
    inline: { '../season.js': fs.readFileSync(path.join(__dirname, '..', '..', 'season.js'), 'utf8'), '../music.js': fs.readFileSync(path.join(__dirname, '..', '..', 'music.js'), 'utf8') },
    kernel: src('3d/g3d.js'), drop: ['../ads-config.js'], css: CG_CSS, autoStart: { keys: ['bounce-brigade:v1'], click: '#btnPlay' }
  });
}
if (require.main === module && process.argv.includes('--crazygames')) {
  const dir = require('../../crazygames/cg-build.js').outDir('bounce-brigade');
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
