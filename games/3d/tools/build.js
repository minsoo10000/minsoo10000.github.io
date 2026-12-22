// Bundle src/kernel.js + the parts of three.js it uses into one classic script, g3d.js (committed; the games load ../3d/g3d.js).
//   npm install --no-save three@<version in package.json> esbuild   (or NODE_PATH pointing at them)
//   node tools/build.js            write g3d.js
//   node tools/build.js --check    only compare
'use strict';
const path = require('path'), fs = require('fs'), dir = path.join(__dirname, '..');
const esbuild = require('esbuild'), want = require('../package.json').devDependencies.three;
const three = path.join(path.dirname(require.resolve('three')), '..'), have = JSON.parse(fs.readFileSync(path.join(three, 'package.json'), 'utf8')).version;
if (have !== want) throw new Error('three ' + want + ' wanted, found ' + have);
const r = esbuild.buildSync({
  entryPoints: [path.join(dir, 'src/kernel.js')], bundle: true, minify: true, format: 'iife', target: ['es2020'], write: false, legalComments: 'none',
  alias: { three: path.join(three, 'build/three.module.js') },
  banner: { js: '/* Game Box 3D kernel. Contains three.js r' + have.split('.')[1] + ' (c) 2010-2026 three.js authors, MIT License. Source: src/kernel.js */' }
});
const code = r.outputFiles[0].text, out = path.join(dir, 'g3d.js');
if (process.argv.includes('--check')) { if (fs.readFileSync(out, 'utf8') !== code) { console.error('g3d.js is out of date'); process.exit(1); } console.log('g3d.js up to date'); }
else { fs.writeFileSync(out, code); console.log('wrote g3d.js', (code.length / 1024).toFixed(0) + ' KB,', (require('zlib').gzipSync(code).length / 1024).toFixed(0) + ' KB gzip'); }
