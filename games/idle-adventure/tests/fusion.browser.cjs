'use strict';
// Real clicks: one tap does the whole round, a ready pair fuses with a reveal, and it is all still there after a reload.
const A=require('node:assert/strict'),fs=require('fs'),http=require('http'),path=require('path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../../..'),game='/games/idle-adventure/';
const host=http.createServer((q,r)=>{const u=new URL(q.url,'http://x').pathname,f=path.join(root,u.slice(1)+(u.endsWith('/')?'index.html':''));try{r.setHeader('content-type',f.endsWith('.js')?'text/javascript':'text/html');r.end(fs.readFileSync(f));}catch(e){r.statusCode=404;r.end();}});
(async()=>{await new Promise(r=>host.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+host.address().port+game+'?flat';let n=0;
for(const engine of (process.env.BROWSERS||'chromium,webkit').split(',')){const b=await pw[engine].launch({headless:true});
 try{for(const [width,height,locale] of [[390,844,'ko-KR'],[360,640,'en-US'],[821,462,'en-US'],[1280,720,'ko-KR']]){
  const c=await b.newContext({viewport:{width,height},locale,hasTouch:width<500}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(8000);
  await p.goto(url);await p.locator('#titleGo').click();await p.waitForFunction(()=>IAUI.d().started);
  await p.evaluate(()=>{const d=IAUI.d();d.bond={bori:30,doto:30};d.copies={bori:3};d.gold=9e4;d.embers=40;d.inv.push({id:901,s:'a',r:2,l:9,v:80,v2:5},{id:902,s:'w',r:2,l:9,v:60,v2:0});d.itemN=950;d.auto=false;});
  await p.waitForFunction(()=>/\+/.test(document.querySelector('#mainSub').textContent)&&document.querySelector('#mainSub').textContent.split('·').length>=4);
  const before=await p.evaluate(()=>IA.power(IAUI.d()));await p.locator('#btnMain').click();
  const s=await p.evaluate(()=>{const d=IAUI.d();return{p:IA.power(d),aw:d.awake.bori,armor:Object.values(d.heroes).some(h=>h.g.a&&h.g.a.id===901),weapon:Object.values(d.heroes).some(h=>h.g.w&&h.g.w.id===902),coach:d.camp.tutor,lv:d.heroes.bori.lv};});
  A.ok(s.p>before*2&&s.aw===1&&s.armor&&s.weapon&&s.coach===1&&s.lv>10,JSON.stringify(s));A.ok(await p.locator('#trainReceipt').innerText());
  if(await p.locator('.nextGoal.hot').isVisible())await p.locator('.nextGoal.hot').click();else{await p.locator('.dock [data-sheet=party]').click();await p.locator('.mixCall').click();}
  const card=p.locator('[data-mix=mix_oak]');await card.locator('[data-act=mixGo]').click();
  await p.locator('#fusionText.on').waitFor();const ok=p.locator('#fusionText [data-act=close]'),box=await ok.boundingBox();A.ok(box.y+box.height<=height+1,'the button is on the screen '+JSON.stringify(box));
  await ok.click();A.equal(await p.evaluate(()=>IAUI.open()),null);A.ok(await p.evaluate(()=>IA.party(IAUI.d()).includes('mix_oak')&&!!IAUI.d().heroes.bori&&!!IAUI.d().heroes.doto));
  await p.evaluate(()=>{const b=IAUI.G().b;b.H.find(h=>h.id==='mix_oak').cd=0;});await p.waitForFunction(()=>IAUI.G().b.H.some(h=>h.oakT>0)||IAR.peek().cutin,null,{timeout:6000});
  A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.reload();await p.waitForFunction(()=>IAUI.d().heroes.mix_oak);A.deepEqual(errors,[]);n++;await c.close();
 }}finally{await b.close();}}
 host.close();console.log('PASS '+n+' fusion journeys with real clicks');
})().catch(e=>{console.error(e);process.exit(1);});
