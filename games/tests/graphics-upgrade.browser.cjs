'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process'),crypto=require('node:crypto'),A=require('node:assert/strict');
const PW=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),ROOT=path.resolve(__dirname,'../..'),OLD='0407742c772f8bba24985d149b35b55c6fbe8dec';
const NEW=cp.execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT}).toString().trim();
let upgraded=false;const browsers=[];
const games=['bounce-brigade','idle-adventure','tower-defense','auto-battle'];
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
async function waitForUpgrade(p) {
  const deadline=Date.now()+20000;
  while(Date.now()<deadline) {
    const ready=await p.evaluate(async()=>{const keys=await caches.keys();return keys.includes('games-box-2026-12-19.42')&&!keys.includes('games-box-2026-12-19.41')&&navigator.serviceWorker.controller!==window.__priorSW;});
    if(ready===true)return;
    await new Promise(r=>setTimeout(r,40));
  }
  throw Error('new worker did not activate and claim within20s');
}
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://local');if(u.pathname==='/games/release-fixture.html'){res.setHeader('content-type','text/html');return res.end('<!doctype html><title>Offline release fixture</title>');}if(!u.pathname.startsWith('/games/'))return res.writeHead(404).end();let name=u.pathname.slice(1);if(name.endsWith('/'))name+='index.html';const f=path.resolve(ROOT,name);if(!f.startsWith(ROOT+path.sep))return res.writeHead(403).end();try{const bytes=cp.execFileSync('git',['show',(upgraded?NEW:OLD)+':'+name],{cwd:ROOT,maxBuffer:2000000});res.setHeader('cache-control','no-store');res.setHeader('content-type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(bytes);}catch{res.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
for(const engine of ['chromium','webkit']){upgraded=false;const b=await PW[engine].launch({headless:true}),c=await b.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),p=await c.newPage();browsers.push(b);
await p.goto(base+'/games/release-fixture.html');await p.evaluate(async()=>{await navigator.serviceWorker.register('/games/sw.js');await navigator.serviceWorker.ready;});await p.reload();
const fixtures={'lantern-garden:v1':'{"stars":{"0":2},"fixture":"preserve"}','idle-adventure:v2':'{"best":12,"fixture":"preserve"}','ember-keeper:v1':'{"cleared":4,"fixture":"preserve"}','bounce-brigade:v1':'{"stageTop":9,"fixture":"preserve"}','gamebox:lang':'ko'};
await p.evaluate(f=>{for(const [k,v] of Object.entries(f))localStorage.setItem(k,v);},fixtures);
A.ok((await p.evaluate(()=>caches.keys())).includes('games-box-2026-12-19.41'));
upgraded=true;await p.evaluate(async()=>{window.__priorSW=navigator.serviceWorker.controller;const r=await navigator.serviceWorker.ready;await r.update();});await waitForUpgrade(p);await p.reload();await c.setOffline(true);
for(const game of games){const body=await p.evaluate(async name=>(await fetch('/games/'+name+'/')).text(),game);const expected=cp.execFileSync('git',['show',NEW+':games/'+game+'/index.html'],{cwd:ROOT,maxBuffer:2000000});A.ok(Buffer.from(body,'utf8').equals(expected),'new exact '+game+' offline: actual '+body.length+'/'+hash(body)+' expected '+expected.length+'/'+hash(expected));}
A.deepEqual(await p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(fixtures)),fixtures,'SW upgrade never modifies existing game storage');
A.deepEqual((await p.evaluate(()=>caches.keys())).filter(k=>k.startsWith('games-box-')),['games-box-2026-12-19.42']);
console.log('PASS '+engine+' old .41→.42 four exact offline pages, byte-preserved storage');await c.close();await b.close();}
server.close();})().catch(async e=>{console.error(e);for(const b of browsers)await b.close().catch(()=>{});server.close();process.exitCode=1;});
