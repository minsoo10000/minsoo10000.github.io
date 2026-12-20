'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const site=path.resolve(__dirname,'../../..'),out=process.env.TEMPO_EVIDENCE||path.resolve(site,'../bounce-tempo-evidence');
fs.mkdirSync(out,{recursive:true});
const baseline=cp.execFileSync('git',['show','2156c4d9d3fb2931e33e1f03410ed5527d3d697f:games/bounce-brigade/index.html'],{cwd:site,maxBuffer:2e6});
const server=http.createServer((q,r)=>{const u=new URL(q.url,'http://localhost');if(u.searchParams.has('baseline'))return r.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(baseline);const p=path.resolve(site,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));if(!p.startsWith(site+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return r.writeHead(404).end();r.setHeader('content-type',p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'text/javascript':'text/plain');r.end(fs.readFileSync(p));});
async function pointer(p,k,touch){const [x,y]=await p.evaluate(k=>{const s=BBUI.state(),g=BB.geoOf(s),a=BB.AIM[k],r=document.getElementById('arena').getBoundingClientRect();return[r.left+(s.lx+a[0]*65)/g.W*r.width,r.top+(g.H-g.R-.5+a[1]*65)/g.H*r.height];},k);if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);}
async function spin(p,delta){return p.evaluate(dt=>{window.__time+=dt;const q=window.__raf.splice(0);if(q.length!==1)throw Error('RAF '+q.length);q[0](__time);return BBUI.state().volley?BBUI.state().volley.steps:-1;},delta);}
async function settled(p){await p.evaluate(()=>{let n=0;while(BBUI.state().phase==='fly'&&n++<10000){__time+=1000/60;const q=__raf.splice(0);q[0](__time);}if(n>=10000)throw Error('flight never ended');});}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,rows=[];
try{for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{
for(const width of [1216,390,320])for(const hz of [30,60,120]){
 const c=await b.newContext({viewport:{width,height:width===1216?684:width===390?844:568},hasTouch:width<500,isMobile:width<500,locale:'en-US'}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{localStorage.setItem('gamebox:lang','en');window.__raf=[];window.__time=0;window.requestAnimationFrame=f=>__raf.push(f);});
 await p.goto(url+'/games/bounce-brigade/');await p.locator('#btnPlay').click();assert(await p.locator('#btnAdvance').isDisabled());
 const before=await p.evaluate(()=>JSON.stringify(BB.clone(BBUI.state()))),speed=await p.evaluate(()=>BBUI.data().speed);
 await pointer(p,60,width<500);assert(await p.locator('#toast').evaluate(e=>e.classList.contains('hidden')),'aim hint leaves once the shot has fired');await spin(p,0);for(let i=0;i<hz/2;i++)await spin(p,1000/hz);
 const steps=await p.evaluate(()=>BBUI.state().volley.steps);assert.equal(steps,31,'same physics for 500ms at '+hz+'Hz');assert(!(await p.locator('#btnAdvance').isDisabled()));const liveButton=await p.locator('#btnAdvance').boundingBox();assert(liveButton.height>=44&&liveButton.y>=0&&liveButton.y+liveButton.height<=await p.evaluate(()=>innerHeight),'44px shortcut stays in viewport');if(hz===60)await p.screenshot({path:path.join(out,`${engine}-${width}-flight.png`)});
 const paused=await p.evaluate(()=>JSON.stringify(BB.clone(BBUI.state())));await p.locator('#btnPause').click();for(let i=0;i<10;i++)await spin(p,500);assert.equal(await p.evaluate(()=>JSON.stringify(BB.clone(BBUI.state()))),paused);await p.locator('#btnResume').click();await spin(p,1000/hz);assert.equal(await p.evaluate(()=>BBUI.state().volley.steps),32,'resume does not catch up paused time');
 if(width===1216){await p.locator('#play').focus();await p.keyboard.press('Space');}else await p.locator('#btnAdvance').tap();
 assert(await p.locator('#btnAdvance').isDisabled());await settled(p);
 const result=await p.evaluate(()=>({state:BB.clone(BBUI.state()),speed:BBUI.data().speed,scroll:document.documentElement.scrollWidth>innerWidth,button:document.getElementById('btnAdvance').getBoundingClientRect().toJSON()}));
 assert.equal(result.speed,speed,'fast-forward not saved/global speed');assert.equal(result.scroll,false);assert.equal(result.button.height,0,'shortcut goes away once aiming returns');assert(result.button.x>=0&&result.button.right<=width);
 const expected=await p.evaluate(raw=>{const s=BB.clone(JSON.parse(raw));BB.shoot(s,60);s.events=[];return BB.clone(s);},before);assert.deepEqual(result.state,expected,'all simulation score/damage/carry equal exact normal engine');
 if(hz===60)await p.screenshot({path:path.join(out,`${engine}-${width}-after.png`)});
 const saved=await p.evaluate(()=>{const s=BB.clone(BBUI.state());s.events=[];return JSON.stringify(s);});await p.reload();await p.locator('#btnPlay').click();assert.deepEqual(await p.evaluate(()=>{const s=BB.clone(BBUI.state());s.events=[];return s;}),JSON.parse(saved));assert.deepEqual(errors,[]);rows.push({engine,width,hz,steps,pause:true,fastForward:true,stateExact:true,saveRestore:true});await c.close();
}
// Actual wall-clock mouse/touch on identical first-course states, no time injection.
for(const version of ['baseline','normal','fast']){
 const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'en-US'}),p=await c.newPage();await p.addInitScript(()=>localStorage.setItem('gamebox:lang','en'));await p.goto(url+'/games/bounce-brigade/'+(version==='baseline'?'?baseline=1':''));await p.locator('#btnPlay').click();const start=Date.now();await pointer(p,60,true);if(version==='fast'){await p.waitForTimeout(450);await p.locator('#btnAdvance').tap();}await p.waitForFunction(()=>BBUI.state().phase!=='fly',null,{timeout:30000});const ms=Date.now()-start;rows.push({engine,version,wallMs:ms,state:await p.evaluate(()=>({score:BBUI.state().score,kills:BBUI.state().kills,balls:BBUI.state().balls,log:BBUI.state().log.join('')}))});await c.close();
}
}finally{await b.close();}}
for(const e of ['chromium','webkit']){const r=rows.filter(x=>x.engine===e&&x.version);assert.deepEqual(r[0].state,r[1].state);assert.deepEqual(r[0].state,r[2].state);assert(r[2].wallMs<r[0].wallMs*.7,'manual fast-forward actually shortened waiting');}
fs.writeFileSync(path.join(out,'tempo.json'),JSON.stringify(rows,null,2));console.log('PASS tempo: 18 C/W cadence+pause+input+save routes, 6 real-time before/after volleys',JSON.stringify(rows.filter(x=>x.version)));
}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});



