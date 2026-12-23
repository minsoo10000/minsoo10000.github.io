'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/render.js'),'utf8');
const body=source.slice(source.indexOf('  function frame3('),source.indexOf('  function word('));
let checks=0;
for(const dpr of [1,2,3])for(const [width,height]of[[320,568],[1280,800]])for(const paused of [false,true]){
 const calls=[],stack=[],state={alpha:.72,composite:'multiply',transform:[2,0,0,2,3,4]},gl={width:width*dpr,height:height*dpr};
 const g=new Proxy({save(){stack.push(JSON.parse(JSON.stringify(state)));calls.push('save')},restore(){Object.assign(state,stack.pop());calls.push('restore')},setTransform(...v){state.transform=v;calls.push(['transform',...v])},drawImage(...v){A.deepEqual(state.transform,[1,0,0,1,0,0]);A.equal(state.alpha,1);A.equal(state.composite,'source-over');A.deepEqual(v,[gl,0,0,width*dpr,height*dpr]);calls.push('present')},clearRect(){throw Error('the world must not be cleared after presentation')}},{get(t,k){return k in t?t[k]:()=>{}},set(t,k,v){if(k==='globalAlpha')state.alpha=v;if(k==='globalCompositeOperation')state.composite=v;t[k]=v;return true}});
 const st={lv:1,heroId:'fire',phase:'rest',warns:[],enemies:[],chill:0},before=JSON.stringify(st),fx=[],nums=[];
 const root={EK3:{stage:{canvas:gl},frame(){calls.push('GL complete')},point(){return{x:1,y:2}}}};
 const box={root,ctx:g,cv:{width:width*dpr,height:height*dpr},dpr,cw:width,ch:height,fx,nums,parts:[],tops:{},was3D:false,insT:70,insB:90,turned:false,stageN:1,evoM:null,calmMode:paused,season:0,hurtT:0,reviveT:0,tierT:0,tierC:null,chillT:0,FX:0,FY:0,TIER_COL:[],EVO_COL:[],scale:1,offX:0,offY:0,fireTier:()=>0,dir:()=>null,grow:()=>0,tierCol:()=>['#000','#fff'],tierRound:()=>0,EK:{burstR:()=>1},word(){calls.push('HUD')},foePose:()=>({})};
 vm.runInNewContext(body+';this.paint=frame3',box);box.paint(st,.5,1000,{situation:{}},paused?0:1);
 A.equal(JSON.stringify(st),before);A.equal(stack.length,0);A.equal(state.alpha,.72);A.equal(state.composite,'multiply');A.ok(calls.indexOf('GL complete')<calls.indexOf('present'));A.ok(calls.indexOf('present')<calls.indexOf('HUD'));A.ok(calls.indexOf('restore')<calls.indexOf('HUD'));checks++;
}
console.log('PASS single-canvas play presentation',checks,'DPR/mobile/PC/calm-paused, GL before HUD, state preservation and no engine mutation');

// Only the old display scratch field may differ across orientation: never a rule input.
A.ok(fs.readFileSync(path.join(__dirname,'../src/ember3d.js'),'utf8').includes('e.top3 = 0;'));
A.ok(!/\btop3\b/.test(fs.readFileSync(path.join(__dirname,'../src/engine.js'),'utf8')));
