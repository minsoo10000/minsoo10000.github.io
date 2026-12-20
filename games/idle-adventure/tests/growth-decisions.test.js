const A=require('node:assert/strict'),E=require('../src/engine'),S=require('../src/save'),D=require('../src/data'),C=require('../src/decisions');
function it(id,v,r=1,s='w',k){const x={id,s,r,l:2,v,v2:s==='w'?0:3};if(s==='c')x.k=k||D.CHARM_IDS[0];return x;}
function full(){const d=S.migrate(null);d.autoSell=false;d.heroes.bori.g.w=it(1,25);d.heroes.doto.g.w=it(2,25);d.inv=Array.from({length:E.invCap(d)},(_,i)=>it(100+i,i+1));return d;}
{
const d=full(),before=JSON.stringify(d),r=C.gear(d,'bori',it(1000,60));A.equal(JSON.stringify(d),before);const copy=S.migrate(d);copy.heroes.bori.g.w=r.item;A.deepEqual(r.after,E.heroStats(copy,'bori',E.party(d)));A.ok(r.after.atk>r.before.atk);A.equal(C.gear(d,'missing',it(1,1)),null);
const old=JSON.stringify(d),rows=C.nextLevels(d);A.equal(JSON.stringify(d),old);for(const x of rows){let sum=0;for(let l=x.level;l<x.target;l++)sum=E.sat(sum+E.levelCostAt(d,x.id,l));A.equal(x.cost,sum);A.equal(x.missing,Math.max(0,x.cost-d.gold));A.ok(x.target>x.level);}
}
let comparisons=0;
for(const id of ['bori','doto','saebyeok','morae','sol'])for(const slot of ['w','a','c'])for(let n=0;n<5;n++){
const d=full();if(!d.heroes[id])d.heroes[id]={lv:1+n*50,st:2,g:{w:null,a:null,c:null}};d.order.push(id);const x=it(10000+n,10+n*50,2,slot,D.CHARM_IDS[n%D.CHARM_IDS.length]),prev=JSON.stringify(d),r=C.gear(d,id,x),clone=S.migrate(d);clone.heroes[id].g[slot]=x;A.deepEqual(r.after,E.heroStats(clone,id,E.party(d).includes(id)?E.party(d):[id]));A.equal(JSON.stringify(d),prev);comparisons++;
}
{
const d=full(),n=d.inv.length,g=d.gold,e=d.embers,old=d.inv[0],v=E.salvageValue(old),drop=it(1000,100,4);A.equal(E.safeBagReplacement(d,drop),0);const r=E.gainItem(d,drop);A.equal(r.kept,'bag');A.equal(r.salvaged,old);A.equal(d.inv.length,n);A.equal(d.inv[0],drop);A.equal(d.gold,g+v.gold);A.equal(d.embers,e+v.embers);A.equal(d.found,1);A.equal(d.rare,4);A.ok(S.migrate(d).inv.some(x=>x.id===1000));
}
for(const scenario of ['epic','bench','differentCharm','notUseful','equal','autoPlain']){
const d=full();let x=it(9999,100,4);if(scenario==='epic')d.inv=d.inv.map((q,i)=>it(q.id,1,3));
if(scenario==='bench'){d.heroes.saebyeok={lv:1,st:1,g:{w:null,a:null,c:null}};d.order.push('saebyeok');}
if(scenario==='differentCharm'){d.inv=d.inv.map(q=>it(q.id,1,1,'c',D.CHARM_IDS[0]));x=it(9999,100,4,'c',D.CHARM_IDS[1]);}
if(scenario==='notUseful')x=it(9999,1,4);
if(scenario==='equal'){d.inv=d.inv.map(q=>it(q.id,100,1));x=it(9999,100,4);}
if(scenario==='autoPlain'){d.autoSell=true;x=it(9999,100,0);}
const old=JSON.stringify(d.inv),v=E.salvageValue(x),gold=d.gold;const r=E.gainItem(d,x);A.equal(r.kept,undefined,scenario);A.equal(JSON.stringify(d.inv),old,scenario);A.equal(d.gold,gold+v.gold,scenario);
}
{
const d=full();d.inv[0]=it(100,1,1,'a');const drop=it(2000,100,4,'w');A.notEqual(E.safeBagReplacement(d,drop),0,'cannot replace a different slot');
const c=it(3000,999,4,'c');c.v2=0;d.inv=d.inv.map(q=>it(q.id,1,1,'c',c.k));A.equal(E.safeBagReplacement(d,c),-1,'never sacrifice v2 for v1');
}
// Repeated offline-style gains remain finite, bounded and never duplicate item ids.
{
const d=full();for(let i=0;i<1000;i++)E.gainItem(d,it(10000+i,100+i,4));A.equal(d.inv.length,E.invCap(d));A.ok(Number.isFinite(d.gold)&&Number.isFinite(d.embers));A.equal(new Set(d.inv.map(x=>x.id)).size,d.inv.length);
}
console.log('PASS '+comparisons+' exact gear comparisons, milestone wallet inputs, safe full-bag retention/salvage/reload and six refusal invariants');

{const d=full();d.heroes.bori.lv=999999999;d.gold=1e300;const row=C.nextLevels(d).find(x=>x.id==='bori');A.equal(row.target,1e9);d.heroes.bori.lv=1e9;const cap=C.nextLevels(d).find(x=>x.id==='bori');A.equal(cap.capped,true);A.equal(cap.affordable,false);d.heroes.bori.lv=999999995;const huge=C.nextLevels(d).find(x=>x.id==='bori');A.ok(huge.cost>1e300);A.equal(huge.affordable,false,'cost saturating display cannot make five capped costs affordable');}
