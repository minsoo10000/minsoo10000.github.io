'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),A=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_ROOT||'playwright-core'),root=path.resolve(__dirname,'../../..');
const server=http.createServer((q,r)=>{try{let f=path.resolve(root,'.'+new URL(q.url,'http://x').pathname);if(!f.startsWith(root+path.sep))throw 0;if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const browser=await pw.chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const [lang,touch,width,height] of [['en',false,1280,800],['ko',true,390,844]]){
 const c=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(lang=>localStorage.setItem('gamebox:lang',lang),lang);
 await p.goto(url+'/games/');await p.locator('a[href*="bounce-brigade/"]').first().click();await p.locator('#btnPlay').click();
 A.match(await p.locator('#hHint').innerText(),lang==='en'?/First shot.*orb.*bomb/:/첫 발.*공 구슬.*폭탄/);
 const pos=await p.evaluate(k=>{const s=BBUI.state(),g=BB.geoOf(s),[dx,dy]=BB.AIM[k],r=document.getElementById('arena').getBoundingClientRect();return [r.left+(s.lx+dx*65)/g.W*r.width,r.top+(g.H-g.R-.5+dy*65)/g.H*r.height];},62);
 if(touch)await p.touchscreen.tap(...pos);else{await p.mouse.move(...pos);await p.mouse.down();await p.mouse.up();}
 await p.locator('#pick [data-pick]').first().click({timeout:45000});await p.locator('#result.on').waitFor();
 const growth=await p.locator('#resGrowth').innerText();A.match(growth,lang==='en'?/Earned \+10.*20 more.*carry/:/이번에 \+10개.*20개 더.*이어져요/);
 const result=await p.evaluate(()=>localStorage.getItem('bounce-brigade:v1'));
 await p.locator('#btnResShop').click();await p.locator('#shop.on').waitFor();A.match(await p.locator('#shopGrowth').innerText(),lang==='en'?/20 more.*new expedition/:/20개 더.*새 원정/);
 await p.locator('#shop [data-back]').click();await p.locator('#result.on').waitFor();A.equal(await p.evaluate(()=>localStorage.getItem('bounce-brigade:v1')),result);A.equal(await p.locator('#resGrowth').innerText(),growth);
 await p.locator('#btnAgain').click();A.equal(await p.evaluate(()=>BBUI.state().stageNo),2);A.match(await p.locator('#hHint').innerText(),lang==='en'?/shield|one row/:/방패|한 줄/);A.deepEqual(errors,[]);
 await c.close();console.log('PASS normal opening, direct growth, exact unchanged save and next stage',lang,touch);
}}finally{await browser.close();}})().finally(()=>server.close()).catch(e=>{console.error(e);process.exitCode=1});
