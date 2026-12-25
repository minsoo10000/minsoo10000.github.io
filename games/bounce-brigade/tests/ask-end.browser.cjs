// Starting another run while one is saved asks first, in a real browser: it fits the screen, holds the keyboard, and a double tap ends nothing.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright');
const html=fs.readFileSync(path.join(__dirname,'../index.html'));
const server=http.createServer((q,s)=>{if(q.url!=='/'){s.writeHead(404).end();return;}s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html);});
const run=p=>p.evaluate(()=>{const r=JSON.parse(localStorage.getItem(BBS.KEY)).run;return r&&r.key+'|'+r.log;});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let count=0;
  try{for(const engine of ['chromium','webkit']){const browser=await pw[engine].launch({headless:true});
    try{for(const [w,h,lang] of [[320,568,'en'],[390,844,'ko'],[844,390,'en'],[1280,720,'ko']]){
      const c=await browser.newContext({viewport:{width:w,height:h},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(lang=>{localStorage.setItem('gamebox:lang',lang);if(!localStorage.getItem('bounce-brigade:v1'))localStorage.setItem('bounce-brigade:v1',JSON.stringify({schema:1,runs:3,tut:true}));},lang);
      await p.goto('http://127.0.0.1:'+server.address().port);
      await p.locator('#btnDaily').click();
      await p.evaluate(()=>{const s=BBUI.state();BB.input(s,BB.aimCode(90));for(let i=0;i<20000&&s.phase==='fly';i++)BB.stepVolley(s);if(s.phase==='pick')BBUI.pick(0);});
      await p.locator('#btnPause').click();await p.locator('#btnHome').click();
      const saved=await run(p);assert.match(saved,/\|.+/,'one shot is saved');
      // a quick second tap lands on nothing that ends the run
      await p.locator('#btnWeek').click();
      assert(await p.locator('#ask').isVisible());assert(await p.locator('#btnAskEnd').isDisabled());
      assert.equal(await p.evaluate(()=>document.activeElement.id),'btnAskKeep');
      for(const id of ['askTitle','askCost','btnAskKeep','btnAskEnd','btnAskBack']){const r=await p.locator('#'+id).boundingBox();assert(r&&r.x>=0&&r.y>=0&&r.x+r.width<=w+1&&r.y+r.height<=h+1,id+' fits '+w+'x'+h+' '+JSON.stringify(r));if(id.startsWith('btn'))assert(r.height>=44,id+' is tall enough to tap');}
      await p.locator('#btnAskEnd:enabled').waitFor();
      await p.keyboard.press('Shift+Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'btnAskBack','Tab stays inside');
      await p.keyboard.press('Escape');assert(await p.locator('#title').isVisible());assert.equal(await run(p),saved);
      await p.locator('#btnDaily').click();await p.locator('#btnAskKeep').click();
      assert(await p.locator('#play').isVisible());assert.equal(await run(p),saved,'keep playing resumes it');
      await p.locator('#btnPause').click();await p.locator('#btnHome').click();
      await p.locator('#btnWeek').click();await p.locator('#btnAskEnd').click();
      assert.equal(await p.evaluate(()=>BBUI.state().mode),'weekly');assert.notEqual(await run(p),saved);
      assert.deepEqual(errors,[]);await c.close();console.log('PASS',engine,w+'x'+h,lang);count++;
    }}finally{await browser.close();}}
    console.log('PASS ask before ending',count);
  }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
