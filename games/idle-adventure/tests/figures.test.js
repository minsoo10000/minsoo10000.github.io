'use strict';
const fs=require('node:fs'),vm=require('node:vm'),A=require('node:assert/strict'),path=require('node:path');
const root={console};root.window=root;vm.createContext(root);for(const f of ['data.js','figures.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'),root);
const M=root.IAFigures,H=root.IAD.HEROES;
let shapes=new Set(),draws=0;
const ctx=new Proxy({},{get(t,k){if(k in t)return t[k];return (...args)=>{draws++;for(const a of args)if(typeof a==='number')A.ok(Number.isFinite(a),'finite '+k);}},set(t,k,v){A.ok(!(typeof v==='number')||Number.isFinite(v));t[k]=v;return true;}});
for(const h of H){
 const before=JSON.stringify(h),m=M.model(h,{}),stats=M.stats(h,{});
 A.ok(stats.vertices>=140&&stats.faces>=110,'solid mesh '+h.id);A.ok(stats.depth>10,'true depth '+h.id);
 A.ok(stats.faces<920,'bounded terrain-ready facets');A.ok(M.stats(h,{look:4}).faces<920,'costume stays within budget');
 A.deepEqual([...stats.groups].sort(),['armL','armR','body','cape','head','legL','legR'].sort());
 A.ok(m.f.some(f=>f.c.finish==='skin')&&m.f.some(f=>f.c.finish==='fiber')&&m.f.some(f=>f.c.finish==='leather'),'distinct material response '+h.id);
 const headFloor=Math.min(...m.v.filter(v=>v[3]==='head').map(v=>v[1])), torsoPeak=Math.max(...m.v.filter(v=>v[3]==='body').map(v=>v[1]));
 A.ok(torsoPeak>=headFloor,'head is seated on modeled neck '+h.id);
 A.ok(Math.max(...m.v.map(v=>v[1]))<61,'headpiece stays clear of health indicators '+h.id);
 for(const v of m.v)for(let j=0;j<3;j++)A.ok(Number.isFinite(v[j]));
 for(const f of m.f){A.ok(f.v.length>=3);for(const i of f.v)A.ok(i>=0&&i<m.v.length);}
 shapes.add(JSON.stringify(m.v));
 for(const calm of [false,true])for(const time of [0,.23,1.5])M.hero(ctx,h,{look:4,cloth:h.c[1]},{calm,time,pose:{walk:time*20,swing:.9}});
 A.equal(JSON.stringify(h),before,'no data mutation '+h.id);
 const copy=M.model(h,{look:100000});A.equal(copy,M.model(h,{look:4}),'unbounded level reuses final geometry');
}
A.equal(shapes.size,H.length,'twenty individually modeled hats and body identities');
const geometry=(opts)=>{const paths=[];const c=new Proxy({}, {get(t,k){if(k in t)return t[k];return (...a)=>{if(k==='moveTo'||k==='lineTo')paths.push(a);};},set(t,k,v){t[k]=v;return true;}});M.hero(c,H[1],{},opts);return JSON.stringify(paths);};
A.notEqual(geometry({pose:{swing:-.5}}),geometry({pose:{swing:.8}}),'root motion changes weapon geometry and body-facing');
A.notEqual(geometry({pose:{walk:.2}}),geometry({pose:{walk:1.4}}),'weighted stride changes leg and cape geometry');
A.equal(geometry({calm:true,pose:{swing:-.5}}),geometry({calm:true,pose:{swing:.8}}),'reduced motion freezes optional rig posing');
const p=M.project([3,7,9],.4),q=M.project([3,7,9],-.4);A.notEqual(p[0],q[0]);A.notEqual(p[2],q[2]);
for(const shape of ['blob','shroom','flyer','biped','beast','crab','eye'])for(const color of ['#89ab65','#ffdd66'])M.foe(ctx,shape,color,{time:.4,calm:false,yaw:-.42});
const paths=[];const rec=new Proxy({},{get(t,k){if(k in t)return t[k];return (...args)=>{if(['lineTo','moveTo','fill'].includes(k))paths.push([k,...args]);}},set(t,k,v){t[k]=v;return true;}});
M.hero(rec,H[0],{}, {time:0,calm:true});const still=JSON.stringify(paths);paths.length=0;M.hero(rec,H[0],{}, {time:14,calm:true});A.equal(JSON.stringify(paths),still,'reduced motion has fixed geometry and lighting');
for(let i=0;i<220;i++)M.model(H[0],{cloth:'#'+i.toString(16).padStart(6,'0')});A.ok(M.cacheSize()<=192,'bounded model cache');
// New foreground objects must remain closed model volumes, with real pose changes.
for (const kind of ['lantern','campfire','chest']) {
 const mesh=M.propMesh(kind,0), zs=mesh.v.map(v=>v[2]);A.ok(mesh.f.length>=30,kind+' faces');
 A.ok(Math.max(...zs)-Math.min(...zs)>7,kind+' nonzero depth');
 for(const f of mesh.f) for(const index of f.v) A.ok(index>=0&&index<mesh.v.length);
 for(const step of [0,1,2,3,4,8,999]) A.ok(M.prop(ctx,kind,{step,yaw:.47})>0,kind+' finite pose');
 A.equal(M.propMesh(kind,-100),mesh,kind+' clamps past pose start');
}
A.notEqual(JSON.stringify(M.propMesh('chest',0).v),JSON.stringify(M.propMesh('chest',8).v),'chest lid genuinely rotates through depth');
A.notEqual(JSON.stringify(M.propMesh('campfire',0).v),JSON.stringify(M.propMesh('campfire',3).v),'fire genuinely changes model silhouette');
A.equal(M.prop(ctx,'unknown',{}),0);
// The actual atlas is a bounded optimization of the same geometric renderer.
let canvases=0;root.OffscreenCanvas=function(w,h){canvases++;A.equal(w,192);A.equal(h,228);this.getContext=()=>ctx;};
M.hero(ctx,H[0],{}, {calm:true});const first=canvases;M.hero(ctx,H[0],{}, {calm:true,time:100});A.equal(canvases,first,'same still pose reused');
for(let i=0;i<140;i++)M.hero(ctx,H[i%H.length],{look:i%5}, {calm:false,pose:{swing:i*.1,walk:i*.3}});
A.ok(M.frameCacheSize()<=128,'bounded projected-pose atlas');
A.ok(draws>1000);console.log('PASS 20 original XYZ figures, seven enemy families, finite bounded mesh, joint projection, no mutation, reduced motion and cache cap');

// Fine-pointer desktop models add sculpted sections, finish and authored
// geometry while using the same rig, not subdivided copies of flat faces.
function ratio(coarse,fine,tag) {
 A.ok(fine.f.length>=coarse.f.length*1.65,tag+' detail must be substantive');
 A.ok(fine.f.length<=3600,tag+' finite desktop budget');
 A.deepEqual(Object.keys(fine.groups).sort(),Object.keys(coarse.groups).sort(),tag+' reuses rig anchors');
 for(const v of fine.v) A.ok(v.slice(0,3).every(Number.isFinite));
 for(const f of fine.f) A.ok(f.v.every(i=>i>=0&&i<fine.v.length));
 const bnd=m=>[0,1,2].map(i=>[Math.min(...m.v.map(v=>v[i])),Math.max(...m.v.map(v=>v[i]))]);
 const cb=bnd(coarse),fb=bnd(fine);
 for(let i=0;i<3;i++)for(let j=0;j<2;j++) A.ok(Math.abs(cb[i][j]-fb[i][j])<3,tag+' stable silhouette bounds '+i+' '+j);
}
for(const h of H){
 const coarse=M.model(h,{look:4}),fine=M.model(h,{look:4,high:true});
 ratio(coarse,fine,h.id);A.notEqual(coarse.id,fine.id);
 A.ok(fine.v.filter(v=>v[3]==='head').length>coarse.v.filter(v=>v[3]==='head').length*2);
 A.ok(fine.v.filter(v=>v[3]==='armR').length>coarse.v.filter(v=>v[3]==='armR').length*1.5);
 A.equal(M.model(h,{look:4,high:true}),fine,'detail tier reuses its own cached mesh');
}
for(const shape of ['blob','shroom','flyer','biped','beast','crab','eye'])ratio(M.foeMesh(shape,'#89ab65'),M.foeMesh(shape,'#89ab65',true),shape);
console.log('PASS two bounded LOD tiers for 20 companions and seven enemies, common rig and stable world bounds');

for(let i=0;i<67;i++)M.model(H[0],{high:true,cloth:'#'+i.toString(16).padStart(6,'0')});
A.ok(M.detailCacheSize()<=48,'physical detail mesh cap including outfits');A.ok(M.cacheSize()<=192);
for(const prop of ['campfire','lantern','chest']){
 const coarse=M.propMesh(prop,0),fine=M.propMesh(prop,0,true);
 A.ok(fine.f.length>coarse.f.length&&fine.high&&!coarse.high,prop+' independently detailed');
 A.ok(fine.v.every(v=>v.slice(0,3).every(Number.isFinite)));
}

// Safari without OffscreenCanvas still reuses the same full-detail projected geometry.
delete root.OffscreenCanvas;let htmlCanvases=0;root.document={createElement(tag){A.equal(tag,'canvas');htmlCanvases++;return {width:0,height:0,getContext(){return ctx;}};}};
M.hero(ctx,H[0],{high:true,cloth:'#112233'},{calm:true});let made=htmlCanvases;A.ok(made>0,'HTML canvas atlas created without OffscreenCanvas');M.hero(ctx,H[0],{high:true,cloth:'#112233'},{calm:true,time:100});A.equal(htmlCanvases,made,'HTML canvas exact pose is cached');A.ok(M.stats(H[0],{high:true}).faces>800,'detail geometry retained');A.ok(M.frameCacheSize()<=128,'same atlas cap without OffscreenCanvas');

root.document.createElement=()=>({getContext:()=>null});A.ok(M.hero(ctx,H[1],{high:true,cloth:'#445566'},{calm:true})>800,'missing raster context retains raw detail geometry');
