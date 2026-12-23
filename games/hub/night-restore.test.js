'use strict';
const A=require('node:assert/strict'),S=require('./night-status'),E=require('../night-stall/src/engine');
const P=['nst.director.save','nst.management.save','nst.save'],K=P[0],B=K+'.bak',prefs={v:1,lang:'en',stats:{best:0,nights:0}},progress={...prefs,stats:{best:123,nights:9}},raw=JSON.stringify,own=o=>S.restoreSnapshot(k=>o[k]??null);let checks=0;
function plan(existing,data,want){const before=raw({existing,data}),got=S.restorePlan(own(existing),data);A.equal(got.kind,want,raw({existing,data,got}));A.equal(raw({existing,data}),before);checks++;return got;}
plan({}, {[K]:raw(prefs)},'ready');plan({}, {[K]:raw(progress)},'ready');
for(const k of P){A.equal(plan({}, {[k]:raw(progress)},'ready').source,k);for(const suffix of ['', '.bak','.broken']){plan({[k+suffix]:raw(progress)},{[K]:raw(prefs)},'protected');plan({[k+suffix]:raw(progress)},{[K]:raw(progress)},'ready');}}
plan({[K]:'broken',[B]:raw(progress)},{[K]:raw(prefs)},'protected');plan({[K]:'broken',[B]:raw(progress)},{[K]:raw(progress)},'ready');
plan({[K]:'broken'},{[K]:raw(prefs)},'protected');plan({[K]:'broken'},{[K]:raw(progress)},'ready');
for(const k of P){plan({[k]:raw({...prefs,v:99})},{[K]:raw(progress)},'future');plan({[k]:raw({...prefs,v:99})},{[K]:raw(prefs)},'future');}
plan({[B]:raw({...prefs,v:99})},{[K]:raw(prefs)},'protected');plan({[B]:raw({...prefs,v:99})},{[K]:raw(progress)},'ready');
for(const bad of [null,0,false,{},[], '', '{bad','{}','null','[]','false',raw({...prefs,v:2}),raw({...prefs,stats:{nights:-1,best:0}}),' '.repeat(1000001)]){plan({[K]:raw(progress)},{[K]:bad,[P[1]]:raw(progress)},'invalid');}
A.equal(plan({}, {[K]:raw(prefs),[P[1]]:raw(progress)},'ready').raw,raw(prefs));
A.equal(plan({}, {[P[1]]:raw(prefs),[P[2]]:raw(progress)},'ready').source,P[1]);
plan({[P[1]]:raw(progress)},{[K]:raw(prefs),[P[2]]:raw(progress)},'protected');
for(const v of [{v:0,nights:0,best:0},{v:0,nights:3,best:90}]){A.equal(S.importInfo(raw(v)).progress,v.nights>0);plan({}, {[P[2]]:raw(v)},'ready');}
const baseline={...prefs,meta:{shards:0,lv:{startCoins:0,sauce:0,regulars:0,arms:0},mastery:{},coupons:0},stars:Array(48).fill(0),discovered:[1],daily:{claimed:[],completed:[],adDays:[],best:{},bestWork:{}},adUsed:{lastDouble:0,relight:false,claims:[]},settings:{sound:false,taught:true},tourId:'tour-initial',cosmetics:{}};
A.equal(S.importInfo(raw(baseline)).progress,false);plan({[K]:raw(baseline)},{[K]:raw(prefs)},'ready');
const tour=E.boundary(E.create(12,2,{}, {quality:3})),pending={tour,revenue:90,served:30,lost:0,stars:3,rumorChoice:null};
const variants=[{tour},{pending},{dailyPending:pending},{stats:{best:2,nights:0}},{stats:{best:0,nights:2}},{stats:{best:0,nights:0,maxReached:3}},{stars:[1]},{discovered:[1,2]},{meta:{...baseline.meta,shards:1}},{meta:{...baseline.meta,coupons:1}},{meta:{...baseline.meta,mastery:{odeng:1}}},{meta:{...baseline.meta,lv:{...baseline.meta.lv,arms:1}}},{daily:{claimed:['2026-12-20']}},{daily:{completed:['2026-12-20']}},{daily:{adDays:['2026-12-20']}},{daily:{best:{'2026-12-20':14}}},{daily:{bestWork:{'2026-12-20':14}}},{adUsed:{claims:['old-reward']}},{adUsed:{claims:[],lastDouble:1}},{adUsed:{claims:[],relight:true}},{cosmetics:{awning:true}}];
for(const variant of variants){const data={...baseline,...variant};A.equal(S.importInfo(raw(data)).progress,true,raw(variant));plan({[K]:raw(data)},{[K]:raw(prefs)},'protected');plan({}, {[K]:raw(data)},'ready');}
const opaque={...prefs,unknownFuture:{record:9}};A.equal(S.importInfo(raw(opaque)).progress,false);A.equal(S.importInfo(raw(opaque)).preserve,true);plan({[K]:raw(opaque)},{[K]:raw(prefs)},'protected');plan({[K]:raw(progress)},{[K]:raw(opaque)},'protected');
for(const v of [{...prefs,meta:{...baseline.meta,lv:{...baseline.meta.lv,unknown:1}}},{...prefs,meta:{...baseline.meta,mastery:{unknown:1}}}]){A.equal(S.importInfo(raw(v)).progress,false);A.equal(S.importInfo(raw(v)).preserve,true);plan({[K]:raw(progress)},{[K]:raw(v)},'protected');plan({[K]:raw(v)},{[K]:raw(prefs)},'protected');}
for(const adUsed of [{claims:[],lastDouble:'unknown old clock'},{claims:[],relight:{unknown:1}}]){const v={...prefs,adUsed};A.equal(S.importInfo(raw(v)).progress,false);A.equal(S.importInfo(raw(v)).preserve,true);plan({[K]:raw(v)},{[K]:raw(prefs)},'protected');plan({[K]:raw(progress)},{[K]:raw(v)},'protected');}
for(const field of ['best','bestWork']){const zero={...prefs,daily:{[field]:{'2026-12-23':0}}};A.equal(S.importInfo(raw(zero)).progress,true);plan({[K]:raw(zero)},{[K]:raw(prefs)},'protected');plan({}, {[K]:raw(zero)},'ready');}
for(const value of [0,false,null,'',{}]){const opaque={...prefs,unknownFutureField:value};A.equal(S.importInfo(raw(opaque)).progress,false);A.equal(S.importInfo(raw(opaque)).preserve,true);plan({[K]:raw(opaque)},{[K]:raw(prefs)},'protected');plan({[K]:raw(progress)},{[K]:raw(opaque)},'protected');}
const zeroMastery={...baseline,meta:{...baseline.meta,mastery:{odeng:0}}};A.equal(S.importInfo(raw(zeroMastery)).progress,false);A.equal(S.importInfo(raw(zeroMastery)).preserve,true);plan({[K]:raw(zeroMastery)},{[K]:raw(prefs)},'protected');plan({[K]:raw({v:0,nights:0,best:0})},{[K]:raw(prefs)},'ready');
const tooLarge=raw({...prefs,v:99,padding:'x'.repeat(1000001)}),largeInfo=S.importInfo(tooLarge);A.equal(largeInfo.valid,false);A.equal(largeInfo.future,null);A.equal(largeInfo.preserve,true);A.equal(largeInfo.uninterpretable,true);
for(const k of P)for(const incoming of [prefs,progress]){const before=own({[k]:tooLarge}),after=S.restorePlan(before,{[K]:raw(incoming)});A.equal(after.kind,'uninterpretable',k+' oversized version cannot safely be classified');checks++;}
for(const k of [K+'.bak',K+'.broken']){A.equal(S.restorePlan(own({[k]:tooLarge}),{[K]:raw(progress)}).kind,'ready');A.equal(S.restorePlan(own({[k]:tooLarge}),{[K]:raw(prefs)}).kind,'protected');checks+=2;}
for(const k of P){A.equal(S.restorePlan(own({[k]:'x'.repeat(1000001)}),{[K]:raw(progress)}).kind,'uninterpretable');checks++;}
A.equal(S.restorePlan(own({[K]:raw(progress)}),{[K]:tooLarge}).kind,'invalid');checks++;
for(let i=0;i<300;i++){const k=P[i%3],value={...prefs,stats:{nights:i+1,best:i*.5}};plan({[k]:raw(value)},{[K]:raw(prefs)},'protected');plan({}, {[k]:raw(value)},'ready');}
for(const k of P.flatMap(k=>[k,k+'.bak',k+'.broken'])){const a=own({}),b=own({[k]:'new'});A.equal(S.sameRestoreSnapshot(a,b),false);A.equal(S.sameRestoreSnapshot(a,own({})),true);}
A.equal(S.restoreSnapshot(()=>{throw Error('denied')}).readable,false);A.equal(S.restoreSnapshot(()=>undefined).readable,false);A.equal(S.sameRestoreSnapshot({readable:false},own({})),false);A.equal(S.restorePlan({readable:false},{[K]:raw(prefs)}).kind,'unavailable');plan({}, {},'none');plan({}, [],'none');
console.log('PASS',checks,'pure Night restore decisions: separate validity/progress, all slots, exact precedence, corpus, v0/future, backups, immutable snapshots and recovery fields');
