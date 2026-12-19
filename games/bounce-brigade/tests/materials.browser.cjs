'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const source=fs.readFileSync(path.join(__dirname,'../index.html'));
const server=http.createServer((q,r)=>{const name=q.url.split('?')[0]; if(name==='/'){r.setHeader('Content-Type','text/html; charset=utf-8');return r.end(source);} if(name==='/season.js'||name==='/ads-config.js'){r.setHeader('Content-Type','text/javascript');return r.end(fs.readFileSync(path.join(__dirname,'../..',name.slice(1))));}r.writeHead(404).end();});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let checks=0;try{
for(const engine of ['chromium','webkit']){const b=await pw[engine].launch({headless:true});try{
for(const reducedMotion of ['reduce','no-preference']){const c=await b.newContext({viewport:{width:390,height:844},reducedMotion}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port);
await p.locator('#btnPlay').click();
const start=await p.evaluate(()=>({key:BBUI.state().key,shots:BBUI.state().shots}));
await p.locator('body').click({position:{x:1,y:1}});await p.keyboard.press('ArrowLeft');await p.keyboard.press('Enter');await p.waitForFunction(()=>BBUI.state().shots===1);
await p.waitForTimeout(1100);await p.locator('#btnPause').click();
const paint=await p.evaluate(()=>{const cv=document.createElement('canvas'),g=cv.getContext('2d');cv.width=120;cv.height=80;const before=g.getTransform().toString();for(const [i,type] of ['crate','golem','bomb','slime'].entries()){const m=BBFinish.material(type);BBFinish.fragment(g,{x:15+i*25,y:35,sz:7,life:.8,c:m.color,shape:m.shape,spin:3});}return {after:g.getTransform().toString(),before,key:BBUI.state().key,overflow:document.documentElement.scrollWidth>innerWidth+1};});
assert.equal(paint.key,start.key);assert.equal(paint.before,paint.after);assert(!paint.overflow);assert.deepEqual(errors,[]);await c.close();checks++;console.log('PASS material contact',engine,reducedMotion);
}}finally{await b.close();}}}finally{server.close();}assert.equal(checks,4);})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
