'use strict';
const pw=require(process.env.PLAYWRIGHT_PATH||'D:/Code/total_web_site/node_modules/playwright-core'), A=require('node:assert/strict'), http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../..'), server=http.createServer((q,res)=>{
 let f=path.join(root,new URL(q.url,'http://x').pathname);try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':'application/javascript');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let selections=0;
 for(const engine of ['chromium','webkit']){
  const browser=await pw[engine].launch();
  try{for(const [width,height] of [[320,568],[667,375],[907,510]])for(const lang of ['en','ko']){
   const c=await browser.newContext({viewport:{width,height},hasTouch:true,locale:lang==='ko'?'ko-KR':'en-US'});
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto('http://127.0.0.1:'+server.address().port+'/games/tower-defense/');await p.locator('#btnPlay').click();
   await p.evaluate(async lang=>{LGUI.setLang(lang);LGUI.G.tut=-1;LGUI.prog().autoWave=false;document.getElementById('tip').classList.remove('on');await document.fonts.ready;},lang);
   const kinds=await p.evaluate(()=>Object.keys(LG.TOWERS));
   for(const type of kinds){
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const xy=await p.evaluate(type=>{
     const st=LGUI.G.st;st.towers.length=0;st.hand.splice(0,st.hand.length,{t:type,g:1,s:40});
     const tile={x:4,y:5};if(!LG.place(st,0,tile.x,tile.y).ok)throw Error(type);
     const b=document.getElementById('board').getBoundingClientRect();const at=LGView.tile(tile.x,tile.y);return[b.x+(at.x+.5)*b.width/LGView.COLS,b.y+(at.y+.5)*b.height/LGView.ROWS];
    },type);
    await p.mouse.click(...xy);try{await p.locator('.placement-stats').waitFor({state:'visible',timeout:4000});}catch(e){throw Error(JSON.stringify({engine,lang,type,width,height,xy,state:await p.evaluate(()=>({mode:LGUI.G.mode,selected:LGUI.G.tId,overlay:[...document.querySelectorAll('.overlay.on')].map(x=>x.id)}))}),{cause:e});}
    if(type==='mortar')await p.waitForTimeout(700);
    const m=await p.evaluate(()=>{
     const stats=document.getElementById('tpStats');stats.scrollTop=stats.scrollHeight;
     const measure=id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,r.height,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')?.id===id];};
     return {sell:measure('tpSell'),close:measure('tpClose'),stats:[stats.scrollTop,stats.clientHeight,stats.scrollHeight],name:stats.getAttribute('aria-label')};
    });
    for(const id of ['sell','close']){const r=m[id];A.ok(r[0]>=-1&&r[1]>=-1&&r[2]<=width+1&&r[3]<=height+1&&r[4]>0&&r[5],JSON.stringify({engine,lang,type,width,id,r}));}
    A.ok(m.sell[4]>=44);A.ok(m.stats[1]>0&&m.stats[0]+m.stats[1]>=m.stats[2]-1);A.ok(m.name);selections++;
    await p.locator('#tpClose').click();
   }
   A.deepEqual(errors,[]);await c.close();
  }}finally{await browser.close();}
 }
 console.log('PASS deterministic selected-panel reachability',selections,'every tower, both languages, Chromium/WebKit, portrait/landscape');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
