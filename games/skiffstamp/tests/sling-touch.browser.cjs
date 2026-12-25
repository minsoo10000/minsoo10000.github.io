// A finger drag in any direction moves the plane and launches on release (real touch input in Chromium, a mouse in WebKit).
const A=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_ROOT||'playwright-core'),base=process.argv[2]||'http://127.0.0.1:8139';
const WAYS={left:[-110,0],'left and down':[-90,60],right:[110,0],'right and down':[80,50],up:[0,-90],'up and right':[70,-70],down:[0,80],slip:[11,5]};
(async()=>{for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{for(const [w,h] of [[390,844],[844,390]]){
const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true,serviceWorkers:'block'}),p=await c.newPage(),errs=[],cd=engine==='chromium'?await c.newCDPSession(p):null;p.on('pageerror',e=>errs.push(e.message));
const mode=()=>p.evaluate(()=>__sky.mode),touch=(type,...at)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:at.map(([x,y],id)=>({x,y,id}))});
const down=async(x,y)=>{if(cd)return touch('touchStart',[x,y]);await p.mouse.move(x,y);await p.mouse.down();},move=(x,y)=>cd?touch('touchMove',[x,y]):p.mouse.move(x,y),up=()=>cd?touch('touchEnd'):p.mouse.up();
const ready=async()=>{await p.goto(base+'/games/skiffstamp/');await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForFunction(()=>window.__sky?.mode==='title');await p.locator('#play').click();await p.waitForFunction(()=>__sky.mode==='ready');};
const x=w*(w<h?.43:.31),y=h*(w<h?.64:.7);
for(const [name,[dx,dy]] of Object.entries(WAYS)){await ready();await down(x,y);for(let i=1;i<=5;i++)await move(x+dx*i/5,y+dy*i/5);await p.waitForTimeout(80);A.equal(await mode(),'ready',name+' waits for the release');await up();
await p.waitForFunction(()=>__sky.mode==='fly',null,{timeout:8000}).catch(()=>{throw Error(`${engine} ${w}: a drag ${name} did not launch`)});const pull=await p.evaluate(()=>__sky.run.pull);A.ok(name==='slip'?pull===.8:pull>=.35&&pull<=1,name+' '+pull);}
// a drag taken back to where it began is still a change of mind
await ready();await down(x,y);await move(x+90,y);await move(x+2,y);await up();await p.waitForTimeout(200);A.equal(await mode(),'ready','a drag brought back does not launch');
// the browser never gets a one-finger drag on the sky for its own swipe; other screens keep theirs
const taken=()=>p.evaluate(()=>['touchstart','touchmove'].map(n=>{const e=new Event(n,{bubbles:true,cancelable:true});Object.defineProperty(e,'touches',{value:[{}]});document.getElementById('scene').dispatchEvent(e);return e.defaultPrevented;}));
A.deepEqual(await taken(),[true,true]);const picture=await p.evaluate(()=>window.SK3?.on?JSON.stringify(SK3.stage.stats()):'flat');await p.locator('#toTitle').click();A.deepEqual(await taken(),[false,false]);
A.deepEqual(errs,[]);console.log('PASS touch drag',engine,w+'x'+h,picture);await c.close();}}finally{await b.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
