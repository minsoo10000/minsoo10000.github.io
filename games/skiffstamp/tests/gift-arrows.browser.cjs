'use strict';
// Real hub entry, natural first delivery and trusted keyboard/touch in fresh contexts.
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_ROOT||'playwright-core');
const root=path.resolve(process.env.SITE_ROOT||path.join(__dirname,'../../..'));
const baseline=process.env.EXPECT_BASELINE==='1';
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html;charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((q,r)=>{try{let f=path.join(root,new URL(q.url,'http://x').pathname);if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end();}});
const run=async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{
 for(const engine of ['chromium','webkit']){const browser=await pw[engine].launch();try{
  for(const [w,h] of [[390,844],[1280,800]]){const context=await browser.newContext({viewport:{width:w,height:h},hasTouch:w<500,isMobile:w<500,serviceWorkers:'block'});try{
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(lang=>{localStorage.setItem('gamebox:lang',lang);localStorage.setItem('skiffstamp:sound','off')},(engine==='chromium')===(w<500)?'ko':'en');
   await page.goto('http://127.0.0.1:'+server.address().port+'/games/');await page.locator('a[href="skiffstamp/index.html"]:visible').first().click();
   await page.waitForFunction(()=>window.__sky&&document.getElementById('play').onclick);
   await page.locator('#play').click();await page.locator('#launch').click();
   await page.waitForFunction(()=>__sky.mode==='pick',null,{timeout:90000});await page.waitForTimeout(550);
   const heading=page.locator('#pickTitle'),cards=page.locator('#cards button');
   const active=()=>page.evaluate(()=>({id:document.activeElement?.id,gift:document.activeElement?.dataset.gift}));
   const snapshot=()=>page.evaluate(()=>({mode:__sky.mode,run:JSON.stringify(__sky.run),raw:localStorage.getItem('skiffstamp-flight-v1')}));
   const before=await snapshot(),keys=await cards.evaluateAll(bs=>bs.map(b=>b.dataset.gift));A.equal(keys.length,3);A.equal((await active()).id,'pickTitle');
   const bad=[];
   for(const [key,expected] of [['ArrowLeft',2],['ArrowUp',2],['ArrowRight',0],['ArrowDown',0]]){
    await heading.focus();const n=errors.length;await page.keyboard.press(key);await page.waitForTimeout(50);
    const focus=await active();if(focus.gift!==keys[expected]||errors.length!==n)bad.push({key,focus,errors:errors.slice(n)});
    A.deepEqual(await snapshot(),before,'navigation cannot alter flight or checkpoint');
   }
   if(baseline){A.deepEqual(bad.map(q=>q.key),['ArrowLeft','ArrowUp']);A.ok(errors.length>=1&&errors.length<=2);A.ok(errors.every(s=>/undefined.*focus|focus.*undefined/i.test(s)));console.log('REPRO',engine,w,JSON.stringify(bad));}
   else {A.deepEqual(bad,[]);A.deepEqual(errors,[]);}
   const knownErrorCount=errors.length;await cards.first().focus();
   for(const [key,expected] of [['ArrowLeft',2],['ArrowRight',0],['ArrowUp',2],['ArrowDown',0],['ArrowDown',1],['ArrowUp',0]]){await page.keyboard.press(key);A.equal((await active()).gift,keys[expected]);}
   for(const key of ['Control+ArrowRight','Meta+ArrowRight','Alt+ArrowDown']){await cards.first().focus();await page.keyboard.press(key);A.equal((await active()).gift,keys[0]);}
   A.deepEqual(await snapshot(),before);
   // Re-open the naturally reached checkpoint, then navigate and choose deliberately.
   await page.reload();await page.waitForFunction(()=>window.__sky&&document.getElementById('play').onclick);
   A.equal(await page.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1')),before.raw);
   await page.locator('#play').click();await page.waitForFunction(()=>__sky.mode==='pick');A.equal((await active()).id,'pickTitle');
   await page.waitForTimeout(500);await page.keyboard.press(baseline?'ArrowRight':'ArrowUp');
   const selected=keys[baseline?0:2];A.equal((await active()).gift,selected);await page.keyboard.press('Enter');await page.waitForFunction(()=>__sky.mode==='fly');
   const lie=await page.evaluate(()=>{const e=document.getElementById('cheer'),t=e.style.top,r=document.getElementById('instruments').getBoundingClientRect();return {text:e.textContent,top:parseFloat(t)-e.offsetHeight/2,low:r.bottom};});A.ok(lie.text&&lie.top>=lie.low-1,'the gift is named under the flight numbers, not on them '+JSON.stringify(lie));
   A.equal((await active()).id,'scene');A.equal(await page.evaluate(k=>__sky.run.gifts[k],selected),1);
   if(w<500)await page.locator('#pause').tap();else await page.locator('#pause').click();A.equal(await page.evaluate(()=>__sky.mode),'paused');
   A.equal(errors.length,knownErrorCount);console.log('PASS gift entry, reverse/forward wrap, reservation, reload and selection',engine,w);
  }finally{await context.close();}}
 }finally{await browser.close();}}
}finally{await new Promise(r=>server.close(r));}};
run().catch(e=>{console.error(e);server.closeAllConnections();server.close();process.exitCode=1;});
