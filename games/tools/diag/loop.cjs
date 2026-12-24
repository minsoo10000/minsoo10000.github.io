'use strict';
// temporary: repeats the offline upgrade path and says what was stuck
const fs=require('fs'),path=require('path'),http=require('http'),cp=require('child_process');
const pw=require('playwright');
const root=path.resolve(__dirname,'../../..'),baseRef='4a6d47e86bb2dc808a5014cca1df823054c84ee7';
const N=+process.argv[2]||30;let t0=0,log=[];
const say=s=>log.push(((Date.now()-t0)/1000).toFixed(2)+' '+s);
const cacheOld=new Map();
let old=true,off=false;
const server=http.createServer((q,r)=>{say((off?'OFF ':'srv ')+q.url+' '+(q.headers['sec-fetch-dest']||''));if(off)return q.socket.destroy();try{let rel=new URL(q.url,'http://local').pathname.slice(1),f=path.resolve(root,rel);if(rel.endsWith('/')||(fs.existsSync(f)&&fs.statSync(f).isDirectory())){f=path.join(f,'index.html');rel+='/index.html';rel=rel.replace(/\/+/g,'/')}r.setHeader('Content-Type',({'.html':'text/html;charset=utf-8','.js':'application/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream'));r.setHeader('Cache-Control','no-store');
 if(old){if(!cacheOld.has(rel)){let b=null;try{b=cp.execFileSync('git',['show',baseRef+':'+rel],{cwd:root,maxBuffer:1e8,stdio:['ignore','pipe','ignore']})}catch{}cacheOld.set(rel,b)}const b=cacheOld.get(rel);if(!b)throw 0;r.end(b)}else r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});
const within=(p,ms)=>Promise.race([p.catch(e=>'ERR '+e.message.split('\n')[0]),new Promise(r=>setTimeout(()=>r('STUCK'),ms))]);
const version='games-box-'+fs.readFileSync(path.join(root,'games/sw.js'),'utf8').match(/const VERSION = '([^']+)'/)[1];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const o='http://127.0.0.1:'+server.address().port;let bad=0,worst=0;const os=require('os');console.log(os.cpus()[0].model,os.cpus().length,new Date().toISOString());
for(let i=0;i<N;i++){t0=Date.now();log=[];const b=await pw.chromium.launch();try{old=true;off=false;const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'en-US'});
 c.on('serviceworker',w=>say('sw '+w.url()));let p=await c.newPage();await p.goto(o+'/games/');await p.waitForFunction(()=>navigator.serviceWorker.controller);
 await p.evaluate(()=>{localStorage.setItem('touchzoom.unrelated','keep');localStorage.setItem('touchzoom.raw','{not-json');localStorage.setItem('gamebox:flat','1')});
 old=false;say('update');await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update()});
 await p.waitForFunction(async v=>{const reg=await navigator.serviceWorker.getRegistration(),keys=await caches.keys();return keys.includes(v)&&keys.filter(k=>k.startsWith('games-box-')).every(k=>k===v)&&!reg.installing&&!reg.waiting&&reg.active.state==='activated'},version);
 await p.close();p=await c.newPage();await p.goto(o+'/games/');await p.waitForFunction(()=>navigator.serviceWorker.controller);off=true;say('offline');
 for(const g of ['','tower-defense/','idle-adventure/','auto-battle/','bounce-brigade/','night-stall/']){
  p.removeAllListeners();p.on('request',r=>say('req '+r.url().slice(o.length)));p.on('requestfinished',r=>say('fin '+r.url().slice(o.length)));p.on('requestfailed',r=>say('fail '+r.url().slice(o.length)+' '+r.failure().errorText));p.on('domcontentloaded',()=>say('dcl'));p.on('pageerror',e=>say('pageerror '+e.message));p.on('framenavigated',()=>say('commit '+p.url().slice(o.length)));
  const t=Date.now();say('goto '+g);let err=null;try{await p.goto(o+'/games/'+g,{timeout:25000})}catch(e){err=e.message.split('\n')[0]}
  const ms=Date.now()-t;worst=Math.max(worst,ms);if(ms>3000)console.log('slow',i,g,ms);
  if(err){bad++;console.log('BAD',i,g,err);console.log(log.slice(-60).join('\n'));
   console.log('page:',await within(p.evaluate(()=>location.pathname+' '+document.readyState+' '+performance.getEntriesByType('resource').map(e=>e.name.split('/').pop()+':'+Math.round(e.duration)).join(',')),5000));
   console.log('cache:',await within(p.evaluate(async()=>{const k=await caches.keys();const c=await caches.open(k[0]);const m=await c.match('/games/season.js');return k.join()+' '+(m&&m.status)}),5000));
   for(const w of c.serviceWorkers())console.log('sw cache:',w.url(),await within(w.evaluate(async()=>{const k=await caches.keys();const c=await caches.open(k[0]);const m=await c.match('/games/season.js');return k.join()+' '+(m&&m.status)}),5000));
   const p2=await c.newPage();console.log('second page:',await within(p2.goto(o+'/games/'+g,{timeout:20000}).then(()=>'ok'),21000));break}}
 }catch(e){console.log('OTHER',i,e.message.split('\n').slice(0,3).join(' | '));console.log(log.slice(-30).join('\n'))}finally{await within(b.close(),5000)}}
console.log('done',N,'bad',bad,'worst ms',worst);server.close();process.exit(0)})();
