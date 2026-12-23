// Actual Game Box entry and real-time pointer flights (no engine clock/state mutation).
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const pw = require(process.env.PLAYWRIGHT_ROOT || 'playwright-core'), base = process.argv[2] || 'http://127.0.0.1:8134', out = process.env.EVIDENCE_DIR || path.join(require('node:os').tmpdir(), 'skiff-career-evidence'); fs.mkdirSync(out, {recursive:true});
(async () => {
for (const engine of ['chromium', 'webkit']) {
  const b = await pw[engine].launch({headless:true});
  for (const [width,height,lang] of [[390,844,'ko'], [1280,720,'en']]) {
    const ctx = await b.newContext({viewport:{width,height}, hasTouch:width<500, isMobile:width<500, serviceWorkers:'block'}), p=await ctx.newPage(), errors=[];
    p.on('pageerror', e=>errors.push(e.message));
    await p.addInitScript(l=>localStorage.setItem('gamebox:lang',l),lang);
    await p.goto(base+'/games/'); await p.locator('a.g[data-id="skiffstamp"]').click(); await p.waitForFunction(()=>window.__sky?.mode==='title');
    await p.click('#play'); A.match(await p.textContent('#readyMission'), /400/); await p.click('#launch');
    let up=false, down=false, picked=0; const start=Date.now();
    while(Date.now()-start<85000) {
      const s=await p.evaluate(()=>{const s=__sky.run;return {mode:__sky.mode,alt:s.alt,vy:s.vy,spd:s.spd,dist:s.dist,near:s.things.some(t=>Math.abs(t.x-s.dist)<s.spd*.1)};});
      if(s.mode==='result')break;
      if(s.mode==='pick'){await p.waitForTimeout(470);await p.locator('.card').first().click();picked++;continue;}
      if(s.mode==='fly') {
        if(s.vy>1&&!up){up=true;await p.screenshot({path:path.join(out,engine+'-'+width+'-climb.png')});}
        if(s.vy<-1&&!down){down=true;await p.screenshot({path:path.join(out,engine+'-'+width+'-descent.png')});}
        if(s.near){if(width<500)await p.touchscreen.tap(width*.8,height*.7);else await p.mouse.click(width*.8,height*.7);}
      }
      await p.waitForTimeout(35);
    }
    A.equal(await p.evaluate(()=>__sky.mode),'result');A.ok(up&&down,'actual rising and falling both rendered');A.ok(picked>=1);
    A.equal(await p.evaluate(()=>__sky.rec.licenses[0].stage),1,'real first flight certifies exactly the first route');
    A.equal(await p.locator('.plane.can').count(),0);A.match(await p.textContent('#career'),/1\/4/);
    await p.locator('#career summary').click();
    for (const v of [{width:360,height:640},{width:821,height:462},{width:width,height:height}]) {
      await p.setViewportSize(v); await p.waitForTimeout(350);
      A.ok(await p.evaluate(()=>['again','home'].every(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;})), 'result actions visible even with flight tips expanded '+JSON.stringify(v));
    }
    await p.locator('#career summary').click(); await p.screenshot({path:path.join(out,engine+'-'+width+'-certificate.png')});
    await p.click('#again');await p.click('#launch');await p.waitForTimeout(600);await p.keyboard.press('p');
    const before=await p.evaluate(()=>({alt:__sky.run.alt,dist:__sky.run.dist,rec:structuredClone(__sky.rec)}));
    await p.reload();await p.click('#play');A.equal(await p.evaluate(()=>__sky.mode),'paused');A.equal(await p.evaluate(()=>__sky.run.alt),before.alt);
    for(const viewport of [{width:360,height:640},{width:821,height:462},{width:1920,height:1080}]) {
      await p.setViewportSize(viewport);await p.waitForTimeout(150);
      const fit=await p.evaluate(()=>[...document.querySelectorAll('#instruments,#top,#paused .sheet')].filter(e=>e.getClientRects().length).every(e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;}));A.ok(fit,JSON.stringify(viewport));
    }
    A.deepEqual(errors,[]); await ctx.close();console.log('PASS actual flight',engine,width,height,lang);
  }
  // Existing highest-tier owners keep every asset and can select any earned craft without payment.
  const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),p=await ctx.newPage();
  const old={version:4,coins:12345,levels:{launcher:30,wing:26,pilot:20,rider:24},flights:100,best:98000,craft:5,unlocked:5,next:101,settled:100,stops:14,letters:123,combo:45,checkpoint:null,last:null};
  await p.addInitScript(v=>localStorage.setItem('skiffstamp-flight-v1',JSON.stringify(v)),old);await p.goto(base+'/games/skiffstamp/');
  A.deepEqual(await p.evaluate(()=>[__sky.rec.coins,__sky.rec.best,__sky.rec.unlocked,__sky.rec.craft]),[12345,98000,5,5]);
  await p.click('#play');await p.click('#launch');await p.waitForTimeout(600);await p.keyboard.press('p');await p.click('#land');await p.waitForFunction(()=>__sky.mode==='result');
  A.equal(await p.locator('.plane.far').count(),0);const cash=await p.evaluate(()=>__sky.rec.coins);await p.click('[data-craft="0"]');A.equal(await p.evaluate(()=>__sky.rec.coins),cash);await p.click('[data-craft="5"]');A.equal(await p.evaluate(()=>__sky.rec.coins),cash);await ctx.close();await b.close();
}
})().catch(e=>{console.error(e);process.exit(1)});
