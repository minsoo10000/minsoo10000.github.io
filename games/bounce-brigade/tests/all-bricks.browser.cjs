// Real GameBox entry + UI flow, and explicitly-labelled synthetic late-stage edge scenes.
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),A=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),B=require('../src/engine.js'),bot=require('../tools/bot.js'),root=path.resolve(__dirname,'../../..');
const server=http.createServer((q,r)=>{try{let f=path.resolve(root,'.'+new URL(q.url,'http://x').pathname);if(!f.startsWith(root+path.sep))throw 0;if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html; charset=utf-8');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end();}});
const state=p=>p.evaluate(()=>JSON.parse(JSON.stringify(BBUI.state(),(k,v)=>k==='grid'?undefined:v)));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;try{for(const engine of ['chromium','webkit']){const browser=await pw[engine].launch({headless:true});try{for(const [width,height]of [[390,844],[1280,800]]){
 const c=await browser.newContext({viewport:{width,height},hasTouch:width<500,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{localStorage.setItem('gamebox:lang','ko');window.requestAnimationFrame=()=>0;});
 await p.goto(base+'/games/');await p.locator('a[href*="bounce-brigade/"]').first().click();await p.locator('#btnPlay').click();await p.evaluate(()=>BBUI.tick());A.ok((await state(p)).allBricks);A.match(await p.locator('#bossReadout').innerText(),/벽돌·상자/);
 // A genuine pointer shot through the shipped arena handler.
 const box=await p.locator('#arena').boundingBox();if(width<500)await p.touchscreen.tap(box.x+box.width*.4,box.y+box.height*.3);else await p.mouse.click(box.x+box.width*.4,box.y+box.height*.3);A.equal((await state(p)).shots,1);await p.evaluate(()=>{BB.runVolley(BBUI.state());BBUI.tick();});
 // Subsequent automated aims use the actual public UI aim path and actual engine physics.
 let seed=7;const rnd=()=>((seed=(Math.imul(seed,1103515245)+12345)>>>0)/4294967296);let g=0;
 while((await state(p)).stageNo===1&&g++<45){const s=await state(p);if(s.phase==='pick'){A.equal(B.bricksLeft(s),0);await p.evaluate(()=>BBUI.pick(0));await p.waitForTimeout(100);}else if(s.over)break;else await p.evaluate(k=>BBUI.aim(k),bot.chooseAim(s,'careful',rnd));}
 A.equal((await state(p)).stageNo,2,'real all-clear leads to stage two');A.ok((await state(p)).allBricks);A.ok(await p.evaluate(()=>BBUI.data().stageStars[1]>0));
 const before=await p.evaluate(()=>JSON.stringify(BB.summary(BBUI.state())));await p.reload();await p.locator('#btnPlay').click();A.equal(await p.evaluate(()=>JSON.stringify(BB.summary(BBUI.state()))),before,'reload exact new rule progress');
 await p.locator('#btnPause').click();const paused=JSON.stringify(await state(p));await p.locator('#btnResume').click();A.equal(JSON.stringify(await state(p)),paused);
 // Synthetic single-crate leftover: no hit must not grant success/coins or erase the crate.
 await p.evaluate(()=>{const s=BBUI.state();s.ents=[{id:999,t:'crate',col:0,row:5,w:1,h:1,hp:10000,max:10000,shield:0,frozen:0,skip:0}];s.spawnLeft=0;s.bossDue=0;s.balls=1;s.bl={};s.specials=[];s.res={};s.lx=180;BB.rebuild(s);BBUI.aim(90);BBUI.tick();});
 A.equal(B.bricksLeft(await state(p)),1);A.equal((await state(p)).phase,'aim');A.match(await p.locator('#bossReadout').innerText(),/1개 남음/);A.equal(await p.locator('#result').evaluate(e=>e.classList.contains('on')),false);
 A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
 const read=await p.locator('#bossReadout').boundingBox();A.ok(read&&read.x>=0&&read.x+read.width<=width+1,'remaining count visible');
 if(process.env.BB_SCREENSHOT_DIR&&engine==='webkit'&&width===390)await p.screenshot({path:path.join(process.env.BB_SCREENSHOT_DIR,'bounce-allclear-mobile.png')});
 // Last brick is removed by real damage/physics, never by the clear predicate.
 await p.evaluate(()=>{const s=BBUI.state(),e=s.ents[0];e.col=7;e.row=5;e.hp=e.max=1;s.lx=180;BB.rebuild(s);BBUI.aim(90);});
 A.equal(B.bricksLeft(await state(p)),0);A.equal((await state(p)).phase,'pick');
 // A floor hit with one remaining heart is failure even when it is the last brick.
 await p.evaluate(()=>{const s=BBUI.state();s.phase='aim';s.offer=null;s.endPick=0;s.ents=[{id:1001,t:'slime',col:0,row:19,w:1,h:1,hp:10000,max:10000,shield:0,frozen:0,skip:0}];s.hearts=1;s.lx=180;s.balls=1;s.bl={};s.res={};BB.rebuild(s);BBUI.tick();});
 A.match(await p.locator('#volleyReadout').innerText(),/하트를 잃어요/);await p.evaluate(()=>BBUI.aim(90));
 await p.waitForTimeout(1100);A.equal((await state(p)).cause,'out');A.equal(B.bricksLeft(await state(p)),1);A.equal(await p.locator('#result').evaluate(e=>e.classList.contains('on')),true);A.doesNotMatch(await p.locator('#resTitle').innerText(),/완료|통과|클리어/);
 await p.locator('#btnAgain').click();A.equal((await state(p)).stageNo,1);A.ok((await state(p)).allBricks);
 A.deepEqual(errors,[]);console.log('PASS GameBox all-clear/new journey/reload/last-crate/failure/restart',engine,width,height);await c.close();
 // Real legacy checkpoint, not a fabricated board: it resumes its original key/log without reset.
 const old=await browser.newContext({viewport:{width,height},serviceWorkers:'block'}),op=await old.newPage();await op.addInitScript(()=>{window.requestAnimationFrame=()=>0;localStorage.setItem('gamebox:lang','ko');});const k=B.partyJourneyKey(2,B.BASE_POOL,{}),s=B.newGame(k);B.shoot(s,90);
 await op.goto(base+'/games/bounce-brigade/');await op.evaluate(run=>{const d=BBS.defaults();d.run=run;localStorage.setItem(BBS.KEY,JSON.stringify(d));},{key:k,log:s.log.join(''),journey:true});await op.reload();A.match(await op.locator('#resumeBox').innerText(),/이전 규칙/);await op.locator('#btnPlay').click();await op.evaluate(()=>BBUI.tick());A.equal((await state(op)).key,k);A.equal((await state(op)).allBricks,undefined);A.deepEqual(B.summary(await state(op)),B.summary(s));A.match(await op.locator('#bossReadout').innerText(),/이전 규칙/);await old.close();
}}finally{await browser.close();}}}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
