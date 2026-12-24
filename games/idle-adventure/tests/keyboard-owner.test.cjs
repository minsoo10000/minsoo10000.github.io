'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const baseline=process.env.BASELINE==='1';
const source=fs.readFileSync(process.argv[2]||path.join(__dirname,'../src/ui.js'),'utf8');
const start=source.indexOf("    doc.addEventListener('keydown', function (e) {");
const end=source.indexOf("\n    if (root.addEventListener) {",start);
assert.ok(start>=0&&end>start,'actual keyboard listener exists');
let listener,open='ovSheet',dismissed=0,opened=0,activated=0,focused=null;
const first={tabIndex:0,getClientRects:()=>[1]},last={tabIndex:0,getClientRects:()=>[1]};
const dialog={contains:()=>true,querySelectorAll:()=>[first,last]};
const doc={addEventListener:(type,cb)=>{assert.equal(type,'keydown');listener=cb;},activeElement:last};
const $=id=>id==='ovSheet'?dialog:{id};
const getState=()=>({dismissed,opened,activated,focused});
eval('(function(){'+source.slice(start,end)+'})()');
function dismiss(){if(!open)return false;dismissed++;return true}
function openSettings(){opened++}
function act(name){assert.equal(name,'hero');activated++}
function focusAt(el){focused=el}
let closingOrigin;
const d={started:true};
function fire(key,overrides={}){
 let prevented=0;
 const e={key,target:{getAttribute:k=>k==='role'?'button':k==='data-act'?'hero':null},preventDefault:()=>prevented++,...overrides};
 listener(e);return prevented;
}
const excluded=[{ctrlKey:true},{altKey:true},{metaKey:true},{isComposing:true},{keyCode:229},{defaultPrevented:true}];
for(const flags of excluded){
  for(const key of ['Escape','Enter',' ','Tab']){
    const before=getState();
    if(baseline){assert.equal(fire(key,flags),1,'reproduced '+key+' '+JSON.stringify(flags));}
    else {assert.equal(fire(key,flags),0,'consumed or reserved '+key+' '+JSON.stringify(flags));
      assert.deepEqual(getState(),before,'no action '+key+' '+JSON.stringify(flags));}
  }
}
dismissed=opened=activated=0;focused=null;
assert.equal(fire('Escape'),1);assert.equal(dismissed,1);
assert.equal(fire('Escape',{repeat:true}),0);assert.equal(dismissed,1);
open=null;
assert.equal(fire('Escape'),1);assert.equal(opened,1);
open='ovSheet';
assert.equal(fire('Enter'),1);assert.equal(activated,1);
assert.equal(fire(' '),1);assert.equal(activated,2);
assert.equal(fire('Enter',{repeat:true}),1);assert.equal(activated,2);
assert.equal(fire('Tab'),1);assert.equal(focused,first);
doc.activeElement=first;assert.equal(fire('Tab',{shiftKey:true}),1);assert.equal(focused,last);
console.log((baseline?'REPRODUCED':'PASS')+' keyboard guard: reserved/consumed 24, normal and repeat 7, forward/reverse focus wrap');
