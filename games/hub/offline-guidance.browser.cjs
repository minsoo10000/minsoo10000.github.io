'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright'),root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://local'),f=path.resolve(root,'.'+(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname));if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':f.endsWith('.webmanifest')?'application/manifest+json':'application/octet-stream');res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;try{
for(const engine of ['chromium','webkit']){const browser=await pw[engine].launch();try{for(const mobile of [false,true]){
 const c=await browser.newContext({locale:'en-US',viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,reducedMotion:'reduce'});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'/games/');
 const card=p.locator('a.g[data-id="dice"]');A.match(await card.locator('.offline-note').textContent(),/open Dice Dungeon itself while online/);A.match(await p.locator('#foot').textContent(),/Dice Dungeon separately/);
 await p.locator('#langs [data-l="ko"]').click();A.match(await card.locator('.offline-note').textContent(),/온라인에서 따로/);A.match(await p.locator('#foot').textContent(),/주사위 던전도 따로/);
 A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'no horizontal overflow');
 A.equal(await p.locator('.offline-note').count(),1,'only the separate game gets the setup note');
 if(engine==='chromium'){
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>new Promise(resolve=>{if(navigator.serviceWorker.controller)resolve();else navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});})));
  A.equal(await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration(location.origin+'/dice-dungeon/');return !!reg;}),false,'Game Box worker does not control Dice Dungeon');
  await c.setOffline(true);
  for(const dir of ['tower-defense','idle-adventure','auto-battle','bounce-brigade','skiffstamp','night-stall']){const r=await p.goto(base+'/games/'+dir+'/');A.equal(r.status(),200,dir+' opens from Game Box cache');}
  let failed=false;try{await p.goto(base+'/dice-dungeon/');}catch(e){failed=/ERR_INTERNET_DISCONNECTED|NS_ERROR_OFFLINE|net::ERR_FAILED/i.test(e.message);}A.equal(failed,true,'Dice first navigation is not cached by opening Game Box');
 }
 A.deepEqual(errors,[]);await c.close();console.log('PASS '+engine+' '+(mobile?'phone':'desktop'));
}}finally{await browser.close();}}
}finally{await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
