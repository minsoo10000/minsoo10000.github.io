'use strict';
// Closing the page at an awkward moment must not cost the player anything: the chapter's present waiting to be chosen,
// a Lv10 bonus not picked yet, and the blink between the last foe and the result panel.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../../..');
const server=http.createServer((request,response)=>{let f=path.join(root,new URL(request.url,'http://x').pathname);try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');response.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':'text/html; charset=utf-8');response.end(fs.readFileSync(f));}catch{response.writeHead(404).end();}});
const chain=n=>({n,gold:500,lives:20,bag:[]});
async function checks(browser,label,url){
  const context=await browser.newContext({viewport:{width:390,height:844},locale:'ko-KR'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const on=sel=>page.waitForFunction(s=>document.querySelector(s+'.on'),sel);
  const start=(id,n)=>page.evaluate(([id,c])=>{LGUI.startStage(id,c);LGUI.G.tut=-1;if(LGUI.G.st.pages)document.querySelector('.wpage').click();},[id,chain(n)]);
  await page.goto(url);
  // 1. the chapter's present, page closed before choosing: asked again, and the next stage starts with it
  await start('s2-10',19);
  await page.evaluate(()=>{LGUI.G.st.result='win';LGUI.endGame();});
  await on('#endOv');assert.equal(await page.locator('#treasure button').count(),3);
  const gold=await page.evaluate(()=>LGUI.prog().run.chain.gold);
  await page.reload();await page.locator('#btnPlay').click();await on('#pickOv');
  assert.equal(await page.locator('#pickList button').count(),3);assert.equal(await page.locator('#game.on').count(),0,'no stage starts before the choice');
  await page.reload();await page.locator('#btnPlay').click();await on('#pickOv');   // still waiting after a second visit
  await page.locator('#pickList button').first().click();await on('#game');
  assert.deepEqual(await page.evaluate(()=>[LG.stageIndex(LGUI.G.st.map),LGUI.prog().run.chain.gold,'gift' in LGUI.prog().run]),[20,gold+300,false]);
  await page.reload();await page.locator('#btnPlay').click();await on('#game');
  assert.equal(await page.locator('#pickOv.on').count(),0,'one present only');
  // 2. a Lv10 bonus not picked yet
  await start('s1-3',2);
  await page.evaluate(()=>{const st=LGUI.G.st;st.gold=1e6;while((st.kup.spark||0)<10&&LG.kindUpgrade(st,'spark').ok);});
  await on('#pickOv');await page.reload();await page.locator('#btnPlay').click();await on('#game');await on('#pickOv');
  await page.locator('#pickList button').first().click();
  assert.equal(await page.evaluate(()=>LG.kupPicks(LGUI.G.st,'spark')),0);await page.waitForTimeout(900);assert.equal(await page.locator('#pickOv.on').count(),0);
  // 3. closed in the 0.7 s between the last foe and the panel: a win is kept, a loss pays its shards
  await start('s1-4',3);await page.evaluate(()=>{LGUI.G.st.result='win';});await page.reload();
  assert.equal(await page.evaluate(()=>LG.stageIndex(LGUI.prog().run.at)),4,'the win is kept');
  await start('s1-5',4);await page.evaluate(()=>{LGUI.G.st.wave=3;LGUI.G.st.result='lose';});const shards=await page.evaluate(()=>LGUI.prog().shards);await page.reload();
  assert(await page.evaluate(()=>LGUI.prog().shards)>shards,'the loss still pays');assert.equal(await page.evaluate(()=>LGUI.prog().run),null);
  // 4. waves called on top of each other with a fox in the garden: its lanterns still come after coming back, one for each wave
  await start('s1-3',2);
  await page.evaluate(()=>{const st=LGUI.G.st;LGUI.prog().autoWave=false;st.lives=st.maxLives=1e6;st.hand=[{t:'fox',g:3,s:0}];const a=LG.autoTile(st,'fox',3);LG.place(st,0,a.x,a.y);
    window.hold=()=>LGUI.G.st.enemies.forEach(e=>{e.speed=0;e.hp=e.maxHp=1e12;});
    for(let n=0;n<2;n++){LG.callWave(st);while(st.queue.length){LG.step(st,LG.DT);hold();}}});
  await page.waitForFunction(()=>!document.querySelector('#callBtn').disabled);await page.locator('#callBtn').click();
  await page.waitForFunction(()=>LGUI.G.st.wave===3);assert.equal(await page.evaluate(()=>LGUI.G.st.hand.length),0);
  await page.reload();await page.locator('#btnPlay').click();await on('#game');
  assert.deepEqual(await page.evaluate(()=>[LGUI.G.st.wave,LGUI.G.st.rewarded]),[3,0]);
  await page.evaluate(()=>{const st=LGUI.G.st;st.enemies=st.enemies.filter(e=>e.w===3);});await page.waitForFunction(()=>LGUI.G.st.rewarded===2);
  assert.equal(await page.evaluate(()=>LGUI.G.st.hand.length),2);
  await page.reload();await page.locator('#btnPlay').click();await on('#game');await page.evaluate(()=>{const st=LGUI.G.st;st.queue=[];st.enemies=[];});await page.waitForFunction(()=>LGUI.G.st.rewarded===3);
  assert.equal(await page.evaluate(()=>LGUI.G.st.hand.length),3);
  assert.deepEqual(errors,[]);await context.close();return label;
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/games/tower-defense/';
for(const [launcher,label] of [[chromium,'Chromium'],[webkit,'WebKit']]){const browser=await launcher.launch();try{console.log('PASS leaving at awkward moments',await checks(browser,label,url));}finally{await browser.close();}}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
