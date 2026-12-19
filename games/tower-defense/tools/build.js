// Assemble src/* into a single self-contained index.html (no build step needed to serve).
'use strict';
const fs = require('fs'), path = require('path');
const src = p => fs.readFileSync(path.join(__dirname, '..', 'src', p), 'utf8');
const js = ['engine.js', 'i18n.js', 'save.js', 'audio.js', 'garden-art.js', 'render.js', 'ads.js', 'ui.js'].map(f => '/* ---- ' + f + ' ---- */\n' + src(f)).join('\n');
let html = src('index.template.html');
const pkg = require('../package.json');
html = html.split('__VERSION__').join(pkg.version);
html = html.replace('/*CSS*/', () => src('style.css')).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
const out = path.join(__dirname, '..', 'index.html');
fs.writeFileSync(out, html);
console.log('wrote', out, (html.length / 1024).toFixed(1) + ' KB');
