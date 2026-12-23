'use strict';
// Real pointer gestures at normal speed. Isolated storage; no existing player data.
const A=require('node:assert/strict'),fs=require('fs'),http=require('http'),path=require('path');
const pw=require(process.env.PLAYWRIGHT_PATH||'D:/Code/total_web_site/node_modules/playwright-core');
const root=path.resolve(__dirname,'../../..'),evidence=process.env.LG_RESIZE_EVIDENCE;
const server=http.createServer((req,res)=>{let f=path.join(root,new URL(req.url,'http://local').pathname);try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.setHeader('content-type',f.endsWith('.js')?'application/javascript':f.endsWith('.html')?'text/html;charset=utf-8':'text/plain');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
function snapshot(){const s=LGUI.G.st;return{gold:s.gold,rng:s.rng,srng:s.srng,log:s.log,towers:s.towers.map(t=>[t.id,t.x,t.y,t.type,t.g,t.lvl])};}
function raw(){return Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]));}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let count=0;
try{for(const name of ['chromium','webkit']){const b=await pw[name].launch({headless:true});try{for(const size of [{width:390,height:844},{width:1280,height:800}]){
const c=await b.newContext({viewport:size,locale:'en-US',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
try{await p.goto('http://127.0.0.1:'+server.address().port+'/games/tower-defense/');await p.locator('#btnPlay').click();await p.evaluate(()=>{LGUI.G.tut=-1;LGUI.prog().autoWave=false;document.getElementById('tip').classList.remove('on');});await p.locator('#bSummon').click();
await p.waitForFunction(()=>LGUI.G.st&&LGUI.G.st.towers.length===1&&document.getElementById('board').width>0);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const point=async(x,y)=>p.evaluate(([x,y])=>{const box=document.getElementById('board').getBoundingClientRect(),v=LGView.tile(x,y),q=LG3.live()?LG3.point(v.x+.5,v.y+.5):{x:(v.x+.5)*box.width/LGView.COLS,y:(v.y+.5)*box.height/LGView.ROWS};return[box.left+q.x,box.top+q.y];},[x,y]);
const begin=async(x,y)=>{const t=await p.evaluate(()=>LGUI.G.st.towers[0]),a=await point(t.x,t.y),z=await point(x,y);await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...z,{steps:8});await p.locator('#dragPreview').waitFor({state:'visible'});};
// Uninterrupted moves still commit through the ordinary pointer + engine path.
await begin(6,6);await p.mouse.up();A.deepEqual(await p.evaluate(()=>LGUI.G.st.towers.map(t=>[t.x,t.y])),[[6,6]]);
await begin(4,5);const before=await p.evaluate(snapshot),saved=await p.evaluate(raw);
const next=size.width<500?{width:844,height:390}:{width:900,height:600};await p.setViewportSize(next);
await p.waitForFunction(()=>!LGUI.G.drag&&document.getElementById('dragPreview').hidden&&!document.getElementById('board').classList.contains('dragging'));
await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
// Moving/releasing the same old held pointer may not resurrect a hidden drag.
const staleTarget=await point(4,5);await p.mouse.move(...staleTarget,{steps:5});await p.mouse.up();
A.deepEqual(await p.evaluate(snapshot),before,'a cancelled pre-resize gesture must not move/spend/merge/write a command');A.deepEqual(await p.evaluate(raw),saved,'resize/release must not rewrite any save slot');
if(evidence){fs.mkdirSync(evidence,{recursive:true});await p.screenshot({path:path.join(evidence,name+'-'+size.width+'-cancelled.png')});}
// A fresh pointer gesture in the new geometry remains usable and persists normally.
await begin(5,6);await p.mouse.up();A.deepEqual(await p.evaluate(()=>LGUI.G.st.towers.map(t=>[t.x,t.y])),[[5,6]]);
await p.locator('#bPause').click();await p.locator('#pQuit').click();await p.reload();await p.locator('#btnPlay').click();await p.waitForFunction(()=>LGUI.G.st);A.deepEqual(await p.evaluate(()=>LGUI.G.st.towers.map(t=>[t.x,t.y])),[[5,6]]);A.deepEqual(errors,[]);console.log('PASS viewport gesture cancellation',name,size.width);count++;
}finally{await c.close();}
}}finally{await b.close();}}console.log('PASS',count,'normal-speed C/W narrow+desktop, normal move, resize cancellation, raw saves, fresh move + reload');}finally{server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
