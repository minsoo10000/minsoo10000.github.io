'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),A=require('node:assert/strict'),PW=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(process.env.EK_SITE_ROOT||path.resolve(__dirname,'../../..'));
const host=http.createServer((q,r)=>{try{let f=path.resolve(root,'.'+new URL(q.url,'http://x').pathname);if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end();}});
(async()=>{await new Promise(r=>host.listen(0,'127.0.0.1',r));try{for(const engine of ['chromium','webkit']){const b=await PW[engine].launch();try{for(const[width,height,touch]of [[390,844,true],[1280,800,false]]){const c=await b.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,locale:'en-US',serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
await p.addInitScript(()=>{window.__padId='first';window.__padDown=-1;window.__padPresent=true;window.__padPolls=0;Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>(__padPolls++,__padPresent)?[{id:'isolated-pad-'+__padId,index:0,mapping:'standard',connected:true,axes:[0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===__padDown,value:i===__padDown?1:0}))}]:[]});});
await p.goto('http://127.0.0.1:'+host.address().port+'/games/');await p.locator('a[href="auto-battle/index.html"]').first().click();await p.waitForFunction(()=>window.EKUI);await p.waitForTimeout(180);
await p.evaluate(()=>{__padId='replacement';__padDown=0;});await p.waitForTimeout(200);
if(process.env.EXPECT_BASELINE){A.ok(await p.evaluate(()=>EKUI.state()),'baseline wrongly starts from replacement held A');console.log('REPRO same-slot replacement starts run without a new press',engine,width);continue;}
A.equal(await p.evaluate(()=>EKUI.state()),null,'a new controller identity must first return to neutral');await p.waitForTimeout(100);A.equal(await p.evaluate(()=>EKUI.state()),null);
// Hold each state until the game has really read it: a slow machine can draw fewer than one frame in 120ms.
const read=async()=>{const n=await p.evaluate(()=>__padPolls);await p.waitForFunction(n=>__padPolls>=n+4,n);await p.waitForTimeout(120);};
const neutral=async()=>{await p.evaluate(()=>{__padDown=-1;});await read();};
const press=async(n)=>{await p.evaluate(n=>{__padDown=n;},n);await read();};
await neutral();await press(0);await p.waitForFunction(()=>!!EKUI.state());await neutral();
// Native pause is not controller-owned; a replacement held A must not select Resume.
await p.locator('#btnPause')[touch?'tap':'click']();await p.waitForFunction(()=>document.getElementById('pause').classList.contains('on'));
const paused=await p.evaluate(()=>JSON.stringify(EKUI.state())),raw=await p.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
await p.evaluate(()=>{__padId='third';__padDown=0;});await p.waitForTimeout(180);A.equal(await p.locator('#pause.on').count(),1,'held replacement cannot resume');A.equal(await p.evaluate(()=>JSON.stringify(EKUI.state())),paused);A.deepEqual(await p.evaluate(()=>Object.fromEntries(Object.entries(localStorage))),raw,'all paused raw storage is unchanged');
await neutral();await press(0);A.equal(await p.locator('#pause.on').count(),0,'neutral then new A resumes');await neutral();
// The pad now owns the live run. Replacement pauses without spending a flare.
await p.evaluate(()=>{__padId='fourth';__padDown=0;});await p.waitForTimeout(180);A.equal(await p.locator('#pause.on').count(),1,'identity loss pauses controller-owned play');const held=await p.evaluate(()=>JSON.stringify(EKUI.state()));await p.waitForTimeout(150);A.equal(await p.evaluate(()=>JSON.stringify(EKUI.state())),held,'held replacement cannot change the paused simulation');await neutral();await press(0);A.equal(await p.locator('#pause.on').count(),0);await neutral();
await p.locator('#btnPause')[touch?'tap':'click']();await p.locator('#btnHome')[touch?'tap':'click']();const saved=await p.evaluate(()=>localStorage.getItem(EKS.KEY));A.ok(saved);await p.reload();await p.waitForFunction(()=>window.EKUI);A.equal(await p.evaluate(()=>localStorage.getItem(EKS.KEY)),saved);await p.locator('#btnPlay')[touch?'tap':'click']();await p.waitForFunction(()=>!!EKUI.state());A.deepEqual(errors,[]);console.log('PASS replacement neutral/title/pause/owned disconnect/new press/save',engine,width);
}finally{await c.close();}}}finally{await b.close();}}}finally{host.close();}})().catch(e=>{console.error(e);host.close();process.exitCode=1;});


