'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/ads.js'),'utf8');
function setup(kind='sdk'){
 const timers=new Map(), events=[], calls=[], ctx={console,Map,Set,Number,JSON, setTimeout:f=>{const k=timers.size+1;timers.set(k,f);return k;}, clearTimeout:k=>timers.delete(k)};
 let hook={}, callback=null,mute=false,listener=null, enabled=true,blocked=false,busy=false,playing=false;
 const GA={enabled:()=>enabled,adblocked:()=>blocked,busy:()=>busy,hooks:h=>hook=h,setPlaying:b=>{playing=b;events.push(['playing',b]);},canOffer:()=>enabled&&!blocked&&!busy&&!playing,offerShown:n=>calls.push(['offer',n]),happy:()=>calls.push(['happy']),rewarded:(n,cb)=>{calls.push(['rewarded',n]);callback=cb;busy=true;},breakAt:(kind,n,cb)=>{calls.push(['break',kind,n]);callback=cb;busy=true;return true;}};
 if(kind!=='none') {ctx.NST_ADS_ENABLED=kind==='sdk';ctx.GameAds=GA;ctx.CG={usable:()=>enabled,muted:()=>mute,onMute:f=>{listener=f;f(mute);}};}
 ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);
 ctx.NSTAds.bind({pause:()=>{events.push(['pause']);return false;},resume:v=>events.push(['resume',v]),mute:v=>events.push(['mute',v])});
 return {api:ctx.NSTAds,ctx,timers,events,calls,GA,start(){hook.pause();mute=true;if(listener)listener(true);},finish(ok,err){busy=false;mute=false;hook.resume();if(listener)listener(false);callback(ok,err);},callback:()=>callback,set(p){if('enabled'in p)enabled=p.enabled;if('blocked'in p)blocked=p.blocked;},runTimers(){[...timers.values()].forEach(f=>f());}};
}
function context(x={}){return{night:4,playSec:180,tourId:'tour-1',breakId:'night-4',mode:'tour',...x};}
test('normal build never loads SDK, returns disabled and invokes callbacks false',()=>{
 const s=setup('none');assert.equal(s.api.capabilities().enabled,false);assert.equal(s.api.offer('night_double',context()),false);
 let n=0;s.api.rewarded('night_double',context(),ok=>{assert.equal(ok,false);n++;});s.api.transition('between_nights',context(),ok=>{assert.equal(ok,false);n++;});s.api.playing(true);s.api.happy();assert.equal(n,2);assert.equal(s.timers.size,0);assert.equal(s.calls.length,0);assert.equal(/fetch\(|XMLHttpRequest|createElement|https?:\/\//.test(src),false);
});
test('first three nights and first three minutes cannot request any placements',()=>{
 const s=setup();for(const c of [context({night:1,playSec:500}),context({night:3,playSec:500}),context({night:4,playSec:179}),context({tourId:''}),context({night:NaN})])for(const n of ['night_double','relight','daily_crate'])assert.equal(s.api.rewarded(n,c,()=>{}),false);
 for(const c of [context({night:3}),context({playSec:1})])assert.equal(s.api.transition('between_nights',c,()=>{}),false);assert.equal(s.calls.length,0);
});
test('disabled, adblocked, playing, busy and unknown placements are inert',()=>{
 const s=setup();s.set({enabled:false});assert.equal(s.api.offer('night_double',context()),false);s.set({enabled:true,blocked:true});assert.equal(s.api.capabilities().rewarded,false);s.set({blocked:false});s.api.playing(true);assert.equal(s.api.offer('night_double',context()),false);s.api.playing(false);assert.equal(s.api.offer('bogus',context()),false);assert.equal(s.api.transition('settings',context(),()=>{}),false);
 assert.equal(s.api.rewarded('night_double',context(),()=>{}),true);assert.equal(s.api.offer('relight',context({breakId:'other'})),false);s.finish(false);
});
test('reward pause starts at request, mute starts only actual start; done exactly once',()=>{
 const s=setup();s.events.length=0;let values=[];assert.equal(s.api.rewarded('night_double',context(),(ok,e)=>values.push([ok,e])),true);
 assert.equal(s.events.filter(x=>x[0]==='pause').length,1);assert.equal(s.events.some(x=>x[0]==='mute'&&x[1]),false);assert.equal(s.timers.size,1);s.start();assert.equal(s.timers.size,0);assert.equal(s.events.some(x=>x[0]==='mute'&&x[1]),true);s.finish(true);s.callback()(true);assert.equal(values.length,1);assert.equal(values[0][0],true);assert.equal(s.events.filter(x=>x[0]==='resume').length,1);assert.equal(s.events.find(x=>x[0]==='resume')[1],false);assert.equal(s.api.capabilities().busy,false);assert.equal(s.api.rewarded('night_double',context({breakId:'other'}),()=>{}),false);
});
test('offer shown even if declined suppresses same-break transition; failures never grant',()=>{
 const s=setup();const c=context();assert.equal(s.api.offer('night_double',c),true);assert.equal(s.api.offer('night_double',c),true);assert.equal(s.calls.filter(x=>x[0]==='offer').length,1);assert.equal(s.api.transition('between_nights',c,()=>{}),false);
 let granted=0;assert.equal(s.api.rewarded('night_double',c,ok=>{if(ok)granted++;}),true);s.finish(false,{code:'unfilled'});s.callback()(true);assert.equal(granted,0);assert.equal(s.api.rewarded('night_double',c,()=>{}),false);assert.equal(s.api.transition('between_nights',context({breakId:'next'}),()=>{}),true);s.finish(true);
});
test('per-tour relight, double gap, daily constraints and once per day',()=>{
 const s=setup();assert.equal(s.api.offer('night_double',context({night:6,lastDoubleNight:4})),false);assert.equal(s.api.offer('relight',context({relightUsed:true})),false);assert.equal(s.api.offer('relight',context({mode:'daily'})),false);assert.equal(s.api.offer('daily_crate',context({crateFree:false})),false);
 assert.equal(s.api.rewarded('relight',context(),()=>{}),true);s.finish(true);assert.equal(s.api.offer('relight',context({night:6,breakId:'late'})),false);
 assert.equal(s.api.rewarded('daily_crate',context({breakId:'crate',day:'2026-12-21',crateFree:true}),()=>{}),true);s.finish(true);assert.equal(s.api.offer('daily_crate',context({tourId:'tour2',breakId:'crate',day:'2026-12-21'})),false);
});
test('interstitial only once per eligible break; reward shown in ctx and relight ending suppress',()=>{
 const s=setup();for(const c of [context({offeredReward:true}),context({offeredReward:'night_double'}),context({relightUsed:true})])assert.equal(s.api.transition('tour_end',c,()=>{}),false);let n=0;assert.equal(s.api.transition('between_nights',context(),()=>n++),true);assert.equal(s.events.filter(x=>x[0]==='pause').length,1);s.start();s.finish(true);s.callback()(true);assert.equal(n,1);assert.equal(s.api.transition('between_nights',context(),()=>{}),false);
});
test('pre-start timeout and thrown SDK clean up without award or stuck busy',()=>{
 const s=setup();let ok=null;s.api.rewarded('night_double',context(),v=>ok=v);s.runTimers();assert.equal(ok,false);assert.equal(s.api.capabilities().busy,true);s.finish(false);assert.equal(s.api.capabilities().busy,false);s.callback()(true);assert.equal(ok,false);
 const t=setup();t.GA.rewarded=()=>{throw Error('blocked')};let n=0;t.api.rewarded('night_double',context(),v=>{assert.equal(v,false);n++;});assert.equal(n,1);assert.equal(t.timers.size,0);assert.equal(t.api.capabilities().busy,false);
});
test('callbacks may re-enter safely and never trigger a second concurrent request',()=>{
 const s=setup();let n=0;s.api.rewarded('night_double',context(),()=>{n++;assert.equal(s.api.rewarded('night_double',context(),()=>{}),false);});s.start();s.finish(true);assert.equal(n,1);assert.equal(s.calls.filter(x=>x[0]==='rewarded').length,1);
});
test('adapter uses actual shared core APIs without loading SDK or creating its own transport',()=>{
 const core=fs.readFileSync(path.join(__dirname,'../../crazygames/cg-core.js'),'utf8'),timers=new Map(),events=[],requests=[];
 let id=0,settingsListener=null,live;
 const ctx={console,Map,Set,Number,JSON,Date,Promise,setTimeout:f=>{timers.set(++id,f);return id;},clearTimeout:k=>timers.delete(k),addEventListener:()=>{}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(core,ctx);vm.runInContext(src,ctx);assert.equal(ctx.NSTAds.capabilities().enabled,false);
 const sdk={ad:{requestAd:(kind,callbacks)=>{requests.push(kind);live=callbacks;},hasAdblock:()=>Promise.resolve(false)},game:{gameplayStart:()=>{},gameplayStop:()=>{},happytime:()=>{},addSettingsChangeListener:f=>settingsListener=f,settings:{muteAudio:false}},data:{getItem:()=>null,setItem:()=>{}}};
 ctx.CG._test.setSdk(sdk,'local');ctx.NST_ADS_ENABLED=true;ctx.NSTAds.bind({pause:()=>{events.push('pause');return false;},resume:v=>events.push('resume:'+v),mute:v=>events.push('mute:'+v)});
 let n=0;assert.equal(ctx.NSTAds.rewarded('night_double',context(),ok=>{if(ok)n++;}),true);assert.deepEqual(requests,['rewarded']);assert.equal(events.includes('mute:true'),false);live.adStarted();assert.equal(events.includes('mute:true'),true);live.adFinished();live.adFinished();assert.equal(n,1);assert.equal(events.filter(e=>e==='resume:false').length,1);assert.equal(ctx.GameAds.busy(),false);
 ctx.NSTAds.playing(true);assert.equal(ctx.GameAds.isPlaying(),true);ctx.NSTAds.playing(false);assert.equal(ctx.GameAds.isPlaying(),false);
});
test('pause token and SDK mute override survive completion and rejected breaks',()=>{
 const s=setup();let listener,m=true; s.ctx.CG.onMute=f=>{listener=f;f(m);};s.ctx.CG.muted=()=>m;
 s.api.bind({pause:()=>true,resume:v=>s.events.push(['token',v]),mute:v=>s.events.push(['override',v])});
 // Already attached listener forwards to the current hook, just as cg-core does.
 let n=0;s.api.transition('between_nights',context(),()=>n++);s.finish(true);assert.equal(n,1);assert.equal(s.events.find(x=>x[0]==='token')[1],true);assert.equal(s.events.at(-1)[0],'playing');assert.ok(s.events.some(x=>x[0]==='override'&&x[1]));
 const t=setup();t.GA.breakAt=()=>false;let seen=0;t.api.transition('between_nights',context(),ok=>{assert.equal(ok,false);seen++;});assert.equal(seen,1);assert.equal(t.timers.size,0);
});

test('enabled SDK still has no ads by default or with non-boolean opt-in',()=>{const s=setup('disabled');delete s.ctx.NST_ADS_ENABLED;for(const flag of [undefined, false, 'true', 1]){s.ctx.NST_ADS_ENABLED=flag;assert.equal(s.api.capabilities().enabled,false);assert.equal(s.api.offer('night_double',context()),false);assert.equal(s.api.rewarded('night_double',context(),()=>{}),false);assert.equal(s.api.transition('between_nights',context(),()=>{}),false);}s.api.playing(true);assert.deepEqual(s.events.at(-1),['playing',true]);assert.equal(s.calls.length,0);});
