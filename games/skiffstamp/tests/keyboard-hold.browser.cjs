'use strict';
// Real key down/up events, normal RAF, the shipped UI and a fresh isolated save.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),pw=require(process.env.PLAYWRIGHT_ROOT||'playwright-core');
const base=process.argv[2]||'http://127.0.0.1:8139',out=process.env.EVIDENCE_DIR;
(async()=>{if(out)fs.mkdirSync(out,{recursive:true});for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{for(const v of [{width:390,height:844},{width:1280,height:800}]){const c=await b.newContext({viewport:v,hasTouch:true,isMobile:v.width<500,serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.goto(base+'/games/skiffstamp/');await p.waitForFunction(()=>window.__sky&&document.getElementById('play').onclick);const mode=()=>p.evaluate(()=>__sky.mode);await p.locator('#play').click();A.equal(await mode(),'ready');await p.locator('#scene').focus();
 for(const key of ['Control+Space','Meta+Space','Alt+Enter']){await p.keyboard.press(key);A.equal(await mode(),'ready','reserved '+key+' must not launch');}
 await p.locator('#launch').tap();await p.waitForFunction(()=>__sky.mode==='fly');
 for(const key of ['p','P','Escape']){
  await p.locator('#scene').focus();await p.keyboard.down(key);A.equal(await mode(),'paused',key+' initial press pauses');
  const frozen=await p.evaluate(()=>JSON.stringify(__sky.run)),raw=await p.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1'));
  for(let repeat=0;repeat<4;repeat++){await p.keyboard.down(key);await p.waitForTimeout(80);A.equal(await mode(),'paused','holding '+key+' cannot resume');A.equal(await p.evaluate(()=>JSON.stringify(__sky.run)),frozen,'holding pause leaves physics unchanged');A.equal(await p.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1')),raw,'repeat cannot rewrite checkpoint');}
  await p.keyboard.up(key);A.equal(await mode(),'paused');await p.keyboard.press(key);A.equal(await mode(),'fly','separate press resumes');
  await p.keyboard.down(key);A.equal(await mode(),'paused','new press pauses');await p.keyboard.down(key);A.equal(await mode(),'paused');await p.keyboard.up(key);await p.locator('#resume').tap();A.equal(await mode(),'fly','native resume remains usable');
 }
 await p.locator('#pause').tap();const frozen=await p.evaluate(()=>JSON.stringify(__sky.run));for(const key of ['Control+Enter','Meta+Space','Alt+Enter']){await p.locator('#scene').focus();await p.keyboard.press(key);A.equal(await mode(),'paused');A.equal(await p.evaluate(()=>JSON.stringify(__sky.run)),frozen);}
 await p.locator('#quit').tap();const raw=await p.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1'));await p.reload();await p.waitForFunction(()=>window.__sky&&document.getElementById('play').onclick);A.equal(await p.evaluate(()=>localStorage.getItem('skiffstamp-flight-v1')),raw,'reload preserves full raw');await p.locator('#play').tap();A.equal(await mode(),'paused');A.equal(await p.evaluate(()=>__sky.run.id),JSON.parse(raw).checkpoint.id);await p.keyboard.down('p');A.equal(await mode(),'fly');await p.keyboard.down('p');A.equal(await mode(),'fly','held resume cannot pause again');await p.keyboard.up('p');await p.keyboard.press('p');A.equal(await mode(),'paused');
 await p.waitForFunction(()=>{const x=getComputedStyle(document.getElementById('paused'));return x.display==='flex'&&x.opacity==='1';});A.equal(await mode(),'paused','pause stays active through visible dialog animation');if(out)await p.screenshot({path:path.join(out,engine+'-'+v.width+'-stable-pause.png')});A.deepEqual(errors,[]);console.log('PASS held pause/native modifiers/checkpoint '+engine+' '+v.width);
 }finally{await c.close();}}}finally{await b.close();}}})().catch(e=>{console.error(e);process.exitCode=1});
