'use strict';
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../../..');
const server=http.createServer((request,response)=>{let f=path.join(root,new URL(request.url,'http://x').pathname);try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');response.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':'text/html; charset=utf-8');response.end(fs.readFileSync(f));}catch{response.writeHead(404).end();}});
async function checks(browser,label,width,height,url){
  const context=await browser.newContext({viewport:{width,height},hasTouch:width<500,isMobile:width<500,locale:width===320?'ko-KR':'en-US'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const click=id=>page.locator('#'+id).click(), quit=async()=>{await click('bPause');await click('pQuit');};
  const keys=()=>page.evaluate(()=>Object.fromEntries(Object.entries(LGS.RUN_SLOTS).map(([mode,key])=>[mode,localStorage.getItem(key)])));
  const mode=()=>page.evaluate(()=>LGS.runMode(LGUI.G.st));
  const engage=async()=>{await click('bSummon');await page.waitForFunction(()=>LGUI.G.st.towers.length===1);};
  await page.goto(url);
  // Only simulate prior completion needed to unlock the buttons; all run state is created through real UI.
  await page.evaluate(()=>{const progress=LGUI.prog();progress.cleared[0]=true;progress.bestStage=0;progress.autoWave=false;localStorage.setItem(LGS.KEY,JSON.stringify(progress));});
  await page.reload();
  assert(await page.locator('#btnDaily').isEnabled());
  assert(await page.locator('#btnWeekly').isEnabled());
  for(const id of ['dailyInfo','weeklyInfo']){
    const detail=await page.locator('#'+id).textContent();assert.equal(detail.split(' · ').length,4);
    // what is shown of it stands whole: no part is cut by dots or by the edge of its box
    await page.waitForFunction(i=>{const e=document.getElementById(i);return e.scrollHeight<=e.clientHeight+2;},id);
  }
  for(const [id,k] of [['btnPlay','adventure'],['btnWeekly','weekly'],['btnDaily','daily']]){
    await click(id);assert.equal(await mode(),k);await engage();await quit();
  }
  const saved=await keys();
  for(const k of ['adventure','daily','weekly']){
    assert(saved[k]);assert.equal(JSON.parse(saved[k]).towers.length,1);
  }
  assert.equal(await page.evaluate(()=>localStorage.getItem(LGS.RUN_KEY)),null);
  await page.reload();
  for(const [id,k] of [['btnWeekly','weekly'],['btnDaily','daily'],['btnPlay','adventure']]){
    const before=await keys();
    await click(id);assert.equal(await mode(),k);
    const previous=JSON.parse(before[k]);
    const take=s=>({gold:s.gold,lives:s.lives,wave:s.wave,rules:s.rules,rng:s.rng,towers:s.towers.map(({id,x,y,type,g})=>({id,x,y,type,g}))});
    // Real render frames decrement tower cooldown while the run resumes.
    assert.deepEqual(take(await page.evaluate(()=>LGUI.G.st)),take(previous),'resume same saved game and exact planted tower');
    const current=await keys();for(const [other,raw] of Object.entries(before))if(other!==k)assert.equal(current[other],raw);
    await quit();
  }
  const beforeEnd=await keys();
  await click('btnWeekly');await click('bPause');await click('pRestart');await click('pRestart');
  await page.waitForFunction(()=>document.querySelector('#endOv.on'));
  const afterEnd=await keys();assert.equal(afterEnd.weekly,null);assert.equal(afterEnd.daily,beforeEnd.daily);assert.equal(afterEnd.adventure,beforeEnd.adventure);
  await click('eMaps');
  // Import a format-1 single-slot weekly backup while both other modes are
  // active: legacy routing must restore the intended kind, not replace them.
  assert(await page.evaluate(raw=>LGUI.importBackup(JSON.stringify({app:'lantern-garden',data:{[LGS.RUN_KEY]:raw}})), beforeEnd.weekly));
  const restored=await keys();assert.equal(restored.weekly,beforeEnd.weekly);assert.equal(restored.daily,beforeEnd.daily);assert.equal(restored.adventure,beforeEnd.adventure);
  for (const [tag,kind,field,identity] of [['Daily','daily','daily',20251216],['Weekly','weekly','week',202550]]) {
    const old=await page.evaluate(({kind,identity})=>{
      let st=kind==='daily' ? LG.dailyGame(identity,8) : LG.weeklyGame(identity,8);
      LG.summon(st);LG.callWave(st);
      let raw=LG.serialize(st);localStorage.setItem(LGS.RUN_SLOTS[kind],raw);return raw;
    },{kind,identity});
    await page.reload();
    assert.equal((await keys())[kind],old,'viewing old run does not mutate saved bytes');
    assert.match(await page.locator('#btn'+tag+' b').textContent(),/Resume|이어하기/);
    await click('new'+tag);
    assert(await page.locator('#datedConfirm').isVisible());
    assert.equal((await keys())[kind],old,'viewing confirmation does not mutate saved bytes');
    assert(await page.locator('#datedKeep').evaluate(el=>document.activeElement===el));
    await click('datedKeep');
    assert.equal((await keys())[kind],old,'cancel preserves exact bytes');
    await click('btn'+tag);
    assert.deepEqual(await page.evaluate(({field})=>[LGUI.G.st[field],LGUI.G.st.map,LGUI.G.st.wave,LGUI.G.st.rules,LGUI.G.st.sea||null],{field}),
      [identity,JSON.parse(old).map,JSON.parse(old).wave,8,JSON.parse(old).sea||null]);
    await quit();
    const current=await keys();
    // Conflicting raw bytes arrive in the same slot while replacement confirmation is open.
    await click('new'+tag);
    await page.evaluate(k=>{
      const key=LGS.RUN_SLOTS[k],st=JSON.parse(localStorage.getItem(key));
      st.gold+=1;localStorage.setItem(key,JSON.stringify(st));
    },kind);
    await click('datedReplace');
    assert(await page.locator('#title').isVisible());
    const conflict=await keys();
    assert.equal(JSON.parse(conflict[kind]).gold,JSON.parse(current[kind]).gold+1);
    assert.equal(JSON.parse(conflict[kind])[field],identity);
    for (const other of Object.keys(current)) if (other!==kind) assert.equal(conflict[other],current[other]);
    await click('btn'+tag);
    await click('bPause');await click('pRestart');await click('pRestart');
    await page.waitForFunction(()=>document.querySelector('#endOv.on'));
    assert(await page.evaluate(({kind,identity})=>!!LGUI.prog()[kind][identity],{kind,identity}),'old score is recorded against its old period');
    await click('eMaps');
    await page.evaluate(({kind,old})=>localStorage.setItem(LGS.RUN_SLOTS[kind],old),{kind,old});
    await page.reload();
    await click('new'+tag);
    await click('datedReplace');
    assert(await page.evaluate(({field,identity})=>LGUI.G.st[field]!==identity&&LGUI.G.st.wave===0,{field,identity}),'explicit abandon starts this period only');
    await quit();
  }
  const dims=await page.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth]);assert.equal(dims[1],dims[0]);
  assert.equal(errors.length,0,errors.join());
  await context.close();return {label,width,height,slots:['adventure','weekly','daily']};
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/games/tower-defense/',rows=[];
for(const [launcher,label] of [[chromium,'Chromium'],[webkit,'WebKit']]){const browser=await launcher.launch();try{for(const [w,h] of [[1216,684],[390,844],[320,568]])rows.push(await checks(browser,label,w,h,url));}finally{await browser.close();}}
console.log('PASS switching and resuming existing modes',JSON.stringify(rows));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());