// Local before/after entry and iframe probe. No network analytics or player data.
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'..');
const out=process.env.CG_EVIDENCE||path.resolve(root,'../../../bounce-cg-evidence');fs.mkdirSync(out,{recursive:true});
const html={before:cp.execFileSync('git',['show','f9862cb6495b3d9d1a22a1c3b45cb7bb948515c4:games/bounce-brigade/index.html'],{cwd:root,maxBuffer:2e6}),after:fs.readFileSync(path.join(root,'index.html'))};
const sizes=[[1216,684],[907,510],[821,462],[800,450],[1920,1080],[390,844],[320,568]];
const server=http.createServer((q,r)=>{const u=new URL(q.url,'http://local');r.setHeader('content-type','text/html; charset=utf-8');if(u.pathname==='/games/')return r.end('<a href="/games/bounce-brigade/?v='+u.searchParams.get('v')+'">Bounce Brigade</a>');if(u.pathname==='/host')return r.end('<style>html,body{margin:0}iframe{border:0;display:block;width:100vw;height:100vh}</style><iframe title="Game" sandbox="allow-scripts allow-same-origin" src="/games/bounce-brigade/?v=after"></iframe>');if(u.pathname==='/games/bounce-brigade/')return r.end(html[u.searchParams.get('v')||'after']);if(['/games/season.js','/games/ads-config.js'].includes(u.pathname)){r.setHeader('content-type','text/javascript');return r.end(fs.readFileSync(path.join(root,'..',path.basename(u.pathname))));}r.writeHead(404).end();});
const overlaps=(a,b)=>Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>1;
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
try{for(const eng of ['chromium','webkit']){const browser=await pw[eng].launch();try{for(const [width,height] of sizes){let prior;
for(const version of ['before','after']){const c=await browser.newContext({viewport:{width,height},locale:'en-US',deviceScaleFactor:1,isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(()=>{localStorage.setItem('gamebox:lang','en');Math.random=()=>.315;window.__raf=[];requestAnimationFrame=f=>(__raf.push(f),__raf.length)});
await p.goto(origin+'/games/?v='+version);await p.getByRole('link',{name:'Bounce Brigade'}).click();
// The geometry regression is intentionally paired on the exact legacy B1 run.
await p.waitForFunction(()=>typeof BBUI!=='undefined',null,{polling:25});await p.evaluate(()=>{BBUI.data().run={key:BB.dailyKey(20261218),log:'',journey:false};});
await p.getByRole('button',{name:/Play/}).click();
await p.evaluate(()=>__raf.splice(0).forEach(f=>f(1000)));
const board=await p.locator('#arena').boundingBox(),strip=await p.locator('.combatReadout').boundingBox(),hud=await p.locator('.hud').boundingBox(),tools=await p.locator('.tools').boundingBox();
const initial=await p.evaluate(()=>JSON.stringify(BBUI.state()));
if(version==='before')prior={board,initial};else{
assert.equal(initial,prior.initial,'entry layout does not alter engine state');assert(!overlaps(board,strip)&&!overlaps(board,hud)&&!overlaps(board,tools),'no controls over collision targets');
assert(board.y>=-1&&board.y+board.height<=height+1,'full arena visible');assert(tools.y+tools.height<=height+1,'controls visible');assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)),'no horizontal overflow');
if(width>=760&&width/height>=1.3)assert(board.height>=prior.board.height*(width>1216?1:1.3),'larger board inside '+width+'x'+height+': '+board.height+' vs '+prior.board.height);else assert(board.height>=prior.board.height*.9,'portrait board stays about as large '+width+'x'+height+': '+board.height+' vs '+prior.board.height);
assert.match(await p.locator('#bossReadout').textContent(),/targets left/);assert.match(await p.locator('#volleyReadout').textContent(),/incoming/);assert.match(await p.locator('.hook').textContent(),/Bounce off the walls/);
// Exact live aim data, not an invented damage/DPS forecast. Pointer-down must not fire.
await p.mouse.move(board.x+board.width*.45,board.y+board.height*.20);await p.mouse.down();await p.evaluate(()=>__raf.splice(0).forEach(f=>f(1000)));
assert.equal(await p.evaluate(()=>BBUI.state().shots),0);assert.match(await p.locator('#volleyReadout').textContent(),/First contact:|Wall bank first|previews/);await p.screenshot({path:path.join(out,eng+'-'+width+'-aim.png')});await p.mouse.up();
assert.equal(await p.evaluate(()=>BBUI.state().shots),1);const raw=await p.evaluate(()=>localStorage.getItem(BBS.KEY));assert(raw,'real pointer release persisted a run');
await p.reload();await p.locator('#btnPlay').click();const resumed=await p.evaluate(()=>({key:BBUI.state().key,log:BBUI.state().log.join('')}));assert.equal(resumed.key,JSON.parse(raw).run.key);assert.equal(resumed.log,JSON.parse(raw).run.log);
rows.push({eng,width,height,beforeHeight:prior.board.height,afterHeight:board.height,boardGrowth:board.height/prior.board.height,oneClick:true,restored:true,errors});
}assert.deepEqual(errors,[]);await c.close();}}
// Sandbox iframe entry uses actual controls and remains in the host frame.
const c=await browser.newContext({viewport:{width:1216,height:684},locale:'en-US'}),p=await c.newPage();await p.goto(origin+'/host');const f=p.frameLocator('iframe');await f.locator('#btnPlay').click();await f.locator('#btnPause').click();assert(await f.locator('#pause').evaluate(e=>e.classList.contains('on')));await f.locator('#btnResume').click();assert(await f.locator('#play').evaluate(e=>e.classList.contains('on')));
// Engine-authoritative countdown: real numbered/tactical/legacy boss keys all
// start at turn >= 2 but still need the next completed volley. Synthetic early
// turns exercise the before-increment threshold and the previous-volley meter.
const boss=await f.locator('#arena').evaluate(()=>{
  const outcomes=[];
  for(const key of [BB.stageKey,BB.tacticalJourneyKey,BB.balancedJourneyKey,BB.journeyKeyT]){
    BBUI.data().run=null;BBUI.start(key(10,BB.BASE_POOL));BBUI.tick();
    const before=document.getElementById('volleyReadout').textContent,initial=BBUI.state().bossDue;
    BBUI.aim(90);BBUI.tick();outcomes.push({before,initial,after:BBUI.state().bossDue,hp:document.getElementById('bossReadout').textContent});
  }
  BBUI.data().run=null;BBUI.start(BB.stageKey(10,BB.BASE_POOL));BBUI.state().turn=0;BBUI.tick();const early=[];
  for(let i=0;i<3;i++){early.push(document.getElementById('volleyReadout').textContent);BBUI.aim(90);BBUI.tick();}
  return {outcomes,early,after:BBUI.state().bossDue,hp:document.getElementById('bossReadout').textContent};
});
for(const x of boss.outcomes){assert.equal(x.initial,1);assert.equal(x.before,'Boss arrives after this volley');assert.equal(x.after,0);assert.match(x.hp,/HP \d+/);}
assert.deepEqual(boss.early,['Boss arrives in 3 volleys','Boss arrives in 2 volleys','Boss arrives after this volley']);assert.equal(boss.after,0);assert.match(boss.hp,/HP \d+/);
await c.close();
}finally{await browser.close();}}
fs.writeFileSync(path.join(out,'crazygames-entry.json'),JSON.stringify(rows,null,2));console.log('PASS CrazyGames entry: '+rows.length+' paired viewport/engine conditions + 2 real sandbox iframes');
}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
