'use strict';
// Use the built page in two real engines. No real profile, network services or save data.
const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const drivers=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const S=require('../src/save.js'), D=require('../src/data.js');
const base=path.resolve(__dirname,'../../..'), game='/games/idle-adventure/';
const allow=new Set([game,'/games/season.js','/games/ads-config.js']);
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://fixture').pathname;
  if(!allow.has(url))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':url===game?'text/html; charset=utf-8':'text/javascript; charset=utf-8'});
  res.end(fs.readFileSync(path.join(base,url.slice(1)+(url===game?'index.html':''))));
});
function fixture() {
  const d=S.migrate(null), gifts=Object.keys(D.TALENT);
  Object.assign(d,{started:true,tut:true,persist:true,auto:false,reduce:true,sound:false,cheers:false,
    best:25,runBest:25,cur:21,gold:90000,lastSeen:Date.now()});
  for(const id of ['bori','doto','musoe','ikki']){
    d.heroes[id]={lv:120,st:5,g:{w:null,a:null,c:null}};
    if(!d.order.includes(id))d.order.push(id);
    d.copies[id]=3;
  }
  d.party=['bori','doto','musoe','ikki'];
  d.inv=[{id:451,s:'w',r:2,l:4,v:40,v2:0,k:0}];
  d.gift.bori={k:gifts[0],t:2}; d.giftWait={id:'bori',k:gifts[1],t:3};
  return d;
}
async function setup(browser,url,dpr,width,height,lang) {
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,reducedMotion:'reduce'});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(({data,key,lang})=>{
    if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem('gamebox:lang',lang); window.requestAnimationFrame=()=>0;
  },{data:fixture(),key:S.KEY,lang});
  await page.goto(url); await page.waitForFunction(()=>window.IAUI);
  await page.locator('#saveTabNote').waitFor({state:'hidden'});
  return {context,page,errors};
}
const focused=async (loc,label)=>assert.equal(await loc.evaluate(el=>document.activeElement===el),true,label);
async function navigation(browser,url,kind,lang) {
  const {context,page:p,errors}=await setup(browser,url,1,320,568,lang);
  try {
    const party=p.locator('.dock [data-sheet=party]');
    await party.click();
    const hero=p.locator('#sheetBody .info[data-act=hero][data-id=bori]');
    await hero.press('Enter');
    const gear=p.locator('#ovHero [data-act=slot][data-slot=w]');
    await gear.click(); await p.locator('#ovPick.on').waitFor();
    await p.keyboard.press('Escape'); await p.locator('#ovHero.on').waitFor(); await focused(gear,'gear picker returns to the hero slot');
    await p.locator('#ovHero [data-act=slot][data-slot=a]').click();
    const status=p.locator('#ovHero.on > .srAnnouncement[role=status]');
    await status.waitFor({state:'attached'});
    const message=await status.textContent();assert.ok(message.trim().length>2);
    assert.match(await p.locator('#ovHero').ariaSnapshot(),/status: /);
    assert.equal(await p.locator('#playScene').evaluate(el=>el.inert),true);
    assert.equal(await p.locator('#toast').evaluate(el=>el.parentElement.id),'ovHero');
    const forge=p.locator('#ovHero [data-act=forgeOpen]');
    await forge.click();
    const reveal=p.locator('#sheetBody [data-act=forgeShow]'); await reveal.click();
    await p.locator('#ovJoin.on').waitFor(); await p.keyboard.press('Escape'); await focused(reveal,'reveal returns to fresh forge opener');
    const add=p.locator('#sheetBody [data-act=forgeAdd][data-id=musoe]');
    await add.focus();await add.press('Enter');
    const drop=p.locator('#sheetBody [data-act=skillDrop][data-id=musoe]'); await focused(drop,'changed focused material control');
    await p.keyboard.press('Escape'); await p.locator('#ovHero.on').waitFor(); await focused(forge,'nested forge returns to its hero opener');
    await p.locator('#ovHero [data-act=back]').click(); await focused(hero,'hero returns to newly rendered party card');
    await p.keyboard.press('Escape'); await focused(party,'party returns to dock');
    await p.locator('#btnSettings').click(); await p.locator('#btnLobby').click();
    const title=p.locator('#titleGo'); await focused(title,'title Continue receives focus');
    const out=await p.evaluate(()=>{
      const G=IAUI.G(), oldKills=G.d.kills, original=IAR.onEvents;let forwarded=0;
      IAR.onEvents=(g,ev)=>{forwarded+=ev.length;return original(g,ev);};
      for(let i=0;i<120;i++)IAUI.loop(100+i*160);
      return {forwarded,oldKills,nowKills:G.d.kills,stale:IAR.peek().kinds};
    });
    assert.equal(out.forwarded,0,'no battle FX dispatched under the title');
    assert.ok(out.nowKills>out.oldKills,'combat simulation continues while on the title');
    assert.deepEqual(out.stale,[]);
    await title.press('Enter'); await p.locator('#ovTitle').waitFor({state:'hidden'});
    // Ordinary companion unlocks found during the simulated battle still open in their normal queue.
    for(let i=0;i<15 && await p.locator('#ovJoin.on').count();i++) await p.keyboard.press('Escape');
    await focused(p.locator('#btnSettings'),'lobby exit returns to the live settings trigger');
    assert.equal(await p.locator('#playScene').evaluate(el=>el.inert),false);
    await p.evaluate(()=>{
      const G=IAUI.G();IAR.frame(G,0);G.ev=[{k:'hit',side:'f',i:0,from:0,v:1234}];IAUI._drain();IAR.frame(G,.01,.01);
    });
    assert.ok(await p.evaluate(want=>IAR.peek().numbers.some(x=>x.text===want),lang==='ko'?'1,234':'1.23K'),'new live hit renders after resuming');
    assert.deepEqual(errors,[]);
    console.log('PASS',kind,lang,'nested focus, active live status, lobby idle/FX isolation');
  } finally {await context.close();}
}
async function pixelRatio(browser,url,kind,dpr) {
  const {context,page:p,errors}=await setup(browser,url,dpr,326,823,'ko');
  try {
    const r=await p.evaluate(()=>{
      const old=IALandscape.paint;let calls=[];
      IALandscape.paint=(g,r,n,h)=>{calls.push({h,w:g.canvas.width,pxh:g.canvas.height});old(g,r,n,h);};
      const G=IAUI.G();IAR.resize();IAR.frame(G,0);
      const first=calls.length;
      for(let i=0;i<60;i++)IAR.frame(G,.014,.014);
      return {dpr:devicePixelRatio,first,calls};
    });
    assert.ok(Math.abs(r.dpr-dpr)<.0001,'native DPR differs '+r.dpr);
    assert.ok(r.first>=1,'fixture must draw the landscape');
    assert.equal(r.calls.length,r.first,'cached canvases unexpectedly repainted');
    assert.ok(r.calls.every(x=>x.w===Math.round(r.dpr*360)));
    assert.ok(r.calls.every(x=>x.pxh>=Math.round(r.dpr*210)));
    assert.deepEqual(errors,[]);
    console.log('PASS',kind,dpr,'real fractional backing pixels reused across 60 frames');
  } finally {await context.close();}
}
async function compactHistory(browser,url,kind,lang) {
  const {context,page:p,errors}=await setup(browser,url,1,568,320,lang);
  try {
    const dock=p.locator('.dock'), bag=dock.locator('[data-sheet=bag]'), map=dock.locator('[data-sheet=map]');
    await bag.click();
    const reserved=await p.evaluate(()=>history.length);
    await p.evaluate(()=>{
      const real=history.back.bind(history);
      history.back=()=>{window.delayedTraversal=real;};
      window.addEventListener('popstate',()=>{window.didTraverse=true;});
    });
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>!!window.delayedTraversal,undefined,{polling:25});
    await map.press('Enter');
    assert.equal(await p.evaluate(()=>history.length),reserved,'reopening must not queue another entry during Back');
    await p.evaluate(()=>{history.back=window.delayedTraversal;delete window.delayedTraversal;history.back();});
    await p.waitForFunction(()=>window.didTraverse&&history.state&&history.state.ia===1,undefined,{polling:25});
    assert.equal(await p.locator('#ovSheet.on').count(),1,'completed Back must not close the freshly opened map');
    assert.equal(await p.evaluate(()=>history.length),reserved,'no duplicate route');
    const dialog=p.locator('#ovSheet.on');
    for(const key of ['Shift+Tab','Tab','Tab','Shift+Tab']){
      await p.keyboard.press(key);
      assert.equal(await dialog.evaluate(el=>el.contains(document.activeElement)),true,'subsequent keyboard focus stays owned');
    }
    await p.keyboard.press('Escape'); await focused(map,'compact map closes back to dock');
    await p.waitForFunction(()=>!history.state,undefined,{polling:25});
    await p.locator('#btnSettings').click(); await p.locator('#btnLobby').click();
    const go=p.locator('#titleGo'), bounds=await go.boundingBox();
    assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=320,'short landscape must show all of Continue: '+JSON.stringify(bounds));
    assert.equal(await p.locator('#titleGo').evaluate(el=>document.elementFromPoint(el.getBoundingClientRect().x+el.getBoundingClientRect().width/2,el.getBoundingClientRect().y+el.getBoundingClientRect().height/2)===el),true);
    assert.deepEqual(errors,[]);
    console.log('PASS',kind,lang,'short title visible and asynchronous browser traversal isolated');
  } finally {await context.close();}
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+game;
  try{
    for(const kind of ['chromium','webkit']){
      if(process.env.IDLE_NATIVE_ENGINE && kind!==process.env.IDLE_NATIVE_ENGINE)continue;
      const browser=await drivers[kind].launch(kind==='chromium'?{channel:'chrome'}:{});
      try{
        for(const lang of ['ko','en'])await navigation(browser,url,kind,lang);
        for(const dpr of [1.1,1.33])await pixelRatio(browser,url,kind,dpr);
        for(const lang of ['ko','en'])await compactHistory(browser,url,kind,lang);
      }finally{await browser.close();}
    }
  } finally {server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
