'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root={document:{}};root.window=root;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/arena3d.js'),'utf8'),root);
const source={width:762,height:1014};root.BB3.stage={canvas:source};
let n=0;
for(const dpr of [1,2,3])for(const [width,height] of [[320,480],[720,360],[1280,800]]){
 const calls=[],old={transform:[.83*dpr,0,0,.83*dpr,0,0],alpha:.73,composite:'multiply'},state=JSON.parse(JSON.stringify(old)),stack=[];
 const g={save(){calls.push(['save']);stack.push(JSON.parse(JSON.stringify(state)))},setTransform(...v){calls.push(['setTransform',...v]);state.transform=v},set globalAlpha(v){state.alpha=v},set globalCompositeOperation(v){state.composite=v},drawImage(...v){calls.push(['drawImage',...v]);A.deepEqual(state.transform,[1,0,0,1,0,0]);A.equal(state.alpha,1);A.equal(state.composite,'source-over');},restore(){calls.push(['restore']);Object.assign(state,stack.pop())}};
 const cv={width:width*dpr,height:height*dpr,getContext(k){A.equal(k,'2d');return g}};
 root.BB3.present(cv);
 A.deepEqual(calls,[['save'],['setTransform',1,0,0,1,0,0],['drawImage',source,0,0,cv.width,cv.height],['restore']]);
 A.deepEqual(state,old,'logical HUD transform, alpha and compositing must be preserved');
 A.equal(cv.width,width*dpr,'never resize or clear the target while copying');A.equal(cv.height,height*dpr);n++;
}
const body=String(root.BB3.frame);A.ok(body.indexOf('S.end(')<body.indexOf('A.present(cv)'),'present only after the WebGL frame is complete');A.ok(body.indexOf('A.present(cv)')<body.indexOf('return image'),'preserve original frame return after presentation');
console.log('PASS single-canvas presentation',n,'DPR, game/title canvas sizes, render ordering and HUD transform preservation checks');
