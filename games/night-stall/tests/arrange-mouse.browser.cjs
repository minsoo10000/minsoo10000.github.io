'use strict';
// The Arrange button must open on an ordinary mouse press: a person holds the button down for several frames.
// Its label used to be rewritten every update, and Safari drops a click when the pressed text is replaced meanwhile.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),A=require('node:assert/strict'),PW=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(process.env.NST_SITE_ROOT||path.resolve(__dirname,'../../..'));
const server=http.createServer((q,r)=>{try{let f=path.resolve(root,'.'+new URL(q.url,'http://localhost').pathname);if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const lost=[];try{for(const engine of ['chromium','webkit']){const b=await PW[engine].launch();try{
 const c=await b.newContext({viewport:{width:1280,height:800},locale:'ko-KR',serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(10000);
 await p.goto('http://127.0.0.1:'+server.address().port+'/games/night-stall/');await p.locator('#main').click();await p.waitForFunction(()=>NightStall.state().started&&!NightStall.state().paused&&NightStall.state().run.time>.1);
 for(let i=0;i<4;i++){
  const open=await p.locator('#liveLayout').count(),q=await p.locator('#liveArrange').boundingBox();
  await p.mouse.move(q.x+q.width/2,q.y+q.height/2);await p.mouse.down();
  const t=await p.evaluate(()=>NightStall.state().run.time);await p.waitForFunction(t=>NightStall.state().run.time>t+.3,t);
  await p.mouse.up();await p.waitForTimeout(300);
  if(await p.locator('#liveLayout').count()===open)lost.push(engine+' press '+(i+1));
 }
 console.log('checked arrange button mouse presses',engine);
}finally{await b.close();}}A.deepEqual(lost,[],'every press toggles the layout editor');}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
