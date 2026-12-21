'use strict';
const assert = require('assert/strict'), http=require('http'), fs=require('fs'), path=require('path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(__dirname,'../../..');
const server=http.createServer((q,r)=>{try{let f=path.join(root,new URL(q.url,'http://local').pathname);if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html; charset=utf-8');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end()}});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let passes=0;
  for(const engine of (process.env.LG_FLOW_ENGINES||'chromium,webkit').split(',')){
    const browser=await pw[engine].launch({headless:true,...(engine==='chromium'&&process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}: {})});
    try{for(const viewport of [{width:390,height:844},{width:1280,height:900},{width:568,height:320}]){
      const context=await browser.newContext({viewport}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(()=>localStorage.setItem('gamebox:lang','en'));
      await p.goto(`http://127.0.0.1:${server.address().port}/games/tower-defense/`);await p.waitForFunction(()=>window.LGUI);
      await p.locator('#btnPlay').click();await p.locator('#tipSkip').click();
      // Real UI start and summon; no engine state or result injection in this opening/retry path.
      assert.equal(await p.locator('#waveAuto').getAttribute('aria-checked'),'false');
      await p.locator('#waveAuto').click();
      assert.equal(await p.locator('#waveAuto').getAttribute('aria-checked'),'true');
      await p.clock.install();await p.clock.runFor(12000);
      assert.equal(await p.evaluate(()=>LGUI.G.st.wave),0,'empty opening never starts, including a saved auto preference');
      await p.locator('#bSummon').click();await p.clock.runFor(12000);
      assert.equal(await p.evaluate(()=>LGUI.G.st.wave),0,'summoning does not bypass first-wave preparation');
      assert.match(await p.locator('#waveFlowNote').textContent(),/first wave yourself/);
      const bounds=await p.locator('#waveFlow').boundingBox(), button=await p.locator('#waveAuto').boundingBox();
      assert.ok(bounds.x>=0&&bounds.x+bounds.width<=viewport.width+1&&bounds.y>=0&&bounds.y+bounds.height<=viewport.height+1,'auto control visible');
      assert.ok(button.height>=44&&button.width>=44,'touch target');
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'no horizontal overflow');
      const actions=await p.evaluate(()=>['bSummon','bSummon10','bKup','callBtn'].map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),clip=e.closest('.panel').getBoundingClientRect();return {id,w:r.width,h:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom,clipBottom:clip.bottom,hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};}));
      for(const a of actions) assert.ok(a.w>=44&&a.h>=44&&a.left>=0&&a.right<=viewport.width+1&&a.top>=0&&a.bottom<=Math.min(viewport.height,a.clipBottom)+2&&a.hit,'primary action visible without scrolling: '+JSON.stringify(a));
      if(viewport.height<=500){
        await p.locator('#formationPanel summary').click();assert.equal(await p.locator('#formationPanel').getAttribute('open'),'','formation tools still available by scrolling');
        await p.locator('#formationPanel summary').click();await p.locator('#mainPanel').evaluate(e=>{e.scrollTop=0});
      }
      if(process.env.LG_FLOW_EVIDENCE){fs.mkdirSync(process.env.LG_FLOW_EVIDENCE,{recursive:true});await p.screenshot({path:path.join(process.env.LG_FLOW_EVIDENCE,`preparation-first-${engine}-${viewport.width}.png`)});}
      await p.locator('#callBtn').click();await p.clock.runFor(200);
      assert.equal(await p.evaluate(()=>LGUI.G.st.wave),1,'manual Start launches');
      await p.locator('#bKup').click();
      assert.equal(await p.locator('#waveAuto').isVisible(),true,'auto remains accessible in upgrade panel');
      await p.locator('#waveAuto').click();await p.clock.runFor(13000);
      assert.equal(await p.evaluate(()=>LGUI.G.autoAt),null,'turning off cancels pending countdown');
      assert.equal(await p.evaluate(()=>LGUI.G.st.wave),1,'off never schedules another wave');
      await p.locator('#bPause').click();await p.locator('#pRestart').click();await p.locator('#pRestart').click();await p.clock.runFor(1000);
      await p.locator('#eNext').click();await p.clock.runFor(12000);
      assert.equal(await p.evaluate(()=>LGUI.G.st.wave),0,'retry has no forced first wave');
      await p.locator('#waveAuto').click();await p.clock.runFor(12000);
      assert.equal(await p.evaluate(()=>LGUI.G.st.wave),0,'retry respects preparation even with auto enabled');
      assert.deepEqual(await p.evaluate(()=>({stored:JSON.parse(localStorage.getItem(LGS.KEY)).autoWave,active:LGUI.prog().autoWave})),{stored:true,active:true},'explicit choice saved before reload');
      await p.reload();await p.waitForFunction(()=>window.LGUI);await p.locator('#btnPlay').click();
      assert.deepEqual(await p.evaluate(()=>({stored:JSON.parse(localStorage.getItem(LGS.KEY)).autoWave,active:LGUI.prog().autoWave})),{stored:true,active:true},'same choice loaded after reload');
      assert.equal(await p.locator('#waveAuto').getAttribute('aria-checked'),'true','explicit choice survives reload');
      await p.clock.runFor(12000);assert.equal(await p.evaluate(()=>LGUI.G.st.wave),0,'resumed unstarted preparation stays unstarted');
      // Fixture-only scheduling regression: compare a non-Adventure dated run with a populated
      // post-first-wave Adventure. Existing challenge/engine timing and shared seeds are unchanged.
      const fixture=await p.evaluate(()=>{
        const st=LG.dailyGame(20261221,9); const start=LG.serialize(st); const key=LGS.RUN_KEY;
        LGUI.startGame(st);LGUI.G.tut=-1;return {start,key};
      });
      await p.clock.runFor(11200);
      assert.equal(await p.evaluate(()=>LGUI.G.st.wave),1,'opted-in daily retains first-wave countdown');
      assert.match(await p.locator('#waveFlowNote').textContent(),/Auto|Next wave/);
      assert.deepEqual(errors,[]);
      if(process.env.LG_FLOW_EVIDENCE){fs.mkdirSync(process.env.LG_FLOW_EVIDENCE,{recursive:true});await p.screenshot({path:path.join(process.env.LG_FLOW_EVIDENCE,`${engine}-${viewport.width}.png`)});}
      console.log('PASS preparation flow',engine,viewport.width,viewport.height);passes++;await context.close();
    }}finally{await browser.close();}
  }
  console.log('PASS preparation flow total',passes);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
