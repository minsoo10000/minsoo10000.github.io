import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../sky-app.js',import.meta.url),'utf8');
function harness(){
 const handlers={};const on=(target)=>(name,fn)=>{(handlers[target+':'+name]??=[]).push(fn)};
 const canvas={addEventListener:on('canvas'),getBoundingClientRect:()=>({x:0,y:0}),setPointerCapture(){},releasePointerCapture(){}};
 const document={hidden:false,activeElement:null,addEventListener:on('document')};
 const window={addEventListener:on('window')};
 const s={canvas,window,document,mode:'ready',drag:null,pull:{x:0,y:0},size:()=>100,launches:0,pauses:0,pause(){s.pauses++},keep(){},act(){},openResult(){},result:null,rec:{best:0},$(){return {click(){}}},title(){},take(){},resume(){},closeAlbum(){},launch(){s.launches++;s.mode='fly'},performance:{now:()=>0}};
 vm.createContext(s);
 vm.runInContext(source.slice(source.indexOf('const local ='),source.indexOf('const BIG =')),s);
 vm.runInContext(source.slice(source.indexOf("window.addEventListener('blur',"),source.indexOf('// ---------------------------------------------------------------- drawing')),s);
 s.fire=(target,name,patch={})=>{for(const fn of handlers[target+':'+name]??[]) fn({button:0,pointerId:1,clientX:200,clientY:200,preventDefault(){},...patch})};
 return s;
}
test('maximum pull stays held until its owning pointer releases',()=>{const s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:-2000,clientY:2000});assert.ok(Math.abs(Math.hypot(s.pull.x,s.pull.y)-135)<1e-8);assert.equal(s.launches,0);s.fire('canvas','pointerdown',{pointerId:2});s.fire('window','pointerup',{pointerId:2});assert.equal(s.drag.id,1);assert.equal(s.launches,0);s.fire('window','pointerup');assert.equal(s.launches,1)});
for(const reason of ['blur','hidden','pointercancel','lostpointercapture'])test(`${reason} cancels a held pull without launching later`,()=>{const s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:20});if(reason==='hidden'){s.document.hidden=true;s.fire('document','visibilitychange')}else s.fire(reason==='lostpointercapture'?'canvas':'window',reason);assert.equal(s.drag,null);assert.equal(Math.hypot(s.pull.x,s.pull.y),0);s.fire('window','pointerup');assert.equal(s.launches,0)});
