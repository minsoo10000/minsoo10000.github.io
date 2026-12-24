'use strict';
// Real Game Box entry; no live saves or network. Deterministic RAF only for controller sampling.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),A=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../../..');
const baseline=process.env.MIXED_BASELINE==='1';
const server=http.createServer((q,r)=>{
 try {
  let f=path.resolve(root,'.'+new URL(q.url,'http://x').pathname);
  if(!f.startsWith(root+path.sep))throw Error('outside root');
  if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');
  r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html; charset=utf-8');
  r.end(fs.readFileSync(f));
 } catch {r.writeHead(404).end();}
});
async function session(browser,w,h,caseName) {
 const c=await browser.newContext({viewport:{width:w,height:h},hasTouch:w<500,locale:'en-US',reducedMotion:'reduce',serviceWorkers:'block'});
 const p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(()=>{
   localStorage.setItem('gamebox:lang','en');
   const queue=[];let frame=0;
   window.requestAnimationFrame=f=>{queue.push(f);return queue.length;};
   const gp={id:'mixed input synthetic',index:0,connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   Object.defineProperty(navigator,'getGamepads',{value:()=>gp.connected?[gp]:[]});
   window.sampleMixedPad=(pressed,x=0,count=1,connected=true)=>{
    gp.connected=connected;gp.axes[0]=x;gp.buttons[0].pressed=pressed;gp.buttons[0].value=pressed?1:0;
    for(let n=0;n<count;n++)queue.splice(0).forEach(f=>f((++frame)*17));
   };
  });
  await p.goto('http://127.0.0.1:'+server.address().port+'/games/');
  await p.locator('a[href*="bounce-brigade/"]').first().click();
  await p.locator('#btnPlay').click();
  const shots=()=>p.evaluate(()=>BBUI.state().shots);
  const sample=(...args)=>p.evaluate(a=>sampleMixedPad(...a),args);
  const code=()=>p.evaluate(()=>BBUI.state().log[0]);
  const aimCode=k=>p.evaluate(k=>BB.aimCode(k),k);
  const pointer=async()=>{
   const r=await p.locator('#arena').boundingBox(),rx=await p.evaluate(()=>BBUI.state().lx/BB.geoOf(BBUI.state()).W);
   const x=r.x+r.width*rx,y=r.y+r.height*.42;
   await p.mouse.move(x,y);await p.mouse.down();
  };
  if(caseName==='pad-to-keyboard'){
   await sample(false);await sample(true);
   await p.keyboard.press('ArrowRight');
   // A physical hold after keyboard takeover is not a new controller press.
   await sample(true,.6,5);await sample(false);
   A.equal(await shots(),baseline?1:0,'old A release must not fire the new keyboard aim');
   if(!baseline){
    await p.keyboard.press('Enter');A.equal(await shots(),1);
    A.equal(await code(),await aimCode(92),'non-neutral controller samples did not steal aim');
    await sample(false,0,1,false);
    A.equal(await p.locator('#pause.on').count(),0,'controller disconnection does not pause a keyboard shot');
   }
  } else if(caseName==='pointer-to-keyboard'){
   await pointer();
   await p.keyboard.press('ArrowRight');await p.keyboard.press('Space');
   A.equal(await shots(),baseline?1:0,'keyboard must not fire while pointer drag owns aim');
   await p.mouse.up();A.equal(await shots(),1);
   if(!baseline)A.equal(await code(),await aimCode(90),'pointer releases its unchanged original aim');
  } else if(caseName==='cancel-pointer'){
   await sample(false);await sample(true);
   await pointer();
   await p.evaluate(()=>{document.getElementById('arena').dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,bubbles:true}));});
   // Real Escape/pause is valid while the pointer owns the drag.
   await p.keyboard.press('Escape');
   await p.mouse.up();
   await sample(false);
   A.equal(await shots(),0);A.equal(await p.locator('#pause.on').count(),1);
   await p.keyboard.press('Escape');
   await sample(false);await sample(true);await sample(false);
   A.equal(await shots(),1,'fresh controller confirmation after neutral still fires');
  }
  A.deepEqual(errors,[]);
  A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }finally{await c.close();}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let n=0;
 try{for(const engine of ['chromium','webkit']){
  const b=await pw[engine].launch({headless:true});try{
   for(const [w,h]of [[390,844],[1280,800]])for(const name of ['pad-to-keyboard','pointer-to-keyboard','cancel-pointer']){
    if(baseline&&name==='cancel-pointer')continue;
    await session(b,w,h,name);n++;console.log('PASS',baseline?'baseline reproduction':'candidate',engine,w,name);
   }
  }finally{await b.close();}
 }}finally{server.close();}
 A.equal(n,baseline?8:12);
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
