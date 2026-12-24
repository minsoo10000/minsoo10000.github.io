'use strict';
// Optional native regression: NODE_PATH=<installed playwright-core> node tests/skill-choice.browser.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {execFileSync}=require('node:child_process');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const IA=require('../src/engine.js'),S=require('../src/save.js');
const app=path.resolve(__dirname,'..'),base=path.resolve(app,'../..');
const legacyHtml=execFileSync('git',['show','06276da83a1c875c2e6e79a0c21e8b018ed5a9d9:games/idle-adventure/index.html'],{cwd:base,maxBuffer:2e6});
function seed(){
 const d=S.migrate(null);d.created=123456;d.started=true;d.tut=true;d.persist=true;d.reduce=true;d.sound=false;d.cheers=false;d.lastSeen=Date.now();
 for(const id of ['bori','musoe','ikki']){d.heroes[id]={lv:10,st:5,g:{w:null,a:null,c:null}};if(!d.order.includes(id))d.order.push(id);d.copies[id]=3;}
 d.heroes.doto.st=5;d.copies.doto=3;d.party=['bori','musoe','ikki'];d.gold=50000;d.best=55;
 d.inv=[{id:451,s:'w',r:2,l:4,v:40,v2:0,k:0}];return d;
}
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://fixture').pathname),file=path.resolve(base,'.'+name);
 if(name==='/host'||name==='/away'){
  res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0">');return;
 }
 if(name==='/games/idle-adventure/previous-fixture.html'){res.setHeader('Content-Type','text/html');res.end(legacyHtml);return;}
 if(!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}
 fs.readFile(file,(e,b)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(b);});
});
async function state(page){return page.evaluate(()=>({star:IAUI.d().heroes.bori.st,copies:IAUI.d().copies,wait:IAUI.d().skillWait,skill:IAUI.d().skill,rev:IAUI.d().skillRevision,serial:IAUI.d().skillSynthN,lv:IAUI.d().heroes.bori.lv,gear:IAUI.d().heroes.bori.g.w?.id,savedLv:JSON.parse(localStorage.getItem(IAS.KEY)).heroes.bori.lv}));}
async function openForge(page){
 await page.locator('.dock [data-sheet="party"]').click();
 await page.locator('#sheetBody .forgeEntry').click();
 if(!await page.locator('.learnFold').evaluate(e=>e.open))await page.locator('.learnFold>summary').click();
 const target=page.locator('[data-act="forgeTarget"][data-id="bori"]');
 if(await target.isEnabled())await target.click();
}
async function select(page){
 await page.locator('[data-act="forgeAdd"][data-id="musoe"]').click();
 await page.locator('[data-act="forgeAdd"][data-id="ikki"]').click();
 await page.locator('[data-act="skillPrepare"]').click();
 await page.waitForFunction(()=>!!IAUI.d().skillWait);
 assert.equal(await page.locator('[data-act="skillTake"]').count(),4);
}
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
 let count=0;
 try{
  for(const [name,driver] of [['chromium',chromium],['webkit',webkit]]){
   const browser=await driver.launch(name==='chromium'?{headless:true,channel:'chrome'}:{headless:true});
   try{for(const width of [320,390])for(const lang of ['ko','en']){
    if(process.env.SYNTHESIS_LANE && process.env.SYNTHESIS_LANE!==[name,width,lang].join(':'))continue;
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce',locale:lang==='ko'?'ko-KR':'en-US'});
    await context.addInitScript(({key,data,lang})=>{
     if(!localStorage.getItem(key)){data.lastSeen=Date.now();localStorage.setItem(key,JSON.stringify(data));}
     localStorage.setItem('gamebox:lang',lang);window.requestAnimationFrame=()=>0;
     const now=Date.now.bind(Date);Date.now=()=>Number(sessionStorage.getItem('clock-fixture'))||now();
     // Sibling frames share one joint navigation history, unlike two independent tabs.
     // Keep the fixture's navigation from closing the other document's sheet.
     if(parent!==window){history.pushState=()=>{};history.back=()=>{};}
    },{key:S.LEGACY_KEY,data:seed(),lang});
    const host=await context.newPage();host.setDefaultTimeout(7500);const errors=[];host.on('pageerror',e=>errors.push(e.message));
    const game=origin+'/games/idle-adventure/index.html';
    await host.goto(origin+'/host');
    assert.equal(await host.evaluate(key=>localStorage.getItem(key),S.KEY),null);
    const legacy=width===320&&lang==='ko' ? await context.newPage() : null;
    let priorRaw;
    if(legacy){
     await legacy.goto(origin+'/games/idle-adventure/previous-fixture.html');
     assert(await legacy.evaluate(key=>IAS.KEY===key,S.LEGACY_KEY));
     priorRaw=await legacy.evaluate(()=>localStorage.getItem(IAS.KEY));
    }
    const writerAttached=host.waitForEvent('frameattached');
    await host.evaluate(src=>{const f=document.createElement('iframe');f.name='writer';f.src=src;f.style='position:fixed;inset:0;border:0;width:100vw;height:100vh';document.body.append(f);},game);
    const page=await writerAttached;await page.waitForURL(game);
    await page.locator('#saveTabNote').waitFor({state:'hidden'});
    assert(await page.evaluate(()=>!!navigator.locks));
    assert.equal((await state(page)).savedLv,10);
    if(legacy)assert.equal(await page.evaluate(key=>localStorage.getItem(key),S.LEGACY_KEY),priorRaw);
    await openForge(page);
    const wrong=page.locator('[data-act="forgeAdd"][data-id="doto"]');assert(await wrong.isDisabled());
    const detail=page.locator('.skillMaterial').filter({has:page.locator('[data-id="musoe"]')}).locator('details');
    await detail.locator('summary').click();assert((await detail.locator('p').last().innerText()).trim().length>1);
    await select(page);const pending=await state(page);assert.equal(pending.star,5);assert.equal(pending.copies.musoe,3);
    await page.goto(game);await page.locator('#saveTabNote').waitFor({state:'hidden'});await openForge(page);assert.deepEqual((await state(page)).wait,pending.wait);
    // Two visible documents sharing this origin: the reader can see the offer but cannot spend it.
    const readerAttached=host.waitForEvent('frameattached');
    await host.evaluate(src=>{const f=document.createElement('iframe');f.name='reader';f.src=src;f.style='position:fixed;inset:0;border:0;width:100vw;height:100vh';document.body.append(f);},game);
    const second=await readerAttached;await second.waitForURL(game);
    await openForge(second);await second.locator('#saveTabNote').waitFor({state:'visible'});
    const choice=second.locator('[data-act="skillTake"][data-i="2"]');assert(await choice.isDisabled());
    await host.locator('iframe[name=writer]').evaluate(f=>f.style.zIndex='2');
    await page.locator('#ovSheet [data-act="close"]').click();
    // Synthesis is nested inside Party; Back keeps Party open and returns focus to its entry.
    await page.locator('#ovSheet.on .forgeEntry').waitFor();
    await page.locator('#sheetBody [data-act="lv"][data-id="bori"]').click();
    await page.locator('#ovSheet [data-act="close"]').click();
    await page.locator('[data-sheet="bag"]').click();
    // Auto-fit may distribute this weapon to a better teammate; intentionally equip Bori here.
    await page.locator('#sheetBody [data-act="equipPick"][data-item="451"]').click();
    await page.locator('#pickBody [data-act="pick"][data-i="0"]').click();
    const ordinary=await state(page);assert.equal(ordinary.lv,11);assert.equal(ordinary.savedLv,11);assert.equal(ordinary.gear,451);assert.equal(ordinary.rev,pending.rev);
    await choice.evaluate(el=>IAUI.act('skillTake',el)); // even an obsolete handler invocation must not write
    assert.equal((await state(second)).copies.musoe,3);assert.equal((await state(page)).savedLv,11);
    // An external same-revision ordinary write which has not emitted a storage event in this
    // document must also fail the raw CAS of an otherwise valid, visible choice.
    await page.locator('#ovSheet [data-act="close"]').click();await openForge(page);
    const rawStale=await page.evaluate(()=>{
     const el=document.querySelector('[data-act="skillTake"][data-i="0"]'),raw=JSON.parse(localStorage.getItem(IAS.KEY));
     raw.heroes.bori.lv=12;localStorage.setItem(IAS.KEY,JSON.stringify(raw));
     IAUI.act('skillTake',el);
     return {lv:IAUI.d().heroes.bori.lv,star:IAUI.d().heroes.bori.st,mem:IAUI.d().copies.musoe};
    });
    assert.deepEqual(rawStale,{lv:12,star:5,mem:3});
    // A natural pagehide (frame navigation) must flush progress accrued since the timer.
    // Suppress the separate visibility listener just for this closing event so it cannot mask a regression.
    await page.evaluate(()=>{
     if(!IA.levelUp(IAUI.d(),'bori'))throw Error('fixture training');
     document.addEventListener('visibilitychange',e=>e.stopImmediatePropagation(),true);
     addEventListener('pagehide',e=>sessionStorage.setItem('trusted-pagehide-level',JSON.stringify([e.isTrusted,JSON.parse(localStorage.getItem(IAS.KEY)).heroes.bori.lv])));
    });
    assert.equal((await state(page)).lv,13);assert.equal((await state(page)).savedLv,12);
    await page.goto(origin+'/away');
    assert.deepEqual(await host.evaluate(()=>JSON.parse(sessionStorage.getItem('trusted-pagehide-level'))),[true,13]);
    await host.locator('iframe[name=writer]').evaluate(f=>f.style.zIndex='0');
    await second.locator('#saveTabNote').waitFor({state:'hidden'});
    if(legacy){
     const persisted=await second.evaluate(el=>{
      const raw=localStorage.getItem(IAS.KEY), set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){if(key===IAS.KEY)throw new DOMException('Full','QuotaExceededError');return set.call(this,key,value);};
      try{IAUI.act('skillTake',el);}finally{Storage.prototype.setItem=set;}
      return localStorage.getItem(IAS.KEY)===raw && IAUI.d().skillSynthN===0 && IAUI.d().copies.musoe===3;
     },await choice.elementHandle());
     assert(persisted);
    }
    await choice.click();
    const done=await state(second);assert.equal(done.star,6);assert.equal(done.copies.musoe,2);assert.equal(done.copies.ikki,2);assert.equal(done.serial,1);assert.equal(done.wait,null);
    assert.equal(done.lv,13);assert.equal(done.savedLv,13);assert.equal(done.gear,451);
    if(legacy){
     const newRaw=await second.evaluate(()=>localStorage.getItem(IAS.KEY));
     await legacy.evaluate(()=>{
      IAUI.d().heroes.bori.lv=77;IAUI.d().best=115;
      document.addEventListener('visibilitychange',e=>e.stopImmediatePropagation(),true);
      addEventListener('pagehide',e=>sessionStorage.setItem('legacy-hide',JSON.stringify([e.isTrusted,JSON.parse(localStorage.getItem(IAS.KEY)).heroes.bori.lv])));
     });
     await legacy.goto(origin+'/away');
     assert.deepEqual(await legacy.evaluate(()=>JSON.parse(sessionStorage.getItem('legacy-hide'))),[true,77]);
     assert.equal(await second.evaluate(()=>localStorage.getItem(IAS.KEY)),newRaw);
     assert.equal(await second.evaluate(k=>JSON.parse(localStorage.getItem(k)).heroes.bori.lv,S.LEGACY_KEY),77);
    }
    await second.goto(game);await second.locator('#saveTabNote').waitFor({state:'hidden'});assert.equal((await state(second)).star,6);assert.equal((await state(second)).serial,1);
    assert.equal(await second.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    if(width===320&&lang==='ko'){
     // The browser lifecycle handler sees a hidden writer and flushes before a new
     // foreground owner applies a controlled two-minute offline interval once.
     const before=await second.evaluate(()=>{
      sessionStorage.setItem('clock-fixture',String(Date.now()));
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
      const d=JSON.parse(localStorage.getItem(IAS.KEY));return {at:d.lastSeen,gold:d.gold,kills:d.kills};
     });
     await host.evaluate(at=>sessionStorage.setItem('clock-fixture',String(at+120000)),before.at);
     await page.goto(game);await page.locator('#saveTabNote').waitFor({state:'hidden'});
     const offline=await page.evaluate(()=>({gold:IAUI.d().gold,kills:IAUI.d().kills}));
     assert(offline.gold>before.gold||offline.kills>before.kills);
     await second.evaluate(()=>{
      delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));dispatchEvent(new Event('focus'));
     });
     await second.locator('#saveTabNote').waitFor({state:'visible'});
     await page.goto(origin+'/away');
     await second.locator('#saveTabNote').waitFor({state:'hidden'});
     assert.deepEqual(await second.evaluate(()=>({gold:IAUI.d().gold,kills:IAUI.d().kills})),offline);
     // Backup import is another whole-save write: a reader cannot publish it.
     await page.goto(game);await page.locator('#saveTabNote').waitFor({state:'visible'});
     const imported=await second.evaluate(()=>{
      const d=IAS.migrate(localStorage.getItem(IAS.KEY));d.heroes.bori.lv=42;
      return JSON.stringify({app:'idle-adventure',data:{[IAS.LEGACY_KEY]:JSON.stringify(d)}});
     });
     const backup={name:'fixture-backup.json',mimeType:'application/json',buffer:Buffer.from(imported)};
     await page.locator('#fileImport').setInputFiles(backup);
     await page.waitForFunction(()=>document.getElementById('ioMsg').textContent.length>0,null,{polling:50});
     assert.equal((await state(second)).savedLv,13);
     const reloaded=second.waitForNavigation();await second.locator('#fileImport').setInputFiles(backup);
     await reloaded;
     // A waiting document can briefly become writer during reload. Close it so the imported tab can resume.
     await page.goto(origin+'/away');await second.locator('#saveTabNote').waitFor({state:'hidden'});
     assert.equal((await state(second)).savedLv,42);assert.equal((await state(second)).gear,451);
     // Game Box exports the canonical data and the old bytes, but its records and stamps use only v2.
     // Close the writer document before exercising an intentional legacy-only hub restore.
     await second.goto(origin+'/away');
     await legacy.goto(origin+'/games/index.html');
     await legacy.waitForFunction(()=>window.Hub,null,{polling:50});
     const hub=await legacy.evaluate(({current,previous})=>({
      best:GAMES.find(g=>g.id==='company').bestEn(k=>JSON.parse(localStorage.getItem(k))),
      stamps:hubStamps.earned(k=>JSON.parse(localStorage.getItem(k))),
      current:JSON.parse(localStorage.getItem(current)).heroes.bori.lv,
      previous:JSON.parse(localStorage.getItem(previous)).heroes.bori.lv,
      keys:Hub.keys()
     }),{current:S.KEY,previous:S.LEGACY_KEY});
     assert.equal(hub.best,'Best: stage 55');assert(hub.stamps.includes('ia2'));assert(!hub.stamps.includes('ia3'));
     assert.deepEqual([hub.current,hub.previous],[42,77]);assert(hub.keys.includes(S.KEY));
     const download=legacy.waitForEvent('download');await legacy.locator('#bk').click();
     const exported=JSON.parse(fs.readFileSync(await (await download).path(),'utf8')).data;
     assert.equal(JSON.parse(exported[S.KEY]).heroes.bori.lv,42);assert.equal(JSON.parse(exported[S.LEGACY_KEY]).heroes.bori.lv,77);
     const oldOnly=JSON.parse(exported[S.LEGACY_KEY]);oldOnly.heroes.bori.lv=41;
     const hubBackup={name:'fixture-gamebox.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({app:'games-box',data:{[S.LEGACY_KEY]:JSON.stringify(oldOnly)}}))};
     await legacy.evaluate(lockName=>new Promise(ready=>{
      navigator.locks.request(lockName,()=>new Promise(done=>{window.releaseCampFixture=done;ready();}));
     }),S.LOCK);
     const beforeMsg=await legacy.locator('#msg').textContent();
     await legacy.locator('#rf').setInputFiles(hubBackup);
     await legacy.waitForFunction(old=>document.getElementById('msg').textContent!==old,beforeMsg,{polling:50});
     assert.equal(await legacy.evaluate(k=>JSON.parse(localStorage.getItem(k)).heroes.bori.lv,S.KEY),42);
     await legacy.evaluate(()=>window.releaseCampFixture());
     await legacy.locator('#rf').setInputFiles(hubBackup);
     await legacy.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).heroes.bori.lv===41,S.KEY,{polling:50});
     assert.equal(await legacy.evaluate(k=>localStorage.getItem(k),S.LEGACY_KEY),exported[S.LEGACY_KEY]);
    }
    assert.deepEqual(errors,[]);count++;console.log('PASS',name,width,lang,'details/reload/cross-document CAS/pagehide/one-star');
    await context.close();
    if(width===320&&lang==='ko'){
     const canonical=await browser.newContext({viewport:{width,height:844}});
     try {
      const saved=seed();saved.best=saved.runBest=1000;saved.cur=1001;
      saved.heroes.bori.g.w={id:907,s:'w',r:7,l:801,v:90};saved.gift.bori={k:'heart',t:3};
      await canonical.addInitScript(({key,data})=>{
       if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(data));
       window.requestAnimationFrame=()=>0;
      },{key:S.KEY,data:saved});
      const p=await canonical.newPage();p.setDefaultTimeout(7500);
      await p.goto(game);await p.locator('#saveTabNote').waitFor({state:'hidden'});await openForge(p);await select(p);
      await p.reload();await p.locator('#saveTabNote').waitFor({state:'hidden'});await openForge(p);
      await p.locator('[data-act="skillTake"][data-i="2"]').click();
      const aggregate=await p.evaluate(()=>{
       const d=JSON.parse(localStorage.getItem(IAS.KEY));return {schema:d.schema,stage:d.cur,grade:d.heroes.bori.g.w.r,star:d.heroes.bori.st,copies:[d.copies.musoe,d.copies.ikki],gift:d.gift.bori,choice:!!d.skill.bori,pending:d.skillWait};
      });
      assert.deepEqual(aggregate,{schema:4,stage:1001,grade:7,star:6,copies:[2,2],gift:{k:'heart',t:3},choice:true,pending:null});
      await p.reload();await p.locator('#saveTabNote').waitFor({state:'hidden'});assert.equal((await state(p)).star,6);assert.equal((await state(p)).gear,907);
      console.log('PASS',name,'canonical rank-7 gear, legacy gift, and one-time two-copy synthesis');
     } finally { await canonical.close(); }
     const fallback=await browser.newContext({viewport:{width,height:844}});
     await fallback.addInitScript(({key,data})=>{
      Object.defineProperty(navigator,'locks',{value:undefined});
      if(!localStorage.getItem(key)){data.lastSeen=Date.now();localStorage.setItem(key,JSON.stringify(data));}
      window.requestAnimationFrame=()=>0;
     },{key:S.LEGACY_KEY,data:seed()});
     const legacy=await fallback.newPage();legacy.setDefaultTimeout(7500);
     await legacy.goto(game);
     await legacy.locator('.dock [data-sheet="party"]').click();
     await legacy.locator('#sheetBody [data-act="lv"][data-id="bori"]').click();
     assert.equal((await state(legacy)).savedLv,11);
     await legacy.locator('#ovSheet [data-act="close"]').click();await openForge(legacy);
     await legacy.locator('[data-act="forgeAdd"][data-id="musoe"]').click();
     await legacy.locator('[data-act="forgeAdd"][data-id="ikki"]').click();
     assert(await legacy.locator('[data-act="skillPrepare"]').isDisabled());
     await legacy.reload();assert.equal((await state(legacy)).savedLv,11);
     await fallback.close();console.log('PASS',name,'no Web Locks ordinary play/save; forge unavailable');
    }
   }}finally{await browser.close();}
  }
  assert(count>0);console.log(count+' native synthesis lanes passed');
 }finally{server.closeAllConnections();await new Promise(ok=>server.close(ok));}
})().catch(e=>{console.error(e);process.exitCode=1;server.closeAllConnections();server.close();});
