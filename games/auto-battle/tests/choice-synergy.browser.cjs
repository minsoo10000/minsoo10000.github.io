'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'D:/Code/total_web_site/node_modules/playwright-core');
const root=path.resolve(__dirname,'../../..');
const host=http.createServer((q,r)=>{const u=new URL(q.url,'http://fixture').pathname;const f=path.join(root,u.slice(1)+(u.endsWith('/')?'index.html':''));try{r.setHeader('content-type',f.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});
(async()=>{await new Promise(r=>host.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+host.address().port+'/games/auto-battle/';
try{for(const engine of (process.env.BROWSERS||'chromium,webkit').split(',')){const b=await pw[engine].launch({headless:true});
try{for(const [width,height,lang] of [[320,568,'en'],[390,844,'ko'],[1280,800,'en'],[568,320,'ko']]){
const c=await b.newContext({viewport:{width,height},hasTouch:width<600,locale:lang==='ko'?'ko-KR':'en-US',reducedMotion:'reduce'});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
try{await p.addInitScript(()=>{window.requestAnimationFrame=()=>1});await p.goto(url);await p.locator('#btnPlay').click();
await p.evaluate(()=>{const s=EKUI.state();s.skills.bolt=2;s.skills.might=1;s.order=['bolt','might'];s.phase='offer';s.offer={kind:'skill',ch:['might','orbit','armor'],left:0};EKUI.tick(0)});
const ready=p.locator('[data-i="0"] [data-choice-synergy]');await ready.waitFor({state:'visible',timeout:3000});A.match(await ready.innerText(),lang==='ko'?/이번에 완성/:/Activate/);
A.match(await ready.getAttribute('title'),lang==='ko'?/이번 선택.*완성/:/This pick activates/);
A.equal(await p.locator('[data-i="1"] [data-choice-synergy]').count(),0,'missing partner must not be advertised as established build');
A.equal(await p.locator('[data-i="2"] [data-choice-synergy]').count(),0);
const snap=await p.evaluate(()=>JSON.stringify(EKUI.state()));await p.locator('.choiceMore summary').first().click();A.equal(await p.evaluate(()=>JSON.stringify(EKUI.state())),snap);
await p.locator('.choiceMore summary').first().click();
const rerollBounds=await p.locator('#btnReroll').boundingBox();A.ok(rerollBounds.y+rerollBounds.height<=height+1,'closed details keep main controls in viewport');const bounds=await ready.boundingBox();A.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
await p.locator('[data-i="0"]').click();A.equal(await p.evaluate(()=>!!EKUI.state().syn.pierce),true,'label must match real engine activation');
// A second real offer with the partner owned but one level further away.
await p.evaluate(()=>{const s=EKUI.state();delete s.syn.pierce;s.skills.bolt=1;s.skills.might=1;s.order=['bolt','might'];s.phase='offer';s.offer={kind:'skill',ch:['might','orbit','armor'],left:0};EKUI.tick(0)});
A.match(await p.locator('[data-i="0"] [data-choice-synergy]').innerText(),lang==='ko'?/1회 남음/:/1 left/);
if(process.env.EVIDENCE_DIR){fs.mkdirSync(process.env.EVIDENCE_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,'choice-'+engine+'-'+width+'x'+height+'.png')})}A.deepEqual(errors,[]);console.log('PASS visible build synergy / actual activation / read-only detail',engine,width,height,lang);
}finally{await c.close()}}
}finally{await b.close()}}
}finally{host.close()}})().catch(e=>{console.error(e);host.close();process.exitCode=1});
