'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),A=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_ROOT||'playwright-core'),root=path.resolve(__dirname,'../..');
const server=http.createServer((q,r)=>{try{let f=path.resolve(root,'.'+new URL(q.url,'http://x').pathname);if(!f.startsWith(root+path.sep))throw 0;if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end();}});
const matrix=[[320,568],[390,660],[568,320],[1280,800]];
async function inside(page,ids){
 const report=await page.evaluate(ids=>ids.map(id=>{const e=document.querySelector(id),r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{id,x:r.x,y:r.y,right:r.right,bottom:r.bottom,h:r.height,w:r.width,covered:!(t===e||e.contains(t)),viewport:[innerWidth,innerHeight]};}),ids);
 for(const b of report){A.ok(b.x>=-.5&&b.y>=-.5&&b.right<=b.viewport[0]+.5&&b.bottom<=b.viewport[1]+.5&&b.w>0&&b.h>0&&!b.covered,JSON.stringify(b));if(b.id!=='#arena'&&b.id!=='#flight-scene')A.ok(b.h>=43&&b.w>=43,JSON.stringify(b));}
 return report;
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await pw.chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 const games=(process.env.ACTION_GAME||'bounce-brigade,skiffstamp').split(',');
 try{const results=await Promise.allSettled(matrix.flatMap(([width,height])=>games.map(async game=>{
  const touch=width<760,c=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  try{await p.goto(url+'/games/');await p.locator(`a[href*="${game}/"]`).first().click();
  if(game==='bounce-brigade'){
   await p.locator('#btnPlay').click();const rect=await inside(p,['#arena','#btnPause','#btnSpeed']);A.ok(rect[0].h>=210);
   const pos=await p.evaluate(k=>{const s=BBUI.state(),g=BB.geoOf(s),[dx,dy]=BB.AIM[k],r=document.getElementById('arena').getBoundingClientRect();return [r.left+(s.lx+dx*65)/g.W*r.width,r.top+(g.H-g.R-.5+dy*65)/g.H*r.height];},62);
   if(touch)await p.touchscreen.tap(...pos);else{await p.mouse.move(...pos);await p.mouse.down();await p.mouse.up();}
   await p.locator('#pick.on [data-pick]').first().waitFor({timeout:45000});const n=await p.locator('#pick.on [data-pick]').count();A.ok(n>=2);await inside(p,Array.from({length:n},(_,i)=>`#pick.on [data-pick="${i}"]`));
   await p.locator('#pick.on [data-pick]').first().click();await p.locator('#result.on').waitFor();await inside(p,['#btnAgain','#btnResShop']);await p.locator('#btnAgain').click();A.equal(await p.evaluate(()=>BBUI.state().stageNo),2);
  }else{
   await p.locator('#flight-play').click();await inside(p,['#flight-drag','#flight-launch','#flight-pause','#flight-less','#flight-more','#flight-lower','#flight-higher']);for(let i=0;i<5;i++)await p.locator('#flight-more').click();for(let i=0;i<3;i++)await p.locator('#flight-higher').click();await p.locator('#flight-launch').click();
   await p.waitForFunction(()=>!document.getElementById('flight-catch').disabled);await inside(p,['#flight-scene','#flight-pause','#flight-catch']);await p.locator('#flight-recommend-balance').waitFor({timeout:65000});await inside(p,['#flight-recommend-buy','#flight-main','#flight-compare','#flight-home']);
  }
  A.deepEqual(errors,[]);console.log('PASS real Game Box playable viewport',game,width,height);
  }catch(e){e.message=`${game} ${width}x${height}: ${e.message}`;throw e;}finally{await c.close();}
 })));let fail=results.filter(x=>x.status==='rejected');for(const r of fail)console.error(r.reason);if(fail.length)process.exitCode=1;
 }finally{await browser.close();}})().finally(()=>server.close()).catch(e=>{console.error(e);process.exitCode=1});
