'use strict';
const A=require('node:assert/strict'),fs=require('fs'),path=require('path');
const harness=fs.readFileSync(path.join(__dirname,'smoke-ui.js'),'utf8').split('const fail =')[0];
const {win,E,frame}=new Function('require','__dirname','process',harness+';return {win,E,frame:(now)=>{const q=rafQ;rafQ=[];q.forEach(f=>f(now));}};')(require,__dirname,process);
const U=win.EKUI,T=win.EK;E.btnPlay.click();U.tick(200);let s=U.state();const e=s.enemies.find(x=>x.pressure);A.ok(e);s.enemies=[e];e.x=T.FIREX+30;e.y=T.FIREY;e.slamT=12;s.flareCd=0;frame(1000);
A.match(E.flareTime.textContent,/차단/);const blocks=s.blocks;E.btnFlare.click();A.equal(s.blocks,blocks+1);frame(1001);A.equal(E.toast.textContent,'공격 1회 차단');
s.flareCd=0;s.enemies=[];s.warns=[];s.foeShots=[];frame(1002);A.match(E.flareTime.textContent,/준비/);E.btnFlare.click();A.match(E.toast.textContent,/가까운 적도 없/);A.equal(s.blocks,blocks+1);
console.log('PASS actual UI ready, empty Burst and one late-sentinel interrupt (not two animation events)');
