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
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let passed=0;try{for(const engine of ['chromium','webkit']){const b=await pw[engine].launch(engine==='chromium'?{channel:'chrome'}:{});try{for(const width of [320,390,1280]){const context=await b.newContext({viewport:{width,height:width===320?568:width===390?844:720},reducedMotion:'no-preference'}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port+route);
await p.waitForFunction(()=>window.IAUI&&window.IAR);await p.waitForTimeout(100);
await p.evaluate(()=>{cancelAnimationFrame(IAUI.G().raf);window.requestAnimationFrame=()=>0;window.auditMotion=[];const old=IAR.setReduce;IAR.setReduce=function(v){auditMotion.push(v);return old.apply(this,arguments)};});
const before=await p.evaluate(()=>({saved:JSON.stringify(IAUI.d()),calm:document.body.classList.contains('calm')}));
A.equal(before.calm,false);await changeMotion(p,'reduce');await p.waitForFunction(()=>document.body.classList.contains('calm'),null,{timeout:3000});
A.equal(await p.evaluate(()=>document.body.classList.contains('calm')),true,'live system change must switch CSS');A.equal(await p.evaluate(()=>auditMotion.at(-1)),true,'live change must reach renderer');
await changeMotion(p,'no-preference');await p.waitForFunction(()=>!document.body.classList.contains('calm'));A.equal(await p.evaluate(()=>document.body.classList.contains('calm')),false);A.equal(await p.evaluate(()=>auditMotion.at(-1)),false);
A.equal(await p.evaluate(()=>JSON.stringify(IAUI.d())),before.saved,'media changes must not change save');
await p.evaluate(()=>{IAUI.d().reduce=true;});await changeMotion(p,'reduce');await p.waitForTimeout(100);await changeMotion(p,'no-preference');await p.waitForTimeout(100);A.equal(await p.evaluate(()=>document.body.classList.contains('calm')),true,'saved explicit reduce preference still wins');
A.deepEqual(errors,[]);A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);console.log('PASS',game,engine,width,'live motion transition, state intact');passed++;await context.close();}}finally{await b.close()}}}finally{server.close()}console.log('PASS total',passed);})().catch(e=>{console.error(e);server.close();process.exitCode=1});
