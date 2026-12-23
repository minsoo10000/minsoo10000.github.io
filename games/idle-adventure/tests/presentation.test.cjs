'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/render.js'),'utf8');
const helper=src.slice(src.indexOf('  function present3('),src.indexOf('  // the fighters on the road'));
let cases=0;
for(const dpr of [1,2,3])for(const [w,h]of [[320,200],[360,500]])for(const alpha of [1,.2]){
 const saved=[],state={alpha,comp:'multiply',transform:[dpr,0,0,dpr,0,90]},before=JSON.stringify(state),gl={},canvas={width:w*dpr,height:h*dpr};let drawn=0;
 const g={save(){saved.push(JSON.parse(JSON.stringify(state)))},restore(){Object.assign(state,saved.pop())},setTransform(...t){state.transform=t},set globalAlpha(v){state.alpha=v},set globalCompositeOperation(v){state.comp=v},drawImage(...args){A.deepEqual(state.transform,[1,0,0,1,0,0]);A.equal(state.alpha,1);A.equal(state.comp,'destination-over');A.deepEqual(args,[gl,0,0,canvas.width,canvas.height]);drawn++}};
 const box={root:{IA3:{stage:{canvas:gl}}}};vm.runInNewContext(helper+';this.present=present3',box);box.present(g,canvas);A.equal(drawn,1);A.equal(JSON.stringify(state),before);A.equal(saved.length,0);cases++;
}
A.match(src,/root\.IA3\.end\([^\n]+present3\(g, cv\);[^\n]+\n    overlays/);
A.match(src,/root\.IA3\.title\([^\n]+present3\(g, canvas\);/);
console.log('PASS completed world behind existing HUD; DPR/canvas size/alpha/transform restored',cases);
