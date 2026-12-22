'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_MODULE||'D:/Code/total_web_site/node_modules/playwright-core'),E=require('../src/engine'),B=require('../tools/bot');
const html=fs.readFileSync(path.join(__dirname,'../index.html'));

const host=http.createServer((q,r)=>{if(q.url!=='/'&&!q.url.startsWith('/embed')){r.writeHead(404).end();return;}r.setHeader('content-type','text/html;charset=utf-8');r.end(q.url.startsWith('/embed')?'<body style="margin:0"><iframe sandbox="allow-scripts allow-same-origin" style="display:block;width:100%;height:100vh;border:0" src="/"></iframe>':html)});
(async()=>{await new Promise(r=>host.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+host.address().port;
try{for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{for(const [width,height,lang,embed]of [[320,568,'ko',false],[390,844,'en',false],[1216,684,'en',true]]){
const c=await b.newContext({viewport:{width,height},locale:lang==='ko'?'ko-KR':'en-US',hasTouch:width<500});
await c.addInitScript(()=>{window.requestAnimationFrame=f=>(window.__frame=f,1);localStorage.setItem('gamebox:lang',navigator.language.startsWith('ko')?'ko':'en')});
const outer=await c.newPage(),errors=[];outer.on('pageerror',e=>errors.push(e.message));await outer.goto(url+(embed?'/embed':'/'));
let p=embed?outer.frames().find(f=>f.parentFrame()):outer;
await p.locator('#btnPlay').click();A.match(await p.evaluate(()=>EKUI.state().key),/\.b5$/);
await p.evaluate(()=>{EKUI.tick(200);window.__frame?.(1000);window.__frame?.(1034)});
let ss=await p.evaluate(()=>({key:EKUI.state().key,pressure:EKUI.state().pressureKind,enemies:EKUI.state().enemies.filter(e=>e.pressure).length,goal:document.querySelector('#nextGoal').innerText}));
A.equal(ss.pressure,'heavy');A.ok(ss.enemies>=1);
const flareBox=await p.locator('#btnFlare').boundingBox();A.ok(flareBox.width>=44&&flareBox.height>=44);A.ok(flareBox.y>=0&&flareBox.y+flareBox.height<=height,JSON.stringify({flareBox,width,height,goal:ss.goal}));A.match(ss.goal,lang==='ko'?/파수꾼/:/sentinel/);
await p.locator('#btnFlare').click();const log=await p.evaluate(()=>EKUI.state().log.slice());A.ok(log.some(x=>/^f/.test(x)));
await p.locator('#btnPause').click();await p.locator('#btnHome').click();const checkpoint=await p.evaluate(()=>JSON.stringify(EKUI.data().run));A.ok(checkpoint.includes('.b4'));
await outer.reload();p=embed?outer.frames().find(f=>f.parentFrame()):outer;
await p.locator('#btnPlay').click();A.match(await p.evaluate(()=>EKUI.state().key),/\.b5$/);A.deepEqual(await p.evaluate(()=>EKUI.state().log),log);
// Complete actual restored run by its existing controls/test clock; normal economy records one result only.
for(let n=0;n<500;n++){const state=await p.evaluate(()=>({over:EKUI.state().over,phase:EKUI.state().phase}));if(state.over)break;if(state.phase==='offer')await p.evaluate(()=>EKUI.pick(0));else await p.evaluate(()=>EKUI.tick(300))}
A.equal(await p.locator('#result.on').count(),1);A.match(await p.locator('#resNews').innerText(),lang==='ko'?/이번 구성/:/This build/);
const runs=await p.evaluate(()=>EKUI.data().runs);await p.evaluate(()=>EKUI.tick(10));A.equal(await p.evaluate(()=>EKUI.data().runs),runs);
if(await p.evaluate(()=>EKUI.state().won)){
 await p.locator('#btnAgain').click();A.match(await p.evaluate(()=>EKUI.state().key),/\.b5$/);A.equal(await p.evaluate(()=>EKUI.state().stageNo),2);
 await p.evaluate(()=>{for(let i=0;i<12&&EKUI.state().phase==='offer';i++)EKUI.pick(0);EKUI.tick(200);window.__frame?.(2000);window.__frame?.(2034)});
 A.equal(await p.evaluate(()=>EKUI.state().pressureKind),'pair');A.match(await p.locator('#nextGoal').innerText(),lang==='ko'?/쌍 파수꾼/:/Twin sentinels/);
}
A.deepEqual(errors,[]);await c.close();console.log('PASS cadence native start/telegraph/manual Burst/resume/result',engine,width,lang,embed)
}}finally{await b.close()}}
}finally{host.close()}})().catch(e=>{console.error(e);process.exitCode=1;host.close()});

