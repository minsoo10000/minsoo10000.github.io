'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../..');
const dice=require('./fixtures/dice-checkpoints.json'),LG=require('../tower-defense/src/engine'),LGS=require('../tower-defense/src/save');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'};
// WebKit's setOffline also disables service-worker pages; drop network connections instead.
let off=false,dropped=0;const server=http.createServer((req,res)=>{if(off){dropped++;return req.socket.destroy()}const u=new URL(req.url,'http://local');const f=path.resolve(root,'.'+(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname));if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/games/';
const payload={app:'games-box',data:{'diceDungeon.map':dice.map,[LGS.RUN_SLOTS.daily]:LG.serialize(LG.dailyGame(20261220,9))}};
const upload=p=>p.locator('#rf').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
try{
 for(const engine of ['chromium','webkit']){
  const browser=await pw[engine].launch();try{
   const c=await browser.newContext({locale:'en-US'}),p=await c.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
   await p.goto(url);await p.waitForFunction(()=>navigator.serviceWorker.controller!==null);
   A.equal(await p.evaluate(()=>!!window.DiceBackupNative||!!window.LGS),false,'native parsers not loaded on initial screen');
   for(const f of ['hub/dice-backup-native.js','tower-defense/src/engine.js','tower-defense/src/save.js'])A.ok(await p.evaluate(async f=>!!(await caches.match(new URL(f,location.href))),f),'cached for offline '+f);
   dropped=0;off=true;await upload(p);
   await p.waitForFunction(({payload})=>Object.entries(payload.data).every(([k,v])=>localStorage.getItem(k)===v),{payload});
   A.ok(dropped>0,'network really unavailable');A.deepEqual(errors,[]);off=false;await c.close();console.log('PASS cold offline native Dice + Lantern checkpoint import '+engine);
   const missing=await browser.newContext({locale:'en-US',serviceWorkers:'block'}),q=await missing.newPage();
   await missing.route('**/*',r=>new URL(r.request().url()).origin!==new URL(url).origin||r.request().url().endsWith('/hub/dice-backup-native.js')?r.abort():r.continue());
   await q.goto(url);await q.evaluate(raw=>localStorage.setItem('diceDungeon.map',raw),dice.mapOld);await upload(q);
   await q.waitForFunction(()=>!!document.querySelector('#msg').textContent);
   A.equal(await q.evaluate(()=>localStorage.getItem('diceDungeon.map')),dice.mapOld);
   A.equal(await q.evaluate(k=>localStorage.getItem(k),LGS.RUN_SLOTS.daily),null);
   await missing.close();console.log('PASS unavailable native parser rejects before writes '+engine);
  }finally{await browser.close();}
 }
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
