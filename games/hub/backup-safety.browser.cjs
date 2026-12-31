'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../..');
const fixture=require('./fixtures/dice-checkpoints.json');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://local');const f=path.resolve(root,'.'+(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname));if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':'text/javascript');res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/games/';try{
for(const engine of ['chromium','webkit']) {const b=await pw[engine].launch();try{for(const mobile of [false,true]){
 const c=await b.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,locale:'en-US',timezoneId:'Asia/Seoul',serviceWorkers:'block',acceptDownloads:true}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
 await p.clock.install({time:new Date('2026-12-27T14:59:00Z')});await p.goto(url);
 const old='{"chainBest":18,"best":12}',other='{"cleared":9}';
 await p.evaluate(({old,other})=>{localStorage.clear();localStorage.setItem('gamebox:lang','en');localStorage.setItem('diceDungeon.v1',old);localStorage.setItem('ember-keeper:v1',other);localStorage.setItem('gamebox:music','0');localStorage.setItem('unrelated.private','private');},{old,other});await p.reload();
 for(const raw of ['{','null','[]','"bad"','{}','{"bogus":1}','{"best":-99}','{"best":1e999}','{"best":"broken"}','{"hero":"not-a-hero"}','{"hero":"__proto__"}']) {
  const backup={app:'games-box',data:{'diceDungeon.v1':raw,'ember-keeper:v1':'{"cleared":1}'}};
  await p.locator('#msg').evaluate(el=>el.textContent='');
  await p.locator('#rf').setInputFiles({name:'damaged.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await p.waitForFunction(()=>!!document.querySelector('#msg').textContent);await p.waitForTimeout(40);
  A.equal(await p.evaluate(()=>localStorage.getItem('diceDungeon.v1')),old);A.equal(await p.evaluate(()=>localStorage.getItem('ember-keeper:v1')),other);A.equal(await p.evaluate(()=>localStorage.getItem('unrelated.private')),'private');
 }
 // Valid native checkpoint must not be lost on an incompatible envelope or mode.
 for(const [name,key,change] of [['map','diceDungeon.map',x=>{x.stage.routes=99}],['daily','diceDungeon.dailyRun',x=>{x.dayKey=123}],['weekly','diceDungeon.weeklyRun',x=>{x.seed=123}],['challenge','diceDungeon.challengeRun',x=>{x.challenge.ver='DD99'}]]){
  const healthy=fixture[name],damaged=JSON.parse(healthy);change(damaged);
  await p.evaluate(({key,healthy})=>localStorage.setItem(key,healthy),{key,healthy});
  await p.locator('#msg').evaluate(el=>el.textContent='');
  await p.locator('#rf').setInputFiles({name:'incompatible.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({data:{[key]:JSON.stringify(damaged),'ember-keeper:v1':'{"cleared":1}'}}))});
  await p.waitForFunction(()=>!!document.querySelector('#msg').textContent);
  A.equal(await p.evaluate(k=>localStorage.getItem(k),key),healthy);
  A.equal(await p.evaluate(()=>localStorage.getItem('ember-keeper:v1')),other);
 }
 const partial={app:'games-box',data:{'diceDungeon.v1':'{"muted":false}'}};
 await p.locator('#rf').setInputFiles({name:'partial.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(partial))});
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('diceDungeon.v1')).muted===false);await p.waitForTimeout(850);
 A.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('diceDungeon.v1')).chainBest),18);A.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('diceDungeon.v1')).best),12);
 await p.clock.setSystemTime(new Date('2026-12-27T15:02:00Z'));
 const download=(await Promise.all([p.waitForEvent('download'),p.locator('#bk').click()]))[0];
 A.equal(download.suggestedFilename(),'games-box-backup-20261228.json');const packed=JSON.parse(fs.readFileSync(await download.path(),'utf8'));A.equal(packed.data['gamebox:music'],'0');A.equal(JSON.parse(packed.data['diceDungeon.v1']).chainBest,18);A.equal(packed.data['unrelated.private'],undefined);
 // A genuine storage event from a second tab refreshes the already-open box.
 const second=await c.newPage();await second.goto(url);await second.evaluate(()=>localStorage.setItem('diceDungeon.v1','{"chainBest":19}'));await p.waitForFunction(()=>document.querySelector('a.g[data-id="dice"]').textContent.includes('3-3'));
 A.deepEqual(errors,[]);await c.close();console.log('PASS hub safe restore, midnight backup, audio, cross-tab '+engine+' '+(mobile?'phone':'PC'));
}}finally{await b.close();}}
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
