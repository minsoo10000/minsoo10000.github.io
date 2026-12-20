const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'C:/Users/minso/AppData/Local/Programs/Python/Python312/Lib/site-packages/playwright/driver/package');
const html=fs.readFileSync(path.join(__dirname,'../index.html'));const server=http.createServer((q,s)=>{if(q.url!=='/'){s.writeHead(404).end();return;}s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let count=0;try{for(const engine of ['chromium','webkit']){const browser=await pw[engine].launch({headless:true});try{for(const [w,h,lang] of [[320,568,'ko'],[390,844,'en'],[1280,720,'en']]){
const c=await browser.newContext({viewport:{width:w,height:h},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(lang=>{localStorage.setItem('gamebox:lang',lang);window.requestAnimationFrame=()=>0;},lang);await p.goto('http://127.0.0.1:'+server.address().port);await p.locator('#btnPlay').click();
const shots=await p.evaluate(()=>BBUI.state().shots);
await p.evaluate(()=>{const a=document.getElementById('arena'),r=a.getBoundingClientRect();function ev(type,id,x,y,primary){a.dispatchEvent(new PointerEvent(type,{pointerId:id,isPrimary:primary,pointerType:'touch',clientX:r.x+r.width*x,clientY:r.y+r.height*y,bubbles:true}));}ev('pointerdown',1,.5,.75,true);ev('pointerdown',2,.8,.4,false);ev('pointermove',2,.1,.3,false);ev('pointerup',2,.1,.3,false);});
assert.equal(await p.evaluate(()=>BBUI.state().shots),shots,'second pointer cannot fire owner drag');
await p.evaluate(()=>document.getElementById('arena').dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:1,bubbles:true})));
await p.evaluate(()=>document.getElementById('arena').dispatchEvent(new PointerEvent('pointerup',{pointerId:1,bubbles:true})));
assert.equal(await p.evaluate(()=>BBUI.state().shots),shots,'lost capture cancels');
await p.locator('body').click({position:{x:1,y:1}});await p.keyboard.press('ArrowLeft');await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>BBUI.state().shots),shots+1,'keyboard remains usable');
// Pause must own focus and not be replaced by the pending post-volley upgrade presentation.
await p.evaluate(()=>{const s=BBUI.state();s.phase='pick';s.offer=['power','more','heart'];s.offerKind=null;});await p.locator('#btnPause').click();const saved=await p.evaluate(()=>JSON.stringify(BBUI.state()));await p.evaluate(()=>BBUI.showPick());assert(await p.locator('#pause').evaluate(e=>e.classList.contains('on')));assert.equal(await p.evaluate(()=>JSON.stringify(BBUI.state())),saved);await p.locator('#btnResume').click();assert(await p.locator('#pick').evaluate(e=>e.classList.contains('on')),'resume restores pending upgrade');
await p.evaluate(()=>BBUI.show('settings'));
const old=await p.evaluate(()=>JSON.stringify(BBUI.data()));
await p.evaluate(()=>{window.__originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('quota');};});
const backup=await p.evaluate(()=>JSON.stringify({data:{[BBS.KEY]:JSON.stringify(Object.assign(BBS.defaults(),{candy:999}))}}));
await p.locator('#restoreFile').setInputFiles({name:'progress.json',mimeType:'application/json',buffer:Buffer.from(backup)});await p.waitForFunction(()=>document.getElementById('backupMsg').textContent.includes('현재')||document.getElementById('backupMsg').textContent.includes('Cannot'),null,{polling:25,timeout:5000});
assert.equal(await p.evaluate(()=>JSON.stringify(BBUI.data())),old,'failed persistence cannot replace current memory');assert.equal(await p.locator('#restoreFile').inputValue(),'','same file can be retried');
await p.evaluate(()=>{Storage.prototype.setItem=window.__originalSet;});await p.locator('#restoreFile').setInputFiles({name:'progress.json',mimeType:'application/json',buffer:Buffer.from(backup)});await p.waitForFunction(()=>BBUI.data().candy===999,null,{polling:25,timeout:5000});
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);await c.close();console.log('PASS',engine,w,lang);count++;
}}finally{await browser.close()}}console.log('PASS reliability actual browser lanes',count)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
