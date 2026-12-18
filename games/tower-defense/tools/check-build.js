// Fails if index.html is not the build of src/ (someone edited the built file, or forgot to build).
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const out = path.join(__dirname, '..', 'index.html');
const before = fs.readFileSync(out, 'utf8');
cp.execFileSync(process.execPath, [path.join(__dirname, 'build.js')], { stdio: 'ignore' });
const after = fs.readFileSync(out, 'utf8');
if (before !== after) { fs.writeFileSync(out, before); console.error('index.html is out of date: run node tools/build.js and commit it'); process.exit(1); }
console.log('index.html matches src/');
