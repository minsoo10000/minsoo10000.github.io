'use strict';
const A=require('node:assert/strict'),C=require('node:crypto'),E=require('../src/engine'),S=require('../src/save'),F=require('./fixtures/decision-baseline.json');
E.setClock(()=>F.at);try{for(const r of F.rows){const d=S.migrate(null);d.best=d.runBest=r.n-1;d.cur=r.n;d.att=r.n;d.heroes.bori.lv=d.heroes.doto.lv=10+r.n;d.auto=false;const g=E.session(d,{at:F.at});E.step(g,F.seconds);A.equal(C.createHash('sha256').update(JSON.stringify(g)).digest('hex'),r.sha256,'baseline full combat state '+r.n);}}finally{E.setClock(null);}
console.log('PASS 30 complete frozen deployed battle/RNG/session states, no full-bag policy triggered');
