'use strict';
// The first journey stops for a breath at the first big attack and at the first weak moment, until the right button is pressed; later journeys never stop.
const A=require('node:assert/strict'),fs=require('fs'),path=require('path');
const harness=fs.readFileSync(path.join(__dirname,'smoke-ui.js'),'utf8').split('const fail =')[0];
const {win,E,frame}=new Function('require','__dirname','process',harness+';return {win,E,frame:(now)=>{const q=rafQ;rafQ=[];q.forEach(f=>f(now));}};')(require,__dirname,process);
const U=win.EKUI,T=win.EK,open=()=>!E.teach.classList.contains('hidden');
const threat=()=>{const s=U.state(),e=s.enemies.find(x=>x.pressure);A.ok(e);s.enemies=[e];s.warns=[];s.foeShots=[];e.x=T.FIREX+30;e.y=T.FIREY;e.slamT=8;s.flareCd=0;return s;};
E.btnPlay.click();U.tick(200);let s=threat(),at=1000;frame(at);A.ok(open(),'the first big attack opens the lesson');A.ok(E.btnFlare.classList.contains('teachMe'));
const t=s.t;for(let i=0;i<20;i++)frame(at+=100);A.equal(s.t,t,'the fight waits, however long the player looks');
// resting in the middle of a lesson: the tip leaves the pause screen alone, and comes back when the fight goes on
E.btnPause.click();frame(at+=16);A.ok(!open()&&!E.btnFlare.classList.contains('teachMe'),'no tip over the pause screen');
E.btnResume.click();frame(at+=16);A.ok(open()&&E.btnFlare.classList.contains('teachMe'),'and the lesson is still there');A.equal(s.t,t);
E.btnFlare.click();A.ok(s.blocks>=1);frame(at+=16);A.ok(!open(),'the burst closes it');A.ok(!E.btnFlare.classList.contains('teachMe'));frame(at+=100);frame(at+=100);A.ok(s.t>t,'and the fight goes on');
s.enemies=[];s.warns=[];s.foeShots=[];s.hp=s.maxHp*.5;s.logCd=0;frame(at+=16);A.ok(open()&&E.btnLog.classList.contains('teachMe'),'a weak fire shows the log');E.btnLog.click();A.ok(s.hp>s.maxHp*.5);frame(at+=16);A.ok(!open());
s.flareCd=0;s.enemies=[];frame(at+=16);A.ok(!open(),'each lesson comes once');
// the same moment for a player who has finished a journey before
U.data().tut=true;s.over=true;frame(at+=16);E.btnAgain.click();U.tick(200);threat();frame(at+=100);A.ok(!open(),'no lesson on later journeys');
console.log('PASS first-journey lessons: burst and log once each, the fight waits, never again later');
