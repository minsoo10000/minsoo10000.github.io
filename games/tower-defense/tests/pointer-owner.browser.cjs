'use strict';
// A real mouse drag and native capture on the production board, with independently delivered
// auxiliary PointerEvents (both engines), and a trusted Chromium mobile multi-touch lane.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(process.env.LG_SITE_ROOT||path.join(__dirname,'../../..')),baseline=process.env.EXPECT_BASELINE==='1';
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+new URL(req.url,'http://local').pathname);try{if(!f.startsWith(root+path.sep))throw Error();if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.setHeader('content-type',f.endsWith('.js')?'application/javascript':f.endsWith('.html')?'text/html;charset=utf-8':'text/plain');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
function snapshot(){const s=LGUI.G.st;return{gold:s.gold,rng:s.rng,srng:s.srng,log:s.log,towers:s.towers.map(t=>[t.id,t.x,t.y,t.type,t.g,t.lvl])};}
function raw(){return Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]));}
async function setup(p){
 await p.addInitScript(()=>{try{localStorage.setItem('gamebox:flat','1');}catch(e){}});   // the picture must not change from 3D to flat in the middle of a drag on a machine without a graphics card
 await p.goto('http://127.0.0.1:'+server.address().port+'/games/');
 await p.locator('a[href="tower-defense/index.html"]:visible').first().click();await p.locator('#btnPlay').click();
 await p.evaluate(()=>{LGUI.G.tut=-1;LGUI.prog().autoWave=false;document.getElementById('tip').classList.remove('on');window.pointerHistory=[];const board=document.getElementById('board');for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture'])board.addEventListener(type,e=>pointerHistory.push({type,id:e.pointerId,trusted:e.isTrusted,primary:e.isPrimary,kind:e.pointerType}));});
 await p.locator('#bSummon').click();await p.waitForFunction(()=>LGUI.G.st.towers.length===1&&document.getElementById('board').width>0);
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
}
function point(p,x,y){return p.evaluate(([x,y])=>{const box=document.getElementById('board').getBoundingClientRect(),v=LGView.tile(x,y),q=LG3.live()?LG3.point(v.x+.5,v.y+.5):{x:(v.x+.5)*box.width/LGView.COLS,y:(v.y+.5)*box.height/LGView.ROWS};return[box.left+q.x,box.top+q.y];},[x,y]);}
async function begin(p,x,y){const t=await p.evaluate(()=>LGUI.G.st.towers[0]),a=await point(p,t.x,t.y),z=await point(p,x,y);await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...z,{steps:8});await p.locator('#dragPreview').waitFor({state:'visible'});return await p.evaluate(()=>pointerHistory.filter(e=>e.type==='pointerdown'&&e.trusted).at(-1).id);}
async function assertUnchanged(p,before,saved){A.deepEqual(await p.evaluate(snapshot),before);A.deepEqual(await p.evaluate(raw),saved);}
async function position(p){return p.evaluate(()=>LGUI.G.st.towers.map(t=>[t.x,t.y]));}
async function assertMove(p,before,saved,target){const after=await p.evaluate(snapshot),expected={...before,towers:before.towers.map(t=>[t[0],...target,...t.slice(3)])};A.deepEqual(after,expected);A.notDeepEqual(await p.evaluate(raw),saved);}
async function aux(p,type,id,primary){await p.evaluate(({type,id,primary})=>{const b=document.getElementById('board'),r=b.getBoundingClientRect();b.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:id,pointerType:'touch',isPrimary:primary,button:0,clientX:r.left+r.width*.3,clientY:r.top+r.height*.7}));},{type,id,primary});}
async function lanes(engine){
 const browser=await pw[engine].launch({headless:true});try{for(const [width,height]of [[390,844],[1280,800]]){
 const c=await browser.newContext({viewport:{width,height},locale:'en-US',serviceWorkers:'block',hasTouch:true}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{await setup(p);await begin(p,6,6);await p.mouse.up();A.deepEqual(await position(p),[[6,6]]);
 for(const type of ['pointercancel','lostpointercapture','pointerdown']){
   const target=(await position(p))[0][0]===6?[4,5]:[6,6],id=await begin(p,...target),before=await p.evaluate(snapshot),saved=await p.evaluate(raw);
   await aux(p,type,id+100,type==='pointerdown');await aux(p,'pointerup',id+100,false);await assertUnchanged(p,before,saved);
   A.equal(await p.evaluate(()=>!!LGUI.G.drag),!baseline,type+' must affect only its own capture');
   await p.mouse.up();
   if(baseline){await assertUnchanged(p,before,saved);console.log('REPRO',engine,width,type);}
   else{await assertMove(p,before,saved,target);}
 }
 // Owner cancellation is still unconditional with respect to position, even with a late release.
 const target=(await position(p))[0][0]===6?[4,5]:[6,6],id=await begin(p,...target),before=await p.evaluate(snapshot),saved=await p.evaluate(raw);
 await aux(p,'pointercancel',id,true);A.equal(await p.evaluate(()=>!!LGUI.G.drag),false);await p.mouse.up();await assertUnchanged(p,before,saved);
 await begin(p,...target);await p.mouse.up();A.deepEqual(await position(p),[target]);
 await p.locator('#bPause').click();await p.locator('#pQuit').click();const durable=await p.evaluate(raw);await p.reload();await p.locator('#btnPlay').click();await p.waitForFunction(()=>LGUI.G.st);A.deepEqual(await position(p),[target]);A.deepEqual(await p.evaluate(raw),durable);A.deepEqual(errors,[]);
 console.log('PASS owner cancel, fresh drag and save/reload',engine,width);
 }finally{await c.close();}
 }}finally{await browser.close();}
}
async function trusted(){
 const b=await pw.chromium.launch({headless:true});try{const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'en-US',serviceWorkers:'block'}),p=await c.newPage(),cd=await c.newCDPSession(p),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{await setup(p);await begin(p,6,6);await p.mouse.up();A.deepEqual(await position(p),[[6,6]]);
 const a=await point(p,6,6),z=await point(p,4,5),auxp=await point(p,5,6);
 const finger=(point,id)=>({x:point[0],y:point[1],id}),send=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
 await send('touchStart',[finger(a,7)]);await send('touchMove',[finger(z,7)]);await p.locator('#dragPreview').waitFor({state:'visible'});
 const before=await p.evaluate(snapshot),saved=await p.evaluate(raw);
 await send('touchStart',[finger(z,7),finger(auxp,8)]);
 // CDP's touchEnd list identifies the contact(s) to release. End only the added finger.
 await send('touchEnd',[finger(auxp,8)]);await p.waitForFunction(()=>pointerHistory.some(e=>e.type==='lostpointercapture'&&e.kind==='touch'&&e.trusted&&!e.primary));
 await assertUnchanged(p,before,saved);A.equal(await p.evaluate(()=>!!LGUI.G.drag),!baseline);
 await send('touchEnd',[]);
 if(baseline)await assertUnchanged(p,before,saved);else{await assertMove(p,before,saved,[4,5]);}
 A.deepEqual(errors,[]);console.log(baseline?'REPRO':'PASS','trusted multi-touch auxiliary capture release');
 }finally{await c.close();}
 }finally{await b.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{for(const engine of ['chromium','webkit'])await lanes(engine);await trusted();}finally{server.closeAllConnections();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.closeAllConnections();server.close();});
