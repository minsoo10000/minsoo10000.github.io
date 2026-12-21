'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),A=require('node:assert/strict');
const PW=require(process.env.NIGHT_PW||'playwright-core');const root=path.resolve(__dirname,'../../..');
const server=http.createServer((req,res)=>{
  let name=new URL(req.url,'http://localhost').pathname;if(name.endsWith('/'))name+='index.html';
  const file=path.resolve(root,'.'+name);if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.html')?'text/html':'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});
async function play(browser,size,engine){
  const [width,height]=size, mobile=width<900;
  const c=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,locale:width===320?'en-US':'ko-KR'});
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const run=()=>p.evaluate(()=>NightStall.state().run);
  const activate=l=>mobile?l.tap():l.press('Enter');
  const fit=async(id,minW,minH)=>{
    const loc=p.locator(id), box=await loc.boundingBox();A.ok(box,id+' is visible');
    A.ok(box.width>=minW&&box.height>=minH,JSON.stringify({size,id,box,minW,minH}));
    A.ok(box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,JSON.stringify({size,id,box}));
    A.ok(await loc.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),id+' center target visible');
    return box;
  };
  try{
    await p.goto('http://127.0.0.1:'+server.address().port+'/games/');
    await p.locator('a[href="night-stall/"]').first().click();
    await fit('#main',44,44);await activate(p.locator('#extra [data-equipment]'));
    await p.locator('#panel[data-kind="equipment"]').waitFor();await fit('#main',44,44);
    if(height<=660){await fit('[data-layout-tab="crew"]',44,44);await activate(p.locator('[data-layout-tab="crew"]'));await fit('#main',44,44);}
    await activate(p.locator('#main'));await p.locator('#scene').waitFor();
    const scene=await fit('#scene',width<=390?280:250,height<=390?200:240);
    for(const id of ['#hud-shift','#hud-time','#hud-coins','#hud-sales'])await fit(id,30,10);
    for(const id of ['[data-focus="balanced"]','[data-focus="cook"]','[data-focus="service"]','[data-quick-hire="cook"]','[data-quick-hire="service"]','#interact','#routes','#pause'])await fit(id,40,43);
    if(width===568)A.ok((await p.locator('#managerDock').boundingBox()).x>=scene.x+scene.width,'short wide gives controls their own column');
    A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight),true);
    if(mobile)await activate(p.locator('[data-focus="service"]'));else await p.keyboard.press('3');
    A.equal((await run()).ops.focus,'service');
    await p.waitForFunction(()=>NightStall.state().run.served>0);
    A.equal((await run()).ops.speed,1);
    if(width===568){
      await p.locator('#closeOpening').waitFor({timeout:100000});await fit('#closeOpening',44,44);
      await activate(p.locator('#closeOpening'));await p.locator('#panel[data-kind="result"]').waitFor();
      for(const id of ['compact','warm','tray'])await fit('[data-plan="'+id+'"]',44,44);await fit('#main',44,44);A.ok(await p.locator('#main').isDisabled());A.equal(await p.evaluate(()=>document.activeElement.dataset.plan),'compact');
      await activate(p.locator('[data-plan="compact"]'));await fit('#main',44,44);await activate(p.locator('#main'));A.equal((await run()).night,2);await fit('#scene',250,200);
    }
    A.deepEqual(errors,[]);
    console.log('PASS '+engine+' '+width+'×'+height+' scene '+Math.round(scene.width)+'×'+Math.round(scene.height)+' prep/actions/4 HUD items'+(width===568?' + a full 1× player-ended first shift, in-view result choices and next night':''));
  } finally {await c.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const engine=process.env.NIGHT_BROWSER||'chromium';const b=await PW[engine].launch(engine==='chromium'?{...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']}:{});try{
 const sizes=[[320,568],[390,660],[844,390],[1280,720],[568,320]];for(const size of sizes.filter(s=>!process.env.NIGHT_WIDTH||s[0]===Number(process.env.NIGHT_WIDTH)))await play(b,size,engine);
}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
