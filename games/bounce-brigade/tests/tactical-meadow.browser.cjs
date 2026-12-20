'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const evidence=process.env.TACTICAL_EVIDENCE||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'bounce-tactical-'));
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),html=fs.readFileSync(path.join(__dirname,'../index.html'));
const server=http.createServer((q,r)=>{if(q.url.split('?')[0]==='/'){r.setHeader('Content-Type','text/html; charset=utf-8');return r.end(html);}r.writeHead(404).end();});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let checks=0;try{for(const engine of ['chromium','webkit']){const b=await pw[engine].launch({headless:true});try{for(const [width,height] of [[320,568],[390,844],[1280,800]])for(const lang of ['ko','en']){
const c=await b.newContext({viewport:{width,height},locale:lang==='ko'?'ko-KR':'en-US',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(lang=>localStorage.setItem('gamebox:lang',lang),lang);await p.goto('http://127.0.0.1:'+server.address().port);await p.locator('#btnPlay').click();
assert.match(await p.evaluate(()=>BBUI.state().key),/^B1\./);assert(await p.locator('#hHint').isVisible());
await p.locator('body').click({position:{x:1,y:1}});await p.keyboard.press('ArrowLeft');await p.keyboard.press('Enter');await p.waitForFunction(()=>BBUI.state().shots===1);await p.waitForFunction(()=>BBUI.state().phase!=='fly');
await p.evaluate(()=>{ BBUI.data().run=null; BBUI.start(BB.tacticalJourneyKey(10,BB.BASE_POOL),false); });await p.evaluate(()=>BBUI.aim(90));
const boss=await p.evaluate(()=>({relays:BBUI.state().ents.filter(e=>e.relay).length,key:BBUI.state().key,hint:document.getElementById('hHint').textContent,overflow:document.documentElement.scrollWidth>innerWidth+1}));
assert.equal(boss.relays,3);assert.equal(boss.overflow,false);assert.match(boss.hint,lang==='ko'?/도화선.*8%/:/3 fuses.*8%/);
await p.keyboard.press('Escape');await p.keyboard.down('p');await p.keyboard.down('p');await p.keyboard.up('p');
// Button entry also remains available without requiring keyboard input.
if(await p.locator('#pause.on').count())await p.locator('#btnResume').click();
await p.screenshot({path:path.join(evidence,'bounce-tactical-'+engine+'-'+width+'-'+lang+'.png')});
assert.deepEqual(errors,[]);await c.close();checks++;console.log('PASS tactical user entry',engine,width,lang);
}}finally{await b.close();}}}finally{server.close();}assert.equal(checks,12);})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
