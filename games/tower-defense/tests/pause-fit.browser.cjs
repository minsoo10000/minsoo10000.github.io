'use strict';

const assert = require('assert/strict'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname,'../../..');
const out = process.env.LG_PAUSE_EVIDENCE || path.join(os.tmpdir(),'lantern-pause-fit-evidence');
fs.mkdirSync(out,{recursive:true});
const srv = http.createServer((req,res)=>{
  const route = new URL(req.url,'http://local').pathname;
  res.setHeader('Content-Type',route.endsWith('.js')?'application/javascript':'text/html; charset=utf-8');
  if (route === '/native') {
    return res.end('<iframe title="Garden" src="/games/tower-defense/" allow="fullscreen \'none\'" sandbox="allow-scripts allow-same-origin" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>');
  }
  try {
    let file=path.join(root,route);
    if (fs.statSync(file).isDirectory()) file=path.join(file,'index.html');
    res.end(fs.readFileSync(file));
  } catch { res.writeHead(404).end(); }
});
const cases = [
  {name:'native',width:907,height:510,embed:true},
  {name:'short-320',width:320,height:480,touch:true},
  {name:'short-390',width:390,height:500,touch:true},
  {name:'wrapped-ko',width:320,height:480,touch:true,ko:true}
];

function measure(){
  const card=document.querySelector('#pauseSnapshot'), dialog=card.closest('.dialog'), ds=dialog.getBoundingClientRect(), r=card.getBoundingClientRect(), css=getComputedStyle(card), range=document.createRange();
  range.selectNodeContents(card);
  const lines=Array.from(range.getClientRects()).filter(x=>x.width>0);
  return {
    summary:card.innerText, height:r.height, layoutHeight:card.offsetHeight, contentHeight:card.clientHeight, textHeight:card.scrollHeight,
    needed:parseFloat(css.lineHeight)+parseFloat(css.paddingTop)+parseFloat(css.paddingBottom)+parseFloat(css.borderTopWidth)+parseFloat(css.borderBottomWidth),
    lines:lines.length, linesVisible:lines.every(x=>x.top>=Math.max(ds.top,r.top)-1 && x.bottom<=Math.min(ds.bottom,r.bottom)+1),
    horizontalOverflow:card.scrollWidth>card.clientWidth+1 || dialog.scrollWidth>dialog.clientWidth+1, dialogScroll:dialog.scrollHeight-dialog.clientHeight
  };
}

function assertSummary(m, config){
  assert.match(m.summary,config.ko?/\ub4f1\ubd88/:/1 lantern/);
  assert.ok(m.layoutHeight>=m.needed-1,JSON.stringify(m));
  assert.ok(m.linesVisible && !m.horizontalOverflow && m.textHeight<=m.contentHeight+1,JSON.stringify(m));
  if (config.ko) assert.ok(m.lines>=2 && m.dialogScroll>0,JSON.stringify(m));
}

// Focus can update one animation frame before WebKit finishes its native dialog scroll.
// This predicate never scrolls or changes styles: persistent clipping or interception must still fail.
function restartReachable(){
  const e=document.getElementById('pRestart');
  if (!e || document.activeElement!==e) return false;
  const dialog=e.closest('.dialog'); if (!dialog) return false;
  const r=e.getBoundingClientRect(), d=dialog.getBoundingClientRect();
  return r.top>=d.top-1 && r.bottom<=d.bottom+1 &&
    e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
}

(async()=>{
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const results=[];
  for (const [browserName,engine] of Object.entries({chromium,webkit})) {
    const browser=await engine.launch({headless:true});
    try {
      for (const config of cases) {
        const ctx=await browser.newContext({viewport:{width:config.width,height:config.height},hasTouch:!!config.touch,locale:config.ko?'ko-KR':'en-US',reducedMotion:'reduce'});
        const page=await ctx.newPage(), errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        const base='http://127.0.0.1:'+srv.address().port;
        await page.goto(base+(config.embed?'/native':'/games/tower-defense/'));
        let p=page;
        if (config.embed) {
          await page.waitForFunction(()=>window.frames[0] && window.frames[0].LGUI);
          p=page.frames()[1];
        }
        await p.locator('#btnPlay').click();
        await p.evaluate(()=>{
          LGUI.G.tut=-1; LGUI.G.tm=0; LGUI.G.dirty=true; LGUI.prog().autoWave=false;
          document.getElementById('tip').classList.remove('on');
        });
        await p.locator('#bSummon').click();
        await p.locator('#bPause').click();
        assert.equal(await p.evaluate(()=>document.activeElement.id),'pResume');
        if(config.ko) await p.locator('#pauseSnapshot').evaluate(e=>e.style.fontSize='26px');
        await p.locator('#pauseOv .dialog').evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{}))));
        const initial=await p.evaluate(measure);
        assertSummary(initial,config);
        await page.screenshot({path:path.join(out,browserName+'-'+config.name+'-summary.png')});

        // Native keyboard navigation scrolls the single dialog until lower settings can be reached.
        for(let i=0;i<11 && await p.evaluate(()=>document.activeElement.id)!=='pRestart';i++) await page.keyboard.press('Tab');
        assert.equal(await p.evaluate(()=>document.activeElement.id),'pRestart');
        await p.waitForFunction(restartReachable,null,{timeout:2000,polling:'raf'});
        assert(await p.locator('#pRestart').evaluate(e=>{
          const r=e.getBoundingClientRect(), d=e.closest('.dialog').getBoundingClientRect();
          return r.top>=d.top-1 && r.bottom<=d.bottom+1;
        }));
        await page.keyboard.press('Enter');
        assert.equal(await p.locator('#pRestart').getAttribute('data-arm'),'1','visible focused control accepts keyboard activation');
        assert.equal(await p.evaluate(()=>LGUI.G.paused),true,'first activation only arms the confirmation');
        const beforeDmg=await p.evaluate(()=>LGUI.prog().dmg);
        const row=p.locator('#pauseOv .toggle').filter({has:p.locator('#pDmg')});
        await row.scrollIntoViewIfNeeded();
        const bounds=await row.boundingBox();
        assert.ok(bounds.height>=44);
        await page.mouse.click(bounds.x+14,bounds.y+bounds.height/2);
        assert.equal(await p.evaluate(()=>LGUI.prog().dmg),!beforeDmg);
        await page.keyboard.press('Escape');
        assert.equal(await p.evaluate(()=>LGUI.G.paused),false);
        await p.locator('#bPause').click();
        await p.locator('#pauseOv .dialog').evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{}))));
        assertSummary(await p.evaluate(measure),config);
        await p.locator('#pQuit').click();
        await p.locator('#btnPlay').click();
        assert.equal(await p.evaluate(()=>LGUI.G.st.towers.length),1);
        assert.deepEqual(errors,[]);
        results.push({browserName,case:config.name,...initial});
        await ctx.close();
      }
    } finally { await browser.close(); }
  }
  fs.writeFileSync(path.join(out,'pause-fit-results.json'),JSON.stringify(results,null,2));
  console.log('PASS pause summary fit',results.length,'sandboxed 907x510, short-phone locales, actual wrap, scroll, keyboard and saved return');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>srv.close());
