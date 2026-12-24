'use strict';
// What a player hit on a phone: carried lanterns waiting in the hand at every new stage, the top bar growing to two lines
// when a boss came (which moved the garden), and lanterns that could not be swapped by dragging their visible top half.
const A=require('node:assert/strict'),fs=require('fs'),http=require('http'),path=require('path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const root=path.resolve(__dirname,'../../..');
const server=http.createServer((req,res)=>{let f=path.join(root,new URL(req.url,'http://local').pathname);try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.setHeader('content-type',f.endsWith('.js')?'application/javascript':f.endsWith('.html')?'text/html;charset=utf-8':'text/plain');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const top=p=>p.evaluate(()=>{const b=document.getElementById('boardWrap').getBoundingClientRect(),bar=document.getElementById('hud').getBoundingClientRect(),in1=[...document.querySelectorAll('#hud > *')].filter(e=>e.offsetWidth&&e.offsetHeight).map(e=>e.getBoundingClientRect());
 return{bar:Math.round(bar.height),boardTop:Math.round(b.top),boardHeight:Math.round(b.height),wide:LGView.isWide(),oneLine:in1.every(r=>r.top<bar.top+bar.height/2&&r.bottom>bar.top+bar.height/2),fits:in1.every(r=>r.left>=0&&r.right<=innerWidth+.5)};});
// a point on a lantern as it is drawn: `up` tiles above the middle of its tile
const on=(p,id,up)=>p.evaluate(([id,up])=>{const t=LG.towerById(LGUI.G.st,id),box=document.getElementById('board').getBoundingClientRect(),v=LGView.tile(t.x,t.y),at=(x,y)=>LG3.live()?LG3.point(x,y):{x:x*box.width/LGView.COLS,y:y*box.height/LGView.ROWS},c=at(v.x+.5,v.y+.5),h=Math.abs(at(v.x+.5,v.y+1).y-at(v.x+.5,v.y).y);return[box.left+c.x,box.top+c.y-up*h];},[id,up]);
const where=(p,id)=>p.evaluate(id=>{const t=LG.towerById(LGUI.G.st,id);return[t.x,t.y];},id);
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{for(const engine of ['chromium','webkit']){const b=await pw[engine].launch({headless:true});try{for(const [width,height,locale]of [[320,568,'ko-KR'],[360,640,'en-US'],[375,667,'ko-KR'],[390,664,'ko-KR'],[402,700,'ko-KR'],[820,1100,'ko-KR']]){
 const c=await b.newContext({viewport:{width,height},locale,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const label=engine+' '+width+'x'+height;
 try{await p.addInitScript(()=>{try{localStorage.setItem('gamebox:flat','1');}catch(e){}});
 await p.goto('http://127.0.0.1:'+server.address().port+'/games/tower-defense/');
 // 1. the next stage starts with the carried lanterns already in the garden, strongest first, none lost
 const carried=await p.evaluate(()=>{const bag=Array.from({length:24},(_,i)=>({t:LG.TOWER_ORDER[i%5],g:1+i%3,s:40})).sort((a,b)=>b.g-a.g);LGUI.startStage('s1-10',{n:9,gold:8766,lives:20,bag,kup:{}},13);LGUI.G.tut=-1;LGUI.prog().autoWave=false;return bag.map(q=>q.t+q.g).sort();});
 const start=await p.evaluate(()=>{const s=LGUI.G.st;return{towers:s.towers.map(t=>t.type+t.g).sort(),hand:s.hand.length,ok:s.towers.every(t=>LG.isBuildable(s.map,t.x,t.y,LG.gardenRules(s))),first:s.towers[0].g,wave:s.wave};});
 A.deepEqual(start.towers,carried,label+': every carried lantern stands in the garden');A.deepEqual([start.hand,start.ok,start.first,start.wave],[0,true,3,0]);
 A.equal(await p.locator('#pageOv.on').count(),1);await p.locator('.wpage').first().click();await frames(p);
 A.deepEqual(await p.evaluate(()=>[LGUI.G.st.hand.length,LGUI.G.st.towers.length]),[0,25],label+': the recipe page\'s part is placed too');
 // 2. the top never changes height, with a rich purse and a boss walking in
 const calm=await top(p);A.ok(calm.oneLine&&calm.fits,label+' calm '+JSON.stringify(calm));
 await p.evaluate(()=>{const s=LGUI.G.st;s.gold=12345;s.wave=LG.totalWaves(s)-1;LG.callWave(s);const isBoss=e=>LG.ENEMIES[e.type].boss;for(let n=0;n<6000&&!s.enemies.some(isBoss);n++){LG.step(s,LG.DT);s.lives=20;s.enemies=s.enemies.filter(isBoss);}s.events.length=0;LG.step=()=>{};const e=s.enemies.find(isBoss);e.type=Object.keys(LG.ENEMIES).filter(k=>LG.ENEMIES[k].boss).sort((a,b)=>LGI.enemy(b).name.length-LGI.enemy(a).name.length)[0];e.hp=876;e.maxHp=1000;s.gold=12345;});
 await p.waitForFunction(()=>document.getElementById('hWave').classList.contains('boss'));await frames(p);
 const boss=await top(p);A.deepEqual(boss,calm,label+': the top bar and the garden stay put when a boss comes');
 A.ok(await p.evaluate(()=>{const s=document.querySelector('#hWave span');return /88%/.test(s.innerText)&&s.getBoundingClientRect().right<=s.parentNode.getBoundingClientRect().right;}),label+': the boss health is readable');
 // 3. lanterns swap by dragging what one sees: the base, the middle and the head, onto the base or the head
 const ids=await p.evaluate(()=>{const T=LGUI.G.st.towers;return[T[0].id,T[7].id];});let[a,z]=ids;
 for(const [from,to]of [[-.3,0],[0,.5],[.55,.55],[.55,-.3]]){const A0=await where(p,a),Z0=await where(p,z),s=await on(p,a,from),e=await on(p,z,to);
  await p.mouse.move(...s);await p.mouse.down();await p.mouse.move((s[0]+e[0])/2,(s[1]+e[1])/2,{steps:3});await p.mouse.move(...e,{steps:3});
  A.equal(await p.locator('#dragPreview').getAttribute('data-kind'),'swap',label+` preview from ${from} to ${to}`);await p.mouse.up();
  A.deepEqual([await where(p,a),await where(p,z)],[Z0,A0],label+` swap from ${from} to ${to}`);await frames(p);}
 // a free tile is still a move, also right behind another lantern
 const free=await p.evaluate(id=>{const s=LGUI.G.st;for(const t of s.towers){const v=LGView.tile(t.x,t.y),q=LGView.tile(v.x,v.y-1);if(t.id!==id&&q.y>=0&&q.x>=0&&LG.isBuildable(s.map,q.x,q.y,LG.gardenRules(s))&&!LG.towerAt(s,q.x,q.y)){const box=document.getElementById('board').getBoundingClientRect();return{tile:[q.x,q.y],at:[box.left+(v.x+.5)*box.width/LGView.COLS,box.top+(v.y-.5)*box.height/LGView.ROWS]};}}return null;},a);
 A.ok(free,'a free tile behind a lantern');const s=await on(p,a,.5);await p.mouse.move(...s);await p.mouse.down();await p.mouse.move(...free.at,{steps:6});await p.mouse.up();A.deepEqual(await where(p,a),free.tile,label+' moves to the free tile');
 // a tap on the head, drawn over a free tile, opens that lantern
 const head=await p.evaluate(()=>{LGUI.G.mode==='tower'&&document.querySelector('#tpClose').click();const s=LGUI.G.st;const t=s.towers.find(t=>{const v=LGView.tile(t.x,t.y),q=LGView.tile(v.x,v.y-1);return v.y>0&&!LG.towerAt(s,q.x,q.y);});return t&&t.id;});A.ok(head,'a lantern with nothing behind it');await frames(p);
 await p.touchscreen.tap(...await on(p,head,.62));await p.locator('#towerPanel.on').waitFor();A.equal(await p.evaluate(()=>LGUI.G.tId),head,label+' the lantern one tapped');await p.locator('#tpClose').tap();
 // leaving and coming back keeps what the player arranged
 const kept=await p.evaluate(()=>LGUI.G.st.towers.map(t=>[t.type,t.x,t.y]));await p.reload();await p.locator('#btnPlay').click();await p.waitForFunction(()=>LGUI.G.st);A.deepEqual(await p.evaluate(()=>LGUI.G.st.towers.map(t=>[t.type,t.x,t.y])),kept,label+' keeps the arrangement');
 A.deepEqual(errors,[]);console.log('PASS',label);
 }finally{await c.close();}
}}finally{await b.close();}}}finally{server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.closeAllConnections();server.close();});
