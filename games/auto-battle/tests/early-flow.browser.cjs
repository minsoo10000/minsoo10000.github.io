'use strict';
// Targeted real-engine UI fixtures. Timers are held to inspect telegraphs precisely;
// this does not claim a natural-speed playtest or a physical iPhone test.
const A=require('node:assert/strict'),fs=require('fs'),http=require('http'),path=require('path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),file=path.join(__dirname,'../index.html');
const root=path.resolve(__dirname,'../../..');
const host=http.createServer((q,r)=>{const u=new URL(q.url,'http://fixture').pathname,f=path.join(root,u.slice(1)+(u.endsWith('/')?'index.html':''));try{r.setHeader('content-type',f.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});
(async()=>{await new Promise(r=>host.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+host.address().port+'/games/auto-battle/';
try{for(const engine of (process.env.BROWSERS||'chromium,webkit').split(',')){
 const b=await pw[engine].launch({headless:true,...(engine==='chromium'&&process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
 try{for(const [width,height,lang] of [[390,844,'ko-KR'],[1280,800,'en-US'],[320,568,'en-US']]){
 const c=await b.newContext({viewport:{width,height},locale:lang,reducedMotion:'reduce',hasTouch:width<500}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
 await p.addInitScript(()=>{window.requestAnimationFrame=f=>(window.__frame=f,1);window.redraw=()=>{window.__ts=(window.__ts||0)+1;window.__frame?.(window.__ts)};});
 await p.goto(origin);await p.locator('#btnPlay').click();
 await p.evaluate(()=>{const s=EKUI.state();s.phase='fight';s.flareCd=0;s.enemies=[];s.warns=[];s.foeShots=[];window.redraw()});
 A.match(await p.locator('#flareTime').textContent(),/준비|Ready/);await p.locator('#btnFlare').click();A.match(await p.locator('#toast').textContent(),/가까운 적도 없|No telegraphed attacks or nearby/);A.ok(await p.evaluate(()=>EKUI.state().log.some(x=>/^f/.test(x))));
 // A fresh actual sentinel from the ordinary engine, then freeze its final 0.4s.
 await c.close();
 }catch(e){await c.close();throw e}
 const cc=await b.newContext({viewport:{width,height},locale:lang,reducedMotion:'reduce',hasTouch:width<500}),q=await cc.newPage(),errs=[];q.on('pageerror',e=>errs.push(e.message));
 try{
 await q.addInitScript(()=>{window.requestAnimationFrame=f=>(window.__frame=f,1);window.redraw=()=>{window.__ts=(window.__ts||0)+1;window.__frame?.(window.__ts)}});
 await q.goto(origin);await q.locator('#btnPlay').click();await q.evaluate(()=>{EKUI.tick(200);const s=EKUI.state(),e=s.enemies.find(x=>x.pressure);if(!e)throw Error('actual sentinel not reached');s.enemies=[e];e.x=EK.FIREX+30;e.y=EK.FIREY;e.slamT=12;s.flareCd=0;window.redraw()});
 A.match(await q.locator('#flareTime').textContent(),/차단|Interrupt/);const before=await q.evaluate(()=>EKUI.state().blocks);await q.locator('#btnFlare').click();await q.evaluate(()=>window.redraw());A.equal(await q.evaluate(()=>EKUI.state().blocks),before+1);
 A.match(await q.locator('#toast').textContent(),/공격 1회 차단|Interrupted 1 attack(?!s)/);A.doesNotMatch(await q.locator('#toast').textContent(),/2회|2 attacks/);
 // Advance the ordinary simulation only to the next actual skill offer.
 await q.evaluate(()=>{for(let i=0;i<200&&EKUI.state().phase!=='offer'&&!EKUI.state().over;i++)EKUI.tick(60)});await q.locator('#offer.on').waitFor();
 const summary=q.locator('.choiceMore>summary').first();await summary.waitFor();const snap=await q.evaluate(()=>JSON.stringify(EKUI.state()));await summary.click();A.equal(await q.evaluate(()=>JSON.stringify(EKUI.state())),snap,'details must never pick/lock/reroll');A.ok(await q.locator('.choiceMore .choiceCost').first().isVisible());
 await summary.click();const log=await q.evaluate(()=>EKUI.state().log.length);await q.locator('#offerCards [data-i]').first().click();A.ok(await q.evaluate(n=>EKUI.state().log.length>n,log));
 A.equal(await q.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);A.deepEqual(errors.concat(errs),[]);console.log('PASS ember ready/empty/one real interrupt/optional skill details',engine,width,lang);
 }finally{await cc.close()}
 }}finally{await b.close()}
}}finally{host.close()}})().catch(e=>{console.error(e);host.close();process.exitCode=1});
