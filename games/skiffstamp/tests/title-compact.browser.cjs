'use strict';
// Compact title: real game entry, new/returning profiles, actual controls, and
// pause -> title -> checkpoint resume. Every profile is synthetic and isolated.
const A = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const pw = require(process.env.PLAYWRIGHT_ROOT || 'playwright-core');
const root = path.resolve(process.env.SITE_ROOT || path.join(__dirname, '../../..'));
const seed = {version:4,coins:12345,levels:{launcher:30,wing:26,pilot:20,rider:24},flights:100,best:98000,craft:5,unlocked:5,next:101,settled:100,stops:14,letters:123,combo:45,checkpoint:null,last:null};
const server = http.createServer((q,r) => {try {
  let f=path.join(root,new URL(q.url,'http://x').pathname);
  if(fs.statSync(f).isDirectory()) f=path.join(f,'index.html');
  r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');
  r.end(fs.readFileSync(f));
} catch {r.writeHead(404).end()}});
const sizes = [[320,568],[390,844],[568,320],[667,375],[844,390],[1280,720]];
const exact = process.env.EXPECT_BASELINE !== '1';
const mode = p => p.evaluate(()=>__sky.mode);
const titleReady = p => p.waitForFunction(()=>window.__sky?.mode==='title');
const bounds = p => p.evaluate(() => [...document.querySelectorAll('#title h1,#title .name p,#bestLine,#title .gbgift,#title nav button,#title nav a,#title button')].filter(e => e.getClientRects().length).map(e => {
  const r=e.getBoundingClientRect(), control=e.matches('button,a'), x=r.x+r.width/2, y=r.y+r.height/2;
  const hit=control ? e.contains(document.elementFromPoint(x,y)) : true;
  return {label:e.id||e.className||e.tagName, fits:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1, target:!control||(r.width>=44&&r.height>=44), hit};
}));
const raw = p => p.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1'));
const giftState = p => p.evaluate(()=>localStorage.getItem('gamebox:gift:skiff'));
const call = (p,s,phone) => phone ? p.locator(s).tap() : p.locator(s).click();
const wait = (p,m) => p.waitForFunction(v=>__sky.mode===v,m);
function assertFits(rows,label) { A.ok(rows.every(r=>r.fits&&r.target&&r.hit), label+' '+JSON.stringify(rows.filter(r=>!(r.fits&&r.target&&r.hit)))); }
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  let failures=0, count=0;const baselineClips=new Set();
  try {for(const engine of ['chromium','webkit']){
    const b=await pw[engine].launch();
    try {for(const [w,h] of sizes) for(const lang of ['ko','en']) for(const returned of [false,true]) {
      const phone=w<1000, label=[engine,w,h,lang,returned?'return':'first'].join(' ');
      const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:phone,isMobile:phone,serviceWorkers:'block',reducedMotion:'reduce'});
      const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
      try{
        await p.addInitScript(([v,l,ret])=>{if(localStorage.getItem('game34-seeded'))return;localStorage.setItem('game34-seeded','yes');localStorage.setItem('gamebox:lang',l);localStorage.setItem('skiffstamp:sound','off');if(ret)localStorage.setItem('skiffstamp-flight-v1',JSON.stringify(v));},[seed,lang,returned]);
        // Use normal hosted Game Box entry and direct game URL alternately.
        if(returned){await p.goto(base+'/games/');await p.locator('a.g[data-id="skiffstamp"]').click();}else await p.goto(base+'/games/skiffstamp/');
        await titleReady(p);const rows=await bounds(p);
        if(!exact){if(rows.some(r=>!r.fits)){failures++;if(w===568&&returned)baselineClips.add(engine+' '+lang);console.log('BASELINE clipping',label,JSON.stringify(rows.filter(r=>!r.fits)));}continue;}
        assertFits(rows,label);
        const original=await raw(p), cash=await p.evaluate(()=>__sky.rec.coins);
        await call(p,'#book',phone);await wait(p,'album');A.equal(await p.locator('#stamps figure').count(),12);
        await call(p,'#albumClose',phone);await wait(p,'title');A.equal(await raw(p),original,'book does not change save');
        if(returned){
          await call(p,'#title .gbgift button',phone);
          A.equal(await p.evaluate(()=>__sky.rec.coins),cash+30,'daily gift paid once');
          A.equal(await p.locator('#title .gbgift button').count(),0);
        }else A.equal(await p.locator('#title .gbgift').count(),0);
        const beforeLanguage=await raw(p),giftBefore=await giftState(p);
        await call(p,'#lang',phone);await p.waitForFunction(l=>document.documentElement.lang!==l,lang);
        await titleReady(p);A.equal(await raw(p),beforeLanguage);A.equal(await giftState(p),giftBefore);
        assertFits(await bounds(p),label+' translated');
        // Play and save a genuine checkpoint using normal controls.
        await call(p,'#play',phone);await wait(p,'ready');
        await call(p,'#launch',phone);await wait(p,'fly');
        await call(p,'#pause',phone);await wait(p,'paused');
        await call(p,'#quit',phone);await wait(p,'title');const checkpoint=await raw(p);
        A.ok(JSON.parse(checkpoint).checkpoint);
        // Rotation on the title must not hide the returning-flight action.
        if(w===568||h===568){await p.setViewportSize({width:h,height:w});assertFits(await bounds(p),label+' rotated');await p.setViewportSize({width:w,height:h});}
        assertFits(await bounds(p),label+' checkpoint');
        await p.reload();await titleReady(p);A.equal(await raw(p),checkpoint);
        await call(p,'#play',phone);await wait(p,'paused');
        A.equal(await p.evaluate(()=>__sky.run.id),JSON.parse(checkpoint).checkpoint.id);
        await p.locator('#resume').focus();await p.keyboard.press('Space');A.equal(await mode(p),'fly');
        A.deepEqual(errors,[]);count++;console.log('PASS title',label);
      }finally{await ctx.close();}
    }
    if(exact) {
      // At an unusually short window, fallback overflow remains a native
      // scroll area. Use keyboard focus (not scrollIntoView) to expose a CTA.
      for(const lang of ['ko','en']){
        const ctx=await b.newContext({viewport:{width:480,height:240},serviceWorkers:'block',reducedMotion:'reduce'});
        try{const p=await ctx.newPage();await p.addInitScript(([v,l])=>{localStorage.setItem('gamebox:lang',l);localStorage.setItem('skiffstamp:sound','off');localStorage.setItem('skiffstamp-flight-v1',JSON.stringify(v))},[seed,lang]);await p.goto(base+'/games/skiffstamp/');await titleReady(p);
          A.ok(await p.locator('#title').evaluate(e=>e.scrollHeight>e.clientHeight));let found=false;
          await p.locator('#gamebox-back').focus();
          for(let i=0;i<10;i++){await p.keyboard.press('Tab');if(await p.evaluate(()=>document.activeElement.id==='play')){found=true;break;}}
          A.ok(found,'CTA reached in title tab order');await p.waitForFunction(()=>document.querySelector('#title').scrollTop>0);A.ok(await p.locator('#title').evaluate(e=>e.scrollTop>0),'keyboard focus scrolls the title');A.ok(await p.locator('#play').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),'focused CTA visible after native scroll');
          await p.keyboard.press('Enter');await wait(p,'ready');console.log('PASS scroll fallback',engine,lang);
        }finally{await ctx.close();}
      }
    }
    }finally{await b.close();}
  }
  if(!exact){A.ok(failures>=4,'baseline clipping reproduced in multiple lanes');A.equal(baselineClips.size,4,'returning compact title clips in both engines and languages');}else A.equal(count,sizes.length*2*2*2);
  }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
