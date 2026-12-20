'use strict';
const A=require('node:assert/strict'),T=require('../src/engine');
const s=T.newRun('F1.s1h0.k.-');s.phase='fight';s.flareCd=0;s.enemies=[];s.warns=[];s.foeShots=[];
function snap(){const before=JSON.stringify(s),p=T.flareSituation(s);A.equal(JSON.stringify(s),before);return p;}
const foe={id:1,hp:100,r:28,x:T.FIREX+100,y:T.FIREY,boss:true,t:'toad',lp:{t:35}};
s.enemies=[foe];s.boss=foe;A.equal(snap().attack,'leap');A.equal(snap().impact,.5);A.equal(snap().bossPlan,'toad');
s.flareCd=0;T.flare(s);A.equal(foe.lp,null);A.equal(snap().attack,null);
s.warns=[{k:'circle',fn:'ice',x:T.FIREX,y:T.FIREY,r:34,T:48,t:18}];A.equal(snap().attack,'ice');A.equal(snap().impact,1);
s.warns=[];s.foeShots=[{x:T.FIREX-100,y:T.FIREY,vx:3,vy:0,life:200}];A.equal(snap().attack,'shot');A.equal(snap().impact,.9);
s.foeShots[0].vy=10;A.equal(snap().attack,null);
s.foeShots=[{x:T.FIREX-100,y:T.FIREY,vx:-3,vy:0}];A.equal(snap().attack,null);
s.foeShots=[];foe.lp=null;foe.t='guard';foe.x=T.FIREX+60;foe.slamT=12;A.equal(snap().attack,'slam');A.equal(snap().impact,.4);
s.flareCd=31;A.equal(snap().ready,false);A.equal(snap().cooldown,2);
s.warns=[{k:'circle',fn:'ice',x:10,y:10,r:10,T:10,t:1}];foe.slamT=0;s.enemies=[];A.equal(snap().attack,null);
s.foeShots=[{x:T.FIREX-100,y:T.FIREY,vx:3,vy:0,life:2}];A.equal(snap().attack,null);
s.foeShots=[];s.warns=[{k:'circle',fn:'ice',x:T.FIREX,y:T.FIREY,r:34,T:48,t:10},{k:'circle',fn:'ice',x:T.FIREX+10,y:T.FIREY,r:34,T:62,t:10}];
s.flareCd=0;T.flare(s);A.equal(s.warns.length,0);A.equal(snap().attack,null);
for (const id of Object.keys(T.BOSSES)) {s.boss={hp:1,t:id};A.equal(snap().bossPlan,id);s.boss.hp=0;A.equal(snap().bossPlan,null);}
console.log('Action tells: leap/ice/slam/projectile direction, expiry, no mutation PASS');
