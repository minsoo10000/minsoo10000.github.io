import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync(new URL('../sky-app.js',import.meta.url),'utf8');

function harness(dialog=true) {
 const doc={activeElement:null,body:{},documentElement:{},addEventListener(name,fn){this[name]=fn}};
 const button=(name,opts={})=>({name,disabled:false,tabIndex:0,getClientRects:()=>[1],focus(){doc.activeElement=this},...opts});
 const first=button('first'),disabled=button('disabled',{disabled:true}),hidden=button('hidden',{getClientRects:()=>[]}),heading=button('heading',{tabIndex:-1}),last=button('last');
 const state={document:doc,activeDialog:()=>dialog?{querySelectorAll:()=>[heading,first,disabled,hidden,last]}:null};
 vm.createContext(state);
 vm.runInContext(src.slice(src.indexOf('// Tab moves between'),src.indexOf('const BIG =')),state);
 const fire=(patch={})=>{let prevented=false;doc.keydown({key:'Tab',target:doc.body,preventDefault(){prevented=true},...patch});return prevented};
 return {doc,first,disabled,hidden,heading,last,fire};
}
test('modal Tab cycles visible, enabled controls and wraps in both directions',()=>{
 const h=harness();h.doc.activeElement=h.heading;
 assert.ok(h.fire());assert.equal(h.doc.activeElement,h.first);
 assert.ok(h.fire());assert.equal(h.doc.activeElement,h.last);
 assert.ok(h.fire());assert.equal(h.doc.activeElement,h.first);
 assert.ok(h.fire({shiftKey:true}));assert.equal(h.doc.activeElement,h.last);
 assert.ok(h.fire({shiftKey:true}));assert.equal(h.doc.activeElement,h.first);
 h.doc.activeElement=h.doc.body;
 assert.ok(h.fire({shiftKey:true}));assert.equal(h.doc.activeElement,h.last);
});
test('Tab outside an open game sheet or to an external control remains native',()=>{
 const h=harness();h.doc.activeElement=h.first;
 assert.equal(h.fire({target:{closest:()=>null}}),false);
 assert.equal(h.doc.activeElement,h.first);
 const plain=harness(false);assert.equal(plain.fire(),false);
});
for(const prop of ['ctrlKey','metaKey','altKey','isComposing','defaultPrevented']) test('reserved Tab stays native: '+prop,()=>{
 const h=harness();h.doc.activeElement=h.first;assert.equal(h.fire({[prop]:true}),false);assert.equal(h.doc.activeElement,h.first);
});
