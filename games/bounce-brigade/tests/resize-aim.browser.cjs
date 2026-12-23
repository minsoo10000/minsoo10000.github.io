'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),A=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(process.env.SITE_ROOT||path.join(__dirname,'../../..'));
const server=http.createServer((q,r)=>{try{let f=path.resolve(root,'.'+new URL(q.url,'http://x').pathname);if(!f.startsWith(root+path.sep))throw 0;if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html; charset=utf-8');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let failures=0;try{for(const engine of ['chromium','webkit']){
const browser=await pw[engine].launch({headless:true});try{for(const [width,height,nextWidth,nextHeight] of [[390,844,844,390],[1280,800,900,700]]){
const c=await browser.newContext({viewport:{width,height},hasTouch:width<500,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
try{
await p.goto('http://127.0.0.1:'+server.address().port+'/games/');await p.locator('a[href*="bounce-brigade/"]').first().click();await p.locator('#btnPlay').click();
const arena=p.locator('#arena');await p.waitForFunction(()=>BBUI.state()?.phase==='aim' && document.querySelector('#arena').width>0);
const before=await p.evaluate(()=>({shots:BBUI.state().shots,raw:JSON.stringify(localStorage)}));const r=await arena.boundingBox(),x=r.x+r.width*.5,y=r.y+r.height*.35;
await p.mouse.move(x,y);await p.mouse.down();
await p.setViewportSize({width:nextWidth,height:nextHeight});
await p.waitForFunction(({w,h})=>innerWidth===w&&innerHeight===h,{w:nextWidth,h:nextHeight});
await p.waitForFunction(({w,h})=>{const r=document.getElementById('arena').getBoundingClientRect();return r.width!==w||r.height!==h;},{w:r.width,h:r.height});
await p.mouse.up();
const after=await p.evaluate(()=>({shots:BBUI.state().shots,raw:JSON.stringify(localStorage)}));
console.log(engine,width,'before',before.shots,'after',after.shots);
A.equal(after.shots,before.shots,'resize must cancel pending aim without launching');
A.equal(after.raw,before.raw,'resize must not save a volley');
const rr=await arena.boundingBox(),xx=rr.x+rr.width*.5,yy=rr.y+rr.height*.35;
if(width<500)await p.touchscreen.tap(xx,yy);else await p.mouse.click(xx,yy);
A.equal(await p.evaluate(()=>BBUI.state().shots),before.shots+1,'new aim after resize fires exactly once');
const run=await p.evaluate(()=>JSON.parse(localStorage.getItem(BBS.KEY)).run);
await p.reload();await p.locator('#btnPlay').click();
A.equal(await p.evaluate(()=>BBUI.state().shots),before.shots+1,'reload resumes the deliberately fired volley');
A.equal(await p.evaluate(()=>BBUI.state().key),run.key,'same run survives reload');
A.equal(await p.evaluate(()=>BBUI.state().log.join('')),run.log,'same run log survives reload');
A.deepEqual(errors,[]);console.log('PASS',engine,width);
}catch(e){failures++;console.error(e);}finally{await c.close();}
}}finally{await browser.close();}}}finally{server.close();}if(failures)process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1;});
