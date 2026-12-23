'use strict';
// Normal Game Box navigation and shipped touch controls; new isolated browser profiles only.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(process.env.SITE_ROOT||path.join(__dirname,'../../..')),out=process.env.EVIDENCE_DIR;if(out)fs.mkdirSync(out,{recursive:true});
const host=http.createServer((q,r)=>{try{let f=path.join(root,new URL(q.url,'http://fixture').pathname);if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('content-type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});
async function pic(p,id,label){
 const v=await p.evaluate(async id=>{let previous='',stable=0,last;const until=Date.now()+20000;
  while(Date.now()<until){await new Promise(r=>requestAnimationFrame(r));const c=document.getElementById(id),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();let n=0;
   for(let i=0;i<d.length;i+=4){if(d[i+3]>250)n++;if(i%64===0)colors.add(d[i]<<16|d[i+1]<<8|d[i+2])}
   last={on:IA3.on,frames:IA3.stage&&IA3.stage.frames,opaque:n/(d.length/4),colors:colors.size,w:c.width,h:c.height};const key=[last.w,last.h,last.on].join(':');
   stable=last.opaque>.97&&last.colors>150?(key===previous?stable+1:1):0;previous=key;if(stable>=2)return last;
  }throw Error('ordinary game paint never visible '+JSON.stringify(last));
 },id);
 if(out)await p.locator('#'+id).screenshot({path:path.join(out,label+'.png')});A.ok(v.opaque>.97&&v.colors>150,'world not only health bars '+label+' '+JSON.stringify(v));return v;
}
async function ready(p){await p.waitForFunction(()=>window.IAUI&&document.querySelector('#titleGo')&&IAUI.open()==='ovTitle',null,{timeout:45000})}
const snapshot=p=>p.evaluate(()=>JSON.stringify(IAUI.G().b));
(async()=>{await new Promise(r=>host.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+host.address().port;let count=0;try{for(const en of(process.env.BROWSERS||'chromium,webkit').split(',')){const forced=en==='chromium'&&process.env.FORCE_3D==='1',b=await pw[en].launch({headless:true,...(forced?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}:{})});try{
for(const[w,h,dpr]of(forced?[[390,844,1]]:[[320,568,1],[390,844,2],[1280,800,1],[844,390,1]])){
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:true,locale:'ko-KR'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const label=en+'-'+w;try{
 await p.goto(url+'/games/');await p.locator('a[href="idle-adventure/index.html"]').first().click();await ready(p);if(forced){await p.goto(p.url()+'?3d=1');await ready(p)}if(en==='webkit'||forced)await p.waitForFunction(()=>IA3.on,null,{timeout:45000});await pic(p,'titleScene',label+'-title');await p.locator('#titleGo').tap();await p.waitForFunction(()=>IAUI.G()?.b&&!IAUI.open());const v=await pic(p,'scene',label+'-first');if(en==='webkit'||forced)A.equal(v.on,true);
 await p.waitForFunction(()=>IAUI.G().b.phase==='fight',null,{timeout:20000});await pic(p,'scene',label+'-fight');
 await p.locator('.dock [data-sheet=party]').tap();await p.waitForFunction(()=>IAUI.open()==='ovSheet');await p.locator('#ovSheet [data-act=close]').tap();await p.waitForFunction(()=>!IAUI.open());
 await p.locator('#btnSettings').tap();await p.waitForFunction(()=>IAUI.open()==='ovSettings');await p.waitForTimeout(100);const paused=await snapshot(p);await p.waitForTimeout(100);A.equal(await snapshot(p),paused,'ordinary paused render cannot step the battle');
 await p.setViewportSize({width:h,height:w});await pic(p,'scene',label+'-rotated');A.equal(await snapshot(p),paused,'rotation cannot change battle');await p.setViewportSize({width:w,height:h});await pic(p,'scene',label+'-upright');
 if(w===390&&(en==='webkit'||forced)){A.equal(await p.evaluate(()=>{window.__loss=IA3.stage.renderer.getContext().getExtension('WEBGL_lose_context');return!!window.__loss}),true);await p.evaluate(()=>__loss.loseContext());await p.waitForFunction(()=>!IA3.on);await pic(p,'scene',label+'-lost');A.equal(await snapshot(p),paused);await p.evaluate(()=>__loss.restoreContext());await p.waitForFunction(()=>IA3.on,null,{timeout:45000});await pic(p,'scene',label+'-recovered');A.equal(await snapshot(p),paused)}
 // Pixel/raw pause checks above cannot prove that a screenshot hidden by Settings is visible.
 // Close that overlay normally, capture the actual field and both resized orientations, then pause again.
 await p.locator('#ovSettings [data-act=close]').tap();await p.waitForFunction(()=>!IAUI.open());await pic(p,'scene',label+'-visible-after-recovery');
 await p.setViewportSize({width:h,height:w});await pic(p,'scene',label+'-visible-rotated');await p.setViewportSize({width:w,height:h});await pic(p,'scene',label+'-visible-upright');
 await p.locator('#btnSettings').tap();await p.waitForFunction(()=>IAUI.open()==='ovSettings');
 const checkpoint=await p.evaluate(()=>{const d=IAUI.d();return{gold:d.gold,embers:d.embers,heroes:d.heroes,party:d.party,best:d.best,cur:d.cur,returns:d.returns}});
 await p.locator('#btnLobby').tap();await ready(p);await pic(p,'titleScene',label+'-lobby');await p.reload();await p.waitForFunction(()=>window.IAUI&&IAUI.G()?.b&&IAUI.d().started&&!IAUI.open(),null,{timeout:45000});if(en==='webkit'||forced)await p.waitForFunction(()=>IA3.on,null,{timeout:45000});await p.locator('#btnSettings').tap();await p.waitForFunction(()=>IAUI.open()==='ovSettings');
 const restored=await p.evaluate(()=>{const d=IAUI.d();return{gold:d.gold,embers:d.embers,heroes:d.heroes,party:d.party,best:d.best,cur:d.cur,returns:d.returns}});A.deepEqual(restored.heroes,checkpoint.heroes);A.deepEqual(restored.party,checkpoint.party);A.equal(restored.returns,checkpoint.returns);A.ok(restored.gold>=checkpoint.gold&&restored.embers>=checkpoint.embers&&restored.best>=checkpoint.best&&restored.cur>=checkpoint.cur);await pic(p,'scene',label+'-restored');
 A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));A.deepEqual(errors,[]);if(out)await p.screenshot({path:path.join(out,label+'-page.png')});console.log('PASS actual GameBox/title/fight/partyTouch/pause/rotation/recovery/lobby/restore',label,v);count++;
 }finally{await c.close()}
}
 const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'}),p=await c.newPage(),asks=[],errors=[];p.on('request',r=>asks.push(r.url()));p.on('pageerror',e=>errors.push(e.message));try{await p.goto(url+'/games/idle-adventure/?flat');await ready(p);await pic(p,'titleScene',en+'-flat-title');await p.locator('#titleGo').tap();await p.waitForFunction(()=>IAUI.G()?.b&&!IAUI.open());await pic(p,'scene',en+'-flat-reduced');A.equal(await p.evaluate(()=>IA3.on),false);A.equal(asks.some(u=>/\/3d\/g3d\.js/.test(u)),false);A.deepEqual(errors,[]);count++;console.log('PASS explicit flat/reduced',en)}finally{await c.close()}
}finally{await b.close()}}console.log('PASS presentation journeys',count)}finally{await new Promise(r=>host.close(r))}})().catch(e=>{console.error(e);host.close();process.exitCode=1});
