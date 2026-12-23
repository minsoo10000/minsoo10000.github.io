// UI-only first-session hierarchy: no new progression, reward or save state.
'use strict';
const A=require('node:assert/strict'),fs=require('fs'),path=require('path');
const harness=fs.readFileSync(path.join(__dirname,'smoke-ui.js'),'utf8').split('const U = win.IAUI')[0];
const {win,E}=new Function('require','__dirname','process',harness+';return {win,E};')(require,__dirname,process);
const U=win.IAUI,d=U.d();
for(const lang of ['ko','en']){
 U.setLang(lang);const raw=JSON.stringify(d),battle=JSON.stringify(U.G().b);
 U.openSheet('map');let html=E.sheetBody.innerHTML;
 A.ok(html.indexOf('routeNow')<html.indexOf('routeEvents'));
 A.match(html,/routeLong/);A.doesNotMatch(html,/Next target: stage 101|다음 목표: 101/);
 A.match(html,lang==='ko'?/지금 1-1 · 다음 돌파 1-1/:/Now 1-1 · next clear 1-1/);
 A.match(html,lang==='ko'?/100단계 돌파 후/:/Clear stage 100/);
 U.openSheet('bag');html=E.sheetBody.innerHTML;A.match(html,/bagEmpty/);A.doesNotMatch(html,/data-act="autoEquip"|bagSort|data-gear-rule/);
 A.match(html,lang==='ko'?/확률/:/chance/);
 U.openSheet('party');html=E.sheetBody.innerHTML;
 A.ok(html.indexOf('card hero')<html.indexOf('starcap'));
 A.ok(html.indexOf('data-act="trainAll"')<html.indexOf('partyMore'));
 A.match(html,/formationPlan[\s\S]*<details data-keep="planNote"><summary>/);
 A.equal(JSON.stringify(d),raw);A.equal(JSON.stringify(U.G().b),battle);
}
// Long-term current route and stocked bag remain complete; this only changes ordering.
d.runBest=100;d.best=100;U.openSheet('map');A.match(E.sheetBody.innerHTML,/long-route" open/);A.match(E.sheetBody.innerHTML,/101/);
d.inv.push({id:921,s:'w',r:1,l:1,v:20,v2:0,k:0});U.openSheet('bag');A.match(E.sheetBody.innerHTML,/data-act="autoEquip"/);A.match(E.sheetBody.innerHTML,/bagSort/);
d.heroes.bori.g.w=d.inv.pop();U.openSheet('bag');A.match(E.sheetBody.innerHTML,/data-act="autoEquip"/);A.match(E.sheetBody.innerHTML,/No spare gear|여분 장비는 없어요/);
U._showJoin('bori');U.act('hero',{getAttribute:k=>k==='data-id'?'bori':null});A.equal(U.open(),'ovHero');const joined=JSON.stringify(d);U.act('back');A.equal(U.open(),'ovJoin');A.equal(JSON.stringify(d),joined);
console.log('PASS early route / party / empty bag KO+EN, read-only render and preserved advanced controls');
