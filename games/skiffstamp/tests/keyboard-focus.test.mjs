import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../sky-app.js',import.meta.url),'utf8');
function harness(mode='ready') {
 const calls=[],listeners={},s={mode,document:{activeElement:null},window:{addEventListener(k,f){listeners[k]=f}},$:id=>({click(){calls.push(id)},children:[]}),act:()=>calls.push('act'),launch:()=>calls.push('launch'),pause:()=>calls.push('pause'),resume:()=>calls.push('resume'),title:()=>calls.push('title'),closeAlbum:()=>calls.push('closeAlbum'),take:n=>calls.push(n)};
 vm.createContext(s);vm.runInContext(source.slice(source.indexOf('const BIG ='),source.indexOf("document.addEventListener('contextmenu'")),s);
 return {calls,fire(patch={}){let prevented=false;listeners.keydown({key:' ',repeat:false,preventDefault(){prevented=true},...patch});return prevented}};
}
for(const mode of ['title','ready','fly','paused','result']) for(const key of [' ','Enter']) test('native focused activation '+mode+' '+JSON.stringify(key),()=>{const h=harness(mode),target={closest:()=>({})};assert.equal(h.fire({key,target}),false);assert.deepEqual(h.calls,[])});
for(const key of [' ','Enter']) test('editable activation stays native '+JSON.stringify(key),()=>{const h=harness('fly');assert.equal(h.fire({key,target:{isContentEditable:true}}),false);assert.deepEqual(h.calls,[])});
for(const [mode,expected] of [['title','play'],['ready','launch'],['fly','act'],['paused','resume'],['result','again']]) for(const key of [' ','Enter']) test('playfield shortcut '+mode+' '+JSON.stringify(key),()=>{const h=harness(mode);assert.equal(h.fire({key,target:{closest:()=>null}}),true);assert.deepEqual(h.calls,[expected])});
test('already handled keys are not intercepted',()=>{const h=harness('fly');assert.equal(h.fire({defaultPrevented:true}),false);assert.deepEqual(h.calls,[])});
test('held key does not repeatedly activate playfield',()=>{const h=harness('fly');assert.equal(h.fire({repeat:true}),true);assert.deepEqual(h.calls,[])});
test('pause shortcut remains available',()=>{const h=harness('fly');h.fire({key:'p'});assert.deepEqual(h.calls,['pause'])});

// Native key repeat must never undo the pause made by the initial keydown.
for(const mode of ['ready','fly','paused','album']) for(const key of ['p','P','Escape']) test('held pause key stays stable '+mode+' '+key,()=>{
 const h=harness(mode);assert.equal(h.fire({key,repeat:true}),false);assert.deepEqual(h.calls,[]);
});
for(const mode of ['ready','fly','paused','pick','album']) for(const prop of ['ctrlKey','metaKey','altKey','isComposing']) for(const key of [' ','Enter','p','Escape','1']) test('reserved key does not change flight '+mode+' '+prop+' '+JSON.stringify(key),()=>{
 const h=harness(mode);assert.equal(h.fire({key,[prop]:true}),false);assert.deepEqual(h.calls,[]);
});
for(const [mode,expected] of [['ready','title'],['fly','pause'],['paused','resume'],['album','closeAlbum']]) for(const key of ['p','P','Escape']) test('fresh pause key still works '+mode+' '+key,()=>{const h=harness(mode);h.fire({key});assert.deepEqual(h.calls,[expected]);});

// A key held before delivery is not a fresh choice when its offer appears.
for(const key of ["1","2","3"]) test("held gift digit does not choose "+key,()=>{const h=harness("pick");assert.equal(h.fire({key,repeat:true}),false);assert.deepEqual(h.calls,[]);h.fire({key,repeat:false});assert.deepEqual(h.calls,[Number(key)-1]);});
