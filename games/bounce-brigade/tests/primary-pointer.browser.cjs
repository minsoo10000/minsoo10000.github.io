'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),A=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../../..');
const server=http.createServer((q,r)=>{try{let f=path.resolve(root,'.'+new URL(q.url,'http://x').pathname);if(!f.startsWith(root+path.sep))throw 0;if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html; charset=utf-8');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{for(const engine of ['chromium','webkit']){
const browser=await pw[engine].launch({headless:true});try{for(const [width,height] of [[390,844],[1280,800]]){
const c=await browser.newContext({viewport:{width,height},hasTouch:width<500,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(()=>{localStorage.setItem('gamebox:lang','ko');window.requestAnimationFrame=()=>0;});
await p.goto('http://127.0.0.1:'+server.address().port+'/games/');await p.locator('a[href*="bounce-brigade/"]').first().click();await p.locator('#btnPlay').click();
const arena=p.locator('#arena'),r=await arena.boundingBox(),x=r.x+r.width*.5,y=r.y+r.height*.4,shots=await p.evaluate(()=>BBUI.state().shots);
await p.mouse.click(x,y,{button:'right'});A.equal(await p.evaluate(()=>BBUI.state().shots),shots,'right-click must not launch a volley');
await p.mouse.click(x,y,{button:'middle'});A.equal(await p.evaluate(()=>BBUI.state().shots),shots,'middle-click must not launch a volley');
await p.mouse.move(x,y);await p.mouse.down();await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.mouse.up();
A.equal(await p.evaluate(()=>BBUI.state().shots),shots,'focus loss cancels a held aim without firing on return');
if(width<500)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
A.equal(await p.evaluate(()=>BBUI.state().shots),shots+1,'primary tap/click launches one volley');
await p.locator('#btnPause').click();const paused=await p.evaluate(()=>JSON.stringify(BBUI.state()));await p.locator('#btnResume').click();A.equal(await p.evaluate(()=>JSON.stringify(BBUI.state())),paused,'pause/resume preserves volley');
A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));A.deepEqual(errors,[]);console.log('PASS primary pointer flow',engine,width,height);await c.close();
}}finally{await browser.close();}}}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
