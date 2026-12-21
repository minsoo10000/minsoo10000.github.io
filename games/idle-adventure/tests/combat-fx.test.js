'use strict';
const fs=require('node:fs'),vm=require('node:vm'),A=require('node:assert/strict');
const source=fs.readFileSync(require('node:path').join(__dirname,'../src/combat-fx.js'),'utf8');
const w={Number};w.window=w;vm.runInNewContext(source,w);const FX=w.IACFX;
let calls=[],depth=0;
const context=new Proxy({}, {get(t,k){return (...args)=>{for(const a of args)if(typeof a==='number')A.ok(Number.isFinite(a),k+' finite');if(k==='save')depth++;if(k==='restore')depth--;A.ok(depth>=0);calls.push([k,...args]);};},set(t,k,v){if(typeof v==='number')A.ok(Number.isFinite(v),k+' finite');calls.push([k,v]);return true;}});
const sample={impact:{kind:'crit'},arrow:{x2:270,y2:140},orb:{x2:270,y2:140,heal:1},slash:{s:1.5,c:'#eddbc3'},claw:{},ring:{c:'rgba(120,160,180,',s:1.4},dome:{c:'rgba(120,160,180,'},burst:{s:1.4},fall:{star:true},wave:{s:1},puff:{a:1.4,r:2},dust:{}};
for(const calm of [false,true])for(const [kind,extra]of Object.entries(sample))for(const q of [0,.1,.5,.95]){
 const e=Object.freeze(Object.assign({k:kind,x:260,y:130,t:q,dur:.4},extra));FX.begin();calls=[];
 A.equal(FX.paint(context,e,q,calm),true);A.equal(depth,0);const first=JSON.stringify(calls);FX.begin();calls=[];FX.paint(context,e,q,calm);A.equal(JSON.stringify(calls),first,'pure repeat '+kind);
}
for(const kind of ['hit','crit','magic','incoming','heal','ward']){FX.begin();calls=[];A.equal(FX.paint(context,{k:'impact',kind,x:5,y:190},.5,false),true);A.ok(calls.length>5);}
FX.begin();for(let i=0;i<1000;i++)FX.paint(context,{k:'impact',kind:'crit',x:180,y:140},.3,false);A.equal(FX.stats().painted,24);A.equal(depth,0);
FX.begin();calls=[];FX.paint(context,{k:'impact',kind:'crit',x:180,y:140},.3,true);A.equal(calls.filter(c=>!['save','restore'].includes(c[0])).length,0,'no critical motion in calm mode');
A.equal(FX.paint(context,{k:'num'},.4,false),false);A.equal(FX.paint(context,{k:'impact'},NaN,false),false);
for(const kind of ['hit','crit','magic','incoming','heal','ward']){calls=[];const e=Object.freeze({kind,text:'12.3M'});FX.number(context,{x:230,y:180,w:40,h:20},e,250);A.equal(depth,0);A.ok(calls.some(c=>c[0]==='fillText'&&c[1]==='12.3M'));A.ok(!calls.some(c=>c[0]==='fillRect'),'no opaque UI plaque');}
A.doesNotMatch(source,/Math\.random|localStorage|requestAnimationFrame|setTimeout|AudioContext/);
console.log('PASS 96 deterministic bounded presentation combinations, six contact meanings,24-effect budget and calm mode');
