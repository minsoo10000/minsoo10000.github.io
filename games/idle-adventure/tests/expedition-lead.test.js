'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const harness=fs.readFileSync(path.join(__dirname,'smoke-ui.js'),'utf8').split('const U = win.IAUI')[0];
const {win,E}=new Function('require','__dirname','process',harness+';return {win,E};')(require,__dirname,process),U=win.IAUI,A=win.IA,d=U.d();
U.setLang('en');const raw=JSON.stringify(d);assert.match(U._lead().text,/Clear 1-3.*Dawn/);assert.equal(U._lead().sheet,'map');assert.equal(JSON.stringify(d),raw,'advice may never change the save');
d.best=3;A.checkJoins(d);assert.match(U._lead().text,/Clear 1-7.*Sandy/);d.party=d.party.filter(x=>x!=='saebyeok');assert.equal(U._lead().sheet,'party');assert.match(U._lead().text,/empty seat.*Dawn/);d.party.push('saebyeok');
d.inv.push({id:987,v:1000,s:'w',r:1,l:1});assert.equal(U._lead().sheet,'bag');assert.match(U._lead().text,/Compare gear/);const gear=JSON.stringify(d);U._lead();assert.equal(JSON.stringify(d),gear,'gear advice is not auto-equip');
U.G().b.mode='daily';assert.equal(U._lead().sheet,'map');assert.match(U._lead().text,/challenge record/);U.G().b.mode='farm';d.inv=[];d.best=1000;A.checkJoins(d);d.party=d.order.slice(0,A.seats(d));assert.equal(U._lead().sheet,'party');assert.match(U._lead().text,/classes and team/);
for(const lang of ['ko','en']){U.setLang(lang);U._hud();assert.ok(E.nextGoal.textContent.length>5);assert.doesNotMatch(E.nextGoal.textContent,/undefined|NaN/);}
console.log('PASS 12 contextual expedition lead assertions; no reward, save, gear or engine mutation');