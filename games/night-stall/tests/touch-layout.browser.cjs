'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),A=require('node:assert/strict'),PW=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const shots=process.env.NST_SHOTS||path.join(require('node:os').tmpdir(),'nst-touch-layout');fs.mkdirSync(shots,{recursive:true});const root=path.resolve(__dirname,'../../..'),server=http.createServer((req,res)=>{let n=new URL(req.url,'http://x').pathname;if(n.endsWith('/'))n+='index.html';const f=path.resolve(root,'.'+n);try{res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;let fails=0;
for(const browserType of (process.env.NST_BROWSER?[process.env.NST_BROWSER]:['chromium','webkit'])){
 const browser=await PW[browserType].launch();
 for(const [width,height,touch] of (process.env.NST_DIAG?[[390,844,true]]:[[390,844,true],[360,640,true],[1280,720,false]])){
  const context=await browser.newContext({viewport:{width,height},locale:'ko-KR',hasTouch:touch,isMobile:touch}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));if(process.env.NST_DIAG)page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,1800));});
  const tap=async(x,y)=>touch?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  const snap=()=>page.evaluate(()=>{const s=NightStall._run(),b=document.getElementById('scene').getBoundingClientRect(),v=NSTStage.follow(s,b.width,b.height);return {x:v.owner.x,y:v.owner.y,t:s.time,sales:s.revenue,phase:s.phase,paused:NightStall.state().paused};});
  try{
   await page.goto(url+'/games/');await page.locator('a[href="night-stall/"]').first().click();await page.click('#main');await page.waitForTimeout(300);
   let a=await snap();await page.waitForTimeout(1600);let b=await snap();A.equal(b.x,a.x);A.equal(b.y,a.y);A.ok(b.t>a.t);
   const ground=await page.evaluate(()=>{const b=document.getElementById('scene').getBoundingClientRect();return {x:b.x+b.width*.12,y:b.y+b.height*.78};});await tap(ground.x,ground.y);await page.waitForTimeout(1200);b=await snap();A.ok(Math.hypot(b.x-a.x,b.y-a.y)>20,'actual touch moves the owner');
   // "Serve guests" gives the owner a guest to look after, instead of leaving him where he stands
   await page.click('[data-focus=balanced]');A.equal(await page.locator('[data-focus=balanced]').getAttribute('aria-pressed'),'true');await page.waitForFunction(()=>{const o=NightStall._run().ops;return !!o.errand||o.cared>0;},null,{timeout:15000});
   await page.locator('#liveArrange').evaluate(b=>b.scrollIntoView({block:'nearest'}));const ar=await page.locator('#liveArrange').boundingBox();await tap(ar.x+ar.width/2,ar.y+ar.height/2);await page.waitForSelector('#liveLayout',{timeout:5000});a=await snap();await page.waitForTimeout(600);b=await snap();A.equal(b.paused,false);A.ok(b.t>a.t);A.equal(await page.locator('#panel').evaluate(x=>x.open),false);await page.screenshot({path:path.join(shots,'touch-layout-editor-'+browserType+'-'+width+'.png')});
   A.equal(await page.locator('#scene').evaluate(c=>getComputedStyle(c).zIndex),'1');A.equal(await page.locator('#liveEquipment').evaluate(c=>getComputedStyle(c).appearance),'none');const target=await page.evaluate(()=>{const b=document.getElementById('scene').getBoundingClientRect(),s=NightStall._run(),q=NSTStage.layoutSpots(s,b.width,b.height,String(s.stations[0].uid)).find(q=>q.ok);return {slot:q.slot,x:b.x+q.x,y:b.y+q.y};});await tap(target.x,target.y);await page.waitForTimeout(100);
   A.equal(await page.evaluate(slot=>{const s=NightStall._run(),q=NSTEngine.layoutSlots[slot];return s.stations[0].x===q.x&&s.stations[0].y===q.y;},target.slot),true);
   await page.selectOption('#liveEquipment','c0');const counter=await page.evaluate(()=>{const b=document.getElementById('scene').getBoundingClientRect(),q=NSTStage.layoutSpots(NightStall._run(),b.width,b.height,'c0').find(q=>q.ok);return {slot:q.slot,x:b.x+q.x,y:b.y+q.y};});await tap(counter.x,counter.y);
   A.equal(await page.evaluate(slot=>{const s=NightStall._run(),q=NSTEngine.layoutSlots[slot];return s.counter.x===q.x&&s.counter.y===q.y;},counter.slot),true);
   await page.locator('#liveLayout button').click();A.equal(await page.locator('#liveLayout').count(),0);
   A.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.screenshot({path:path.join(shots,'touch-layout-'+browserType+'-'+width+'.png')});
   const layout=await page.evaluate(()=>JSON.stringify(NightStall._run().layout));
   await page.evaluate(()=>{const s=NightStall._run();while(s.duration-s.time>.2)NSTEngine.step(s);});await page.waitForSelector('#panel[data-kind=result]');
   await page.reload();await page.click('#main');A.equal(await page.locator('#panel').getAttribute('data-kind'),'result');A.equal(await page.evaluate(()=>JSON.stringify(NightStall._run().layout)),layout);
   A.deepEqual(errors,[]);console.log('ok',browserType,width,height);
  }catch(e){fails++;console.log('FAIL',browserType,width,height,e.stack,errors);await page.screenshot({path:path.join(shots,'touch-layout-fail-'+browserType+'-'+width+'.png')}).catch(()=>{});}
  await context.close();
 }
 await browser.close();
}
server.close();process.exitCode=fails?1:0;
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
