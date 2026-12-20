// Assemble src/* into one self-contained index.html (no build step needed to serve).
'use strict';
const fs = require('fs'), path = require('path');
const src = p => fs.readFileSync(path.join(__dirname, '..', 'src', p), 'utf8');
const FILES = ['data.js', 'i18n.js', 'engine.js', 'save.js', 'audio.js', 'ads.js', 'landscape.js', 'render.js', 'pad.js', 'drill.js', 'plan.js', 'decisions.js', 'ui.js'];
function build() {
  const js = FILES.map(f => '/* ---- ' + f + ' ---- */\n' + src(f)).join('\n');
  return src('index.template.html').replace('/*CSS*/', () => src('style.css')).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
}
if (require.main === module) {
  const out = path.join(__dirname, '..', 'index.html'), html = build();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
    if (cur !== html) { console.error('index.html is out of date: run node tools/build.js'); process.exit(1); }
    console.log('index.html is up to date');
  } else { fs.writeFileSync(out, html); console.log('wrote', out, (html.length / 1024).toFixed(1) + ' KB'); }
}
module.exports = { build, FILES };
