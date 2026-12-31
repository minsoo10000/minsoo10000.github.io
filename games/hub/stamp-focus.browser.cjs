'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://local');const f=path.resolve(root,'.'+(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname));if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(fs.readFileSync(f));});
const seen=p=>p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('games-box:stamps')||'{}')).filter(k=>k.startsWith('ek')).sort());
const hidden=p=>p.locator('#newPop').evaluate(el=>el.hidden);
async function focusState(p,visible,focused,event){
 await p.evaluate(({visible,focused,event})=>{
  window.testVisible=visible;window.testFocused=focused;
  if(event==='focus')window.dispatchEvent(new Event('focus'));else document.dispatchEvent(new Event('visibilitychange'));
 },{visible,focused,event});
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/games/';try{
 for(const engine of ['chromium','webkit']){const browser=await pw[engine].launch();try{
  for(const mobile of [false,true]){
   const c=await browser.newContext({locale:'en-US',viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,serviceWorkers:'block',reducedMotion:'reduce'});
   // Headless Chromium/WebKit report every open page visible/focused. Simulate
   // the actual browser foreground signals while exercising real cross-tab
   // StorageEvents and the production focus/visibility handlers.
   const foregroundSignals=async(p,visible,focused)=>await p.addInitScript(({visible,focused})=>{
    window.testVisible=visible;window.testFocused=focused;
    Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.testVisible?'visible':'hidden'});
    document.hasFocus=()=>window.testFocused;
   },{visible,focused});
   const a=await c.newPage(),b=await c.newPage(),errors=[];
   for(const p of [a,b])p.on('pageerror',e=>errors.push(e.message));
   await foregroundSignals(a,true,true);await foregroundSignals(b,false,false);
   await a.goto(url);await b.goto(url);
   await a.evaluate(()=>{localStorage.setItem('gamebox:lang','en');localStorage.setItem('ember-keeper:v1','{"cleared":12}');localStorage.setItem('diceDungeon.v1','{"best":6}');});
   await b.waitForFunction(()=>document.querySelector('a.g[data-id="ember"]').textContent.includes('Best: stage 12'));
   A.ok((await b.locator('a.g[data-id="dice"]').textContent()).includes('Best: floor 6'));
   A.deepEqual(await seen(a),[],'another tab must not consume newly earned stamps');
   A.equal(await hidden(b),true,'background storage notification must not show popup');
   await b.reload();A.deepEqual(await seen(b),[],'background reload cannot consume');
   await focusState(b,true,false,'visibilitychange');A.deepEqual(await seen(b),[],'visible but unfocused cannot consume');A.equal(await hidden(b),true);
   // Inspect the actual write boundary: the foreground popup is populated and
   // unhidden before the shared stamp is marked seen.
   await b.evaluate(()=>{const original=Storage.prototype.setItem;window.stampWrites=[];Storage.prototype.setItem=function(k,v){if(k==='games-box:stamps')window.stampWrites.push({visible:!document.querySelector('#newPop').hidden,text:document.querySelector('#newPop').textContent});return original.call(this,k,v)}});
   await focusState(a,false,false,'visibilitychange');await focusState(b,true,true,'focus');
   const info=await b.evaluate(()=>window.stampWrites);A.equal(info.length,1);A.equal(info[0].visible,true);A.match(info[0].text,/Chapter 1 keeper/);
   A.deepEqual(await seen(b),['ek1','ek2']);A.equal(await hidden(b),false);
   await b.locator('#langs [data-l="ko"]').evaluate(el=>el.click());
   A.equal(await hidden(b),false);A.match(await b.locator('#newHead').textContent(),/[\u3131-\u318e\uac00-\ud7a3]/);
   await b.locator('#langs [data-l="en"]').evaluate(el=>el.click());
   A.equal(await hidden(b),false);A.match(await b.locator('#newPop').textContent(),/Chapter 1 keeper/);
   await b.locator('#newOk').click();A.equal(await hidden(b),true);
   await focusState(b,true,true,'focus');A.equal(await hidden(b),true);A.equal(await b.evaluate(()=>window.stampWrites.length),1);
   // A second genuine storage change updates the visible record but defers
   // the new stamp until foreground return. Seen stamps remain single awards.
   await focusState(b,false,false,'visibilitychange');
   await a.evaluate(()=>localStorage.setItem('ember-keeper:v1','{"cleared":40}'));
   await b.waitForFunction(()=>document.querySelector('a.g[data-id="ember"]').textContent.includes('Best: stage 40'));
   A.deepEqual(await seen(a),['ek1','ek2']);A.equal(await hidden(b),true);
   await focusState(b,true,true,'visibilitychange');A.equal(await hidden(b),false);
   A.match(await b.locator('#newPop').textContent(),/Keeper of five nights/);A.deepEqual(await seen(b),['ek1','ek2','ek3']);
   A.equal(await b.evaluate(()=>window.stampWrites.length),2);
   A.deepEqual(errors,[]);await c.close();console.log('PASS stamp foreground ownership + cross-tab records '+engine+' '+(mobile?'phone':'PC'));
  }
 }finally{await browser.close()}}
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
