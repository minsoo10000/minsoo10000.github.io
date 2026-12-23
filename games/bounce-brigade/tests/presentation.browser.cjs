'use strict';
// Real browsers, normal RAF and shipped input handlers; no forced engine steps or manual render calls.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(process.env.SITE_ROOT||path.join(__dirname,'../../..')),evidence=process.env.EVIDENCE_DIR;
if(evidence)fs.mkdirSync(evidence,{recursive:true});
const s=http.createServer((q,r)=>{try{let f=path.join(root,new URL(q.url,'http://fixture').pathname);if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function picture(p,id,label){
 // Input and ResizeObserver may resize a backing canvas before its next normal paint.
 await frames(p);
 const v=await p.evaluate(id=>{const c=document.getElementById(id),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let opaque=0,colors=new Set();for(let i=0;i<d.length;i+=4){if(d[i+3]>250)opaque++;if(i%64===0)colors.add((d[i]<<16)|(d[i+1]<<8)|d[i+2]);}return{on:BB3.on,frames:BB3.stage&&BB3.stage.frames,opaque:opaque/(d.length/4),colors:colors.size,w:c.width,h:c.height}},id);
 if(evidence)await p.locator('#'+id).screenshot({path:path.join(evidence,label+'.png')});
 A.ok(v.colors>150,label+' needs real scenery, not just labels '+JSON.stringify(v));
 if(v.on)A.ok(v.opaque>.98,label+' needs the full 3D scene on the shown canvas '+JSON.stringify(v));
 else A.ok(v.opaque>.08,label+' 2D fallback keeps its existing foreground '+JSON.stringify(v));
 return v;
}
async function ready(p){await p.waitForFunction(()=>window.BBUI&&document.querySelector('#title').classList.contains('on'),null,{timeout:45000});}
async function play(p){await p.locator('#btnPlay').click();await p.waitForFunction(()=>BBUI.state()&&document.querySelector('#play').classList.contains('on'),null,{timeout:30000});await frames(p);}
async function snap(p){return p.evaluate(()=>JSON.stringify(BB.summary(BBUI.state())));}
(async()=>{await new Promise(r=>s.listen(0,'127.0.0.1',r));let n=0;try{for(const en of (process.env.BROWSERS||'chromium,webkit').split(',')){
 const forced=en==='chromium'&&process.env.FORCE_3D==='1',b=await pw[en].launch({headless:true,...(forced?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}:{})});
 try{const views=forced?[[390,844,1]]:[[320,568,1],[390,844,2],[1280,800,1],[844,390,1]];
 for(const [width,height,dpr]of views){const c=await b.newContext({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:true,locale:'ko-KR'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});const label=en+'-'+width;try{
 await p.goto('http://127.0.0.1:'+s.address().port+'/games/');await p.locator('a[href="bounce-brigade/index.html"]').first().click();await ready(p);
 // Software GL is an explicit opt-in in the real kernel; browser launch flags alone cannot enable it.
 if(forced){await p.goto(p.url()+'?3d=1');await ready(p);}
 if(en==='webkit'||forced)await p.waitForFunction(()=>window.BB3&&BB3.on,null,{timeout:45000});await frames(p);await picture(p,'titleArt',label+'-title');
 await play(p);await p.waitForTimeout(500);const pic=await picture(p,'arena',label+'-fresh');if(en==='webkit'||forced)A.equal(pic.on,true);
 A.ok(await p.evaluate(()=>BBUI.state().allBricks),'existing all-bricks rule unchanged');A.ok(await p.evaluate(()=>BBUI.state().ents.length>90),'actual first board');
 const before=await snap(p);await p.locator('#btnPause').click();await p.waitForTimeout(100);A.equal(await snap(p),before);await p.locator('#btnResume').click();
 // Touch the displayed field, not a synthetic aim API. Mouse down also exposes the live aim overlay.
 const box=await p.locator('#arena').boundingBox();await p.mouse.move(box.x+box.width*.4,box.y+box.height*.35);await p.mouse.down();await frames(p);await picture(p,'arena',label+'-aim');await p.mouse.up();
 await p.waitForFunction(()=>BBUI.state().shots===1,null,{timeout:5000});await p.waitForTimeout(200);await picture(p,'arena',label+'-flying');
 await p.locator('#btnSpeed').click();await p.locator('#btnSpeed').click();await p.waitForFunction(()=>BBUI.state().phase!=='fly',null,{timeout:45000});A.equal(await p.evaluate(()=>BBUI.state().shots),1);
 const saved=await snap(p);await p.locator('#btnPause').click();await p.locator('#btnHome').click();await p.reload();await ready(p);if(en==='webkit'||forced)await p.waitForFunction(()=>BB3.on,null,{timeout:45000});await play(p);A.equal(await snap(p),saved,'reload preserves real first volley');await picture(p,'arena',label+'-restored');
 const rs=await snap(p);await p.setViewportSize({width:height,height:width});await p.waitForTimeout(250);await frames(p);await picture(p,'arena',label+'-rotated');A.equal(await snap(p),rs,'rotation does not touch engine state');await p.setViewportSize({width,height});await p.waitForTimeout(250);
 if(width===390&&(en==='webkit'||forced)){
  A.equal(await p.evaluate(()=>{window.__presentationLoss=BB3.stage.renderer.getContext().getExtension('WEBGL_lose_context');return !!window.__presentationLoss}),true);
  await p.evaluate(()=>window.__presentationLoss.loseContext());await p.waitForFunction(()=>!BB3.on,null,{timeout:10000});await frames(p);await picture(p,'arena',label+'-lost');A.equal(await snap(p),rs);
  await p.evaluate(()=>window.__presentationLoss.restoreContext());await p.waitForFunction(()=>BB3.on&&BB3.stage.frames>0,null,{timeout:45000});await frames(p);await picture(p,'arena',label+'-recovered');A.equal(await snap(p),rs);
 }
 await p.locator('#btnPause').click();await p.locator('#pauseMotion').click();await p.locator('#btnResume').click();await frames(p);await picture(p,'arena',label+'-reduced');A.equal(await snap(p),rs);
 A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');if(evidence)await p.screenshot({path:path.join(evidence,label+'-page.png')});A.deepEqual(errors,[]);console.log('PASS actual GameBox/title/play/aim/shot/restore/rotation/recovery/reduced',label,pic);n++;
 }finally{await c.close()}}
 // Explicit compatibility mode must remain 2D without loading the shared GL kernel.
 const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true}),p=await c.newPage(),asks=[],errors=[];p.on('request',r=>asks.push(r.url()));p.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});try{await p.goto('http://127.0.0.1:'+s.address().port+'/games/bounce-brigade/?flat');await ready(p);await frames(p);await picture(p,'titleArt',en+'-flat-title');await play(p);await frames(p);A.equal(await p.evaluate(()=>BB3.on),false);await picture(p,'arena',en+'-flat-arena');A.equal(asks.some(u=>/\/3d\/g3d\.js/.test(u)),false);A.deepEqual(errors,[]);n++;console.log('PASS explicit 2D fallback',en)}finally{await c.close()}
 }finally{await b.close()}}
 console.log('PASS presentation browser journeys',n);
 }finally{await new Promise(r=>s.close(r))}})().catch(e=>{console.error(e);s.close();process.exitCode=1});
