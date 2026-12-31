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
 const s={canvas,window,document,mode:'ready',drag:null,pull:{x:0,y:0},size:()=>100,launches:0,pauses:0,pause(){s.pauses++},keep(){},act(){},openResult(){},result:null,rec:{best:0},$(){return {click(){}}},title(){},take(){},resume(){},closeAlbum(){},launch(power,angle){s.power=power;s.angle=angle;s.launches++;s.mode='fly'},performance:{now:()=>0}};
 vm.createContext(s);
 vm.runInContext(source.slice(source.indexOf('const local ='),source.indexOf('const BIG =')),s);
 vm.runInContext(source.slice(source.indexOf("window.addEventListener('blur',"),source.indexOf('// ---------------------------------------------------------------- drawing')),s);
 let at={clientX:200,clientY:200};
 s.fire=(target,name,patch={})=>{const e={button:0,pointerId:1,...at,preventDefault(){},...patch};if(e.pointerId===1&&(name==='pointerdown'||name==='pointermove'))at={clientX:e.clientX,clientY:e.clientY};for(const fn of handlers[target+':'+name]??[]) fn(e)};
 return s;
}
test('maximum pull stays held until its owning pointer releases',()=>{const s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:-2000,clientY:2000});assert.ok(Math.abs(Math.hypot(s.pull.x,s.pull.y)-135)<1e-8);assert.equal(s.launches,0);s.fire('canvas','pointerdown',{pointerId:2});s.fire('window','pointerup',{pointerId:2});assert.equal(s.drag.id,1);assert.equal(s.launches,0);s.fire('window','pointerup');assert.equal(s.launches,1)});
for(const reason of ['blur','hidden','pointercancel','lostpointercapture'])test(`${reason} cancels a held pull without launching later`,()=>{const s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:20});if(reason==='hidden'){s.document.hidden=true;s.fire('document','visibilitychange')}else s.fire(reason==='lostpointercapture'?'canvas':'window',reason);assert.equal(s.drag,null);assert.equal(Math.hypot(s.pull.x,s.pull.y),0);s.fire('window','pointerup');assert.equal(s.launches,0)});
for(const [name,dx,dy] of [['left',-80,20],['right',80,0],['up',0,-80],['up and right',60,-60],['down',0,80],['down and right',60,60],['up and left',-60,-40]])test(`a drag ${name} moves the plane and launches on release`,()=>{const s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:200+dx,clientY:200+dy});assert.ok(Math.hypot(s.pull.x,s.pull.y)>50);s.fire('window','pointerup');assert.equal(s.launches,1);assert.ok(s.power>=.35&&s.power<=1)});
test('a pull down and a throw up both climb',()=>{for(const [dx,dy] of [[-40,60],[40,-60],[0,-60]]){const s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:200+dx,clientY:200+dy});s.fire('window','pointerup');assert.ok(s.angle>.6,`${dx},${dy}`)}});
test('a small slip of the finger still launches, a drag brought back does not',()=>{let s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:188,clientY:207});s.fire('window','pointerup');assert.equal(s.launches,1);s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:280});s.fire('window','pointermove',{clientX:203});s.fire('window','pointerup');assert.equal(s.launches,0)});

test('release position is authoritative even without a final pointermove',()=>{let s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:280});s.fire('window','pointerup',{clientX:200,clientY:200});assert.equal(s.launches,0);s=harness();s.fire('canvas','pointerdown');s.fire('window','pointerup',{clientX:100,clientY:260});assert.equal(s.launches,1);assert.ok(s.power>.8);});
test('jitter below tap threshold uses the button launch while deliberate pulls keep their power',()=>{for(const f of [0,.19,.21,.23,.26]){const s=harness();s.fire('canvas','pointerdown');s.fire('window','pointermove',{clientX:200+100*f});s.fire('window','pointerup');assert.equal(s.launches,1);assert.equal(s.power,undefined,'plain launch default '+f);}const s=harness();s.fire('canvas','pointerdown');s.fire('window','pointerup',{clientX:228});assert.equal(s.launches,1);assert.equal(s.power,.35);});
