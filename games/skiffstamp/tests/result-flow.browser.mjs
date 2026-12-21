import {createServer} from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import{createRequire}from'node:module';import A from 'node:assert/strict';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_ROOT||'playwright-core'),root=path.resolve(fileURLToPath(new URL('../../..',import.meta.url)));
const server=createServer((q,r)=>{try{let f=path.resolve(root,'.'+new URL(q.url,'http://x').pathname);if(!f.startsWith(root+path.sep))throw 0;if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html');r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
try{
 const browser=await pw.chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const [lang,width,height] of [['en',1280,800],['ko',390,844]]){
 const c=await browser.newContext({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await c.addInitScript(lang=>localStorage.setItem('gamebox:lang',lang),lang);
 await p.goto(origin+'/games/');await p.locator('a[href*="skiffstamp/"]').first().click();await p.locator('#flight-play').click();
 for(let i=0;i<5;i++)await p.locator('#flight-more').click();for(let i=0;i<3;i++)await p.locator('#flight-higher').click();await p.locator('#flight-launch').click();
 await p.waitForFunction(()=>SkiffFlight.state().run.distance>110);await p.locator('#flight-pause').click();const before=await p.evaluate(()=>SkiffFlight.state().run);await p.locator('#flight-home').click();
 A.match(await p.locator('#flight-play').innerText(),new RegExp(`${Math.floor(before.distance)}\\s?m`));await p.reload();A.match(await p.locator('#flight-play').innerText(),new RegExp(`${Math.floor(before.distance)}\\s?m`));await p.locator('#flight-play').click();
 await p.locator('#flight-recommend-balance').waitFor({timeout:45000});A.equal(await p.locator('#flight-garage').getAttribute('open'),null);
 const state=await p.evaluate(()=>SkiffFlight.state());A.equal(state.record.flights,1);A.equal(state.record.checkpoint,null);A.match(await p.locator('#flight-recommend-balance').innerText(),new RegExp(state.record.coins));
 A.ok(await p.locator('#flight-compare').isVisible());await p.locator('#flight-garage summary').click();const selected=p.locator('#flight-fleet button[aria-pressed="true"]');A.doesNotMatch(await selected.innerText(),/→/);
 const locked=p.locator('#flight-fleet button[data-craft="5"]');A.match(await locked.innerText(),lang==='ko'?/먼저.*거리.*코인/:/unlock.*first.*best distance.*coins/);await p.locator('#flight-garage summary').click();
 const price=Number((await p.locator('#flight-recommend-buy').innerText()).match(/\d+/)[0]);await p.locator('#flight-recommend-buy').click();await p.locator('#flight-recommend-buy').waitFor({state:'detached'});
 const after=await p.evaluate(()=>SkiffFlight.state());A.equal(after.record.coins,state.record.coins-price);A.equal(after.record.flights,1);A.equal(after.record.best,state.record.best);A.equal(after.record.levels.pilot,1);
 await p.locator('#flight-compare').click();await p.locator('#flight-launch').click();A.equal(await p.evaluate(()=>SkiffFlight.state().run.seed),before.seed);A.deepEqual(errors,[]);
 await c.close();console.log('PASS natural launch, saved aircraft/distance, landed result, real one-time purchase and same wind',lang,width);
 }}finally{await browser.close()}
}finally{server.close()}
