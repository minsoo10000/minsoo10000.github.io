'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),root=path.resolve(__dirname,'..');
const out=process.env.MOTION_EVIDENCE||require('node:path').join(require('node:os').tmpdir(),'ember-motion-evidence-1219');fs.mkdirSync(out,{recursive:true});
const versions={after:fs.readFileSync(path.join(root,'index.html')),before:cp.execFileSync('git',['show','d0b51ae31726e9580e347c07f4c421f6067c5da7:games/auto-battle/index.html'],{cwd:root})};
const server=http.createServer((q,s)=>{const v=q.url.split('/')[1];if(!versions[v])return s.writeHead(404).end();s.setHeader('content-type','text/html;charset=utf-8');s.end(versions[v]);});
async function sample(p,calm){
 return p.evaluate(calm=>{
   const st=EK.newRun('F1.s1h0.k.-');st.phase='fight';st.ev=[];st.spawnQ=[];st.enemies=[];
   for(const [i,t]of ['rat','slime','golem','guard','bat','witch'].entries()){
     const b=EK.FOES[t]||EK.BOSSES[t],x=70+i%3*110,y=180+Math.floor(i/3)*150;
     st.enemies.push({id:i+1,t,x,y,ox:x-1,oy:y,r:b.r,hp:60,max:100,age:40,wind:i===0?2:0,cs:i===2?20:0,ct:i===3?10:0,slamT:0,flash:i===1?5:0,frz:0,elite:i===3,boss:false});
   }
   EKR.setStage(st.stage);EKR.setSeason('');EKR.setCalm(calm);
   const initial=JSON.stringify(st);EKR.frame(st,1,1800,{nums:false,paused:true});
   // take() is allowed to drain events, but our fixture is empty. Everything else remains exact.
   if(initial!==JSON.stringify(st))throw Error('render changed simulation');
   const c=document.querySelector('#cv'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let hash=2166136261;for(let i=0;i<d.length;i++)hash=Math.imul(hash^d[i],16777619);
   const L=EKR.layout(),rect=c.getBoundingClientRect(),pt=EKR.toField(rect.left+L.offX+100*L.scale,rect.top+L.offY+200*L.scale);
   return {hash:hash>>>0,point:pt,overflow:document.documentElement.scrollWidth>innerWidth+1};
 },calm);
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const results=[];try{
 for(const engine of ['chromium','webkit']){const b=await pw[engine].launch({headless:true});try{
  for(const [w,h]of [[320,568],[390,844],[1280,720]])for(const calm of [false,true]){
   const states={};
   for(const v of ['before','after']){const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<500,reducedMotion:calm?'reduce':'no-preference'}),p=await c.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{Math.random=()=>.315;window.requestAnimationFrame=()=>1;localStorage.setItem('gamebox:lang','en');});
    await p.goto('http://127.0.0.1:'+server.address().port+'/'+v);await p.locator('#btnPlay').click();states[v]=await sample(p,calm);
    await p.screenshot({path:path.join(out,v+'-'+engine+'-'+w+'-'+(calm?'calm':'motion')+'.png')});
    assert.deepEqual(errors,[]);assert(!states[v].overflow);assert(Math.abs(states[v].point.x-100)<1e-6&&Math.abs(states[v].point.y-200)<1e-6,'input field unchanged');await c.close();
   }
   assert.notEqual(states.before.hash,states.after.hash,'render changes real canvas pixels');
   results.push({engine,w,calm,...states});console.log('PASS motion',engine,w,calm);
  }
 }finally{await b.close();}}
 fs.writeFileSync(path.join(out,'motion-results.json'),JSON.stringify(results,null,2));
}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
