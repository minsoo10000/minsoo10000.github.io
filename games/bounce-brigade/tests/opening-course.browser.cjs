'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),site=path.resolve(__dirname,'../../..'),output=process.env.COURSE_EVIDENCE||path.resolve(site,'../bounce-course-evidence');
const base=cp.execFileSync('git',['show','90360558d0741b87397bdab3f606e1f29732594b:games/bounce-brigade/index.html'],{cwd:site,maxBuffer:2e6});
fs.mkdirSync(output,{recursive:true});
const server=http.createServer((q,r)=>{const u=new URL(q.url,'http://localhost');if(u.pathname==='/games/bounce-brigade/'&&u.searchParams.get('base')){r.setHeader('content-type','text/html; charset=utf-8');return r.end(base);}const f=path.resolve(site,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));if(!f.startsWith(site+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.writeHead(404).end();if(f.endsWith('.html'))r.setHeader('content-type','text/html; charset=utf-8');if(f.endsWith('.js'))r.setHeader('content-type','text/javascript');return r.end(fs.readFileSync(f));});
async function shoot(p,k,touch,clocked){
  const before=await p.evaluate(()=>({shots:BBUI.state().shots,phase:BBUI.state().phase}));assert.equal(before.phase,'aim');
  const pos=await p.evaluate(k=>{const s=BBUI.state(),g=BB.geoOf(s),[dx,dy]=BB.AIM[k],r=document.getElementById('arena').getBoundingClientRect();return [r.left+(s.lx+dx*65)/g.W*r.width,r.top+(g.H-g.R-.5+dy*65)/g.H*r.height];},k);
  const start=Date.now();if(touch)await p.touchscreen.tap(...pos);else{await p.mouse.move(...pos);await p.mouse.down();await p.mouse.up();}
  assert.equal(await p.evaluate(()=>BBUI.state().shots),before.shots+1);
  const frames=clocked?await p.evaluate(()=>{let i=0;for(;BBUI.state().phase==='fly'&&i<2500;i++){const q=window.__flightRAF.splice(0);if(q.length!==1)throw Error('Unexpected frame queue: '+q.length);q[0](i*17);}return i;}):null;
  await p.waitForFunction(()=>BBUI.state().phase!=='fly',null,{timeout:65000,polling:50});
  return p.evaluate(ms=>{const s=BBUI.state();return {ms,key:s.key,shots:s.shots,phase:s.phase,orbs:s.orbs,kills:s.kills,bombs:s.killed.bomb||0,balls:s.balls,score:s.score,first:BB.parseKey(s.key).stageNo,remaining:s.ents.filter(e=>BB.FOES[e.t].kind==='m').length};},Date.now()-start).then(r=>({...r,frames,timing:clocked?'manual-frame':'wall-clock'}));
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const u='http://127.0.0.1:'+server.address().port,rows=[];
try{for(const e of ['chromium','webkit']){const b=await pw[e].launch();try{for(const [width,height] of [[1216,684],[390,844]])for(const approach of [90,60])for(const version of ['base','new']){
  const touch=width<500,c=await b.newContext({viewport:{width,height},locale:'en-US',isMobile:touch,hasTouch:touch,deviceScaleFactor:1,reducedMotion:'reduce'}),p=await c.newPage(),errors=[];
  p.on('pageerror',x=>errors.push(x.message));await p.addInitScript(clocked=>{localStorage.setItem('gamebox:lang','en');if(clocked){window.__flightRAF=[];window.requestAnimationFrame=f=>__flightRAF.push(f);}},e==='webkit');
  if(version==='base')await p.goto(u+'/games/bounce-brigade/?base=1');else{await p.goto(u+'/games/');await p.locator('a[href*="bounce-brigade"]').first().click();}
  await p.locator('#btnPlay').click();const initial=await p.evaluate(()=>{const s=BBUI.state();return [s.key,s.ents.length];});
  assert.match(initial[0],version==='base'?/^B1\./:/^E1\./);assert.equal(initial[1],version==='base'?143:18);
  if(version==='new')await p.screenshot({path:path.join(output,`${e}-${width}-${approach}-start.png`)});
  const first=await shoot(p,approach,touch,e==='webkit');
  if(version==='new'){
    assert.equal(first.kills,approach===90?4:8);assert.equal(first.orbs,approach===90?1:0);assert.equal(first.balls,approach===90?6:5);
    await p.screenshot({path:path.join(output,`${e}-${width}-${approach}-afters1.png`)});
    const state=await p.evaluate(()=>({key:BBUI.state().key,log:BBUI.state().log.join(''),score:BBUI.state().score}));
    await p.reload();await p.locator('#btnPlay').click();
    assert.deepEqual(await p.evaluate(()=>({key:BBUI.state().key,log:BBUI.state().log.join(''),score:BBUI.state().score})),state);
  }
  assert.deepEqual(errors,[]);rows.push({engine:e,width,height,approach,version,initial,first});await c.close();}
  // A distinct real game UI progression into O2 → O3 using actual pick buttons.
  const c=await b.newContext({viewport:{width:1216,height:684},locale:'en-US',deviceScaleFactor:1}),p=await c.newPage();await p.addInitScript(clocked=>{if(clocked){window.__flightRAF=[];window.requestAnimationFrame=f=>__flightRAF.push(f);}},e==='webkit');await p.goto(u+'/games/bounce-brigade/');await p.locator('#btnPlay').click();await shoot(p,62,false,e==='webkit');
  await p.locator('#pick [data-pick]').first().click();await p.locator('#btnAgain').click();assert.match(await p.evaluate(()=>BBUI.state().key),/^O2\./);
  for(let i=0;i<12&&await p.evaluate(()=>BBUI.state().phase==='aim');i++)await p.evaluate(()=>{const s=BBUI.state();let best=0,k0=90;for(let k=20;k<=160;k+=3){const q=BB.clone(s);BB.shoot(q,k);const v=q.kills-s.kills;if(v>best){best=v;k0=k;}}BBUI.aim(k0);});
  await p.locator('#pick [data-pick]').first().click();await p.locator('#btnAgain').click();assert.match(await p.evaluate(()=>BBUI.state().key),/^O3\./);await c.close();
}finally{await b.close();}}fs.writeFileSync(path.join(output,'opening-browser.json'),JSON.stringify(rows,null,2));console.log('PASS opening course: '+rows.length+' real pointer/touch comparisons, save restore, C/W upgrade journey through O3');}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
