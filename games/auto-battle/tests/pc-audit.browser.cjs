'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const repo=path.resolve(__dirname,'../../..'),ev=process.env.TEST_ARTIFACTS||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ember-pc-audit-'));
fs.mkdirSync(ev,{recursive:true});
const after=fs.readFileSync(path.join(repo,'games/auto-battle/index.html'),'utf8');
const before=cp.execFileSync('git',['-C',repo,'show','25d9bf0f1ed8242376c97e132f5a1202b48d8cc0:games/auto-battle/index.html'],{encoding:'utf8',maxBuffer:3e6});
const logs=[];
async function load(B,html,vp,lang='ko',calm='reduce'){
 const c=await B.newContext({viewport:vp,locale:lang==='ko'?'ko-KR':'en-US',hasTouch:vp.width<500,reducedMotion:calm}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url());r.fulfill({status:200,contentType:u.pathname.endsWith('.js')?'text/javascript':'text/html; charset=utf-8',body:u.pathname==='/games/auto-battle/'?html:u.pathname==='/games/'?'<a href="/games/auto-battle/">내가 모닥불</a>':''});});
 await p.addInitScript(lang=>{localStorage.setItem('gamebox:lang',lang);requestAnimationFrame=f=>{window.eframe=f;return 1};window.draw=()=>{if(window.eframe)window.eframe(100)}},lang);
 await p.goto('https://minsoo10000.github.io/games/');await p.locator('a').click();await p.locator('#btnPlay').waitFor({state:'visible'});await p.waitForTimeout(120);
 return {c,p,errors};
}
async function fakeFight(p,key='F1.s8h0.k.-.b2'){
 await p.locator('#btnPlay').click();
 await p.evaluate(key=>{const s=EKUI.state();Object.assign(s,EK.newRun(key));s.phase='fight';s.wave=1;s.waveT=0;s.pendPicks=0;s.offer=null;s.spawnQ=[{at:0,t:'toad',boss:true,x:EK.FIREX+110,y:EK.FIREY}];EK.step(s);s.skills={};s.order=[];s.cd={};s.hp=s.maxHp=1000;s.autoFlare=false;s.flareCd=0;draw()},key);
}
(async()=>{
for(const eng of ['chromium','webkit']){
 const B=await pw[eng].launch({headless:true});
 try{
 for(const [w,h] of [[1280,720],[1920,1080],[1024,640],[390,844],[320,667]]){
  for(const [kind,html] of [['before',before],['after',after]]){
   const {c,p,errors}=await load(B,html,{width:w,height:h});
   await p.screenshot({path:path.join(ev,eng+'-'+w+'-'+kind+'-title.png')});
   if(kind==='after'){
    for(const sel of ['#btnPlay','#btnSettings','#titleStatus','#title .gamebox-back']){
     const b=await p.locator(sel).boundingBox();A.ok(b&&b.y>=0&&b.y+b.height<=h,sel+' visible '+JSON.stringify(b));
    }
    A.equal(await p.locator('#btnSettings .sigil').count(),1);
   }
   await fakeFight(p);
   await p.evaluate(()=>{const s=EKUI.state(),e=s.boss;e.lp={t:20,x0:e.x,y0:e.y,tx:EK.FIREX-30,ty:EK.FIREY};s.warns=[{k:'circle',x:EK.FIREX-30,y:EK.FIREY,r:44,T:50,t:20,e:e,c:'slam'}];s.enemies.push({id:999,t:'slime',r:9,x:EK.FIREX-70,y:EK.FIREY+40,ox:EK.FIREX-70,oy:EK.FIREY+40,hp:10,max:10,age:30,wind:0});draw()});
   await p.screenshot({path:path.join(ev,eng+'-'+w+'-'+kind+'-leap.png')});
   if(kind==='after'){
    A.equal(await p.locator('#btnFlare.leapTarget').count(),1);
    if(w===1280){
     await p.locator('#cv').evaluate(e=>e.style.filter='grayscale(1)');
     await p.screenshot({path:path.join(ev,eng+'-leap-grayscale-ready.png')});
     await p.evaluate(()=>{EKUI.state().flareCd=60;draw()});
     await p.screenshot({path:path.join(ev,eng+'-leap-grayscale-cooldown.png')});
     A.equal(await p.locator('#btnFlare').evaluate(e=>e.classList.contains('ready')),false);
     await p.evaluate(()=>{EKUI.state().flareCd=0;draw()});await p.locator('#btnFlare').click();await p.evaluate(()=>{EKUI.tick(12);draw()});
     A.equal(await p.locator('#btnFlare.leapTarget').count(),0);
     await p.screenshot({path:path.join(ev,eng+'-leap-grayscale-ended.png')});
     await p.locator('#cv').evaluate(e=>e.style.filter='');
    }
   }
   await p.evaluate(()=>{const s=EKUI.state();s.phase='offer';s.offer={kind:'skill',ch:['bolt','frost','regen'],left:0};s.skills={bolt:1};s.order=['bolt'];s.picks=[];s.ev=[{k:'hurt',d:7,x:EK.FIREX-40,y:EK.FIREY}];EKUI.tick(0);draw()});
   await p.screenshot({path:path.join(ev,eng+'-'+w+'-'+kind+'-offer.png')});
   if(kind==='after'){
    A.equal(await p.locator('#offerCards .currentEffect').count(),3);
    A.ok((await p.locator('#offerThreat').textContent()).includes('7'));
    const boxes=await p.locator('#offerCards .ocard').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));
    if(w>=1000)A.ok(boxes[0][0]<boxes[1][0]&&boxes[1][0]<boxes[2][0]);else A.ok(boxes[0][1]<boxes[1][1]);
    for(let k=0;k<14;k++){await p.keyboard.press('Tab');A.ok(await p.evaluate(()=>document.activeElement.closest('#offer')),'focus trapped');}
    await p.keyboard.press('1');A.equal(await p.locator('#offer').evaluate(e=>e.classList.contains('on')),false);
   }
   A.deepEqual(errors,[]);A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);logs.push({eng,w,h,kind,passed:true});await c.close();
  }
 }
 for(const lang of ['ko','en'])for(const hp of [1,25,98]){
  const {c,p,errors}=await load(B,after,{width:1280,height:720},lang);
  await fakeFight(p);
  await p.evaluate(hp=>{let s=EKUI.state();s.boss.hp=s.boss.max*hp/100;s.over=true;s.won=false;s.quit=false;EKUI.tick(0);draw()},hp);
  const txt=await p.locator('#resNews').textContent();
  if(hp>10)A.doesNotMatch(txt,lang==='ko'?/거의/:/So close/i);else A.match(txt,lang==='ko'?/거의/:/So close/i);
  await p.screenshot({path:path.join(ev,eng+'-'+lang+'-'+hp+'-result.png')});A.deepEqual(errors,[]);logs.push({eng,lang,hp,passed:true});await c.close();
 }
 const {c,p}=await load(B,after,{width:1280,height:720},'en','no-preference');await fakeFight(p);
 await p.evaluate(()=>{let s=EKUI.state();s.won=true;s.over=true;s.quit=false;s.fell=false;s.lowFr=.8;s.stars=3;s.hurt=0;EKUI.tick(0);draw()});
 A.equal(await p.locator('#resStars .st').count(),1);A.ok((await p.locator('#resCarry').textContent()).includes('Stars'));
 await p.locator('#btnResSkip').click();A.equal(await p.locator('#result').evaluate(e=>e.classList.contains('revealStars')),false);
 await p.screenshot({path:path.join(ev,eng+'-stars-result.png')});await c.close();
 }finally{await B.close()}
}
fs.writeFileSync(path.join(ev,'pc-audit-browser.json'),JSON.stringify(logs,null,2));console.log('PASS',logs.length,'entry/title/leap/offer/result rows plus skip/reduced motion');
})().catch(e=>{console.error(e);process.exitCode=1});

