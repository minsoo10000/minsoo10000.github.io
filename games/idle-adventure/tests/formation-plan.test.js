'use strict';
const A=require('node:assert/strict'),S=require('../src/save'),E=require('../src/engine'),P=require('../src/plan');
const d=S.migrate(null);d.best=17;d.runBest=17;E.checkJoins(d);d.party=d.order.slice(0,4);for(const id of d.order)d.heroes[id].lv=12;
const at=1797710000000,raw=JSON.stringify(d);let cases=0,different=0;
for(const n of [2,3,7,10,17,18]){const x=P.preview(d,n,at);A.ok(x);A.deepEqual(P.preview(d,n,at),x);A.equal(JSON.stringify(d),raw);for(const row of x.rows){const c=JSON.parse(raw);c.party=row.party.slice();c.att=E.hash('formation rehearsal',n);const b=E.createBattle(c,n,{at});for(let i=0;i<600&&!b.done;i++)E.tick(b);A.equal(row.result,b.done||'ongoing');A.equal(row.seconds,Math.round(b.time*10)/10);A.ok(row.seconds<=60.1);A.deepEqual(new Set(row.party),new Set(d.party));cases++;}if(new Set(x.rows.map(r=>JSON.stringify([r.result,r.seconds,r.hp]))).size>1)different++;}
A.ok(different>=1,'front-line decisions must have actual outcome differences');A.equal(P.preview(d,19,at),null);A.equal(P.preview(d,Infinity,at),null);A.equal(P.preview(d,0,at),null);A.equal(JSON.stringify(d),raw);
const s=P.signature(d,10);d.heroes[d.party[0]].lv++;A.notEqual(P.signature(d,10),s);
const harness=require('fs').readFileSync(require('path').join(__dirname,'smoke-ui.js'),'utf8').split('const U = win.IAUI')[0];const {win,E:els}=new Function('require','__dirname','process',harness+';return {win,E};')(require,__dirname,process),u=win.IAUI,dd=u.d();dd.best=7;dd.runBest=7;win.IA.checkJoins(dd);u.openSheet('party');const before=JSON.stringify(dd);u.act('planCompare');A.ok(u._plan());A.equal(JSON.stringify(dd),before);A.match(els.sheetBody.innerHTML,/planApply/);const index=u._plan().rows.findIndex((r,i)=>i>0);A.ok(index>0);const wanted=u._plan().rows[index].party.join('|');u.act('planApply',{getAttribute:k=>k==='data-id'?String(index):null});A.equal(dd.party.join('|'),wanted);A.equal(u._plan(),null);
// Real Compare -> Hero -> Awaken -> Back flow once achievements already settled.
const hero=dd.party[0];dd.copies[hero]=100;dd.awake[hero]=1;win.IA.checkAch(dd);win.IA.refresh(u.G());
const button=id=>({getAttribute:k=>k==='data-id'?id:null});
u.openSheet('party');u.act('planCompare');const row=u._plan(),beforeOrder=dd.party.join('|');
u.act('hero',button(hero));u.act('awaken',button(hero));u.act('back');A.equal(dd.awake[hero],2);
A.notEqual(win.IAPlan.signature(dd,row.n,win.IA.nowMs()),row.signature);u.act('planApply',button('1'));A.equal(dd.party.join('|'),beforeOrder);A.equal(u._plan(),null);
u.openSheet('party');u.act('planCompare');A.ok(u._plan());u.G().b.mode='daily';u.act('planApply',button('1'));A.equal(dd.party.join('|'),beforeOrder);A.equal(u._plan(),null);A.doesNotMatch(els.sheetBody.innerHTML,/planCompare/);
for(const mutate of [c=>{c.awake[c.party[0]]=2},c=>{c.bond[c.party[0]]=100000},c=>{c.shiny[c.party[0]]=1},c=>{c.star+=1},c=>{c.att++},c=>{c.cur++}]){
 const c=JSON.parse(raw),ss=P.signature(c,10,at);mutate(c);A.notEqual(P.signature(c,10,at),ss);
}A.notEqual(P.signature(JSON.parse(raw),10,at+7*86400000),P.signature(JSON.parse(raw),10,at));
console.log('PASS '+cases+' exact real-battle comparisons, '+different+' stages with real order tradeoffs; preview no-save and deliberate apply');
