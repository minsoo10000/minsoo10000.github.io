'use strict';
const A=require('node:assert/strict'),fs=require('fs'),http=require('http'),path=require('path'),pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(__dirname,'../../..'),host=http.createServer((q,r)=>{let f=path.join(root,new URL(q.url,'http://x').pathname);try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});
(async()=>{await new Promise(r=>host.listen(0,'127.0.0.1',r));try{for(const name of (process.env.BROWSERS||'chromium,webkit').split(',')){const browser=await pw[name].launch({headless:true});try{for(const [width,height] of [[390,844],[1280,800],[568,320]]){const c=await browser.newContext({viewport:{width,height},hasTouch:width<600,reducedMotion:'reduce'}),p=await c.newPage();try{
await p.goto('http://127.0.0.1:'+host.address().port+'/games/idle-adventure/?flat');await p.locator('#titleGo').click();
await p.locator('.dock [data-sheet=party]').click();const tools=p.locator('.partyTools');await tools.locator(':scope>summary').click();
await p.locator('.formationPlan>details>summary').click();A.ok(await p.locator('.formationPlan>details').evaluate(e=>e.open));
// An actual training event uses the normal event-drain and frame redraw while the sheet is open.
await p.evaluate(()=>{IAUI.G().ev.push({k:'trained'});IAUI._drain();});
await p.waitForTimeout(700);
A.ok(await p.locator('.formationPlan>details').evaluate(e=>e.open),'formation explanation stays open after live redraw');
await p.locator('.growthChoices>summary').click();
const scroll=await p.locator('#sheetBody').evaluate(e=>{const s=e.parentNode;s.scrollTop=Math.min(180,s.scrollHeight-s.clientHeight);return s.scrollTop});
await p.evaluate(()=>IAUI.setLang('en'));A.equal(await p.locator('#sheetBody').evaluate(e=>e.parentNode.scrollTop),scroll,'same-sheet redraw keeps scroll');
A.ok(await p.locator('.growthChoices').evaluate(e=>e.open),'growth comparison stays open after redraw');
await p.locator('.growthChoices>summary').click();await p.evaluate(()=>IAUI.setLang('ko'));A.equal(await p.locator('.growthChoices').evaluate(e=>e.open),false,'explicitly collapsed remains collapsed');
await p.screenshot({path:require('node:path').join(require('node:os').tmpdir(),'campfire-redraw-'+name+'-'+width+'.png')});
console.log('PASS stable party folds',name,width); }finally{await c.close()}}}finally{await browser.close()}}}finally{host.close()}})().catch(e=>{console.error(e);process.exitCode=1;host.close()});
