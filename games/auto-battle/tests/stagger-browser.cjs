'use strict';
const fs=require('node:fs'),http=require('node:http'),A=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=process.argv[2]||require('node:path').resolve(__dirname,'../../..');
const server=http.createServer((q,p)=>{if(q.url==='/'){p.setHeader('Content-Type','text/html; charset=utf-8');p.end(fs.readFileSync(root+'/games/auto-battle/index.html'));}else p.writeHead(404).end();});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{for(const engine of ['chromium','webkit']){let B=await pw[engine].launch({headless:true});try{for(const [width,height] of [[320,667],[390,844],[1280,720]])for(const lang of ['en','ko']){
const c=await B.newContext({viewport:{width,height},locale:lang==='ko'?'ko-KR':'en-US',hasTouch:width<500,reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(lang=>{localStorage.setItem('gamebox:lang',lang);window.requestAnimationFrame=f=>{window.emberFrame=f;return 1};window.stepVisual=()=>{if(window.emberFrame)window.emberFrame(100);};},lang);
await p.goto(`http://127.0.0.1:${server.address().port}/`);await p.locator('#btnPlay').click();A.match(await p.evaluate(()=>EKUI.state().key),/\.b\d+$/);
await p.evaluate(()=>{Object.assign(EKUI.state(),EK.newRun('F1.s24h0.k.-.b2'));let s=EKUI.state();s.phase='fight';s.wave=1;s.waveT=0;s.spawnQ=[{at:0,t:'guard',boss:true,x:EK.FIREX+80,y:EK.FIREY}];EK.step(s);s.skills={};s.order=[];s.cd={};s.pendPicks=0;s.phase='fight';s.offer=null;s.flareCd=0;s.hp=s.maxHp=100000;s.boss.slamT=20;s.boss.wind=0;s.boss.sc=0;window.stepVisual()});
A.match(await p.locator('#nextGoal').textContent(),/0[.]5/);
await p.locator('#btnSpeed').click();
await p.evaluate(()=>{EKUI.state().logCd=200;window.stepVisual()});
A.match(await p.locator('#nextGoal').textContent(),/0[.]25/);
A.match(await p.locator('#nextGoal').textContent(),/1[.]5/);
A.equal(await p.locator('#logTime').textContent(),lang==='ko'?'재충전 4초':'Charging 4s');
await p.locator('#btnSpeed').click();   // 3x
await p.evaluate(()=>window.stepVisual());A.equal(await p.locator('#logTime').textContent(),lang==='ko'?'재충전 3초':'Charging 3s');A.match(await p.locator('#nextGoal').textContent(),/0[.]17/);
await p.locator('#btnSpeed').click();   // back to 1x
await p.evaluate(()=>window.stepVisual());
A.equal(await p.locator('#logTime').textContent(),lang==='ko'?'재충전 7초':'Charging 7s');
await p.evaluate(()=>{for(let i=0;i<5;i++)EK.step(EKUI.state());window.stepVisual()});A.equal(await p.evaluate(()=>EK.flareSituation(EKUI.state()).staggerWindow),true);if(lang==='en')A.match(await p.locator('#nextGoal').textContent(),/NOW/);
if(width<500)await p.locator('#btnFlare').tap();else await p.locator('#btnFlare').click();A.equal(await p.evaluate(()=>EKUI.state().boss.exposed),90);A.equal(await p.evaluate(()=>EKUI.state().boss.slamT),0);
await p.evaluate(()=>{for(let i=0;i<30;i++)EK.step(EKUI.state());window.stepVisual()});A.match(await p.locator('#nextGoal').textContent(),/2.0/);A.match(await p.locator('#nextGoal').textContent(),/30%/);
if(process.env.TEST_ARTIFACTS && width===390 && lang==='en')await p.screenshot({path:process.env.TEST_ARTIFACTS+'/'+engine+'-stagger.png'});
await p.evaluate(()=>{let s=EKUI.state();s.boss.exposed=0;s.boss.slamT=16;s.flareCd=0;window.stepVisual()});await p.locator('#btnFlare').click();A.equal(await p.evaluate(()=>EKUI.state().boss.exposed),0);A.equal(await p.evaluate(()=>EKUI.state().boss.slamT),0);
await p.evaluate(()=>{let s=EKUI.state();s.boss.slamT=15;s.flareCd=0;window.stepVisual()});await p.locator('#btnPause').focus();await p.keyboard.press('f');A.equal(await p.evaluate(()=>EKUI.state().boss.exposed),90);
A.deepEqual(errors,[]);A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);console.log('PASS',engine,width,lang,'touch/click + keyboard; 0.5s window, 3s vulnerability');await c.close();
}}finally{await B.close();}}}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
