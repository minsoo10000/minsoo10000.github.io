const fs=require('node:fs'),http=require('node:http'),A=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root=process.argv[2]||require('node:path').resolve(__dirname,'../../..');
const server=http.createServer((q,p)=>{if(q.url==='/'){p.setHeader('Content-Type','text/html; charset=utf-8');p.end(fs.readFileSync(root+'/games/auto-battle/index.html'));}else{p.writeHead(404).end();}});
async function click(p,selector){const e=p.locator(selector).first();await e.waitFor({state:'visible'});await e.scrollIntoViewIfNeeded();let b=await e.boundingBox();A.ok(b);await p.mouse.click(b.x+b.width/2,b.y+b.height/2);}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}/`;let rows=[];try{
for(const engine of ['chromium','webkit']){let B=await pw[engine].launch({headless:true});try{for(const [width,height] of [[320,667],[390,844],[960,540],[1280,720]])for(const lang of ['en','ko']){
const c=await B.newContext({viewport:{width,height},locale:lang==='ko'?'ko-KR':'en-US',hasTouch:width<500,reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(lang=>{localStorage.setItem('gamebox:lang',lang);window.requestAnimationFrame=f=>{window.emberFrame=f;return 1};window.stepVisual=()=>{if(window.emberFrame)window.emberFrame(100);};},lang);
await p.goto(url);await click(p,'#btnPlay');
await p.evaluate(()=>{const st=EKUI.state();st.phase='fight';st.autoFlare=false;st.flareCd=0;st.warns=[];window.stepVisual();});
A.match(await p.locator('#nextGoal').textContent(),/Lv/);
await p.evaluate(()=>{const st=EKUI.state();st.warns=[{k:'circle',fn:'ice',x:EK.FIREX-90,y:EK.FIREY,T:20,t:0,r:10,dmg:1,c:'ice'},{k:'circle',fn:'ice',x:EK.FIREX+20,y:EK.FIREY,T:25,t:0,r:10,dmg:1,c:'ice'}];window.stepVisual();});
A.match(await p.locator('#nextGoal').textContent(),/Ice eruption|얼음 폭발/);A.match(await p.locator('#nextGoal').textContent(),/0.9/);
await click(p,'#btnFlare');await p.evaluate(()=>window.stepVisual());A.match(await p.locator('#toast').textContent(),/Interrupted 2|2회 차단/);
A.equal(await p.evaluate(()=>EKUI.state().blocks),2);
await p.evaluate(()=>{const st=EKUI.state();st.flareCd=0;st.warns=[{k:'circle',fn:'ice',x:EK.FIREX-30,y:EK.FIREY,T:8,t:0,r:10,dmg:1,c:'ice'}];window.stepVisual();});
await click(p,'#btnFlare');await p.evaluate(()=>window.stepVisual());A.ok(await p.locator('#praise.perfect.on').count());A.equal(await p.evaluate(()=>EKUI.state().blocks),3);
await click(p,'#btnPause');const t=await p.evaluate(()=>EKUI.state().t);await p.evaluate(()=>window.stepVisual());A.equal(await p.evaluate(()=>EKUI.state().t),t);
A.deepEqual(errors,[]);A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
await p.locator('#btnResume').click();
await p.evaluate(()=>{let st=EKUI.state();st.boss={hp:10,t:'crow'};st.enemies=[];st.warns=[];st.foeShots=[];st.flareCd=0;window.stepVisual()});
A.match(await p.locator('#nextGoal').textContent(),/Crow:|까마귀:/);
await p.evaluate(()=>{let st=EKUI.state();st.foeShots=[{x:EK.FIREX-50,y:EK.FIREY,vx:3,vy:0}];window.stepVisual()});
A.match(await p.locator('#nextGoal').textContent(),/Incoming shots|불씨 탄막/);
A.ok(await p.locator('#nextGoal.dangerCue').count());
if (process.env.TEST_ARTIFACTS && width===390 && lang==='en') await p.screenshot({path:process.env.TEST_ARTIFACTS+'/'+engine+'-ember-tell.png'});
await p.evaluate(()=>{let st=EKUI.state();st.boss=null;st.foeShots=[];st.flareCd=0;window.stepVisual()});
await p.keyboard.press('f'); A.ok(await p.evaluate(()=>EKUI.state().flareCd>0));
rows.push({engine,width,height,lang,ok:true});console.log(rows.at(-1));await c.close();
}}finally{await B.close();}}
}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
