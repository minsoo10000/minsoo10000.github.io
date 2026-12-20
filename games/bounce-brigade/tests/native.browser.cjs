// Optional native-browser gate: PLAYWRIGHT_PATH may point to an existing playwright-core installation.
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const GAME='bounce-brigade', B=GAME==='bounce-brigade', root=path.resolve(__dirname,'..'), base=process.env.NATIVE_BASE||'37ae8d3892ed99aad4710ba945ed7c7f18569376';
const out=process.env.NATIVE_EVIDENCE||path.resolve(root,'../../../native-a-evidence');fs.mkdirSync(out,{recursive:true});
const versions={after:fs.readFileSync(path.join(root,'index.html')),before:cp.execFileSync('git',['show',base+':games/'+GAME+'/index.html'],{cwd:root})};
const server=http.createServer((q,s)=>{const v=q.url.split(/[/?]/)[1];if(v==='host'){s.setHeader('Content-Type','text/html; charset=utf-8');return s.end('<!doctype html><iframe title="Game" sandbox="allow-scripts allow-same-origin" allow="fullscreen" style="display:block;width:960px;height:540px;border:0" src="/after"></iframe>');}if(versions[v]){s.setHeader('Content-Type','text/html; charset=utf-8');return s.end(versions[v]);}s.writeHead(404).end();});
const url=v=>'http://127.0.0.1:'+server.address().port+'/'+v;
async function visual(browser,engine,w,h,v){
 const c=await browser.newContext({viewport:{width:w,height:h},locale:'en-US',deviceScaleFactor:1,reducedMotion:'reduce'}),p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{Math.random=()=>.315;window.__raf=[];window.requestAnimationFrame=f=>{window.__raf.push(f);return window.__raf.length;};localStorage.setItem('gamebox:lang','en');});
 await p.goto(url(v));if(B)await p.evaluate(()=>{BBUI.data().run={key:BB.balancedJourneyKey(1,BB.BASE_POOL),log:'',journey:true};});await p.locator('#btnPlay').click();
 await p.evaluate(()=>{for(let i=0;i<420;i++){const q=window.__raf.splice(0);q.forEach(f=>f(1000+i*33));}});await p.waitForTimeout(950);
 await p.screenshot({path:path.join(out,GAME+'-'+v+'-'+engine+'-'+w+'.png')});
 const state=await p.evaluate(B=>{const s=(B?BBUI:EKUI).state();return {key:s.key,log:s.log,score:s.score,hp:s.hp,stage:s.stage,wave:s.wave,shots:s.shots};},B);
 fs.writeFileSync(path.join(out,GAME+'-'+v+'-'+engine+'-'+w+'-state.json'),JSON.stringify(state));
 if(v==='after')assert.deepEqual(JSON.parse(JSON.stringify(state)),JSON.parse(fs.readFileSync(path.join(out,GAME+'-before-'+engine+'-'+w+'-state.json'),'utf8')),'same-frame simulation remains exact');
 assert.deepEqual(errors,[]);await c.close();
}
async function iframeLane(browser,engine){
 const context=await browser.newContext({viewport:{width:990,height:575},reducedMotion:'reduce'}),p=await context.newPage();const errors=[];p.on('pageerror',x=>errors.push(x.message));
 await p.goto(url('host'));const host=p.frameLocator('iframe');
 await host.locator('#btnPlay').click();await host.locator('#btnPause').click();
 assert.equal(await host.locator('#pause').getAttribute('aria-modal'),'true');
 assert(await host.locator('#play').evaluate(el=>el.inert));
 assert.equal(await host.locator('#pause').evaluate(el=>el.ownerDocument.activeElement.id),'btnResume');
 for(const k of ['Tab','Tab','Tab','Tab','Tab','Tab','Tab','Tab','Shift+Tab','Shift+Tab']){
  await p.keyboard.press(k);assert(await host.locator('#pause').evaluate(el=>el.contains(el.ownerDocument.activeElement)),k+' remains in pause menu');
 }
 await host.locator('#pauseSound').press('Enter');
 await p.keyboard.press('Escape');
 assert(!await host.locator('#play').evaluate(el=>el.inert));
 assert.equal(await host.locator('#play').evaluate(el=>el.ownerDocument.activeElement.id),'btnPause');
 assert.deepEqual(errors,[]);await context.close();console.log('PASS',GAME,engine,'960x540 hosted iframe modal focus');
}
async function lane(browser,engine,w,h,lang){
 const c=await browser.newContext({viewport:{width:w,height:h},locale:lang,hasTouch:w<500,reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(lang=>localStorage.setItem('gamebox:lang',lang.slice(0,2)),lang);await p.goto(url('after'));
 // A keyboard-only player can depart directly. Then pause without reloading or losing the run.
 await p.locator('body').click({position:{x:1,y:1}});await p.keyboard.press('Enter');
 await p.waitForFunction(B=>B?!!BBUI.state():!!EKUI.state(),B);
 await p.locator('#btnPause').click();
 const snapshot=await p.evaluate(B=>JSON.stringify(B?BBUI.state():EKUI.state()),B);await p.waitForTimeout(120);
 assert.equal(await p.evaluate(B=>JSON.stringify(B?BBUI.state():EKUI.state()),B),snapshot,'pause freezes actual simulation');
 for(const id of ['#btnResume','#pauseSound',B?'#pauseMotion':'#pauseNums','#btnHome']){
   const q=p.locator(id);await q.scrollIntoViewIfNeeded();const b=await q.boundingBox();assert(b&&b.width>=44&&b.height>=44,id+' target');
   assert(b.x>=0&&b.x+b.width<=w+1,id+' fits');
 }
 if(w===320||w===960)await p.screenshot({path:path.join(out,GAME+'-menu-'+engine+'-'+w+'.png')});
 const before=await p.evaluate(B=>({sound:(B?BBUI:EKUI).data().sound,option:B?BBUI.data().motion:EKUI.data().nums,key:(B?BBUI:EKUI).state().key,log:JSON.stringify((B?BBUI:EKUI).state().log)}),B);
 await p.locator('#pauseSound').click();await p.locator(B?'#pauseMotion':'#pauseNums').click();
 const changed=await p.evaluate(B=>({sound:(B?BBUI:EKUI).data().sound,option:B?BBUI.data().motion:EKUI.data().nums,key:(B?BBUI:EKUI).state().key,log:JSON.stringify((B?BBUI:EKUI).state().log)}),B);
 assert.equal(changed.sound,!before.sound);assert.equal(changed.option,!before.option);assert.equal(changed.key,before.key);assert.equal(changed.log,before.log,'settings do not write run actions');
 // Focused setting controls own Enter/Space; they must not fire a gameplay action.
 await p.locator('#pauseSound').focus();await p.keyboard.press('Enter');assert.equal(await p.evaluate(B=>JSON.stringify((B?BBUI:EKUI).state().log),B),before.log);
 await p.keyboard.press('Escape');assert(!(await p.locator('#pause').evaluate(e=>e.classList.contains('on'))),'Esc resumes even after using menu');
 if(B){await p.locator('body').click({position:{x:1,y:1}});await p.keyboard.press('ArrowLeft');await p.keyboard.press('Enter');await p.waitForFunction(()=>BBUI.state().shots===1);await p.locator('#btnPause').click();}
 else {await p.locator('#btnPause').click();}
 const run=await p.evaluate(B=>({key:(B?BBUI:EKUI).state().key,log:JSON.stringify((B?BBUI:EKUI).state().log)}),B);
 await p.locator('#btnHome').click();await p.reload();await p.locator('#btnPlay').click();
 const resumed=await p.evaluate(B=>({key:(B?BBUI:EKUI).state().key,log:JSON.stringify((B?BBUI:EKUI).state().log),sound:(B?BBUI:EKUI).data().sound,option:B?BBUI.data().motion:EKUI.data().nums}),B);
 assert.equal(resumed.key,run.key);assert.equal(resumed.log,run.log);assert.equal(resumed.sound,before.sound);assert.equal(resumed.option,!before.option);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');assert.deepEqual(errors,[]);
 await c.close();return {GAME,engine,w,h,lang};
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const results=[];try{for(const engine of ['chromium','webkit']){const browser=await pw[engine].launch({headless:true});try{
 for(const [w,h,l] of [[320,568,'ko-KR'],[390,844,'en-US'],[960,540,'en-US'],[1280,720,'ko-KR']]){results.push(await lane(browser,engine,w,h,l));console.log('PASS',GAME,engine,w,h,l);}
 await iframeLane(browser,engine);
 for(const [w,h]of [[390,844],[1280,720]])for(const v of ['before','after'])await visual(browser,engine,w,h,v);
 }finally{await browser.close();}}fs.writeFileSync(path.join(out,GAME+'-results.json'),JSON.stringify(results,null,2));}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
