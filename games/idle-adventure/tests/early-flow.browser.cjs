'use strict';
// Real browsers, isolated storage. Core route assertions are read-only; the optional
// natural opening pass uses only visible clicks at normal speed, never state injection.
const A=require('node:assert/strict'),fs=require('fs'),http=require('http'),path=require('path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(__dirname,'../../..'),game='/games/idle-adventure/';
const host=http.createServer((q,r)=>{const u=new URL(q.url,'http://fixture').pathname,f=path.join(root,u.slice(1)+(u.endsWith('/')?'index.html':''));try{r.setHeader('content-type',f.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});
(async()=>{await new Promise(r=>host.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+host.address().port;
try{for(const engine of (process.env.BROWSERS||'chromium,webkit').split(',')){
 const b=await pw[engine].launch({headless:true,...(engine==='chromium'&&process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
 try{for(const [width,height,lang] of [[390,844,'ko-KR'],[1280,800,'en-US'],[320,568,'en-US']]){
 const c=await b.newContext({viewport:{width,height},locale:lang,reducedMotion:'reduce',hasTouch:width<500}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
 await p.goto(origin+game);await p.locator('#titleGo').click();await p.waitForFunction(()=>IAUI.d().started);
 A.equal(await p.locator('#toast:not(.hidden)').count(),0,'no duplicated start announcement over the opening');
 await p.locator('.dock [data-sheet=bag]').click();await p.locator('.bagEmpty').waitFor();A.equal(await p.locator('[data-act=autoEquip]').count(),0);
 await p.locator('.bagEmpty [data-sheet=map]').click();await p.locator('.routeNow').waitFor();
 A.match(await p.locator('.routeNow').innerText(),/1-1/);A.doesNotMatch(await p.locator('#sheetBody').innerText(),/Next target: stage 101|다음 목표: 101/);
 A.equal(await p.locator('.routeLong').evaluate(x=>x.open),false);await p.locator('.routeLong>summary').click();A.match(await p.locator('.routeLong').innerText(),/Clear stage 100|100단계 돌파 후/);
 await p.locator('.routeEvents>summary').click();A.ok(await p.locator('[data-act=daily]').isVisible());
 // Live idle combat intentionally continues under sheets; synchronous render non-mutation is tested in early-flow.test.js.
 await p.locator('#ovSheet .sheetHead [data-act=close]').click();await p.locator('.dock [data-sheet=party]').click();
 const hero=await p.locator('#sheetBody .hero').first().boundingBox(),advanced=await p.locator('.partyMore').boundingBox();A.ok(hero.y<advanced.y);
 A.equal(await p.locator('.partyMore').evaluate(x=>x.open),false);await p.locator('.partyTools').evaluate(e=>{if(!e.open)e.querySelector('summary').click()});await p.locator('.formationPlan>details>summary').click();A.ok(await p.locator('.formationPlan details').evaluate(x=>x.open));
 A.ok(await p.locator('.forgeEntry').isVisible());await p.locator('.partyMore>summary').click();A.ok(await p.locator('.partyMore .tacticalGuide').isVisible());
 await p.locator('#ovSheet .sheetHead [data-act=close]').click();
 // One real first-join/reload journey, no test clock or state edits.
 if(process.env.NATURAL_OPENING==='1'&&engine==='chromium'&&width===390){
 const deadline=Date.now()+110000;while(Date.now()<deadline&&!(await p.locator('#ovJoin.on').count())){if(await p.locator('#btnMain.ready').count())await p.locator('#btnMain').click();await p.waitForTimeout(1500)}
 await p.locator('#ovJoin.on').waitFor({timeout:1000});const id=await p.locator('#joinBody [data-act=hero]').getAttribute('data-id');
 await p.locator('#joinBody [data-act=hero]').click();A.equal(await p.locator('#ovHero.on').count(),1);await p.locator('#ovHero [data-act=back]').click();
 await p.locator('#joinBody [data-act=close]').click();const checkpoint=await p.evaluate(()=>({n:IAUI.d().best,heroes:Object.keys(IAUI.d().heroes)}));A.ok(checkpoint.heroes.includes(id));
 await p.reload();await p.waitForFunction(()=>window.IAUI);A.ok(await p.evaluate(id=>!!IAUI.d().heroes[id],id));A.ok(await p.evaluate(n=>IAUI.d().best>=n,checkpoint.n));console.log('PASS natural first companion/reload',checkpoint);
 }
 A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);A.deepEqual(errors,[]);console.log('PASS campfire early-flow',engine,width,lang);
 }finally{await c.close()}
 }}finally{await b.close()}
}}finally{host.close()}})().catch(e=>{console.error(e);host.close();process.exitCode=1});
