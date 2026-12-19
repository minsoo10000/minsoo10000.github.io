// Real built-page entry + real engine events; uses only synthetic isolated storage.
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),S=require('../src/save.js');
const root=path.resolve(__dirname,'../../..'),baseline=process.env.STRIKE_BASELINE_ROOT;
const evidence=process.env.STRIKE_EVIDENCE||path.join(require('node:os').tmpdir(),'campfire-strike-proof');fs.mkdirSync(evidence,{recursive:true});
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://x');let f=path.join(u.searchParams.has('before')&&baseline?baseline:root,u.pathname.slice(1));
if(u.pathname.endsWith('/'))f=path.join(f,'index.html');
if(!['/games/idle-adventure/','/games/season.js','/games/ads-config.js'].includes(u.pathname))return res.writeHead(404).end();
res.writeHead(200,{'Content-Type':u.pathname.endsWith('/')?'text/html; charset=utf-8':'application/javascript'});res.end(fs.readFileSync(f));});
async function run(browser,kind,width,height,calm,before){
const context=await browser.newContext({viewport:{width,height},reducedMotion:calm?'reduce':'no-preference',deviceScaleFactor:1});
try{const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
const d=S.migrate(null);Object.assign(d,{started:true,tut:true,persist:true,auto:false,reduce:calm,sound:false,cheers:false,best:25,runBest:25,cur:21,lastSeen:1797680000000});
for(const id of ['bori','doto','saebyeok','morae']){d.heroes[id]={lv:30,st:2,g:{w:null,a:null,c:null}};if(!d.order.includes(id))d.order.push(id)}d.party=['bori','doto','saebyeok','morae'];
await p.addInitScript(({d,key})=>{localStorage.setItem(key,JSON.stringify(d));localStorage.setItem('gamebox:lang','en');window.requestAnimationFrame=()=>0;const RealDate=Date;window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[1797680000000]))}static now(){return 1797680000000}}},{d,key:S.KEY});
await p.goto('http://127.0.0.1:'+server.address().port+'/games/idle-adventure/'+(before?'?before':''));await p.waitForFunction(()=>window.IAUI);await p.locator('#saveTabNote').waitFor({state:'hidden'});
const name=`${kind}-${width}-${calm?'calm':'motion'}-${before?'before':'after'}`;
const result=await p.evaluate(()=>{
const G=IAUI.G();IAR.reset();IAR.frame(G,0);let first=null;
for(let i=0;i<600;i++){IA.step(G,1/60);const ev=G.ev.splice(0);IAR.onEvents(G,ev);IAR.frame(G,1/60);if(ev.some(e=>e.k==='act'&&e.side==='h'&&e.kind==='melee')){first=ev.map(e=>({k:e.k,side:e.side,kind:e.kind,i:e.i}));break}}
if(!first)throw Error('no real melee event');window.proofBattle=JSON.stringify(G);return {first,overflow:document.documentElement.scrollWidth>innerWidth,canvas:document.querySelector('canvas').getBoundingClientRect().toJSON()};});
assert.equal(result.overflow,false);await p.screenshot({path:path.join(evidence,name+'-windup.png')});
await p.evaluate(()=>{const G=IAUI.G();for(let i=0;i<5;i++)IAR.frame(G,1/60);if(JSON.stringify(G)!==window.proofBattle)throw Error('renderer changed state');});await p.screenshot({path:path.join(evidence,name+'-contact.png')});
await p.evaluate(()=>{const G=IAUI.G();for(let i=0;i<20;i++)IAR.frame(G,1/60);if(JSON.stringify(G)!==window.proofBattle)throw Error('renderer changed state');});
// The real mobile controls still receive taps, not displaced canvas coordinates.
const btn=p.locator('.dock [data-sheet=party]');await btn.click();await p.locator('#ovSheet.on').waitFor();await p.keyboard.press('Escape');assert.equal(await p.locator('#ovSheet.on').count(),0);
assert.deepEqual(errors,[]);console.log('PASS',name,'real melee, three render phases, state invariant, no overflow, party control');return result;
}finally{await context.close();}}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{for(const kind of ['chromium','webkit']){const b=await pw[kind].launch(kind==='chromium'?{channel:'chrome'}:{});try{for(const [w,h] of [[1280,720],[320,568],[390,844]]){for(const calm of [false,true]){if(baseline&&!calm)await run(b,kind,w,h,calm,true);await run(b,kind,w,h,calm,false);}}}finally{await b.close()}}}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
