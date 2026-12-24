'use strict';
// Real media-query changes on built pages, no user profile or external services.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),cp=require('node:child_process'),A=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../../..'),game=path.basename(path.resolve(__dirname,'..'));
const route='/games/'+game+'/', baseline=process.env.AUDIT_BASELINE;
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://fixture').pathname;try{let body;if(baseline&&p===route)body=cp.execFileSync('git',['show',baseline+':games/'+game+'/index.html'],{cwd:root,maxBuffer:3e6});else body=fs.readFileSync(path.join(root,p)+(p===route?'index.html':''));r.setHeader('Content-Type',p.endsWith('/')?'text/html; charset=utf-8':'text/javascript');r.end(body);}catch{r.writeHead(404).end();}});
// Confirm the actual browser media state; CDP emulation acceptance alone does not flush style state.
async function changeMotion(p, mode) {
  await p.emulateMedia({reducedMotion:mode});
  A.equal(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),mode==='reduce');
}
// Observe real scheduler ticks, not a sleep: a paused/throttled page cannot pass
// by missing the observation window, and loaded browsers may settle asynchronously.
async function assertQuiet(p, message) {
  const stopped=await p.evaluate(()=>new Promise(resolve=>{
    let quiet=0,last=auditFrames,ticks=0,raf=0;
    const finish=pass=>{clearTimeout(timeout);cancelAnimationFrame(raf);resolve({pass,last,ticks});};
    const timeout=setTimeout(()=>finish(false),4500);
    function sample(){
      ticks++;
      if(auditFrames===last)quiet++;else {quiet=0;last=auditFrames;}
      if(quiet>=16)finish(true);else raf=requestAnimationFrame(sample);
    }
    raf=requestAnimationFrame(sample);
  }));
  A.equal(stopped.pass,true,message+'; observed '+stopped.ticks+' scheduler ticks, '+stopped.last+' draws');
  return stopped.last;
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let passed=0;try{for(const engine of ['chromium','webkit']){const b=await pw[engine].launch(engine==='chromium'?{channel:'chrome'}:{});try{for(const width of [320,390,1280]){const context=await b.newContext({viewport:{width,height:width===320?568:width===390?844:720},reducedMotion:'no-preference'}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port+route+'?flat');
await p.waitForFunction(()=>window.LGUI&&document.querySelector('#titleArt').width>0);
await p.evaluate(()=>{window.auditFrames=0;const old=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(){if(this.canvas.id==='titleArt')auditFrames++;return old.apply(this,arguments)};});
await p.waitForFunction(()=>auditFrames>1);A.ok(await p.evaluate(()=>auditFrames)>1,'normal title animates');
const saved=await p.evaluate(()=>JSON.stringify(LGUI.prog()));
await changeMotion(p,'reduce');const at=await assertQuiet(p,'reduced title must stop its frame loop');
await changeMotion(p,'no-preference');await p.waitForFunction(n=>auditFrames>n+1,at);A.ok(await p.evaluate(()=>auditFrames)>at+1,'normal title resumes without reload');A.equal(await p.evaluate(()=>JSON.stringify(LGUI.prog())),saved);
await changeMotion(p,'reduce');await p.locator('#btnPlay').click();await p.locator('#bSummon').click();A.equal(await p.evaluate(()=>LGUI.G.st.towers.length),1);await changeMotion(p,'no-preference');await assertQuiet(p,'in-game media event must not restart hidden title');
A.deepEqual(errors,[]);A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);console.log('PASS',game,engine,width,'live motion transition, state intact');passed++;await context.close();}}finally{await b.close()}}}finally{server.close()}console.log('PASS total',passed);})().catch(e=>{console.error(e);server.close();process.exitCode=1});
