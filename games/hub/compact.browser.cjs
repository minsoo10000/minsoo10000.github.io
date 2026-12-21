'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'../..');
const site='https://minsoo10000.github.io',dice=process.env.DICE_MIRROR;
const types={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
async function fixture(c){
  await c.route('**/*',async route=>{
    const u=new URL(route.request().url()),dd=u.pathname.startsWith('/dice-dungeon/');
    if(u.origin!==site||dd&&!dice)return route.abort();
    const base=dd?path.resolve(dice):root,rel=dd?u.pathname.slice('/dice-dungeon'.length):u.pathname;
    let f=path.resolve(base,'.'+rel);
    if(f!==base&&!f.startsWith(base+path.sep))return route.abort();
    if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
    if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404});
    return route.fulfill({body:fs.readFileSync(f),contentType:types[path.extname(f).slice(1)]||'application/octet-stream'});
  });
}
async function control(p,selector,size){
  const l=p.locator(selector), box=await l.boundingBox();
  assert.ok(box&&box.height>=44&&box.x>=0&&box.y>=0&&box.x+box.width<=size.width&&box.y+box.height<=size.height,[selector,size.width,size.height,JSON.stringify(box)].join(' '));
  assert.ok(await l.evaluate(el=>{ const r=el.getBoundingClientRect(), h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return el===h||el.contains(h) }));
}
(async()=>{
 for(const engine of (process.env.HUB_COMPACT_ENGINES||'chromium,webkit').split(',')){
  const b=await pw[engine].launch(engine==='chromium'&&process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--no-sandbox']}:{});try{
   for(const locale of ['ko-KR','en-US'])for(const [width,height] of [[320,568],[568,320],[390,660],[1280,800]]){
    const size={width,height},compact=width<481||(height<521&&width>height);
    const c=await b.newContext({viewport:size,locale,hasTouch:width<600,isMobile:width<600,serviceWorkers:'block',reducedMotion:'reduce'});try{
     await fixture(c);const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(10000);
     await p.goto(site+'/games/');await p.locator('#list a.g').first().waitFor();
     const before=await p.evaluate(()=>({keys:Hub.keys(), game:Object.fromEntries(Object.keys(localStorage).filter(k=>!k.startsWith('games-box:')).map(k=>[k,localStorage.getItem(k)]))}));
     const routes=await p.locator('#list a.g').evaluateAll(els=>els.map(a=>a.getAttribute('href')));assert.equal(routes.length,7);assert.equal(new Set(routes).size,7);
     for(const href of routes){const u=new URL(href,site+'/games/');assert.equal(u.origin,site);if(!dice&&u.pathname.startsWith('/dice-dungeon/'))continue;const status=await p.evaluate(async u=>(await fetch(u)).status,u.href);assert.equal(status,200,href);}
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
     await control(p,'#today a',size);
     if(compact){
      assert.equal(await p.getAttribute('#quickPlay','href'),routes[0]);await control(p,'#quickPlay',size);
      await p.locator('#quickPlay').focus();await p.keyboard.press('Enter');
      await p.waitForURL(new URL(routes[0],site+'/games/').href);await p.goBack();
      await p.locator('#recent .rc').first().waitFor();
      assert.equal(await p.getAttribute('#quickPlay','href'),null);
      await control(p,'#recent .rc',size);await control(p,'#today a',size);
     }else assert.equal(await p.locator('#quickPlay').isVisible(),false);
     await p.locator('#book').focus();await p.keyboard.press('Enter');assert.ok(await p.locator('#bookDlg').evaluate(el=>el.open));await p.keyboard.press('Escape');assert.equal(await p.locator('#bookDlg').evaluate(el=>el.open),false);
     const after=await p.evaluate(()=>({keys:Hub.keys(),game:Object.fromEntries(Object.keys(localStorage).filter(k=>!k.startsWith('games-box:')).map(k=>[k,localStorage.getItem(k)]))}));
     assert.deepEqual(after,before);assert.deepEqual(errors,[]);
     if(compact&&width===320){
      // An old backup earns Safe Keeper on the same reload that shows its reminder.
      // Assert a genuine pointer tap on Later with both visible (not DOM .click()).
      await p.evaluate(()=>{localStorage.setItem('diceDungeon.map','{"stage":5}');localStorage.setItem('games-box:backup',String(Date.now()-40*864e5));});
      await p.reload();await p.locator('#nudge').waitFor();await p.locator('#newPop').waitFor();
      await control(p,'#nudgeLater',size);
      (await p.locator('#nudgeLater').tap());assert.equal(await p.locator('#nudge').isVisible(),false);
      assert.match(await p.evaluate(()=>localStorage.getItem('games-box:later')),/^20[0-9]{6}$/);
      await p.reload();assert.equal(await p.locator('#nudge').isVisible(),false);
      assert.equal(await p.evaluate(()=>localStorage.getItem('diceDungeon.map')),'{"stage":5}');
     }
     console.log('PASS compact catalogue',engine,locale,width,height);
    }finally{await c.close()}
   }
  }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
