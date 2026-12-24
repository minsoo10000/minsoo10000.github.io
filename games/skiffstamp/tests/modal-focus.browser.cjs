'use strict';
// Real Tab/keyboard/touch, natural flight and isolated synthetic save. No state hooks.
const A = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const pw = require(process.env.PLAYWRIGHT_ROOT || 'playwright-core');
const root = path.resolve(process.env.SITE_ROOT || path.join(__dirname, '../../..'));
const baseline = process.env.EXPECT_BASELINE === '1';
const old = {version:3, coins:900, levels:{launcher:4,wing:3,pilot:2,rider:2}, flights:9,best:4210,craft:2,unlocked:2,next:10,settled:9,checkpoint:null,last:null};
const server = http.createServer((q,r) => {try {
  let f=path.join(root,new URL(q.url,'http://x').pathname);
  if(fs.statSync(f).isDirectory()) f=path.join(f,'index.html');
  r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');
  r.end(fs.readFileSync(f));
} catch {r.writeHead(404).end()}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try { for (const engine of ['chromium','webkit']) {
  const browser=await pw[engine].launch();
  try { for(const [w,h] of [[390,844],[1280,800]]) {
   const context=await browser.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:w<500,serviceWorkers:'block'});
   const page=await context.newPage(), errors=[], failures=[];
   page.on('pageerror',e=>errors.push(e.message));
   const check=(ok, label)=>{if(!ok) failures.push(label)};
   const active=()=>page.evaluate(()=>({id:document.activeElement?.id||'',up:document.activeElement?.dataset.up||'',gift:document.activeElement?.dataset.gift||'',tag:document.activeElement?.tagName||'',within:['album','paused','pick','result'].find(id=>document.getElementById(id).contains(document.activeElement))||''}));
   const press=async(key,expect,label)=>{await page.keyboard.press(key);const q=await active();check(q.id===expect,label+': '+JSON.stringify(q))};
   const focusables=panel=>page.evaluate(id=>[...document.getElementById(id).querySelectorAll('button,a[href],summary,input,select,textarea,[tabindex]')].filter(e=>!e.disabled&&e.tabIndex>=0&&e.getClientRects().length).map(e=>({id:e.id,up:e.dataset.up||'',gift:e.dataset.gift||'',tag:e.tagName})),panel);
   const snapshot=()=>page.evaluate(()=>({mode:__sky.mode,run:JSON.stringify(__sky.run),raw:localStorage.getItem('skiffstamp-flight-v1')}));
   try {
    await page.addInitScript(([v,lang])=>{if(!localStorage.getItem('skiffstamp-flight-v1')) {localStorage.setItem('skiffstamp-flight-v1',JSON.stringify(v));localStorage.setItem('gamebox:lang',lang)}},[old,(engine==='chromium')===(w<500)?'ko':'en']);
    await page.goto('http://127.0.0.1:'+server.address().port+'/games/');
    await page.locator('a[href="skiffstamp/index.html"]:visible').first().click();
    await page.waitForFunction(()=>window.__sky&&document.getElementById('play').onclick);
    await page.locator('#book').click(); A.equal(await page.evaluate(()=>__sky.mode),'album');
    check((await active()).id==='albumClose','album entry focus');
    await press('Tab','albumClose','album Tab stays inside');
    await page.locator('#albumClose').focus();
    await press('Shift+Tab','albumClose','album Shift+Tab stays inside');
    await page.locator('#albumClose').click(); check((await active()).id==='book','album returns focus to book');

    await page.locator('#play').click();await page.locator('#launch').tap();
    await page.waitForFunction(()=>__sky.mode==='fly');
    await page.keyboard.press('p');A.equal(await page.evaluate(()=>__sky.mode),'paused');
    check((await active()).id==='resume','pause entry focus');
    await press('Tab','land','pause next land');
    await press('Tab','quit','pause next quit');
    await press('Tab','resume','pause wraps forward');
    await page.locator('#resume').focus();
    await press('Shift+Tab','quit','pause wraps backward');
    await page.locator('#resume').focus();
    await page.evaluate(()=>document.getElementById('pause').focus());
    check((await active()).within==='paused','obscured pause cannot take focus');
    await page.locator('#resume').focus();
    await page.evaluate(()=>document.getElementById('scene').focus());
    check((await active()).within==='paused','obscured playfield cannot take focus');
    // Native modified Space on the now-focused resume button may click on keyup.
    // Preserve the frozen pause state while ignoring every reserved flight combination.
    for(const key of ['Control+Enter','Meta+Space','Alt+Enter']){
     await page.locator('#resume').focus();
     await page.evaluate(()=>document.getElementById('scene').focus());
     const before=await snapshot();
     await page.keyboard.press(key);
     check(JSON.stringify(await snapshot())===JSON.stringify(before),'reserved '+key+' cannot resume or rewrite pause');
     if(await page.evaluate(()=>__sky.mode)==='fly')await page.locator('#pause').tap();
     A.equal(await page.evaluate(()=>__sky.mode),'paused');
    }
    await page.locator('#quit').focus();await page.keyboard.press('Enter');
    A.equal(await page.evaluate(()=>__sky.mode),'title');
    const checkpoint=await page.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1'));
    await page.reload();await page.waitForFunction(()=>window.__sky&&document.getElementById('play').onclick);
    A.equal(await page.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1')),checkpoint);
    await page.locator('#play').tap();A.equal(await page.evaluate(()=>__sky.mode),'paused');
    A.equal(await page.evaluate(()=>JSON.stringify(__sky.run)),JSON.stringify(JSON.parse(checkpoint).checkpoint));
    await page.locator('#resume').focus();await page.keyboard.press('Space');A.equal(await page.evaluate(()=>__sky.mode),'fly');
    check((await active()).id==='scene','resume restores playfield focus');

    // The flight naturally reaches delivery. Keeping Space held through a gift
    // transition should not turn the released/repeated key into a gift choice.
    await page.keyboard.down('Space');await page.waitForFunction(()=>__sky.mode==='pick',null,{timeout:90000});
    check((await active()).id==='pickTitle','gift entry focus announced heading');
    await page.waitForTimeout(500);
    const offer=await snapshot();
    for(let i=0;i<3;i++){await page.keyboard.down('Space');await page.waitForTimeout(65)}
    await page.keyboard.up('Space');A.deepEqual(await snapshot(),offer,'held flight Space must not spend gift');
    await page.keyboard.press('Tab');
    const keys=await page.locator('#cards button').evaluateAll(v=>v.map(b=>b.dataset.gift));
    check((await active()).gift===keys[0],'gift first Tab enters card1');
    await page.locator('#cards button').first().focus();
    for(const k of [keys[1],keys[2],keys[0]]){await page.keyboard.press('Tab');check((await active()).gift===k,'gift Tab cycle '+k)}
    await page.locator('#cards button').first().focus();
    await page.keyboard.press('Shift+Tab');check((await active()).gift===keys[2],'gift reverse wrap reaches last card');
    await page.locator('#cards button').first().focus();
    await page.evaluate(()=>document.getElementById('scene').focus());
    check((await active()).within==='pick','obscured scene cannot take gift focus');
    await page.locator('#cards button').first().focus();await page.keyboard.press('ArrowRight');
    A.equal((await active()).gift,keys[1],'gift arrow navigation still works');
    await page.keyboard.press('Enter');await page.waitForFunction(()=>__sky.mode==='fly');
    A.ok(await page.evaluate(k=>__sky.run.gifts[k]>0,keys[1]));
    check((await active()).id==='scene','gift choice restores playfield focus');

    await page.locator('#pause').tap();A.equal(await page.evaluate(()=>__sky.mode),'paused');
    await page.locator('#resume').tap();A.equal(await page.evaluate(()=>__sky.mode),'fly');
    await page.locator('#pause').tap();await page.locator('#land').tap();await page.waitForFunction(()=>__sky.mode==='result');
    check((await active()).id==='again','result entry focus');
    await press('Tab','home','result next is home');
    const first=(await focusables('result'))[0];A.ok(first);
    await page.keyboard.press('Tab');const q=await active();
    check(q.within==='result'&&q.id===first.id&&q.up===first.up&&q.tag===first.tag,'result wraps to first visible enabled control');
    const buttons=await page.locator('#ups button:not(:disabled)').count();A.ok(buttons>0);
    const key=await page.locator('#ups button:not(:disabled)').first().getAttribute('data-up');
    const button=page.locator('#ups [data-up="'+key+'"]');
    let bought=0;
    // A held native Enter must not spend additional coins on replacement buttons.
    await button.focus(); const heldBefore=await page.evaluate(k=>({lvl:__sky.rec.levels[k],coins:__sky.rec.coins}),key);
    await page.keyboard.down('Enter');
    const firstPurchase=await page.evaluate(k=>({lvl:__sky.rec.levels[k],coins:__sky.rec.coins}),key);
    A.equal(firstPurchase.lvl,heldBefore.lvl+1);
    for(let i=0;i<3;i++){await page.keyboard.down('Enter');await page.waitForTimeout(65)}
    await page.keyboard.up('Enter');
    const heldAfter=await page.evaluate(k=>({lvl:__sky.rec.levels[k],coins:__sky.rec.coins}),key);
    check(JSON.stringify(heldAfter)===JSON.stringify(firstPurchase),'held native Enter buys exactly once');
    bought=heldAfter.lvl-heldBefore.lvl;
    if(await button.isDisabled())check((await active()).id==='again','held last affordable upgrade restores result focus');
    while(await button.isEnabled()&&bought<20) {
     const before=await page.evaluate(k=>({level:__sky.rec.levels[k],coins:__sky.rec.coins}),key);
     await button.focus();await page.keyboard.press(bought%2?'Enter':'Space');bought++;
     const after=await page.evaluate(k=>({level:__sky.rec.levels[k],coins:__sky.rec.coins}),key);
     A.equal(after.level,before.level+1);A.ok(after.coins<before.coins);
     const f=await active();
     if(await button.isEnabled())check(f.up===key&&f.within==='result','purchase keeps same affordable upgrade focused');
     else check(f.id==='again'&&f.within==='result','last affordable upgrade restores result focus');
    }
    A.ok(bought>0&&await button.isDisabled(),'purchased until unaffordable');
    await page.locator('#home').tap();A.equal(await page.evaluate(()=>__sky.mode),'title');
    const raw=await page.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1'));
    await page.reload();await page.waitForFunction(()=>window.__sky);
    A.equal(await page.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1')),raw);
    // Native Enter held across Title -> Ready cannot launch a second action.
    await page.locator('#play').focus();await page.keyboard.down('Enter');
    A.equal(await page.evaluate(()=>__sky.mode),'ready');
    for(let i=0;i<3;i++)await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    check(await page.evaluate(()=>__sky.mode)==='ready','held title Enter cannot launch');
    if(await page.evaluate(()=>__sky.mode)==='ready')await page.locator('#launch').tap();
    A.equal(await page.evaluate(()=>__sky.mode),'fly');
    for(const key of ['Space','Enter']){
     await page.locator('#scene').focus();await page.keyboard.down(key);await page.locator('#pause').tap();
     A.equal(await page.evaluate(()=>__sky.mode),'paused');
     const frozen=await snapshot();
     for(let i=0;i<3;i++)await page.keyboard.down(key); await page.keyboard.up(key);
     check(JSON.stringify(await snapshot())===JSON.stringify(frozen),'held flight '+key+' cannot resume from pause');
     if(await page.evaluate(()=>__sky.mode)==='paused')await page.locator('#resume').tap();
     A.equal(await page.evaluate(()=>__sky.mode),'fly');
    }
    A.deepEqual(errors,[]);
    if(baseline){A.ok(failures.length>=3,'baseline must reproduce real focus failures');console.log('REPRO',engine,w,JSON.stringify(failures))}
    else {A.deepEqual(failures,[]);console.log('PASS modal focus, held gift, touch/native transitions, purchase and reload',engine,w)}
    if(process.env.EVIDENCE_DIR){fs.mkdirSync(process.env.EVIDENCE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.EVIDENCE_DIR,engine+'-'+w+'-final.png')})}
   } finally {await context.close()}
  }} finally {await browser.close()}
 }}finally {await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);server.closeAllConnections();server.close();process.exitCode=1});
