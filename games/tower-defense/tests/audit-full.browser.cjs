'use strict';
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'D:/Code/total_web_site/node_modules/playwright-core');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../../..'),ev=process.env.LG_AUDIT_EVIDENCE||path.join(require('os').tmpdir(),'lantern-audit-evidence');fs.mkdirSync(ev,{recursive:true});
const srv=http.createServer((q,r)=>{let f=path.join(root,new URL(q.url,'http://x').pathname);try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.html')?'text/html; charset=utf-8':'text/plain');r.end(fs.readFileSync(f));}catch{r.writeHead(404).end()}});
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));let records=[];
for(const [name,engine] of Object.entries({chromium,webkit})){const browser=await engine.launch({headless:true});try{for(const [width,height]of [[390,844],[1280,720],[1920,1080]]){
 const c=await browser.newContext({viewport:{width,height},locale:'en-US',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:'+srv.address().port+'/games/tower-defense/');await p.locator('#btnPlay').click();await p.waitForFunction(()=>window.LGUI&&LGUI.G.st);
 await p.evaluate(()=>{LGUI.G.tut=-1;document.getElementById('tip').classList.remove('on');LGUI.prog().autoWave=false;});await p.locator('#bSummon').click();await p.locator('#bSummon').click();
 await p.screenshot({path:path.join(ev,name+'-'+width+'-garden.png')});
 await p.locator('#bPause').click();await p.waitForTimeout(350);const rects=await p.evaluate(()=>['pResume','pQuit'].map(id=>{let b=document.getElementById(id).getBoundingClientRect();return{id,y:b.y,bottom:b.bottom,h:b.height}}));for(const r of rects)assert(r.y>=0&&r.bottom<=height&&r.h>=40,JSON.stringify(rects));
 const toggle=await p.locator('#pSound').evaluate(b=>b.parentElement.getBoundingClientRect().height);assert(toggle>=44);await p.screenshot({path:path.join(ev,name+'-'+width+'-pause.png')});await p.locator('#pQuit').click();assert(!/first adventure/i.test(await p.locator('#titleReturnHint').textContent()));await p.locator('#btnPlay').click();
 await p.evaluate(()=>{LGUI.G.tut=-1;document.getElementById('tip').classList.remove('on');LGUI.prog().autoWave=false;});await p.locator('#callBtn').click();await p.waitForTimeout(200);assert(await p.locator('#seasonResource').isHidden());assert(await p.locator('#combatIntel').isVisible());assert(await p.locator('#terrainNote').isHidden());
 await p.evaluate(()=>{LGUI.G.st.result='win'});await p.waitForSelector('#endOv.on');const carry=await p.locator('#carryParty').textContent();assert(/Carried/.test(carry)&&/gold/.test(carry));await p.screenshot({path:path.join(ev,name+'-'+width+'-carry.png')});await p.locator('#eMaps').click();
 for(const n of [1,9,10]) {await p.evaluate(n=>{LGUI.startStage(0,null,11);LGUI.G.tut=-1;LGUI.G.st.wave=n;LGUI.G.st.rewarded=n-1;LGUI.G.st.result='lose'},n);await p.waitForSelector('#endOv.on');const text=await p.locator('#waveOutcome').textContent();assert.equal(text,'Wave reached '+n+' / waves cleared '+(n-1));await p.locator('#eMaps').click()}
 assert.equal(errors.length,0,errors.join());records.push({name,width,height,rects,carry,toggle});await c.close();
}}finally{await browser.close()}}
fs.writeFileSync(path.join(ev,'results.json'),JSON.stringify(records,null,2));console.log('PASS full audit browser',records.length)
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>srv.close());
