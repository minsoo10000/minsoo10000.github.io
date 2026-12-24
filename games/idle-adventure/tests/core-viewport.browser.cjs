'use strict';
// Both built game entry points; use actual dimensions, hit-testing, and normal route buttons.
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../../..');
const host=http.createServer((q,r)=>{const u=new URL(q.url,'http://fixture').pathname,f=path.join(root,u.slice(1)+(u.endsWith('/')?'index.html':''));try{r.setHeader('content-type',f.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});
const sizes=[[320,568],[390,660],[568,320],[1280,800]];
async function reach(p,selector,w,h){
 const found=await p.locator(selector).evaluateAll(els=>els.map(e=>{const b=e.getBoundingClientRect(),f=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return [e.id||e.textContent,b.x,b.y,b.width,b.height,!!f&&e.contains(f)];}));
 A.ok(found.length,selector);
 for(const [id,x,y,width,height,hit] of found){A.ok(x>=-1&&y>=-1&&x+width<=w+1&&y+height<=h+1&&width>=43&&height>=43&&hit,JSON.stringify({selector,id,x,y,width,height,hit,w,h}));}
}
(async()=>{await new Promise(r=>host.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+host.address().port;
try{for(const name of (process.env.BROWSERS||'chromium,webkit').split(',')){const b=await pw[name].launch({headless:true,...(name==='chromium'&&process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
try{for(const [w,h] of sizes){const c=await b.newContext({viewport:{width:w,height:h},locale:w===390?'ko-KR':'en-US',reducedMotion:'reduce',hasTouch:w<=568});try{
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const insets=w===568?'--ui-safe-left:44px;--ui-safe-right:44px;--ui-safe-bottom:17px':w===390?'--ui-safe-top:47px;--ui-safe-bottom:34px':'';
 if(insets)await p.addInitScript(value=>{const apply=()=>document.documentElement.setAttribute('style',value);if(document.documentElement)apply();else document.addEventListener('DOMContentLoaded',apply,{once:true});},insets);
 await p.goto(origin+'/games/idle-adventure/?flat');await p.locator('#titleGo').click();
 A.ok(!await p.locator('#btnRetry').isVisible(),'no wall yet: no button that does nothing');await reach(p,'.dock button,#btnMain',w,h);const board=await p.locator('#scene').boundingBox();A.ok(board.x>=0&&board.y>=0&&board.width>80&&board.height>80&&board.y+board.height<=h+1,'visible field');
 // The wall message, enabled retry and extra growth copy must fit together too.
 if(w===568){
 await p.evaluate(()=>{const g=IAUI.G();g.stuck=21;g.retryN=21;g.retry=14;IAUI._hud();});
 await reach(p,'.dock button,#btnMain,#btnRetry',w,h);
 A.ok(await p.locator('#btnRetry').isEnabled());A.ok(await p.locator('#needText').isVisible());
 }
 await p.locator('.dock [data-sheet=codex]').click();await p.locator('#ovSheet.on').waitFor();await p.keyboard.press('Escape');await p.locator('#ovSheet.on').waitFor({state:'hidden'});A.ok(await p.locator('.dock [data-sheet=codex]').evaluate(e=>document.activeElement===e));
 await p.waitForTimeout(400);// closing a panel steps back in history; leaving in the same instant would be undone by that step
 await p.goto(origin+'/games/auto-battle/?flat');await p.locator('#btnPlay').click();await reach(p,'#btnPause,#btnAuto,#btnLog,#btnSpeed,#btnFlare',w,h);
 // First actual skill offer: all cards, locks and reroll actionable before any scroll.
 await p.evaluate(()=>EKUI.tick(10000));
 await p.locator('#offer.on').waitFor();
 A.equal(await p.locator('#offer').evaluate(e=>e.scrollTop),0);
 A.equal(await p.locator('#offerCards [data-i]').count(),3);
 await reach(p,'#offerCards [data-i],#offerCards [data-lock],#btnReroll',w,h);
 for(const text of await p.locator('#offerCards [data-i] p').allTextContents())A.ok(text.trim().length>5,'every option retains its actual immediate effect');
 // The first animation frame may consume the engine's transient visual-event queue.
 // Keep every other field in the comparison, including RNG, combat ticks, log and offer.
 const gameplay=()=>p.evaluate(()=>{const {ev,...state}=EKUI.state();return JSON.stringify(state);});
 const details=p.locator('#offerCards .choiceMore>summary').first(),state=await gameplay();
 await p.locator('#offerCards [data-lock]').first().focus();await p.keyboard.press('Tab');A.ok(await details.evaluate(e=>document.activeElement===e));
 await p.keyboard.press('Enter');A.ok(await p.locator('#offerCards .choiceMore[open] .choiceCost').isVisible());A.equal(await gameplay(),state);
 await details.click();const lock=p.locator('#offerCards [data-lock]').nth(1);await lock.click();A.ok(await p.locator('#offerCards [aria-pressed=true]').count());
 const count=await p.evaluate(()=>EKUI.state().rerolls);if(count>0){await p.locator('#btnReroll').click();A.equal(await p.evaluate(()=>EKUI.state().rerolls),count-1);}
 await p.locator('#offerCards [data-i]').nth(1).click();
 // Advance genuine combat with the project's test clock, never fabricate a result.
 await p.evaluate(()=>{for(let i=0;i<180&&!EKUI.state().over;i++){if(EKUI.state().phase==='offer'){if(EKUI.state().offer.kind==='chest')EKUI.takeChest();else EKUI.pick(0);}else EKUI.tick(120);}});
 await p.locator('#result.on').waitFor();A.equal(await p.locator('#result').evaluate(e=>e.scrollTop),0);await reach(p,'#btnAgain,#btnResCamp,#btnShare,#btnResHome',w,h);
 A.ok(await p.locator('#resTitle').isVisible());A.deepEqual(errors,[]);await p.locator('#btnResHome').click();await p.locator('#title.on').waitFor();
 console.log('PASS campfires untouched viewport controls and real result actions',name,w,h);
}finally{await c.close()}}
 // At an effective 200%-zoom natural scrolling may be needed; focus and exit still work.
 const p=await b.newPage({viewport:{width:280,height:400},reducedMotion:'reduce'});
 await p.goto(origin+'/games/idle-adventure/?flat');await p.locator('#titleGo').click();A.doesNotMatch(await p.locator('meta[name=viewport]').getAttribute('content'),/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:,|$)/i);
 const book=p.locator('.dock [data-sheet=codex]');await book.scrollIntoViewIfNeeded();await book.click();await p.locator('#ovSheet.on').waitFor();await p.keyboard.press('Escape');await p.locator('#ovSheet.on').waitFor({state:'hidden'});await p.close();
 console.log('PASS small zoom-equivalent viewport with keyboard exit',name);
}finally{await b.close()}}
}finally{host.close()}})().catch(e=>{console.error(e);host.close();process.exitCode=1});
