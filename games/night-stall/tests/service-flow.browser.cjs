// Real browser entry and physical touch/mouse workflow; all profiles below are disposable synthetic contexts.
'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),A=require('node:assert/strict'),PW=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../../..'),shots=process.env.NST_SHOTS||path.join(require('os').tmpdir(),'nst-service-flow');fs.mkdirSync(shots,{recursive:true});
const server=http.createServer((req,res)=>{let n=new URL(req.url,'http://x').pathname;if(n.endsWith('/'))n+='index.html';try{const f=path.resolve(root,'.'+n);res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let failed=0;const url='http://127.0.0.1:'+server.address().port;
for(const kind of (process.env.NST_BROWSER?[process.env.NST_BROWSER]:['chromium','webkit'])){const browser=await PW[kind].launch();for(const [width,height,touch]of [[390,844,true],[1280,720,false]]){const context=await browser.newContext({viewport:{width,height},locale:'ko-KR',hasTouch:touch,isMobile:touch}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto(url+'/games/');await p.locator('a[href="night-stall/"]').first().click();await p.click('#main');await p.waitForFunction(()=>NightStall._run()?.time>2,null,{timeout:30000});
 const snap=()=>p.evaluate(()=>{const s=NightStall._run();return {time:s.time,sales:s.revenue,served:s.served,coins:s.coins,ready:s.ops.ready.length,made:s.ops.flow?.produced||0,owner:{x:s.player.x,y:s.player.y,phase:s.player.job?.phase,carry:s.player.carry?.menu},crew:s.ops.crew,stars:s.stars,phase:s.phase};});
 let a=await snap();A.ok(a.time>1);A.equal(a.sales,0);A.equal(a.made,0);A.equal(a.ready,0);A.deepEqual({x:a.owner.x,y:a.owner.y},{x:640,y:480});
 await p.evaluate(()=>{window.__workTrace=[];const original=NSTEngine.step;NSTEngine.step=function(s){const result=original(s),a=s.player,j=a.job;window.__workTrace.push({t:s.time,phase:j?.phase,x:a.x,y:a.y,made:s.ops.flow?.produced||0,sales:s.revenue});return result;};});
 await p.click('#interact'); // ordinary 2x speed control, not a simulation shortcut
 const q=await p.evaluate(()=>{const r=document.getElementById('scene').getBoundingClientRect(),s=NightStall._run(),h=NSTStage.hits(s,r.width,r.height).find(q=>q.kind==='guest');return {x:r.x+h.x,y:r.y+h.y};});
 if(touch)await p.touchscreen.tap(q.x,q.y);else await p.mouse.click(q.x,q.y);
 await p.waitForFunction(()=>NightStall._run().ops.cared===1,null,{timeout:25000});
 const trace=await p.evaluate(()=>window.__workTrace),phases=new Set(trace.map(q=>q.phase));for(const phase of ['toCook','cooking','toGuest','handoff'])A.ok(phases.has(phase),phase);
 const made=trace.find(q=>q.made),paid=trace.find(q=>q.sales);A.ok(made&&paid&&paid.t>made.t);A.ok(trace.filter(q=>q.phase==='cooking').at(-1).t-trace.find(q=>q.phase==='cooking').t>=1.4);A.ok(trace.filter(q=>q.t<made.t).every(q=>q.sales===0));
 a=await snap();await p.waitForTimeout(1100);const b=await snap();A.equal(b.sales,a.sales);A.equal(b.made,a.made);A.equal(b.owner.x,a.owner.x);A.equal(b.owner.y,a.owner.y);
 await p.locator('[data-tile="hire-cook"]').click();await p.locator('[data-focus="service"]').click();await p.waitForFunction(()=>NightStall._run().coins>=20,null,{timeout:25000});await p.locator('[data-tile="hire-service"]').click();await p.locator('[data-focus="balanced"]').click();const before=await snap(),cared=await p.evaluate(()=>NightStall._run().ops.cared||0);await p.waitForFunction(v=>NightStall._run().served>=v+2,before.served,{timeout:25000});const after=await snap();A.ok(after.sales>before.sales);A.deepEqual(after.crew,{cook:1,service:1});
 // "Serve guests" is a job, not a place to stand: beside a full crew the owner still looks after guests himself, untapped.
 await p.waitForFunction(v=>NightStall._run().ops.cared>v,cared,{timeout:25000});
 await p.screenshot({path:path.join(shots,`service-${kind}-${width}.png`)});
 if(kind==='chromium'&&touch){await p.waitForFunction(()=>NightStall._run().phase==='result',null,{timeout:60000});const end=await snap();A.ok(end.stars>=1,JSON.stringify(end));A.ok(end.sales>=49);console.log('ACTUAL_FIRST_NIGHT',JSON.stringify(end));}
 A.deepEqual(errors,[]);console.log('PASS',kind,width,'physical touch/mouse service flow');
}catch(e){failed++;console.error('FAIL',kind,width,e.stack);await p.screenshot({path:path.join(shots,`failed-${kind}-${width}.png`)}).catch(()=>{});}finally{await context.close();}}
await browser.close();}
server.close();if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
