// Assemble src/* into one self-contained index.html (no build step needed to serve).
'use strict';
const fs = require('fs'), path = require('path');
const src = p => fs.readFileSync(path.join(__dirname, '..', 'src', p), 'utf8');
const FILES = ['ads.js', 'engine.js', 'save.js', 'audio.js', 'art.js', 'finish.js', 'i18n.js', 'ui.js'];
function build() {
  const js = FILES.map(f => '/* ---- ' + f + ' ---- */\n' + src(f)).join('\n');
  return src('index.template.html').replace('/*CSS*/', () => src('style.css')).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
}
// CrazyGames build: one self-contained page for the CrazyGames upload (node tools/build.js --crazygames [outDir]).
// The same sources without ads.js (cg-core.js provides window.GameAds), ../season.js inside the page, no ../ads-config.js,
// no Game Box back links. The live index.html above is not touched by this.
const CG_OUT = '/mnt/project-files/crazygames/bounce-brigade';
const CG_CSS = [
  '#pauseFull{display:none!important}',
  // rewarded offer on the result screen: two buttons of the same size, the ad one marked with the video icon
  '.cgOffer{width:100%;max-width:380px;flex:none;display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--acc2);border-radius:12px;background:rgba(165,215,191,.08)}',
  '.cgOffer p{margin:0}.cgOffer .row{max-width:none}.cgOffer .ghost{min-height:48px;display:flex;align-items:center;justify-content:center;line-height:1.25}',
  '.cgOffer .cgYes{border-color:var(--acc2)}.cgOffer .ghost:disabled{opacity:.55}',
  // a wide 16:9 frame (CrazyGames desktop, phone held sideways): top bar left, board in the middle, tools right
  'html.cg-wide #play.on{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);grid-template-rows:auto auto 1fr;column-gap:12px;row-gap:10px;align-items:start;padding:8px}',
  'html.cg-wide #play::before,html.cg-wide #play::after{display:none}',
  'html.cg-wide #play .hud{grid-column:1;grid-row:1;max-width:none;margin:0;padding:0 4px;flex-wrap:wrap;gap:8px;justify-self:stretch}',
  'html.cg-wide #play .combatReadout{grid-column:1;grid-row:2;width:100%;height:auto;min-height:42px}',
  'html.cg-wide #play .combatReadout span{white-space:normal}',
  'html.cg-wide #arenaWrap{grid-column:2;grid-row:1/4;width:auto;align-self:center}',
  'html.cg-wide #play .tools{grid-column:3;grid-row:1/4;max-width:none;margin:0;flex-direction:column;align-items:stretch;align-self:center;justify-self:stretch}',
  'html.cg-wide #play .tools #btnSpeed{align-self:flex-start;min-width:64px}',
  // short wide frames: the title and result screens flow into two columns instead of scrolling the main button away
  'html.cg-wide #title.on,html.cg-wide #result.on{flex-wrap:wrap;align-content:center;column-gap:28px}',
  'html.cg-wide #title>*,html.cg-wide #result>*{max-width:min(44vw,420px)}',
  'html.cg-wide #resScore{font-size:40px}',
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
    inline: { '../season.js': fs.readFileSync(path.join(__dirname, '..', '..', 'season.js'), 'utf8') },
    drop: ['../ads-config.js'], css: CG_CSS
  });
}
if (require.main === module && process.argv.includes('--crazygames')) {
  const i = process.argv.indexOf('--crazygames'), dir = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? path.resolve(process.argv[i + 1]) : CG_OUT;
  const html = buildCrazyGames(dir);
  console.log('wrote', path.join(dir, 'index.html'), (Buffer.byteLength(html) / 1024).toFixed(1) + ' KB');
} else if (require.main === module) {
  const out = path.join(__dirname, '..', 'index.html'), html = build();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
    if (cur !== html) { console.error('index.html is out of date: run node tools/build.js'); process.exit(1); }
    console.log('index.html is up to date');
  } else { fs.writeFileSync(out, html); console.log('wrote', out, (html.length / 1024).toFixed(1) + ' KB'); }
}
module.exports = { build, FILES, buildCrazyGames, CG_OUT };
