'use strict';const A=require('node:assert/strict'),S=require('../src/save.js'),B=require('../src/engine.js'),fs=require('node:fs');
const d=S.defaults();d.run={key:B.freeKey(42,B.BASE_POOL,'meadow',{},0),log:''};const raw=' \n'+JSON.stringify(d,null,1)+'\n';
const data={[S.KEY]:JSON.stringify({...S.defaults(),candy:321}),[S.RETIRED_KEY]:raw};
const text=S.makeBackup(k=>data[k],1700000000000),r=S.readBackup(text);A.equal(r.ok,true);A.equal(r.entries[S.RETIRED_KEY],raw);A.equal(JSON.parse(r.entries[S.KEY]).candy,321);
for(const bad of ['broken','null','[]','{}','{"run":{"key":1,"log":""}}']){const b=JSON.parse(text);b.data[S.RETIRED_KEY]=bad;A.equal(S.readBackup(JSON.stringify(b)).ok,false);}
const ui=fs.readFileSync(require('node:path').join(__dirname,'../src/ui.js'),'utf8');A.match(ui,/old!==null&&old!==original/);A.match(ui,/archiveRetiredFree\(true\)/);
console.log('PASS retirement archive backup exact bytes + invalid archive guards');
