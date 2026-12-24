const fs=require('fs'),path=require('path'),http=require('http'),cp=require('child_process'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'..'),out=process.env.AUDIT_EVIDENCE||path.join(root,'audit-evidence');
fs.mkdirSync(out,{recursive:true});
const after=fs.readFileSync(path.join(root,'index.html')),before=cp.execFileSync('git',['show',(process.env.QUALITY_BASE||'f9862cb6495b3d9d1a22a1c3b45cb7bb948515c4')+':games/bounce-brigade/index.html'],{cwd:root,maxBuffer:2000000});
const server=http.createServer((q,r)=>{r.setHeader('Content-Type','text/html; charset=utf-8');if(q.url.startsWith('/before'))return r.end(before);if(q.url.startsWith('/after'))return r.end(after);r.writeHead(404).end()});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
try{for(const eng of ['chromium','webkit']){const b=await pw[eng].launch();try{for(const [w,h] of [[390,844],[1280,720],[1920,1080]]){let baseline;
for(const version of ['before','after']){const c=await b.newContext({viewport:{width:w,height:h},reducedMotion:'reduce',hasTouch:w<500,isMobile:w<500}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(()=>{Math.random=()=>.315;localStorage.setItem('gamebox:lang','en');window.__raf=[];requestAnimationFrame=f=>(__raf.push(f),__raf.length)});
await c.route('https://minsoo10000.github.io/**',async r=>{const u=new URL(r.request().url());if(u.pathname==='/games/')return r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(root,'../index.html'))});if(u.pathname==='/games/bounce-brigade/')return r.fulfill({contentType:'text/html; charset=utf-8',body:version==='before'?before:after});const repo=path.resolve(root,'../..'),file=path.resolve(repo,'.'+u.pathname);if(file.startsWith(repo+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});return r.fulfill({status:404,body:''});});
await p.goto('https://minsoo10000.github.io/games/');await p.locator('a[href*="bounce-brigade"]').first().click();await p.waitForFunction(()=>typeof BBUI!=='undefined',null,{polling:25});await p.evaluate(()=>{BBUI.data().run={key:BB.tacticalJourneyKey(1,BB.BASE_POOL),log:'',journey:true};});await p.locator('#btnPlay').click();let box=await p.locator('#arena').boundingBox();
if(version==='after'&&w===1920)assert(box.height>=800);
await p.screenshot({path:path.join(out,eng+'-'+w+'-'+version+'-board.png')});
const x=box.x+box.width*.43,y=box.y+box.height*.28;
await p.mouse.move(x,y);await p.mouse.down();await p.evaluate(()=>__raf.splice(0).forEach(f=>f(1000)));await p.mouse.up();
await p.evaluate(()=>{for(let i=0;i<10000&&BBUI.state().phase==='fly';i++)__raf.splice(0).forEach(f=>f(1017+i*17));if(BBUI.state().phase==='fly')throw Error('volley did not settle');});
const state=await p.evaluate(()=>JSON.stringify(BBUI.state()));if(version==='before')baseline=state;else assert.equal(state,baseline,'completed B1 volley state parity (presentation cadence may differ)');
if(version==='after'){
assert.equal(await p.locator('.iconRow .ic svg').count(),5);
assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)));
await p.locator('#btnSpeed').click();await p.keyboard.press('ArrowRight');const shots=await p.evaluate(()=>BBUI.state().shots);await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>BBUI.state().shots),shots+1);
const atFire=await p.evaluate(()=>({score:BBUI.state().score,key:BBS.KEY}));await p.reload();await p.locator('#btnPlay').click();const settled=await p.evaluate(()=>({score:BBUI.state().score,toast:document.getElementById('toast').textContent}));assert.match(settled.toast,/Previous volley settled/);assert(settled.score>=atFire.score);
await p.reload();await p.locator('#btnPlay').click();assert.equal(await p.evaluate(()=>BBUI.state().score),settled.score);assert.doesNotMatch(await p.locator('#toast').textContent(),/Previous volley settled/);
// Two zero-damage volleys show one valid bank route, then input immediately dismisses it.
await p.evaluate(()=>{BBUI.data().run=null;BBUI.start(BB.tacticalJourneyKey(1,BB.BASE_POOL),false);const s=BBUI.state(),e=s.ents.find(e=>BB.FOES[e.t].kind==='m');e.col=3;e.row=0;e.w=3;e.h=1;e.hp=e.max=100000;s.ents=[e];s.spawnLeft=0;s.bossAt=s.stage;s.helpers=5;BB.rebuild(s);BBUI.aim(90);__raf.splice(0).forEach(f=>f(1000))});
assert.doesNotMatch(await p.locator('#volleyReadout').textContent(),/Example/);
await p.evaluate(()=>{BBUI.aim(90);__raf.splice(0).forEach(f=>f(1000))});
assert.match(await p.locator('#volleyReadout').textContent(),/Example/);
await p.screenshot({path:path.join(out,eng+'-'+w+'-after-bank.png')});
await p.keyboard.press('ArrowLeft');await p.evaluate(()=>__raf.splice(0).forEach(f=>f(1000)));
assert.doesNotMatch(await p.locator('#volleyReadout').textContent(),/Example/);
// Isolated deterministic boss/26-ball rendering fixture; no production state is written.
await p.evaluate(()=>{BBUI.data().run=null;BBUI.start(BB.tacticalJourneyKey(10,BB.BASE_POOL,{balls:21}),false);const s=BBUI.state();const boss=s.ents.find(e=>BB.FOES[e.t].kind==='m');boss.t='boss';boss.name='Boss fixture';boss.max=boss.hp=1153;boss.col=10;boss.row=1;boss.w=6;boss.h=3;BB.rebuild(s);BB.input(s,BB.aimCode(90));for(let i=0;i<1000&&s.volley&&s.volley.launched<26;i++)BB.stepVolley(s);__raf.splice(0).forEach(f=>f(1000))});
assert.match(await p.locator('#bossReadout').textContent(),/HP 1,153/);const strip=await p.locator('.combatReadout').boundingBox();box=await p.locator('#arena').boundingBox();assert(Math.min(strip.x+strip.width,box.x+box.width)-Math.max(strip.x,box.x)<=1||Math.min(strip.y+strip.height,box.y+box.height)-Math.max(strip.y,box.y)<=1,'readout outside collision board');
await p.screenshot({path:path.join(out,eng+'-'+w+'-after-boss.png')});
// Actual engine upgrade clone: rendering choices never changes engine state.
const reward=await p.evaluate(()=>{const s=BBUI.state();s.phase='pick';s.offerKind=null;s.offer=['more','power','heart'];const expected=JSON.stringify(s);BBUI.showPick();return {same:JSON.stringify(s)===expected,delta:[...document.querySelectorAll('.rewardDelta')].map(x=>x.textContent)}});
assert(reward.same);assert.equal(reward.delta.length,3);assert(reward.delta.every(x=>/Balls.*→.*Hit power.*→.*Max hearts/.test(x)));
await p.screenshot({path:path.join(out,eng+'-'+w+'-after-reward.png')});
await p.evaluate(()=>{let s=BBUI.state();s.over=true;s.cause='lost';document.getElementById('toast').classList.remove('hidden');document.getElementById('toast').textContent='Fuse hit!';BBUI.finish()});
assert(await p.locator('#toast').evaluate(e=>e.classList.contains('hidden')));assert.match(await p.locator('#restartNote').textContent(),/Next start:/);assert.equal(await p.locator('#hHint').textContent(),'');
await p.screenshot({path:path.join(out,eng+'-'+w+'-after-result.png')});
if(w<500){await p.evaluate(()=>{BBUI.data().run=null;BBUI.startJourney()});const t=await p.locator('#arena').boundingBox();await p.touchscreen.tap(t.x+t.width*.4,t.y+t.height*.3);assert.equal(await p.evaluate(()=>BBUI.state().shots),1);}
rows.push({eng,w,h,board:box,parity:true,restore:true,reward:true,bank:true,touch:w<500,errors});
}assert.deepEqual(errors,[]);await c.close();}}}finally{await b.close()}}fs.writeFileSync(path.join(out,'quality-results.json'),JSON.stringify(rows,null,2));console.log('PASS audit B01–B08: '+rows.length+' conditions')}finally{server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
