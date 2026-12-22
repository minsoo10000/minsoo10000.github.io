// CrazyGames build: node tools/build.js --crazygames [outDir]. The normal game needs no build; its modules are served as they are.
// Each module becomes a function that returns its exports, so one classic script holds the whole game.
import {readFileSync} from 'node:fs'; import {createRequire} from 'node:module'; import {fileURLToPath} from 'node:url'; import {resolve} from 'node:path';
const at = p => fileURLToPath(new URL('../' + p, import.meta.url)), src = p => readFileSync(at(p), 'utf8');
const ORDER = ['i18n.js', 'flight-engine.js', 'sky-engine.js', 'sky-art.js', 'sky-sound.js', 'sky-app.js'], id = f => 'm_' + f.replace(/\W/g, '_');
function wrap(f) {
  const names = []; let s = src(f);
  s = s.replace(/^import \* as (\w+) from '\.\/([\w.-]+)';/gm, (_, n, m) => `const ${n} = ${id(m)};`).replace(/^import \{([^}]+)\} from '\.\/([\w.-]+)';/gm, (_, n, m) => `const {${n.replace(/ as /g, ': ')}} = ${id(m)};`);
  s = s.replace(/^export \{([^}]+)\};/gm, (_, n) => { names.push(...n.split(',').map(x => x.trim())); return ''; }).replace(/^export (const|let|function) (.*)$/gm, (_, k, rest) => { if (k === 'function') names.push(/^\w+/.exec(rest)[0]); else { names.push(/^\w+/.exec(rest)[0]); for (const m of rest.matchAll(/,([A-Z_]{3,})=/g)) names.push(m[1]); } return k + ' ' + rest; });
  if (/^(import|export) /m.test(s)) throw Error('unhandled import or export in ' + f);
  return `/* ---- ${f} ---- */\nconst ${id(f)} = (() => {\n${s}\nreturn {${names.join(', ')}};\n})();`;
}
export function bundle() { return `(() => {\n'use strict';\n${ORDER.map(wrap).join('\n')}\ndocument.documentElement.lang = m_i18n_js.say('en', 'ko');\n})();`; }
export function buildCrazyGames(out = '/mnt/project-files/crazygames/skiffstamp') {
  const {make} = createRequire(import.meta.url)('../../crazygames/cg-build.js');
  const html = src('index.html').replace('<link rel="stylesheet" href="style.css">', () => `<style>${src('style.css')}</style>`).replace('<script type="module" src="home.js"></script><script type="module" src="sky-app.js"></script>', '<script>/*JS*/</script>');
  return make({html, js: bundle(), out, title: 'Moonlight Airmail', kernel: src('../3d/g3d.js'), inline: Object.fromEntries(['../music.js', '../gift.js', '../3d/load.js', '../3d/props.js', 'sky3d.js'].map(p => [p, src(p)])), autoStart: {keys: ['skiffstamp-flight-v1'], click: '#play'}, css: '#gamebox-back{display:none!important}'});
}
if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--crazygames')) { const d = process.argv[process.argv.indexOf('--crazygames') + 1], html = buildCrazyGames(d ? resolve(d) : undefined); console.log('wrote', (html.length / 1024).toFixed(1) + ' KB'); }
