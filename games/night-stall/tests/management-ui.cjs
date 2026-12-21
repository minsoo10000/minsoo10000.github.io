const {test}=require('node:test'),A=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),{chromium,webkit}=require(process.env.NIGHT_PW||'playwright-core'),E=require('../src/engine');
for(const [name,driver] of Object.entries({chromium,webkit}))test(name+' desktop/mobile tour is automatic with safe byte-preserving migration',async t=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(fs.readFileSync(require.resolve('../index.html')));});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));const b=await driver.launch();t.after(()=>b.close());const url='http://127.0.0.1:'+server.address().port+'/';
 for(const mobile of [true,false]){
  const c=await b.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile,locale:'en-US'});try{
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   const run=E.create(4,mobile?1:12,{}, {quality:2}),raw=JSON.stringify({v:1,lang:'en',stats:{best:400,nights:11},tour:E.boundary(run)});
   await p.addInitScript(v=>{if(!sessionStorage.seed){localStorage.setItem('nst.save',v);sessionStorage.seed='1';}},raw);
   await p.goto(url+'?practice=1');A.equal(await p.locator('#practice').isVisible(),false);
   await p.locator('#main').click();A.equal(await p.evaluate(()=>NightStall.state().run.quality),3);
   const hit=async loc=>mobile?loc.tap():loc.click();
   await hit(p.locator('#routes'));A.equal(await p.locator('#panelTitle').textContent(),'Equipment & layout');
   await hit(p.locator('[data-layout-tab=crew]'));await hit(p.locator('[data-ops="service"]'));A.equal(await p.evaluate(()=>NightStall.state().run.ops.wages),12);
   await p.locator('#extra details').evaluate(e=>e.open=true);await hit(p.locator('[data-ops="premium"]'));A.equal(await p.locator('[data-ops="premium"]').getAttribute('aria-pressed'),'true');
   await hit(p.locator('#main'));await p.waitForFunction(()=>NightStall.state().run.served>0);
   A.equal(await p.evaluate(()=>NightStall.state().run.player.tray.length),0);
   A.equal(await p.evaluate(()=>document.documentElement.scrollHeight),mobile?844:800);
   A.equal(await p.evaluate(()=>localStorage.getItem('nst.save')),raw);
   A.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('nst.director.save')).tour.quality),3);
   await p.reload();await p.locator('#main').click();A.equal(await p.evaluate(()=>NightStall.state().run.night),mobile?1:12);
   if(!mobile){
    await p.locator('#interact').click();
    await p.waitForFunction(()=>NightStall.state().run.phase==='result',null,{timeout:90000});
    const before=await p.evaluate(()=>JSON.parse(localStorage.getItem('nst.director.save')));
    A.equal(before.pending.tour.night,12);A.ok(before.pending.served>0);
    await p.reload();await p.locator('#main').click();
    const paid=await p.evaluate(()=>JSON.parse(localStorage.getItem('nst.director.save')));
    A.deepEqual(paid.stats,before.stats);A.deepEqual(paid.pending,before.pending);A.deepEqual(paid.pending.wait,before.pending.wait);A.match(await p.locator('#panelText').textContent(),/Kitchen wait/);
    A.equal(await p.evaluate(()=>localStorage.getItem('nst.save')),raw);
   }
   A.deepEqual(errors,[]);
  } finally{await c.close();}
 }
});
