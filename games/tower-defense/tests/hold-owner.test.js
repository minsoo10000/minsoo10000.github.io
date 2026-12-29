'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/ui.js'),'utf8');
const begin=source.indexOf('  var holding = null'),end=source.indexOf('  function refreshPanels()',begin);
const showStart=source.indexOf('  var SCREENS ='),showEnd=source.indexOf('  function onScreen(',showStart);
const release=source.indexOf('    // press tracking for the panels below the garden'),releaseEnd=source.indexOf('    var board =',release);
A.ok(begin>=0&&end>begin&&release>=0&&releaseEnd>release);
function fixture(inGame=false){
 let now=0,seq=0,count=0,afters=0,overlay=false;const timers=new Map(),listeners={},bottomListeners={},docListeners={};
 const setTimeout=(f,ms)=>{timers.set(++seq,{f,at:now+ms});return seq},clearTimeout=id=>timers.delete(id);
 const nodes={};for(const id of ['title','maps','guide','shop','game']){const classes=new Set(id==='shop'?['on']:[]);nodes[id]={classList:{contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}}}
 const root={addEventListener:(k,f)=>(listeners[k]??=[]).push(f)},doc={hidden:false,querySelector:()=>overlay?{}:null,addEventListener:(k,f)=>(docListeners[k]??=[]).push(f)};
 const bottom={addEventListener:(k,f)=>(bottomListeners[k]??=[]).push(f)};
 const ctx={root,doc,G:{press:0},$:id=>nodes[id]||bottom,ADS:null,drawTitle(){},tuneMood(){},dismissDatedReplacement(){},setTimeout,clearTimeout,Date:{now:()=>now}};
 vm.runInNewContext(source.slice(showStart,showEnd)+source.slice(begin,end)+source.slice(release,releaseEnd),ctx);
 const b={disabled:false,events:{},addEventListener(k,f){this.events[k]=f}};
 ctx.holdable(b,()=>{count++;return true},()=>afters++);
 const e=(id=1,more={})=>({pointerId:id,isPrimary:true,pointerType:'touch',button:0,preventDefault(){},...more});
 function down(id=1,more={}){const ev=e(id,more);b.events.pointerdown(ev);if(inGame)for(const f of bottomListeners.pointerdown??[])f(ev)}
 function up(id=1,click=true){const ev=e(id);for(const f of listeners.pointerup??[])f(ev);if(click&&id===1)b.onclick({detail:1,pointerId:id,preventDefault(){}})}
 function tick(ms){const until=now+ms;for(;;){let next=null;for(const [id,t]of timers)if(t.at<=until&&(!next||t.at<next[1].at))next=[id,t];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].f()}now=until}
 return {b,ctx,root,doc,nodes,setOverlay:on=>overlay=on,down,up,tick,count:()=>count,afters:()=>afters,emit:(name,ev)=>{for(const f of listeners[name]??[])f(ev)},hide:()=>{doc.hidden=true;for(const f of docListeners.visibilitychange??[])f()}};
}
test('shop quick tap then a new hold survives previous delayed cleanup',()=>{const x=fixture();x.down();x.tick(40);x.up();x.tick(60);x.down();x.tick(1200);A.ok(x.count()>=7);const n=x.count();x.up();x.tick(1000);A.equal(x.count(),n);A.ok(x.afters()>0)});
test('auxiliary pointer release/cancel cannot end primary hold',()=>{for(const name of ['pointerup','pointercancel']){const x=fixture();x.down();x.tick(200);x.emit(name,{pointerId:2});x.tick(1000);A.ok(x.count()>=6);const n=x.count();x.up();x.tick(1000);A.equal(x.count(),n)}});
test('mixed pointerdown cannot steal active owner',()=>{const x=fixture();x.down();x.tick(200);x.down(9,{pointerType:'mouse'});x.emit('pointerup',{pointerId:9});x.tick(1000);A.ok(x.count()>=6);x.up();x.tick(100);});
test('owner cancel, window blur and hidden document stop repeating',()=>{for(const stop of [x=>x.emit('pointercancel',{pointerId:1}),x=>x.emit('blur'),x=>x.hide()]){const x=fixture();x.down();x.tick(650);stop(x);const n=x.count();x.tick(1000);A.equal(x.count(),n)}});
test('ordinary tap and keyboard click each buy once; hold release adds no ghost purchase',()=>{const x=fixture();x.down();x.tick(30);x.up();A.equal(x.count(),1);x.tick(100);x.b.onclick({detail:0});A.equal(x.count(),2);x.down();x.tick(1200);const n=x.count();x.up();A.equal(x.count(),n);x.tick(100);x.b.onclick({detail:0});A.equal(x.count(),n+1)});
test('new hold before old long-hold cleanup keeps purchases and finalizes once finished',()=>{const x=fixture();x.down();x.tick(700);x.up();x.tick(30);x.down();const n=x.count();x.tick(1100);A.ok(x.count()>n+4);x.up();x.tick(100);A.ok(x.afters()>0)});

test('in-game rapid second press retains panel press and hold ownership',()=>{const x=fixture(true);x.down();x.tick(40);x.up();x.tick(30);x.down();x.tick(1200);A.ok(x.count()>=7);A.ok(x.ctx.G.press);x.up();x.tick(100);A.equal(x.ctx.G.press,0)});

test('actual screen navigation ends holds before the shop becomes hidden',()=>{const x=fixture();x.down();x.tick(500);A.equal(x.count(),1);x.ctx.show('title');x.tick(1000);A.equal(x.count(),1);A.equal(x.nodes.shop.classList.contains('on'),false);A.ok(x.afters()>0)});
test('detached, disabled, inert, covered or nonrendered controls cannot keep purchasing',()=>{for(const block of [x=>x.b.isConnected=false,x=>x.b.disabled=true,x=>x.b.closest=()=>({}),x=>x.setOverlay(true),x=>x.b.getClientRects=()=>[]]){const x=fixture();x.down();x.tick(500);const n=x.count();block(x);x.tick(1000);A.equal(x.count(),n);A.ok(x.afters()>0)}});
