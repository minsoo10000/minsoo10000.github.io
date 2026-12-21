'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),A=require('node:assert/strict');
const PW=require(process.env.NIGHT_PW||'playwright-core');
const root=path.resolve(__dirname,'../../..');
const server=http.createServer((req,res)=>{
  let name=new URL(req.url,'http://localhost').pathname;
  if(name.endsWith('/'))name+='index.html';
  const file=path.resolve(root,'.'+name);
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.html')?'text/html':'application/octet-stream');res.end(fs.readFileSync(file));}
  catch{res.writeHead(404).end();}
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port+'/games/';
  const kind=process.env.NIGHT_BROWSER||'chromium';
  const browser=await PW[kind].launch(kind==='chromium'?{...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']}:{});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},locale:'ko-KR',hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const state=()=>page.evaluate(()=>NightStall.state().run);
    await page.goto(url);await page.locator('a[href="night-stall/"]').first().click();await page.locator('#main').click();
    A.equal(await page.locator('#closeOpening').isVisible(),false);A.equal((await state()).ops.speed,1);
    await page.locator('#routes').click();await page.locator('[data-layout-tab="crew"]').click();
    const prehire=await state();
    A.match(await page.locator('[data-shift-account]').innerText(),new RegExp('동전 '+prehire.coins+'.*매출 '+prehire.revenue+'.*인건비 0'));
    await page.locator('[data-ops="service"]').click();
    A.match(await page.locator('[data-ops="service"] [data-unavailable]').innerText(),/부족/);
    A.match(await page.locator('[data-shift-account]').innerText(),new RegExp('동전 '+(prehire.coins-12)+'.*매출 '+prehire.revenue+'.*인건비 12'));
    await page.locator('#main').click();
    await page.locator('#closeOpening').waitFor({state:'visible',timeout:100000});
    const before=await state();A.equal(before.ops.speed,1);A.ok(before.time>=45&&before.time<90);
    await page.locator('#closeOpening').tap();await page.locator('#panel[data-kind="result"]').waitFor();
    const ended=await state();A.equal(ended.coins,before.coins);A.equal(ended.revenue,before.revenue);A.equal(ended.stars,1);
    A.match(await page.locator('[data-shift-account]').innerText(),/매출.*인건비 12/);
    const pending=await page.evaluate(()=>JSON.parse(localStorage.getItem('nst.director.save')).pending);
    A.equal(pending.revenue,ended.revenue);
    await page.reload();await page.locator('#main').click();await page.locator('#panel[data-kind="result"]').waitFor();
    A.match(await page.locator('[data-shift-account]').innerText(),/인건비 12/);
    A.equal((await state()).revenue,ended.revenue);
    await page.locator('[data-plan="compact"]').click();await page.locator('#main').click();
    A.equal((await state()).night,2);A.equal(await page.locator('#closeOpening').isVisible(),false);
    A.deepEqual(errors,[]);
    console.log(`PASS ${kind} 390×844 normal speed: close available at ${Math.floor(before.time)}s; revenue ${ended.revenue}, stars ${ended.stars}; cash/wage/disabled reason, pending reload and next night verified`);
  } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
