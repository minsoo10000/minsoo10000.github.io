'use strict';
// Real browser: verify the actual key handler without issuing OS-reserved shortcuts.
// Synthetic save only, same application entry; ordinary unmodified keys use native keyboard input.
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(__dirname,'../../..'),baseline=process.env.BASELINE==='1';
const server=http.createServer((q,r)=>{try{
 let f=path.resolve(root,'.'+new URL(q.url,'http://fixture').pathname);
 if(!f.startsWith(root+path.sep))throw Error('outside fixture');
 if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 const ext=path.extname(f);r.setHeader('Content-Type',ext==='.js'?'application/javascript':ext==='.css'?'text/css':ext==='.json'?'application/json':ext==='.svg'?'image/svg+xml':ext==='.png'?'image/png':'text/html;charset=utf-8');
 r.end(fs.readFileSync(f));
}catch{r.writeHead(404).end();}});
const excluded=[{ctrlKey:true},{altKey:true},{metaKey:true},{isComposing:true},{keyCode:229},{consumed:true}];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 try{for(const engine of (process.env.BROWSERS||'chromium,webkit').split(',')){
  const b=await pw[engine].launch({headless:true});
  try{for(const [width,height] of [[390,844],[1280,800]]){
   const c=await b.newContext({viewport:{width,height},hasTouch:width<500,locale:'en-US',reducedMotion:'reduce',serviceWorkers:'block'});
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   try{
    await c.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
    await p.addInitScript(()=>{if(location.pathname.includes('/idle-adventure'))window.requestAnimationFrame=()=>0;});
    await p.goto(url+'/games/');await p.locator('a[href*="idle-adventure/"]').first().click();
    await p.locator('#titleGo').click();await p.waitForFunction(()=>IAUI.d().started);
    const party=p.locator('.dock [data-sheet=party]');
    const save=()=>p.evaluate(()=>JSON.stringify({heroes:IAUI.d().heroes,party:IAUI.d().party,inv:IAUI.d().inv}));
    const beforeSave=await save(); let changed=0;
    const prepare=async()=>{
     if(await p.evaluate(()=>IAUI.open()==='ovHero'))await p.keyboard.press('Escape');
     if(await p.evaluate(()=>IAUI.open()==='ovSheet'))await p.keyboard.press('Escape');
     await p.waitForFunction(()=>!IAUI.open());
     await party.click();await p.locator('#ovSheet.on').waitFor();
     await p.waitForFunction(()=>!!document.querySelector('#sheetBody [role="button"][data-act="hero"]'));
    };
    const dispatch=async(key,flags)=>p.evaluate(({key,flags})=>{
     const dialog=document.getElementById('ovSheet');
     const stops=[...dialog.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"], summary')].filter(el=>el.tabIndex>=0&&el.getClientRects().length);
     const el=key==='Tab'?stops.at(-1):dialog.querySelector('[role="button"][data-act="hero"]');
     if(!el)throw Error('keyboard fixture target missing');
     el.focus(); const original=document.activeElement;
     const opts={key,bubbles:true,cancelable:true,...flags};
     const e=new KeyboardEvent('keydown',opts);
     if(flags.keyCode===229&&e.keyCode!==229)Object.defineProperty(e,'keyCode',{value:229});
     if(flags.consumed)e.preventDefault();
     el.dispatchEvent(e);
     return {action:IAUI.open()!=='ovSheet'||document.activeElement!==original,prevented:e.defaultPrevented,composing:e.isComposing,keyCode:e.keyCode,focus:document.activeElement?.tagName};
    },{key,flags});
    for(const flags of excluded)for(const key of ['Escape','Enter',' ','Tab']){
     await prepare();
     const result=await dispatch(key,flags);
     if(flags.isComposing)A.equal(result.composing,true,'IME event is composing');
     if(flags.keyCode)A.equal(result.keyCode,229,'IME compatibility signal');
     if(baseline){A.equal(result.action,true,JSON.stringify({engine,width,key,flags,result}));changed++;}
     else{
      A.equal(result.action,false,JSON.stringify({engine,width,key,flags,result}));
      A.equal(result.prevented,!!flags.consumed,'no interception of reserved shortcut');
     }
    }
    await prepare();
    const hero=p.locator('#sheetBody [role="button"][data-act="hero"]').first();
    await hero.press('Enter');await p.locator('#ovHero.on').waitFor();
    await p.keyboard.press('Escape');await p.locator('#ovSheet.on').waitFor();
    A.equal(await hero.evaluate(e=>document.activeElement===e),true,'normal Escape restores opener');
    await hero.press('Space');await p.locator('#ovHero.on').waitFor();
    await p.keyboard.press('Escape');await p.locator('#ovSheet.on').waitFor();
    const wrap=()=>p.evaluate(()=>{
     const el=document.getElementById('ovSheet'),stops=[...el.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"], summary')].filter(e=>e.tabIndex>=0&&e.getClientRects().length);
     stops.at(-1).focus();return stops.length;
    });
    A.ok(await wrap()>1);
    await p.keyboard.press('Tab');
    A.equal(await p.evaluate(()=>document.activeElement===Array.from(document.querySelectorAll('#ovSheet button:not(:disabled), #ovSheet a[href], #ovSheet input:not(:disabled), #ovSheet select:not(:disabled), #ovSheet [tabindex="0"], #ovSheet summary')).filter(e=>e.tabIndex>=0&&e.getClientRects().length)[0]),true);
    await p.keyboard.press('Shift+Tab');
    A.equal(await p.evaluate(()=>document.activeElement===Array.from(document.querySelectorAll('#ovSheet button:not(:disabled), #ovSheet a[href], #ovSheet input:not(:disabled), #ovSheet select:not(:disabled), #ovSheet [tabindex="0"], #ovSheet summary')).filter(e=>e.tabIndex>=0&&e.getClientRects().length).at(-1)),true);
    await p.keyboard.press('Escape');await p.waitForFunction(()=>!IAUI.open());
    A.equal(await save(),beforeSave,'inspection does not modify party or inventory');
    A.deepEqual(errors,[]);
    console.log(baseline?'REPRODUCED':'PASS',engine,width,baseline?changed:'24','reserved/consumed events; normal Enter/Space/Escape + Tab/Shift+Tab');
   }finally{await c.close()}
  }}finally{await b.close()}
 }}finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
