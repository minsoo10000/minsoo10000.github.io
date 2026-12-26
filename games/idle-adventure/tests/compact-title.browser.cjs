'use strict';
// Real shipped title in fresh isolated profiles. The hosted origin is intercepted
// locally so the public navigation branch is exercised without public traffic.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const drivers=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(process.env.SITE_ROOT||path.join(__dirname,'../../..'));
const S=require(path.join(root,'games/idle-adventure/src/save.js'));
const entry='/games/idle-adventure/';
const assets=new Map([[entry,entry+'index.html'],['/games/season.js','/games/season.js'],['/games/ads-config.js','/games/ads-config.js'],['/games/music.js','/games/music.js']]);
async function view(browser,kind,lang,hosted,width,height,started,pad=false){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(6500);page.on('pageerror',e=>errors.push(String(e)));
  const when=Date.UTC(2026,11,24,12),d=S.migrate(null);
  Object.assign(d,{started,tut:started,persist:true,auto:false,reduce:true,sound:false,cheers:false,best:started?25:0,runBest:started?25:0,cur:started?21:1,gold:started?90000:0,lastSeen:when});
  await page.addInitScript(({d,key,lang,when,pad})=>{
    Date.now=()=>when;
    localStorage.setItem(key,JSON.stringify(d));localStorage.setItem('gamebox:lang',lang);
    window.requestAnimationFrame=()=>0;
    if(pad){
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{id:'synthetic compact pad',index:0,connected:true,mapping:'standard',buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]}]});
      Object.defineProperty(document,'hasFocus',{value:()=>true});
    }
  },{d,key:S.KEY,lang,when,pad});
  const origin=hosted?'https://minsoo10000.github.io':'https://fixture.invalid';
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url()),file=assets.get(url.pathname);
    if(url.origin!==origin||!file)return route.fulfill({status:404,body:''});
    return route.fulfill({body:fs.readFileSync(path.join(root,file.slice(1))),contentType:file.endsWith('.html')?'text/html;charset=utf-8':'text/javascript;charset=utf-8'});
  });
  const label=[kind,lang,hosted?'hosted':'standalone',`${width}x${height}`,started?'resume':'first',pad?'pad':'touch'].join(' ');
  try{
    await page.goto(origin+entry+'?flat');await page.waitForFunction(()=>window.IAUI);
    if(started){await page.locator('#btnSettings').click();await page.locator('#btnLobby').click();}
    await page.waitForFunction(()=>IAUI.open()==='ovTitle');
    if(pad){await page.evaluate(()=>IAUI.loop(100));assert.equal(await page.locator('.titleWords .padHelp').isVisible(),true,label+' pad hint');}
    const measure=()=>page.evaluate(()=>{
      const selectors=['#titleScene','#gameTitle','.titleMark','.titleWords>p:not([class])','#titleSave','#titleWeek','#titleSeason','#titleDeparture','#titleGo','.titleWords .langs button[data-lang=ko]','.titleWords .langs button[data-lang=en]','.titleBox [data-gamebox-back]','.titleWords .padHelp'];
      return selectors.map(selector=>{const e=document.querySelector(selector),r=e.getBoundingClientRect(),s=getComputedStyle(e);const shown=r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden';return {selector,shown,x:r.x,y:r.y,w:r.width,h:r.height,scroll:e.scrollWidth-e.clientWidth,hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};});
    });
    const rows=await measure(); const invalid=[];
    for(const r of rows){
      if(/^#title(Save|Week|Season)$/.test(r.selector)&&!started||r.selector.includes('gamebox-back')&&!hosted||r.selector.includes('padHelp')&&!pad){assert.equal(r.shown,false,label+' unexpected '+r.selector);continue;}
      if(!r.shown||r.x<-.5||r.y<-.5||r.x+r.w>width+.5||r.y+r.h>height+.5||r.scroll>1||!r.hit&&r.selector!=='#titleScene')invalid.push(r);   // the picture lies behind the words
      if((r.selector==='#titleGo'||r.selector.includes('button')||r.selector.includes('gamebox-back'))&&(r.w<44||r.h<44))invalid.push(r);
    }
    assert.deepEqual(invalid,[],label+' full visible, readable, hit-testable controls and copy');
    // Switch language on the title itself and activate the real Start/Continue.
    await page.locator('.titleWords .langs button[data-lang='+(lang==='ko'?'en':'ko')+']').tap();
    assert.equal(await page.evaluate(()=>document.documentElement.lang),lang==='ko'?'en':'ko');
    await page.locator('#titleGo').tap();await page.waitForFunction(()=>IAUI.d().started&&IAUI.open()!=='ovTitle');
    assert.deepEqual(errors,[],label);console.log('PASS',label);
  }finally{await context.close();}
}
(async()=>{
  const results=[];
  for(const kind of ['chromium','webkit']){
    const browser=await drivers[kind].launch(kind==='chromium'?{channel:'chrome'}:{});
    try{
      for(const lang of ['ko','en'])for(const hosted of [false,true])for(const [width,height] of [[568,320],[640,360],[844,390]])for(const started of [false,true]){
        try{await view(browser,kind,lang,hosted,width,height,started);}catch(e){results.push(String(e));console.error(String(e));}
      }
      for(const lang of ['ko','en'])for(const started of [false,true]){
        try{await view(browser,kind,lang,true,568,320,started,true);}catch(e){results.push(String(e));console.error(String(e));}
      }
    }finally{await browser.close();}
  }
  assert.deepEqual(results,[],'all compact title views');
})().catch(e=>{console.error(e);process.exitCode=1;});
