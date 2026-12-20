'use strict';const A=require('assert/strict'),fs=require('fs'),http=require('http'),path=require('path'),pw=require('D:/Code/total_web_site/node_modules/playwright-core');
const root=path.resolve(__dirname,'../../..'), B=require(root+'/games/bounce-brigade/src/engine'),S=require(root+'/games/bounce-brigade/src/save'),bot=require(root+'/games/bounce-brigade/tools/bot');
function fixture(won){
 const s=won?bot.play(B.extendedJourneyKey(10,B.BASE_POOL),'careful',1):B.newGame(B.extendedJourneyKey(19,B.BASE_POOL));
 if(!won)for(let i=0;i<100&&!s.over;i++)B.shoot(s,90);
 A.equal(s.cause,won?'clear':'out');
 const ts=s.log.slice();while(ts[ts.length-1].length!==2)ts.pop();
 const last=ts.pop(),live=B.replay(s.key,ts.join(''));A.equal(live.phase,'aim');
 B.input(live,last);A.equal(live.phase,'fly');
 const d=S.defaults();d.run={key:B.arcJourneyKey(5,B.BASE_POOL),log:'',journey:true};d.journey={key:d.run.key,n:5};
 d.practiceRun={key:live.key,log:live.log.join('')};return d;
}
const sv=http.createServer((q,r)=>{let f=path.resolve(root,'.'+new URL(q.url,'http://local').pathname);if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f))return r.writeHead(404).end();r.setHeader('content-type',f.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');r.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>sv.listen(0,'127.0.0.1',r));try{
for(const e of ['chromium','webkit']){const b=await pw[e].launch();try{
 for(const kind of ['death','clear','mismatch','repeat','menu','malformed','blocked']){const c=await b.newContext({viewport:{width:390,height:844}}),p=await c.newPage(),url='http://127.0.0.1:'+sv.address().port+'/games/bounce-brigade/',d=fixture(kind==='clear');
  await p.goto(url);await p.evaluate(d=>localStorage.setItem('bounce-brigade:v1',JSON.stringify(d)),d);await p.reload();
  if(kind==='malformed'||kind==='blocked'){
    const v=kind==='malformed'?'{wrong-json':JSON.stringify(d);
    await p.evaluate(v=>localStorage.setItem('bounce-brigade:v1',v),v);
    if(kind==='blocked')await p.addInitScript(()=>{window.readRawSave=Storage.prototype.getItem;Storage.prototype.getItem=function(key){if(key==='bounce-brigade:v1')throw new Error('blocked fixture');return window.readRawSave.call(this,key)}});
    await p.reload();await p.locator('#btnPlay').click();await p.locator('#btnPause').click();await p.locator('#pauseSound').click();await p.locator('#btnHome').click();
    A.equal(await p.evaluate(()=> (window.readRawSave||Storage.prototype.getItem).call(localStorage,'bounce-brigade:v1')),v);
    A.match(await p.locator('#toast').textContent(),/damage|손상|unavailable|없어요/);console.log('PASS',e,kind);await c.close();continue;
  }
  if(kind==='mismatch'||kind==='menu'){const other=fixture(true);other.candy=20;if(kind==='menu'){other.candy=77;other.run={key:B.extendedJourneyKey(12,B.BASE_POOL),log:'',journey:true};other.journey={key:other.run.key,n:12};other.practiceRun={key:B.extendedJourneyKey(13,B.BASE_POOL),log:'',id:'newer'};}await p.evaluate(d=>localStorage.setItem('bounce-brigade:v1',JSON.stringify(d)),other);}
  if(kind==='repeat'){const q=await c.newPage();await q.goto(url);await q.locator('#btnPractice').click();await q.locator('#result.on').waitFor();}
  await p.locator('#btnPractice').click();
  const h=await p.evaluate(()=>({result:document.getElementById('result').classList.contains('on'),state:BBUI.state().cause,save:JSON.parse(localStorage.getItem('bounce-brigade:v1'))}));
  A(h.result||kind==='clear');
  if(kind==='menu'){const prior=h.save;A.equal(prior.candy,77);
    await p.locator('#btnMenu').click();await p.locator('#btnPlay').click();
    A.equal(await p.evaluate(()=>BBUI.state().key),prior.run.key);await p.locator('#btnPause').click();await p.locator('#pauseSound').click();
    const after=await p.evaluate(()=>JSON.parse(localStorage.getItem('bounce-brigade:v1')));
    A.equal(after.candy,77);A.equal(after.run.key,prior.run.key);A.deepEqual(after.practiceRun,prior.practiceRun);
    console.log('PASS',e,kind);await c.close();continue;
  }
  A.deepEqual(h.save.run,d.run);A.deepEqual(h.save.journey,d.journey);A.equal(h.save.xp,0);A.equal(h.save.runs,0);
  if(kind==='mismatch'){A.equal(h.save.candy,20);A.deepEqual(h.save.practiceRun,fixture(true).practiceRun);}
  else {A.equal(h.save.candy,0);if(kind==='clear'&&h.state!=='clear'){A.equal(h.state,'');await p.locator('[data-pick="0"]').click();}else A.equal(h.state,kind==='clear'?'clear':'out');
    const after=await p.evaluate(()=>JSON.parse(localStorage.getItem('bounce-brigade:v1')));A.equal(after.practiceRun,null);A.equal(after.practiceRecords[d.practiceRun.key].attempts,1);A.equal(!!after.practiceRecords[d.practiceRun.key].fewest,kind==='clear');
  }
  console.log('PASS',e,kind);await c.close();
 }
}finally{await b.close()}}}finally{sv.close()}})().catch(e=>{console.error(e);sv.close();process.exitCode=1});
