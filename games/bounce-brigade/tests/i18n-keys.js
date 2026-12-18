// Every Korean text the game can show: T('…') in ui.js, data-t / data-ta in the page, and all names and texts in the rules.
'use strict';
const fs = require('fs');
module.exports = function (dir) {
  const B = require(dir + '/src/engine.js'), S = require(dir + '/src/save.js');
  const keys = new Set(), add = k => { if (k && /[\uac00-\ud7a3]/.test(k)) keys.add(k); };
  const ui = fs.readFileSync(dir + '/src/ui.js', 'utf8');
  for (const m of ui.matchAll(/\bT\('((?:[^'\\]|\\.)*)'/g)) add(m[1].replace(/\\'/g, "'"));
  for (const m of (ui.match(/var AWAKE = \{([^}]*)\}/) || ['', ''])[1].matchAll(/'([^']*)'/g)) add(m[1]);
  for (const m of ui.matchAll(/name: '([^']*)'/g)) add(m[1]);
  const tp = fs.readFileSync(dir + '/src/index.template.html', 'utf8');
  for (const m of tp.matchAll(/data-ta?="([^"]*)"/g)) add(m[1]);
  Object.values(B.FOES).forEach(f => add(f.name));
  Object.values(B.WORLDS).forEach(w => { add(w.name); add(w.boss); });
  Object.values(B.UPS).forEach(u => { add(u.name); add(u.text); });
  Object.values(B.WEEK_RULES).forEach(r => { add(r.name); add(r.text); });
  Object.values(B.AWAKE_NAMES).forEach(n => n.forEach(add));
  ['봄', '여름', '가을', '겨울'].forEach(add);
  Object.values(B.SYNERGIES).forEach(s => { add(s.name); add(s.text); });
  Object.values(B.BRANCHES).forEach(s => { add(s.name); add(s.text); });
  Object.values(B.RELICS).forEach(s => { add(s.name); add(s.text); });
  Object.values(S.JTRACKS).forEach(t => { add(t.name); add(t.text); });
  S.UNLOCKS.forEach(u => add(u.name));
  Object.values(S.TPL).forEach(t => add(t.text));
  S.BANDS.forEach(b => add(b[1]));
  return keys;
};
