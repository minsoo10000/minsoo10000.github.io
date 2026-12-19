const assert = require('node:assert/strict');
const A = require('../src/engine'), S = require('../src/save');
const w = (id,v) => ({id, v, s:'w', r:1, l:9}), a = (id,v) => ({id, v, s:'a', r:1, l:9, v2:2});
const ids = d => [...d.inv, ...Object.values(d.heroes).flatMap(h=>Object.values(h.g).filter(Boolean))].map(x=>x.id).sort((a,b)=>a-b);
const snap = d => JSON.stringify(d);
function trade() {
  const d=S.migrate(null);
  d.heroes.bori.g.w=w(1,150); d.heroes.doto.g.w=w(2,10); d.inv.push(w(3,70)); return d;
}
{
  const d=trade(), original=snap(d), p=A.weaponFit(d);
  assert.equal(snap(d),original); assert.equal(p.confirm,true);
  assert.ok(p.after>p.before); assert.deepEqual(p.rows.map(x=>[x.hero,x.from.id,x.to.id,x.owner,x.down]),[['bori',1,3,null,true],['doto',2,1,'bori',false]]);
  const stable=ids(d), report={}; assert.equal(A.autoEquip(d,true,report),2);
  assert.deepEqual(report.weapon.rows,p.rows); assert.equal(A.power(d),p.after);
  assert.deepEqual(ids(d),stable); assert.equal(d.inv[0].id,2); assert.equal(A.autoEquip(d,true),0);
}
{
  const d=trade(), stable=ids(d);
  assert.equal(A.autoEquip(d),1,'without consent only the no-downgrade alternative applies');
  assert.equal(d.heroes.bori.g.w.id,1); assert.equal(d.heroes.doto.g.w.id,3); assert.deepEqual(ids(d),stable);
  const p=A.weaponFit(d); assert.equal(p.confirm,true);
}
{
  const d=trade(); d.inv=[w(3,200),w(4,170)]; d.heroes.saebyeok={lv:1, st:1, g:{w:w(800,9999),a:null,c:null}};
  const bench=d.heroes.saebyeok.g.w; const armor=a(5,100); d.heroes.bori.g.a=armor;
  const n=A.invCap(d); for(let i=d.inv.length;i<n;i++) d.inv.push(w(100+i,1));
  const same=ids(d), expected=A.weaponFit(d);
  assert.equal(expected.confirm,false); assert.equal(A.autoEquip(d),2); assert.equal(d.inv.length,n); assert.deepEqual(ids(d),same);
  assert.equal(d.heroes.doto.g.w.id,3); assert.equal(d.heroes.bori.g.w.id,4); assert.ok(d.inv.some(x=>x.id===1));assert.ok(d.inv.some(x=>x.id===2));
  assert.equal(d.heroes.saebyeok.g.w,bench); assert.equal(d.heroes.bori.g.a,armor);
}
{
  const d=trade();d.inv=[];const owners=[d.heroes.bori.g.w,d.heroes.doto.g.w];
  assert.equal(A.weaponFit(d).confirm,true); assert.equal(A.autoEquip(d),0); assert.equal(A.autoEquip(d,true),2);
  assert.equal(d.heroes.doto.g.w,owners[0]);assert.equal(d.heroes.bori.g.w,owners[1]);assert.deepEqual(d.inv,[]);
  d.heroes.bori.g.w.v=d.heroes.doto.g.w.v;
  d.inv.push(w(19,d.heroes.bori.g.w.v));const same=snap(d);
  assert.equal(A.autoEquip(d,true),0);assert.equal(snap(d),same,'no equal-score handoffs');
}
{
  const d=trade();d.inv=[w(1,450)]; // bad legacy data: same id but different instances
  const all=[d.inv[0],d.heroes.bori.g.w,d.heroes.doto.g.w];A.autoEquip(d,true);
  const final=[...d.inv,d.heroes.bori.g.w,d.heroes.doto.g.w];
  for(const it of all)assert.equal(final.filter(x=>x===it).length,1);
  assert.equal(d.heroes.doto.g.w.v,450);
}
{
  const rnd=A.rng(154); const heroes=['bori','doto','saebyeok','morae','sol'];
  for(let trial=0;trial<35;trial++) {
    const d=S.migrate(null); d.camp.seat=1; d.party=heroes.slice(0,2+trial%4);
    d.party.forEach((id,i)=>{d.heroes[id]={lv:1+Math.floor(rnd()*60),st:1,g:{w:w(i+1,1+Math.floor(rnd()*100)),a:null,c:null}};});
    d.inv=Array.from({length:4},(_,j)=>w(j+100,1+Math.floor(rnd()*100)));
    const all=d.party.map(id=>d.heroes[id].g.w).concat(d.inv), shadow=S.migrate(d);
    function brute(i,used) {
      if(i===shadow.party.length)return A.power(shadow);
      let best=0;all.forEach((it,j)=>{if(used&(1<<j))return;shadow.heroes[shadow.party[i]].g.w=it;best=Math.max(best,brute(i+1,used|(1<<j)));});return best;
    }
    assert.equal(A.weaponFit(d).after,brute(0,0),'best real combat power at trial '+trial);
  }
}
console.log('weapon fit checks passed: active trade, consent, safe upgrade, full bag, equal tie, bench, legacy duplicate');
