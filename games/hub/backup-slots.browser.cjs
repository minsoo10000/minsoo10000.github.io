'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
const server=http.createServer((q,r)=>{const u=new URL(q.url,'http://local');if(!u.pathname.startsWith('/games/'))return r.writeHead(404).end();let f=path.resolve(root,'.'+u.pathname);if(!f.startsWith(root+path.sep))return r.writeHead(403).end();if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f))return r.writeHead(404).end();r.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
const LG=require('../tower-defense/src/engine.js'),dice=require('./fixtures/dice-checkpoints.json');
const sidecars=['lantern-garden:v1:run:adventure','lantern-garden:v1:run:daily','lantern-garden:v1:run:weekly','diceDungeon.dailyRun','diceDungeon.weeklyRun','diceDungeon.challengeRun','skiffstamp-flight-v1'];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let cases=0;
try{for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{for(const viewport of [{width:1216,height:684},{width:320,height:568}]){const c=await b.newContext({viewport,locale:'en-US',acceptDownloads:true,serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/games/');const samples={
 'lantern-garden:v1:run:adventure':LG.serialize(Object.assign(LG.createGame(0,{rules:11,seed:1}),{adv:1})),
 'lantern-garden:v1:run:daily':LG.serialize(LG.dailyGame(20261220,9)),
 'lantern-garden:v1:run:weekly':LG.serialize(LG.weeklyGame(202651,9)),
 'diceDungeon.dailyRun':dice.daily,'diceDungeon.weeklyRun':dice.weekly,'diceDungeon.challengeRun':dice.challenge
};const legacy={'lantern-garden:v1:run':LG.serialize(LG.weeklyGame(202650,9)),'diceDungeon.run':dice.free,'diceDungeon.map':dice.map};
samples['skiffstamp-flight-v1']=JSON.stringify({version:1,coins:80,levels:{launcher:1,wing:0,pilot:0},flights:1,best:618,next:2,settled:1,checkpoint:null,last:null});
await p.evaluate(({samples,legacy})=>{localStorage.clear();localStorage.setItem('gamebox:lang','en');for(const [k,v]of Object.entries({...samples,...legacy}))localStorage.setItem(k,v);localStorage.setItem('unrelated.private','do-not-export');},{samples,legacy});await p.reload();
A.deepEqual(await p.evaluate(keys=>keys.every(k=>Hub.keys().includes(k)),sidecars),true);
const dl=await Promise.all([p.waitForEvent('download'),p.locator('#bk').click()]).then(x=>x[0]);const f=await dl.path(),data=JSON.parse(fs.readFileSync(f,'utf8'));for(const [k,v]of Object.entries({...samples,...legacy}))A.equal(data.data[k],v);A.equal(data.data['unrelated.private'],undefined);
await p.evaluate(keys=>{for(const k of keys)localStorage.removeItem(k)},Object.keys({...samples,...legacy}));await p.locator('#rf').setInputFiles({name:'all-slots.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.waitForFunction(expected=>Object.entries(expected).every(([k,v])=>localStorage.getItem(k)===v),{...samples,...legacy});await p.waitForTimeout(850);
A.equal(await p.evaluate(()=>localStorage.getItem('unrelated.private')),'do-not-export');
// Historical backup omits future sidecars. Restoring it must neither delete those lanes nor omit old keys.
const oldMap=JSON.parse(dice.mapOld);const oldLantern=LG.serialize(Object.assign(LG.createGame(0,{rules:11,seed:22}),{adv:1}));
const old={app:'games-box',format:1,data:{'diceDungeon.map':JSON.stringify(oldMap),'lantern-garden:v1:run':oldLantern}};await p.locator('#rf').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});await p.waitForFunction(raw=>localStorage.getItem('diceDungeon.map')===raw,JSON.stringify(oldMap));await p.waitForTimeout(850);
A.deepEqual(await p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),sidecars),samples);A.equal(await p.evaluate(()=>localStorage.getItem('lantern-garden:v1:run')),oldLantern);A.deepEqual(errors,[]);cases++;console.log('PASS hub sidecar backup/restore '+engine+' '+viewport.width);await c.close();}}finally{await b.close();}}
console.log('PASS '+cases+' browser cases: all new and legacy raw bytes, old backup compatibility, unrelated keys excluded');}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
