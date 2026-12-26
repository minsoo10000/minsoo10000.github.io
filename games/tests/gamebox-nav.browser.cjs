// Real built-page navigation, shared exact visual contract and standalone/embed isolation.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(__dirname,'../..'),out=process.env.NAV_EVIDENCE||path.join(require('node:os').tmpdir(),'gamebox-nav-four');fs.mkdirSync(out,{recursive:true});
const games=['idle-adventure','auto-battle','bounce-brigade','tower-defense'];
const chrome=process.env.CHROME_PATH||undefined;
const webkit=process.env.WEBKIT_EXECUTABLE||undefined;
const records=[];
async function route(context,iframeGame){
 await context.route('**/*',async r=>{const u=new URL(r.request().url());
  if(u.hostname==='minsoo10000.github.io'&&u.pathname==='/embed-test')return r.fulfill({contentType:'text/html',body:'<!doctype html><iframe style="width:100%;height:700px" src="https://minsoo10000.github.io/games/'+iframeGame+'/"></iframe>'});
  if(u.pathname==='/games/')return r.fulfill({contentType:'text/html',body:'<!doctype html><h1 id="box">Game Box destination</h1>'});
  let p=u.pathname;if(p.endsWith('/'))p+='index.html';const f=path.join(root,p.replace(/^\//,''));
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});
  return r.fulfill({contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':'application/javascript',body:fs.readFileSync(f)});
 });
}
async function entry(p,g){
 if(g==='idle-adventure'){await p.locator('#titleGo').click();await p.locator('#btnSettings').click();return '#ovSettings';}
 await p.locator('#btnPlay').click();
 if(g==='tower-defense'){await p.locator('#bPause').click();return '#pauseOv';}
 await p.locator('#btnPause').click();return '#pause';
}
async function check(p,selector,lang){
 const a=p.locator(selector+' [data-gamebox-back]');await a.waitFor({state:'visible'});
 await p.waitForFunction(selector=>{const a=document.querySelector(selector+' [data-gamebox-back]');if(!a)return false;const b=a.getBoundingClientRect();return b.width>=43.5&&b.height>=43.5},selector);
 assert.equal(await a.innerText(),lang==='ko'?'게임 상자':'Game Box');
 assert.equal(await a.getAttribute('aria-label'),lang==='ko'?'게임 상자로 돌아가기':'Back to Game Box');
 assert.equal(await a.getAttribute('title'),lang==='ko'?'게임 상자로 돌아가기':'Back to Game Box');
 assert.equal(await a.getAttribute('href'),'/games/');
 const b=await a.boundingBox();assert.ok(b.width>=43.5&&b.height>=43.5,JSON.stringify(b));
 const c=await a.evaluate(a=>{const s=getComputedStyle(a),px=v=>Math.round(parseFloat(v)*100)/100+'px';/* WebKit answers 14.000001px on a page that is shown larger */return {bg:s.backgroundColor,border:s.borderColor,r:px(s.borderRadius),font:px(s.fontSize),color:s.color,left:a.getBoundingClientRect().left,right:a.getBoundingClientRect().right,width:innerWidth}});
 assert.deepEqual([c.bg,c.border,c.r,c.font,c.color],['rgb(32, 36, 43)','rgb(89, 97, 110)','12px','14px','rgb(244, 246, 250)']);assert.ok(c.left>=0&&c.right<=c.width+1);
 await a.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.equal(await a.evaluate(a=>document.activeElement===a),true,await p.evaluate(()=>document.activeElement.outerHTML));
 return {a,b};
}
(async()=>{for(const kind of (process.env.NAV_ENGINE?[process.env.NAV_ENGINE]:['chromium','webkit'])){const browser=await pw[kind].launch({headless:true,executablePath:kind==='chromium'?chrome:webkit});try{
 for(const g of games)for(const lang of ['ko','en'])for(const [width,height]of[[320,568],[390,844],[1280,720]]){
  console.log('LANE',g,kind,width,lang);const context=await browser.newContext({viewport:{width,height},locale:lang==='ko'?'ko-KR':'en-US',serviceWorkers:'block',reducedMotion:'reduce'});await route(context);const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(lang=>{localStorage.setItem('gamebox:lang',lang);localStorage.setItem('nav:test:keep','unchanged')},lang);
  const url='https://minsoo10000.github.io/games/'+g+'/';await p.goto(url);
  const title=g==='idle-adventure'?'#ovTitle':'#title';const n=await check(p,title,lang);await p.screenshot({path:path.join(out,`${g}-${kind}-${width}-${lang}-title.png`)});
  await Promise.all([p.waitForURL('**/games/'),p.keyboard.press('Enter')]);assert.equal(await p.locator('#box').count(),1);assert.equal(await p.evaluate(()=>localStorage.getItem('nav:test:keep')),'unchanged');
  await p.goto(url);const menu=await entry(p,g);const m=await check(p,menu,lang);await p.screenshot({path:path.join(out,`${g}-${kind}-${width}-${lang}-menu.png`)});
  // Link is part of the modal tab order, and activating it remains a normal navigation.
  const visible=await p.locator('[data-gamebox-back]:visible').count();assert.equal(visible,1);
  if(width===390){
   await p.evaluate(g=>{if(g==='idle-adventure')IAUI.d().gold+=1;else if(g==='auto-battle')EKUI.state().t+=1;else if(g==='bounce-brigade')BBUI.data().candy+=1;else LGUI.G.st.gold+=1;window.__savedSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('blocked','QuotaExceededError')};},g);
   await p.keyboard.press('Enter');await p.waitForTimeout(80);assert.equal(p.url(),url,'failed checkpoint stays in this game');await p.locator(menu+' [data-gamebox-save-note]').waitFor({state:'visible'});
   assert.ok(await p.evaluate(g=>g==='idle-adventure'?!!IAUI.G():g==='tower-defense'?!!LGUI.G.st:!!(g==='auto-battle'?EKUI:BBUI).state(),g));
   // Korean lane: storage works again. English lane: it never does, and the second press still leaves.
   if(lang==='ko')await p.evaluate(()=>{Storage.prototype.setItem=window.__savedSet});await m.a.focus();
  }

  await Promise.all([p.waitForURL('**/games/'),p.keyboard.press('Enter')]);assert.equal(await p.locator('#box').count(),1);assert.equal(await p.evaluate(()=>localStorage.getItem('nav:test:keep')),'unchanged');
  assert.deepEqual(errors,[],g+' '+kind+' '+width+' '+lang);records.push({g,kind,width,lang,title:n.b,menu:m.b});await context.close();
 }
 // Third-party standalone origin and iframe exports never expose an external hub exit.
 for(const g of games)for(const embed of[false,true]){const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await route(context,g);const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(embed?'https://minsoo10000.github.io/embed-test':'https://standalone.example/games/'+g+'/');
 const frame=embed?p.frames().find(f=>f.url().includes('/games/')):p;await frame.waitForFunction(()=>document.querySelector('[data-gamebox-back]'));
 assert.equal(await frame.locator('[data-gamebox-back]:visible').count(),0);assert.deepEqual(errors,[],g+' '+kind+' '+(embed?'iframe':'standalone'));records.push({g,kind,guard:embed?'iframe':'standalone'});await context.close();}
 }finally{await browser.close()}}
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(records,null,2));console.log('PASS shared game-box navigation',records.length);
})().catch(e=>{console.error(e);process.exitCode=1});
