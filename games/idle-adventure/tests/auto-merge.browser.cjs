'use strict';
// Real entry; acquired companions are test fixtures, never the user's saved game.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../../..');
const server=http.createServer((q,r)=>{let name=new URL(q.url,'http://test').pathname,p=path.join(root,name)+(name.endsWith('/')?'index.html':'');try{r.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');r.end(fs.readFileSync(p));}catch{r.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{for(const engine of (process.env.BROWSERS||'chromium,webkit').split(',')){const b=await pw[engine].launch({headless:true,...(engine==='chromium'?{executablePath:process.env.BROWSER_EXECUTABLE||'/tmp/game-flow-browsers/chromium_headless_shell-1193/chrome-linux/headless_shell',args:['--no-sandbox','--disable-dev-shm-usage']}:{})});try{for(const [width,height,locale] of [[390,844,'ko-KR'],[1280,800,'en-US'],[568,320,'en-US']]){const c=await b.newContext({viewport:{width,height},locale,reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));try{
 await p.goto('http://127.0.0.1:'+server.address().port+'/games/idle-adventure/');await p.locator('#titleGo').click();await p.waitForFunction(()=>IAUI.d().started);
 await p.locator('.dock [data-sheet=party]').click();await p.locator('.partyTools:not([open])>summary').click({timeout:1500}).catch(()=>{});await p.locator('[data-act=autoMergeOpen]').click();await p.locator('.autoMerge').waitFor();
 A.equal(await p.locator('[data-act=autoMergeToggle]').getAttribute('aria-pressed'),'false');
 A.match(await p.locator('.autoMerge').innerText(),locale.startsWith('ko')?/기억 2개만 사용/:/2 spare memories/);
 // Fixture only: model three appropriately acquired tank identities plus one spare donor, not forced victory.
 await p.evaluate(()=>{const d=IAUI.d();for(const id of ['bori','musoe','ikki','bawi']){d.heroes[id]={lv:8,st:5,g:{w:null,a:null,c:null}};if(!d.order.includes(id))d.order.push(id);d.copies[id]=4;}d.party=['bori'];d.copyN=100;d.shiny={};IAUI.openSheet('forge');});
 const before=await p.evaluate(()=>JSON.stringify({h:IAUI.d().heroes,c:IAUI.d().copies,n:IAUI.d().skillSynthN}));
 A.ok(await p.locator('[data-auto-merge-preview]').count());await p.waitForTimeout(300);A.equal(await p.evaluate(()=>JSON.stringify({h:IAUI.d().heroes,c:IAUI.d().copies,n:IAUI.d().skillSynthN})),before,'reading preview is pure');
 // Guard a material; the deterministic preview excludes it and shows a real replacement.
 const donor=await p.evaluate(()=>IAAutoMerge.preview(IAUI.d()).mats[0]);await p.locator('.autoMerge details').first().locator('summary').click();await p.locator('.autoMerge [data-act=autoMergeLock][data-id='+donor+']').click();
 A.ok(!(await p.evaluate(()=>IAAutoMerge.preview(IAUI.d()).mats)).includes(donor));
 await p.locator('[data-act=autoMergeToggle]').click();A.equal(await p.locator('[data-act=autoMergeToggle]').getAttribute('aria-pressed'),'true');await p.waitForTimeout(250);A.equal(await p.evaluate(()=>IAUI.d().skillSynthN),0,'auto does not consume while menu open');
 const plan=await p.evaluate(()=>IAAutoMerge.preview(IAUI.d()));await p.locator('[data-act=autoMergeRun]').click();A.equal(await p.evaluate(()=>IAUI.d().skillSynthN),1);A.equal(await p.evaluate(()=>IAUI.d().heroes.bori.st),6);A.equal(await p.evaluate(()=>Object.keys(IAUI.d().heroes).includes('ikki')),true);A.equal(await p.evaluate(()=>IAUI.d().copies[IAAutoMerge.settings(IAUI.d()).recent[0].mats[0]]),3);
 await p.reload();await p.waitForFunction(()=>IAUI.d().skillSynthN===1);await p.waitForTimeout(300);A.equal(await p.evaluate(()=>IAUI.d().skillSynthN),1,'reload does not duplicate');await p.locator('.dock [data-sheet=party]').click();await p.locator('.partyTools:not([open])>summary').click({timeout:1500}).catch(()=>{});await p.locator('[data-act=autoMergeOpen]').click();A.equal(await p.locator('[data-act=autoMergeToggle]').getAttribute('aria-pressed'),'true');await p.locator('[data-act=autoMergeToggle]').click();A.equal(await p.locator('[data-act=autoMergeToggle]').getAttribute('aria-pressed'),'false');
 // A fresh fixture copy event triggers exactly one auto action only after the sheet closes.
 await p.evaluate(()=>{const d=IAUI.d();for(const id of ['bori','musoe','ikki','bawi']){d.heroes[id].st=5;d.copies[id]=4;}d.autoMerge.protected={};d.copyN++;IAUI.openSheet('forge');});
 await p.locator('[data-act=autoMergeToggle]').click();const serialBefore=await p.evaluate(()=>IAUI.d().skillSynthN);await p.waitForTimeout(150);A.equal(await p.evaluate(()=>IAUI.d().skillSynthN),serialBefore);
 await p.evaluate(()=>{IAUI.G().b.phase='between';IAUI.G().b.pt=0;});await p.locator('#ovSheet .sheetHead [data-act=close]').click();if(await p.evaluate(()=>IAUI.open()==='ovSheet'))await p.locator('#ovSheet .sheetHead [data-act=close]').click();await p.waitForFunction(n=>IAUI.d().skillSynthN===n+1,serialBefore,{timeout:5000}).catch(async e=>{console.log(await p.evaluate(()=>({open:IAUI.open(),a:IAUI.d().autoMerge,phase:IAUI.G().b.phase,due:IAAutoMerge.due(IAUI.d()),preview:IAAutoMerge.preview(IAUI.d()),toast:document.querySelector('#toast').textContent})));throw e;});await p.waitForTimeout(200);A.equal(await p.evaluate(()=>IAUI.d().skillSynthN),serialBefore+1,'one auto action for a trigger, not a recursive batch');
 await p.locator('.dock [data-sheet=party]').click();await p.locator('.partyTools:not([open])>summary').click({timeout:1500}).catch(()=>{});await p.locator('[data-act=autoMergeOpen]').click();await p.locator('[data-act=autoMergeToggle]').click();
 // Prepare another safe candidate without running it, solely to exercise failed persistence.
 await p.evaluate(()=>{const d=IAUI.d();for(const id of ['bori','musoe','ikki','bawi']){d.heroes[id].st=5;d.copies[id]=4;}d.autoMerge.protected={};IAUI.openSheet('forge');});
 // Quota failure discards a transaction clone instead of spending memories in memory only.
 const next=await p.evaluate(()=>IAAutoMerge.preview(IAUI.d()));if(next){const checkpoint=await p.evaluate(()=>JSON.stringify({h:IAUI.d().heroes,c:IAUI.d().copies,n:IAUI.d().skillSynthN}));await p.evaluate(()=>{window.__setItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('fixture quota');};});await p.locator('[data-act=autoMergeRun]').click();A.equal(await p.evaluate(()=>JSON.stringify({h:IAUI.d().heroes,c:IAUI.d().copies,n:IAUI.d().skillSynthN})),checkpoint);await p.evaluate(()=>{Storage.prototype.setItem=window.__setItem;});}
 // Simulate an older cached open tab: another writer updates the raw save without a storage event.
 // The existing compare-before-write guard must adopt its protections/opt-out, not publish the stale preview.
 // Persist the deliberately reset fixture through normal transactional controls first.
 await p.locator('[data-act=autoMergeToggle]').click();await p.locator('[data-act=autoMergeToggle]').click();
 await p.evaluate(()=>{window.__staleRun=document.querySelector('[data-act=autoMergeRun]');});
 const staleBefore=await p.evaluate(()=>JSON.stringify({h:IAUI.d().heroes,c:IAUI.d().copies,n:IAUI.d().skillSynthN}));
 await p.evaluate(()=>{const latest=JSON.parse(localStorage.getItem(IAS.KEY));latest.autoMerge.enabled=false;latest.autoMerge.protected={bori:true};localStorage.setItem(IAS.KEY,JSON.stringify(latest));});
 await p.evaluate(()=>IAUI.act('autoMergeRun',window.__staleRun));
 A.equal(await p.evaluate(()=>JSON.stringify({h:IAUI.d().heroes,c:IAUI.d().copies,n:IAUI.d().skillSynthN})),staleBefore,'stale open tab cannot spend memories');
 A.equal(await p.evaluate(()=>IAUI.d().autoMerge.enabled),false);A.equal(await p.evaluate(()=>IAUI.d().autoMerge.protected.bori),true);
 await p.reload();await p.waitForFunction(()=>IAUI.d().autoMerge.protected.bori===true);A.equal(await p.evaluate(()=>IAUI.d().autoMerge.enabled),false);
 for(const malformed of [{enabled:true},{v:1,enabled:true,protected:null,handled:'',recent:[]},{v:1,enabled:true,protected:[],handled:'',recent:[]}]){
 await p.evaluate(raw=>{const latest=JSON.parse(localStorage.getItem(IAS.KEY));latest.autoMerge=raw;localStorage.setItem(IAS.KEY,JSON.stringify(latest));},malformed);await p.reload();await p.waitForFunction(()=>IAUI.d().autoMerge.v===0);
 await p.locator('.dock [data-sheet=party]').click();await p.locator('.partyTools:not([open])>summary').click({timeout:1500}).catch(()=>{});await p.locator('[data-act=autoMergeOpen]').click();A.equal(await p.locator('[data-act=autoMergeToggle]').isDisabled(),true);A.equal(await p.locator('[data-auto-merge-preview]').count(),0);A.equal(await p.evaluate(()=>IAAutoMerge.due(IAUI.d())),false);
 A.deepEqual(await p.evaluate(()=>IAUI.d().autoMerge.raw),malformed);
 }
 A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);A.deepEqual(errors,[]);console.log('PASS auto-merge native',engine,width,locale,plan.target);
 }finally{await c.close();}}}finally{await b.close();}}}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
