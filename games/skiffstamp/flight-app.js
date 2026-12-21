import{flightGoal,lowAltitudeAdvice}from'./flight-status.js';
import{say}from'./i18n.js';import{STEP,MAX_LEVEL,KEYS,CRAFT,choose,departure,effectiveStats,launchPreview,thermalTarget,groundSpeed,windGate,catchWind,forkOpen,chooseRoute,price,create,step,snapshot,restore,empty,readRecord,buy,settle}from'./flight-engine.js';
const $=id=>document.getElementById(id),KEY='skiffstamp-flight-v1',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let record=empty(),receipt=null,writable=true;
try{receipt=localStorage.getItem(KEY);if(receipt!==null){const r=readRecord(JSON.parse(receipt));if(!r)throw Error('unknown record');record=r}}catch{writable=false}
const names={launcher:say('Launcher','발사대'),wing:say('Efficient wings','고효율 날개'),pilot:say('Thermal autopilot','기류 탐색 자동조종'),rider:say('Thermal riding','상승기류 타기')};
const entry=document.createElement('button');entry.id='flight-play';entry.className='primary';entry.textContent=say('Fly a little farther →','비행기 멀리 날리기 →');$('flight-entry').append(entry);$('home-eyebrow').textContent=say('LAUNCH. CATCH THE AIR. GO FARTHER.','날리고, 기류를 타고, 더 멀리');$('home-pitch').textContent=say('Pull, release, and catch golden wind gates. Time a catch as the ring reaches your plane for a real burst of speed and lift. Upgrade your next flight.','당겨 날린 뒤 황금 기류 고리를 잡아보세요. 고리가 비행기에 겹칠 때 누르면 실제로 더 빠르게, 더 높이 날아요. 업그레이드해 다음 기록에 도전해요.');
const root=document.createElement('section');root.id='flight';root.hidden=true;root.innerHTML=`<header class="flight-head"><div><small>${say('MOONLIGHT AIRMAIL','달빛 항공우편')}</small><strong>${say('A little farther, every flight.','다음 비행은, 조금 더 멀리.')}</strong></div><button id="flight-pause">${say('Pause','일시정지')}</button></header><div class="flight-rail"><div><small>${say('DISTANCE','비행 거리')}</small><strong id="flight-distance">0 m</strong></div><div><small>${say('ALTITUDE','고도')}</small><b id="flight-altitude"></b></div><div><small>${say('COINS','보유 코인')}</small><b id="flight-coins"></b></div><div><small>${say('GROUND SPEED','지상 속도')}</small><b id="flight-speed"></b></div></div><div id="flight-sky"><canvas id="flight-scene" tabindex="0"></canvas><div id="flight-ready" hidden><div class="sling-guide"><strong id="flight-craft"></strong><small id="flight-drag-help">${say('Drag down-left and release. Catch each golden ring as it overlaps your plane.','왼쪽 아래로 당겨 놓으세요. 황금 고리가 비행기에 겹칠 때 기류 잡기를 눌러요.')}</small></div><div class="sling-stage" aria-label="${say('Drag launch area','당겨서 발사하는 영역')}"><span class="sling-grab-hint" aria-hidden="true">${say('↙ PULL HERE · RELEASE TO FLY','↙ 여기서 당기고 · 놓으면 발사')}</span><svg id="sling-art" width="100%" height="100%" viewBox="0 0 360 218" aria-hidden="true" preserveAspectRatio="none"><path d="M108 192H198" stroke="#a7baa958" stroke-width="3"/><path d="M130 192V115L145 99M175 192V103L160 91" fill="none" stroke="#684c42" stroke-width="10" stroke-linecap="round"/><path d="M130 192V115L145 99M175 192V103L160 91" fill="none" stroke="#daa974" stroke-width="4" stroke-linecap="round"/><path id="sling-back" d="M175 103L151 101" stroke="#d49c62" stroke-width="5" stroke-linecap="round"/><path id="sling-front" d="M130 115L151 101" stroke="#ffd089" stroke-width="5" stroke-linecap="round"/><path id="sling-path" fill="none" stroke="#fff1b9" stroke-width="2.6" stroke-dasharray="3 7" stroke-linecap="round"/></svg><button id="flight-drag" aria-describedby="flight-drag-help" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Space"><svg viewBox="0 0 64 38" width="52" height="36" aria-hidden="true"><path id="sling-craft-body" d="M3 4L61 18L5 35L16 19Z" fill="#f7e7be"/><path id="sling-craft-trim" d="M3 4L16 19L61 18M16 19L5 35" fill="none" stroke="#a77d5b" stroke-width="2"/></svg><span class="flight-sr">${say('Aim and launch aircraft','비행기 조준 및 발사')}</span></button></div><div class="sling-controls"><div class="sling-values"><meter id="flight-charge" min="0" max="1" value=".5"></meter><small id="flight-launch-readout"></small></div><div class="sling-adjust"><button id="flight-less" aria-label="${say('Less power','힘 줄이기')}">−</button><button id="flight-more" aria-label="${say('More power','힘 높이기')}">+</button><button id="flight-lower" aria-label="${say('Lower angle','각도 낮추기')}">↓</button><button id="flight-higher" aria-label="${say('Higher angle','각도 높이기')}">↑</button><button id="flight-launch" class="primary">${say('Launch','발사')}</button></div></div></div><div id="flight-event" role="status"></div><div id="flight-fork" hidden><strong>${say('Choose this wind line','지금 기류를 골라요')}</strong><div><button id="flight-route-lift" aria-keyshortcuts="1">${say('↑ Rise · keep height','↑ 상승 · 고도 확보')}</button><button id="flight-route-dive" aria-keyshortcuts="2">${say('↘ Dive · trade height for speed','↘ 급강하 · 고도를 속도로')}</button></div></div><div class="flight-current"><span id="flight-air"></span><div id="flight-lane" aria-hidden="true"><i></i></div></div></div><div id="flight-chase" hidden><div class="flight-chase-copy"><strong id="flight-catch-title"></strong><small id="flight-catch-copy"></small><div class="flight-timing-track" aria-hidden="true"><i></i><b></b><span id="flight-timing-marker"></span></div></div><button id="flight-catch" aria-describedby="flight-catch-copy" aria-keyshortcuts="Space" disabled></button></div><footer class="flight-foot"><div><small id="flight-next"></small><strong id="flight-status"></strong></div><span id="flight-build"></span></footer><div id="flight-panel" class="flight-modal" hidden><section role="dialog" aria-modal="true" aria-labelledby="flight-panel-title"><p id="flight-panel-kicker"></p><h2 id="flight-panel-title"></h2><p id="flight-panel-copy"></p><p id="flight-warning" role="status"></p><div id="flight-recommend" hidden></div><button id="flight-main" class="primary"></button><button id="flight-compare"></button><button id="flight-home">${say('Return to hangar','격납고로 돌아가기')}</button><details id="flight-garage" hidden><summary>${say('All aircraft and upgrades','전체 기체와 강화 보기')}</summary><div id="flight-fleet"></div><div id="flight-upgrades"></div></details></section></div>`;$('game').append(root);
const canvas=$('flight-scene'),ctx=canvas.getContext('2d');canvas.setAttribute('aria-label',say('Slingshot distance flight. Catch golden rings with the Catch wind button or Space when they overlap your plane. P pauses.','새총으로 날려 기록에 도전해요. 황금 고리가 비행기와 겹칠 때 기류 잡기 버튼이나 스페이스를 누르세요. P는 일시정지예요.'));
let ready=false,drag=null,catchPointer=null,queuedSeed=null,aim={power:.5,angle:.5},previewKey="",lastAimPaint=-Infinity,aimFrame=0;const craftName=i=>say(CRAFT[i].en,CRAFT[i].ko);
function paintEntry(){const saved=restore(record.checkpoint);entry.textContent=saved&&saved.id>record.settled?say(`Resume · ${craftName(saved.craft)} · ${Math.floor(saved.distance).toLocaleString()} m →`,`이어 날기 · ${craftName(saved.craft)} · ${Math.floor(saved.distance).toLocaleString()}m →`):say('Fly a little farther →','비행기 멀리 날리기 →')}
paintEntry();
let run=null,open=false,paused=false,done=false,ribbon={pitch:0,bank:0},view={w:600,h:500,d:1},last=0,acc=0,sinceSave=0,notice=0,result=null,trail=[],animation=0,goalBest=0,recordAnnounced=false,lowWarned=false;
function warn(){ $('flight-warning').textContent=say('Not saved: storage is unavailable or another tab changed this flight. Existing records are kept. Upgrades are disabled until you reopen safely.','저장하지 못했어요. 저장 공간 또는 다른 탭의 변경을 확인해 주세요. 기존 기록은 유지하고 업그레이드는 중지해요.'); }
function commit(draft){if(!writable){warn();return false}try{if(localStorage.getItem(KEY)!==receipt)throw Error('changed in another tab');const raw=JSON.stringify(draft);localStorage.setItem(KEY,raw);record=draft;receipt=raw;return true}catch{writable=false;warn();return false}}
function checkpoint(){if(run&&!done&&!ready){const draft=structuredClone(record);draft.checkpoint=snapshot(run);commit(draft)}}
function openFlight(){root.hidden=false;root.classList.toggle('is-ready',ready);$('game').classList.add('flight-open');open=true;paused=false;done=false;acc=0;sinceSave=0;trail=[];ribbon={pitch:0,bank:0};$('flight-panel').hidden=true;$('flight-warning').textContent='';resize();canvas.focus({preventScroll:true})}
const craftSilhouettes=[
 ['M3 4L61 18L5 35L16 19Z','M3 4L16 19L61 18M16 19L5 35'],
 ['M5 16H58L39 24L21 27L14 35H7L16 22Z','M12 19H58'],
 ['M3 22L57 15L63 20L54 24H8ZM18 7H53V12H18Z','M25 12V22M42 12V18'],
 ['M3 22L51 10L63 16L54 23L12 28ZM23 18L19 3L28 5L38 14Z','M14 23L60 16'],
 ['M3 17L60 18L45 23L17 35L22 22L8 25Z','M11 19L54 19'],
 ['M6 8L60 18L6 32L17 19Z','M10 18H57M21 19L28 25']
 ];
const craftPaths=craftSilhouettes.map(paths=>paths.map(d=>new Path2D(d)));
let handoff=null,flightCamera=null;
window.addEventListener('pointerup',()=>{catchPointer=null});
function prepare(seed=null){catchPointer=null;goalBest=record.best;queuedSeed=seed??crypto.getRandomValues(new Uint32Array(1))[0];aim={power:.5,angle:.5};previewKey='';openFlight();ready=true;handoff=null;flightCamera=null;root.classList.add('is-ready');drag=null;run=create(queuedSeed,record.levels,record.next,record.craft);$('flight-ready').hidden=false;$('flight-craft').textContent=craftName(record.craft);const [body,trim]=craftSilhouettes[record.craft];$('sling-craft-body').setAttribute('d',body);$('sling-craft-trim').setAttribute('d',trim);paintAim(true);$('flight-drag').focus({preventScroll:true});hud()}
const handle=$('flight-drag'),dragArea=handle.closest('.sling-stage');
function paintAim(force=false){
 if(!ready)return;const now=performance.now(),v=departure(record.levels,record.craft,aim.power,aim.angle);
 $('flight-charge').value=aim.power;
 const bounds=dragArea.getBoundingClientRect(),anchor=drag?.anchor??{x:151-(aim.power-.5)*50,y:101+(aim.angle-.5)*45};
 const x=+(drag?anchor.x-drag.dx*360/bounds.width:anchor.x).toFixed(3),y=+(drag?anchor.y+drag.dy*218/bounds.height:anchor.y).toFixed(3);
 dragArea.classList.toggle('is-pulling',!!drag);
 dragArea.dataset.pull=String(Math.round(aim.power*100));
 handle.style.left=x/3.6+'%';handle.style.top=y/2.18+'%';handle.style.transform='translate(-50%,-50%) rotate('+(-aim.angle*32)+'deg)';
 $('sling-front').setAttribute('d','M130 115L'+x+' '+y);$('sling-back').setAttribute('d','M175 103L'+x+' '+y);
 $('sling-front').style.strokeWidth=3+aim.power*3;$('sling-back').style.strokeWidth=3+aim.power*2;
 const angle=Math.round(12+aim.angle*52),power=Math.round(aim.power*100);
 $('flight-launch-readout').textContent=say(power+'% · '+angle+'° · '+Math.round(v.altitude)+'m launch altitude', '당긴 힘 '+power+'% · 각도 '+angle+'° · 발사 고도 '+Math.round(v.altitude)+'m');
 if(!force&&now-lastAimPaint<33){if(!aimFrame)aimFrame=requestAnimationFrame(()=>{aimFrame=0;paintAim(false)});return}
 const key=queuedSeed+':'+power+':'+angle;
 if(key===previewKey)return;previewKey=key;lastAimPaint=now;
 const points=launchPreview(queuedSeed,record.levels,record.craft,aim.power,aim.angle);
 $('sling-path').setAttribute('d',points.map((p,i)=>(i?'L':'M')+(151+p.x*1.75).toFixed(1)+' '+(101-(p.h-points[0].h)*4).toFixed(1)).join(' '));
}
function cancelDrag(){if(!drag)return;aim=drag.before;drag=null;dragArea.classList.remove('is-pulling');paintAim(true)}
const MAX_PULL=126;
dragArea.addEventListener('pointerdown',e=>{
 if(!ready||!e.isPrimary||e.button!==0)return;
 e.preventDefault();if(drag)cancelDrag();
 const h=handle.getBoundingClientRect(),a=dragArea.getBoundingClientRect();
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,limit:Math.min(MAX_PULL,Math.max(35,h.x+h.width/2-a.x-h.width/2)),up:Math.max(0,h.y-a.y),down:Math.max(0,a.y+a.height-h.y-h.height),anchor:{x:parseFloat(handle.style.left)*3.6,y:parseFloat(handle.style.top)*2.18},viewportWidth:window.innerWidth,before:{...aim}};
 dragArea.classList.add('is-pulling');
 try{handle.setPointerCapture(e.pointerId)}catch{/* Window listeners can still track this pointer. */}
});
window.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return;
 const dx=Math.max(0,drag.x-e.clientX),dy=Math.max(-Math.min(65,drag.up),Math.min(110,drag.down,e.clientY-drag.y));
 e.preventDefault();const length=Math.hypot(dx,dy*.8),scale=length>drag.limit?drag.limit/length:1;
 drag.dx=dx*scale;drag.dy=dy*scale;
 aim={power:Math.min(1,length/drag.limit),angle:Math.max(0,Math.min(1,.38+drag.dy/132))};paintAim();
});
window.addEventListener('pointerup',e=>{
 if(drag?.id!==e.pointerId)return;
 if(aim.power<.08||Math.hypot(drag.dx,drag.dy)<8){cancelDrag();return}
 e.preventDefault();drag=null;dragArea.classList.remove('is-pulling');launch(queuedSeed,aim.power,aim.angle);
});
window.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId)cancelDrag()});
// Pointer capture is only a delivery optimization. Losing it is not an up/cancel.
function adjust(k,d){if(!ready||drag)return;aim[k]=Math.max(0,Math.min(1,aim[k]+d));paintAim(true)}
handle.addEventListener('keydown',e=>{if(!ready||drag)return;const arrows={ArrowLeft:['power',-.1],ArrowRight:['power',.1],ArrowDown:['angle',-.1],ArrowUp:['angle',.1]};if(arrows[e.key]){e.preventDefault();adjust(...arrows[e.key])}else if(e.key===' '||e.key==='Enter'){e.preventDefault();launch(queuedSeed,aim.power,aim.angle)}});
for(const [id,k,d] of [['flight-less','power',-.1],['flight-more','power',.1],['flight-lower','angle',-.1],['flight-higher','angle',.1]])$(id).onclick=()=>adjust(k,d);
$('flight-launch').onclick=()=>{if(ready&&!drag)launch(queuedSeed,aim.power,aim.angle)};
function launch(seed=null,power=.5,angle=.5){const chosen=seed??crypto.getRandomValues(new Uint32Array(1))[0],draft=structuredClone(record);
 const b=handle.querySelector('svg').getBoundingClientRect(),h=handle.getBoundingClientRect(),sky=canvas.getBoundingClientRect();
 handoff=b.width&&sky.width?{x:(h.x+h.width/2-sky.x)/sky.width,y:(h.y+h.height/2-sky.y)/sky.height,w:Number(getComputedStyle(handle.querySelector('svg')).width.replace('px','')),angle:-angle*32*Math.PI/180}:null;
 flightCamera=handoff?{x:Math.max(.29,handoff.x+.065),anchorY:handoff.y,id:draft.next,seed:chosen}:null;
 ready=false;root.classList.remove('is-ready');cancelDrag();$('flight-ready').hidden=true;run=create(chosen,draft.levels,draft.next,draft.craft,power,angle,true,true,true,true);goalBest=record.best;recordAnnounced=false;lowWarned=false;draft.version=3;draft.next++;draft.checkpoint=snapshot(run);openFlight();commit(draft);hud();}
function start(){const saved=restore(record.checkpoint);if(saved&&saved.id>record.settled){if(flightCamera?.id!==saved.id||flightCamera.seed!==saved.seed){handoff=null;flightCamera=null}run=saved;lowWarned=false;goalBest=record.best;recordAnnounced=flightGoal(run.distance,goalBest).reached;ready=false;$('flight-ready').hidden=true;openFlight();hud()}else prepare()}
function hud(){if(!run)return;$('flight-distance').textContent=Math.floor(run.distance).toLocaleString()+' m';$('flight-altitude').textContent=Math.round(run.altitude)+' m';$('flight-coins').textContent=record.coins.toLocaleString();$('flight-speed').textContent=(ready?0:Math.round(groundSpeed(run)*3.6))+' km/h';const milestone=[500,1000,2000,3500,5000,7500,10000,15000,20000].find(n=>n>run.distance)||Math.ceil((run.distance+1)/5000)*5000;$('flight-next').textContent=say(`NEXT LANDMARK · ${milestone.toLocaleString()} m`,`다음 이정표 · ${milestone.toLocaleString()}m`);const target=thermalTarget(run),riding=run.lift>1;
 $('flight-status').textContent=ready?say('Ready to launch · set your power and angle','발사 준비 · 당기는 힘과 각도를 정해요'):riding?(run.vertical>.3?say('Climbing +'+run.vertical.toFixed(1)+'m/s · '+run.climbs+' thermals','상승기류 타는 중 · 고도 +'+run.vertical.toFixed(1)+'m/s · '+run.climbs+'회'):say('Riding lift · descent is slowing','상승기류 타는 중 · 하강이 느려졌어요')):say('Hands-off glide · tailwind +'+Math.max(0,run.wind).toFixed(1)+'m/s','자동 활공 · 순풍 +'+Math.max(0,run.wind).toFixed(1)+'m/s');
 const air=$('flight-air');air.dataset.state=ready?'ready':riding?'riding':target?'target':run.levels.pilot?'search':'manual';air.textContent=ready?say('On the launcher · flight begins on release','발사대에서 대기 중 · 놓으면 비행해요'):riding?say('Riding warm air','상승기류 타는 중'):target?say('Moving toward the gold thermal','금빛으로 표시한 기류로 이동 중'):run.levels.pilot?say('Looking for a thermal','기류 찾는 중'):say('Gliding on its own · equip thermal autopilot to seek lift','자동 활공 중 · 기류 탐색 자동조종을 달면 상승기류를 찾아가요');
 $('flight-lane').firstElementChild.style.left=`${(run.lane+1)*50}%`;$('flight-build').textContent=say(`Best ${record.best.toLocaleString()}m`,`최고 ${record.best.toLocaleString()}m`);
 $('flight-fork').hidden=ready||paused||done||!forkOpen(run);
 chaseHud();
}
function announce(text){notice=1.7;$('flight-event').textContent=text;$('flight-event').classList.add('show')}
function chaseHud(){
 const box=$('flight-chase'),button=$('flight-catch'),gate=windGate(run);box.hidden=!ready&&!run.aerial;
 if(box.hidden)return;
 const goal=flightGoal(run.distance,goalBest),left=goal.left;
 $('flight-next').textContent=left>0?say(`${left.toLocaleString()}m TO ${goalBest?'YOUR BEST':'500m LANDMARK'}`,`${goalBest?'내 기록':'첫 500m'}까지 ${left.toLocaleString()}m`):goal.reached?(goal.isRecord?say('NEW DISTANCE · KEEP GOING!','기록 돌파! 더 멀리!'):say('FIRST 500m REACHED · KEEP GOING!','첫 500m 달성! 더 멀리!')):say('BEST MATCHED · KEEP GOING!','최고 기록과 같아요! 더 멀리!');
 if(ready){box.dataset.state='waiting';button.disabled=true;button.textContent=say('After launch','발사 후 활성');$('flight-catch-title').textContent=say('NEXT: CATCH THE GOLD RINGS','다음은 황금 기류 잡기');$('flight-catch-copy').textContent=say('Release the plane, then tap as each ring overlaps it.','비행기를 놓은 뒤 고리가 겹칠 때 한 번 눌러요.');$('flight-timing-marker').style.left='0%';root.classList.remove('is-low');return}
 const low=run.altitude<14&&run.vertical<0;root.classList.toggle('is-low',low&&!done);if(low&&!lowWarned&&!done){lowWarned=true;announce(say(...lowAltitudeAdvice(gate)))}if(run.altitude>22)lowWarned=false;
 const a=run.aerial,hits=a.grades.filter(g=>g!=='miss').length;
 box.dataset.state=gate?.perfect?'perfect':gate?.open?'open':'waiting';const disabled=paused||done||!gate?.open;if(button.disabled!==disabled)button.disabled=disabled;
 $('flight-catch-title').textContent=gate?say(`WIND GATE ${gate.index+1} · ${hits} caught`,`황금 기류 ${gate.index+1} · ${hits}개 잡음`):say(`${hits} gates caught · ride the finish!`,`기류 ${hits}개 성공 · 끝까지 날아봐요!`);
 $('flight-catch-copy').textContent=gate?gate.perfect?say('Dead center! Catch now for maximum lift.','정중앙이에요! 지금 잡으면 더 크게 솟아요.'):gate.open?say('The ring overlaps your plane. Tap now!','고리가 겹쳤어요. 지금 눌러요!'):say(`Ring arriving in ${Math.max(0,Math.ceil(gate.delta))}m · tap when it overlaps.`,`고리까지 ${Math.max(0,Math.ceil(gate.delta))}m · 겹칠 때 한 번 눌러요.`):say('Your upgrades and thermals carry you onward.','이제 업그레이드와 상승기류로 더 멀리 가요.');
 const buttonLabel=gate?gate.perfect?say('PERFECT · CATCH','정중앙! 잡기'):gate.open?say('CATCH WIND!','지금! 기류 잡기'):say('Catch wind · Space','기류 잡기 · Space'):say('Ride the finish','끝까지 날아봐요');if(button.textContent!==buttonLabel)button.textContent=buttonLabel;
 $('flight-timing-marker').style.left=(gate?Math.max(0,Math.min(100,(100-gate.delta)/125*100)):100)+'%';

 if(!ready&&!done&&!recordAnnounced&&goal.reached){recordAnnounced=true;announce(goal.isRecord?say('RECORD BROKEN · every extra metre counts!','기록 돌파! 이제 한 미터가 새 기록이에요!'):say('FIRST 500m REACHED · your first landmark!','첫 500m 달성! 첫 이정표를 넘었어요!'))}
}
function takeFork(choice){
 if(!open||ready||paused||done||!chooseRoute(run,choice))return;
 announce(choice==='lift'?say('Rising line · gain altitude','상승 기류 · 고도를 올려요'):say('Diving line · gain speed, lose altitude','급강하 기류 · 고도를 내리고 속도를 올려요'));
 checkpoint();hud();canvas.focus({preventScroll:true});
}
$('flight-route-lift').onclick=()=>takeFork('lift');$('flight-route-dive').onclick=()=>takeFork('dive');
function performCatch(){if(!open||ready||paused||done)return;const gate=windGate(run);if(!gate)return;const event=catchWind(run);if(!event){if(gate.delta>40)announce(say('Too early · wait for the ring to overlap.','조금 빨라요 · 고리가 겹칠 때 잡아요.'));return;}announce(event.quality==='perfect'?say('PERFECT! Speed +1.8m/s · powerful lift','정중앙! 속도 +1.8m/s · 강한 상승'):say('CAUGHT! Speed +1m/s · extra lift','잡았어요! 속도 +1m/s · 추가 상승'));checkpoint();hud();canvas.focus({preventScroll:true})}
$('flight-catch').onclick=performCatch;
$('flight-catch').addEventListener('keydown',e=>{if(e.repeat&&(e.key===' '||e.key==='Enter'))e.preventDefault()});
$('flight-catch').addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0&&!$('flight-catch').disabled)catchPointer=e.pointerId});
$('flight-catch').addEventListener('pointercancel',e=>{if(e.pointerId===catchPointer)catchPointer=null});
// Resolve a touch release in the simulation frame, without a delayed compatibility click.
// The semantic click stays available to keyboard and assistive technology; a gate is one-use.
$('flight-catch').addEventListener('pointerup',e=>{const b=$('flight-catch'),r=b.getBoundingClientRect();const owned=catchPointer===e.pointerId;catchPointer=null;if(owned&&e.isPrimary&&e.button===0&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom&&!b.disabled){e.preventDefault();performCatch()}});
function effect(kind,l){const a=effectiveStats(l,record.craft),next={...l,[kind]:l[kind]+1},b=effectiveStats(next,record.craft);return kind==='launcher'?say(`Launch ${a.height} → ${b.height}m · ${a.speed} → ${b.speed}m/s`,`출발 고도 ${a.height} → ${b.height}m · 속도 ${a.speed} → ${b.speed}m/s`):kind==='wing'?say(`Calm-air sink ${a.sink.toFixed(2)} → ${b.sink.toFixed(2)}m/s`,`무풍 기준 하강속도 ${a.sink.toFixed(2)} → ${b.sink.toFixed(2)}m/s`):kind==='rider'?say('Lift ×'+a.liftGain.toFixed(2)+' → ×'+b.liftGain.toFixed(2)+' · core reach '+a.core.toFixed(2)+' → '+b.core.toFixed(2),'상승기류 배율 ×'+a.liftGain.toFixed(2)+' → ×'+b.liftGain.toFixed(2)+' · 유효 폭 '+a.core.toFixed(2)+' → '+b.core.toFixed(2)):l.pilot===0?say('Thermal scan 0 → '+b.scan+'m · automatic steering','기류 탐색 0 → '+b.scan+'m · 자동 조종 시작'):say(`Scan ${a.scan} → ${b.scan}m · faster, cleaner turns`,`탐색 ${a.scan} → ${b.scan}m · 더 빠르고 효율적인 선회`)}
function upgrade(kind,focusSelector){const draft=structuredClone(record);if(!buy(draft,kind))return;if(commit(draft)){if(focusSelector==='flight-main')recommendedBought=kind;fleet();upgrades();recommend();hud();const next=$(focusSelector);(next&&!next.disabled?next:$('flight-main')).focus({preventScroll:true})}else{fleet();upgrades();recommend();$('flight-main').focus({preventScroll:true})}}
let recommendedBought=null;
function recommend(){
 const box=$('flight-recommend');box.replaceChildren();if(!done){box.hidden=true;return}box.hidden=false;
 const balance=document.createElement('strong');balance.id='flight-recommend-balance';balance.textContent=say(`Balance: ${record.coins.toLocaleString()} coins`,`보유 ${record.coins.toLocaleString()}코인`);box.append(balance);
 if(recommendedBought){const note=document.createElement('small');note.textContent=say(`${names[recommendedBought]} upgraded · ready for the next flight`,`${names[recommendedBought]} 강화 완료 · 다음 비행부터 적용`);note.setAttribute('role','status');box.append(note);return;}
 const all=['pilot','wing','launcher','rider'].map(kind=>({kind,cost:price(kind,record.levels[kind])})).filter(x=>x.cost!==null);
 const pick=all.find(x=>record.coins>=x.cost)||all.sort((a,b)=>a.cost-b.cost)[0];if(!pick||!result||!writable)return;
 const {kind,cost}=pick,gap=Math.max(0,cost-record.coins),copy=document.createElement('small'),button=document.createElement('button');
 copy.textContent=say(`For the next flight · ${names[kind]}: `,`다음 비행 추천 · ${names[kind]}: `)+effect(kind,record.levels);
 button.id='flight-recommend-buy';button.disabled=gap>0;button.textContent=gap?say(`${gap.toLocaleString()} more coins needed`,`${gap.toLocaleString()}코인 더 필요`):say(`Upgrade · ${cost} coins`,`강화 · ${cost}코인`);button.onclick=()=>upgrade(kind,'flight-main');box.append(copy,button);
}
function upgrades(){const box=$('flight-upgrades');box.replaceChildren();for(const kind of KEYS){const level=record.levels[kind],cost=price(kind,level),row=document.createElement('div');row.className='flight-upgrade';const copy=document.createElement('div'),title=document.createElement('strong'),info=document.createElement('small'),button=document.createElement('button');title.textContent=`${names[kind]} · Lv ${level}`;const gap=cost===null?0:Math.max(0,cost-record.coins);info.textContent=cost===null?say('Fully upgraded','최대 강화'):effect(kind,record.levels)+(gap?say(` · need ${gap} more coins`,` · ${gap}코인 더 필요`):'');copy.append(title,info);button.id='flight-buy-'+kind;button.dataset.upgrade=kind;button.textContent=cost===null?say('MAX','최대'):say(`${cost} coins`,`${cost} 코인`);button.disabled=cost===null||gap>0||!writable;button.setAttribute('aria-label',say(`${names[kind]} upgrade, ${cost??'maximum'} coins`,`${names[kind]} 강화, ${cost??'최대'} 코인`));button.onclick=()=>upgrade(kind,button.id);row.append(copy,button);box.append(row)}}
function fleet(){const p=$('flight-fleet');p.replaceChildren();const title=document.createElement('strong');title.textContent=say('Equipped: ','장착 중: ')+craftName(record.craft);p.append(title);for(let i=0;i<CRAFT.length;i++){
 const item=CRAFT[i],b=document.createElement('button'),locked=i>record.unlocked,selected=i===record.craft;
 const gap=locked?Math.max(0,item.need-Math.floor(record.best)):0,coins=locked?Math.max(0,item.fee-record.coins):0,prev=locked&&i!==record.unlocked+1;
 const requirements=[...(prev?[say(`unlock ${craftName(i-1)} first`,`먼저 ${craftName(i-1)} 해금`)]:[]),...(gap?[say(`${gap} m more best distance`,`최고 거리 ${gap}m 더 필요`)]:[]),...(coins?[say(`${coins} more coins`,`${coins}코인 더 필요`)]:[])];
 b.textContent=craftName(i)+' · '+(selected?say('Equipped','장착 중'):!locked?say('Equip','장착'):requirements.length?say('Locked','잠김'):say(`Unlock · ${item.fee} coins`,`해금 · ${item.fee}코인`));b.dataset.craft=i;
 const info=document.createElement('small'),a=effectiveStats(record.levels,record.craft),c=effectiveStats(record.levels,i),changes=[];
 for(const [key,label,unit,shown] of [['height',say('launch height','발사 고도'),'m',v=>v],['speed',say('launch speed','발사 속도'),'m/s',v=>v],['sink',say('calm-air sink','무풍 하강속도'),'m/s',v=>v.toFixed(2)],['liftGain',say('lift multiplier','상승 배율'),'×',v=>v.toFixed(2)],['scan',say('thermal scan','기류 탐색'),'m',v=>v],['core',say('lift reach','기류 유효 폭'),'',v=>v.toFixed(2)]])if(!selected&&shown(a[key])!==shown(c[key]))changes.push(`${label} ${shown(a[key])}→${shown(c[key])}${unit}`);
 info.textContent=selected?say(`Launch ${c.height}m · ${c.speed}m/s · lift ×${c.liftGain.toFixed(2)}`,`발사 ${c.height}m · ${c.speed}m/s · 기류 ×${c.liftGain.toFixed(2)}`):[...(locked?requirements:[]),...changes].join(' · ');b.append(info);b.setAttribute('aria-pressed',String(selected));b.disabled=!writable||selected||requirements.length>0;
 b.onclick=()=>{const next=structuredClone(record);if(choose(next,i)&&commit(next)){fleet();upgrades();recommend();hud();$('flight-main').focus({preventScroll:true})}};p.append(b)
}}
function panel(kind='pause'){
 if(!open)return;catchPointer=null;cancelDrag();paused=true;acc=0;if(!done)checkpoint();$('flight-panel').hidden=false;$('flight-fork').hidden=true;$('flight-panel').classList.toggle('is-result',done);$('flight-panel-kicker').textContent=done?say('FLIGHT COMPLETE','비행을 마쳤어요'):say('FLIGHT PAUSED','비행도 잠깐 멈췄어요');$('flight-panel-title').textContent=done?Math.floor(run.distance).toLocaleString()+' m':say('The sky can wait.','하늘도 기다릴게요.');
 $('flight-panel-copy').textContent=done?result?say(`${run.climbs} thermals · ${run.thermalTime.toFixed(1)}s in lift · +${Math.round(run.liftTotal)}m of lift · ${run.time.toFixed(1)} seconds · +${result.coins} coins${result.starter?' (includes 30 first-flight coins)':''}. Upgrade, then launch again. No midair input needed.`, `기류 ${run.climbs}회 · ${run.thermalTime.toFixed(1)}초 · 상승기류 기여 +${Math.round(run.liftTotal)}m · ${run.time.toFixed(1)}초 · +${result.coins}코인${result.starter?' (첫 비행 보너스 30 포함)':''}. 업그레이드하고 다시 날려 보세요. 비행 중 조작은 필요 없어요.`):say('This flight was not saved. Your existing coins and records were not changed.','이번 비행은 저장되지 않았어요. 기존 코인과 기록은 바뀌지 않았어요.'):say('No distance is lost while paused. Resume, or return to the hangar with your current flight checkpoint.','멈춘 동안 거리나 고도는 줄지 않아요. 계속 비행하거나 현재 지점을 저장하고 격납고로 돌아갈 수 있어요.');
 if(done&&run.aerial&&result){const hits=run.aerial.grades.filter(g=>g!=='miss').length,perfects=run.aerial.grades.filter(g=>g==='perfect').length,missed=run.aerial.grades.length-hits;$('flight-panel-copy').textContent=say(`Caught ${hits} gates · ${perfects} perfect · ${missed} missed · +${result.coins} coins${result.starter?' (30 first-flight bonus)':''}.`,`기류 ${hits}개 · 정중앙 ${perfects}회 · 놓침 ${missed}회 · +${result.coins}코인${result.starter?' (첫 비행 보너스 30 포함)':''}.`)}
 $('flight-garage').hidden=!done;$('flight-garage').open=false;if(done){fleet();upgrades()}recommend();$('flight-main').textContent=done?say('Launch next flight →','다음 비행 날리기 →'):say('Continue flight','비행 계속하기');$('flight-compare').hidden=!done;$('flight-compare').textContent=say('Compare on the same winds','같은 기류에서 업그레이드 비교');$('flight-panel').firstElementChild.scrollTop=0;$('flight-main').focus();if(!writable)warn();
}
function land(){done=true;result=null;recommendedBought=null;const draft=structuredClone(record),r=settle(draft,run);if(r&&commit(draft))result=r;panel();hud()}
function leave(){if(!done)checkpoint();open=false;paused=false;root.hidden=true;$('game').classList.remove('flight-open');paintEntry();entry.focus({preventScroll:true})}
entry.onclick=start;$('flight-main').onclick=()=>{if(done)prepare();else{paused=false;acc=0;$('flight-panel').hidden=true;hud();canvas.focus({preventScroll:true})}};$('flight-compare').onclick=()=>prepare(run.seed);$('flight-home').onclick=leave;$('flight-pause').onclick=()=>panel();
window.addEventListener('keydown',e=>{if(!open)return;if(e.key==='Tab'&&paused){const buttons=[...$('flight-panel').querySelectorAll('button, summary')].filter(b=>!b.disabled&&b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden'),i=buttons.indexOf(document.activeElement);e.preventDefault();if(buttons.length){const at=i<0?(e.shiftKey?buttons.length-1:0):(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length;buttons[at].focus()}return}if(e.key.toLowerCase()==='p'||e.key==='Escape'){e.preventDefault();if(!done){if(paused)$('flight-main').click();else panel()}return}if(!paused&&!done&&!ready&&!e.repeat&&e.target===canvas&&(e.key==='1'||e.key==='2')){e.preventDefault();takeFork(e.key==='1'?'lift':'dive');return}if(e.key===' '&&e.target===canvas&&!drag){e.preventDefault();if(ready)launch(queuedSeed);else if(!e.repeat)performCatch()}});
window.addEventListener('blur',()=>{if(open&&!paused&&!done){if(ready)cancelDrag();else panel()}});document.addEventListener('visibilitychange',()=>{if(document.hidden&&open&&!paused&&!done)panel()});window.addEventListener('pagehide',()=>{if(open&&!done)checkpoint()});
function resize(){if(drag&&window.innerWidth!==drag.viewportWidth)cancelDrag();const r=canvas.getBoundingClientRect();view={w:r.width,h:r.height,d:Math.min(2,devicePixelRatio||1)};canvas.width=Math.max(1,Math.round(r.width*view.d));canvas.height=Math.max(1,Math.round(r.height*view.d))}new ResizeObserver(resize).observe(canvas);
function line(points,color,width=2,dashes=[]){ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dashes);points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.setLineDash([])}
function cloud(x,y,s,alpha){ctx.fillStyle=`rgba(181,205,214,${alpha})`;ctx.beginPath();ctx.ellipse(x,y,50*s,13*s,0,0,7);ctx.ellipse(x-20*s,y-8*s,22*s,15*s,0,0,7);ctx.ellipse(x+11*s,y-12*s,28*s,21*s,0,0,7);ctx.fill()}
function launchEffect(px,py){
 if(reduced||run.time>.43)return;const t=run.time/.43;
 ctx.save();ctx.globalAlpha=(1-t)*.62;ctx.strokeStyle='#ffe4a3';ctx.lineWidth=2;
 for(let i=0;i<7;i++){const dx=(13+i*7)*(1+t),dy=(i-3)*5*(1+t);ctx.beginPath();ctx.moveTo(px-dx,py+dy);ctx.lineTo(px-dx-22*(1-t),py+dy*1.2);ctx.stroke()}
 ctx.restore();
}
function draw(){if(!open||!run||!view.w)return;const W=1000,H=view.h/view.w*W,scale=view.w/W,ground=H*.87;
 // Derive a bounded, monotonic altitude projection through the actual release pose.
 // The world keeps the same ground and horizon; a climb always rises above that pose.
 const launchAltitude=departure(run.levels,run.craft,run.pull,run.angle).altitude,skyFloor=H*.06;
 const releaseY=(flightCamera?.anchorY??.51)*H;
 const liftScale=-Math.log(Math.max(.02,Math.min(.98,(releaseY-skyFloor)/(ground-skyFloor))))/Math.max(1,launchAltitude);
 const py=h=>skyFloor+(ground-skyFloor)*Math.exp(-Math.max(0,h)*liftScale);ctx.setTransform(scale*view.d,0,0,scale*view.d,0,0);const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#111f3c');bg.addColorStop(.7,'#2c5264');bg.addColorStop(1,'#b0a478');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#f2e3b4';ctx.beginPath();ctx.arc(825,H*.14,31,0,7);ctx.fill();ctx.fillStyle='#172d46';ctx.beginPath();ctx.arc(839,H*.13,30,0,7);ctx.fill();for(let i=0;i<24;i++){ctx.fillStyle=i%2?'#e0e4cd80':'#e0e4cd40';ctx.fillRect((i*137)%1000,(i*83)%Math.max(1,H*.48),2,2)}
 for(let layer=0;layer<2;layer++){ctx.fillStyle=layer?'#203e43':'#355358';ctx.beginPath();ctx.moveTo(0,H);for(let x=0;x<=W+20;x+=20)ctx.lineTo(x,ground+18-layer*5+Math.sin((x+run.distance*(layer?.7:.3))*.009+layer)*20);ctx.lineTo(W,H);ctx.closePath();ctx.fill()}
 for(let i=0;i<8;i++){const x=((i*270-run.distance*.3)%1300+1300)%1300-150;cloud(x,H*.2+(i%3)*H*.13,.6+(i%3)*.25,.08+(i%2)*.04)}
 const t=handoff?Math.min(1,run.time/(reduced?.28:.85)):1,e=t*t*(3-2*t),mix=(a,b)=>a+(b-a)*e;
 const px=(flightCamera?.x??.29)*W,worldX=mix(.29*W,px),meters=1.25,planeY=py(run.altitude);
 // Near-field texture streams past at real world distance; distant layers retain parallax.
 for(let i=0;i<24;i++){const x=((i*157-run.distance*5.3)%1220+1220)%1220-110,y=ground+19+(i%5)*H*.026;
  const width=11+(i%4)*8+(reduced?0:groundSpeed(run)*.22);
  line([[x,y],[x+width,y]],i%2?'#c5d09250':'#092d4070',i%3+1)
 }
 for(let i=0;i<10;i++){const x=((i*187-run.distance*2.7)%1220+1220)%1220-110,y=H*(.33+(i%4)*.12);
  if(!reduced)line([[x,y],[x+groundSpeed(run)*.7,y+1]],'#c7d7db45',1.5)
 }
 const chosen=thermalTarget(run);for(const t of run.sky.thermals){const targeted=chosen?.id===t.id;const x=worldX+(t.x-run.distance)*meters;if(x< -180||x>1200)continue;const width=t.radius*meters,lower=ground+t.lane*H*.055;const g=ctx.createLinearGradient(x,lower,x,H*.12);g.addColorStop(0,targeted?'#ffd87289':'#bcdec630');g.addColorStop(1,'#f1cf7300');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-width,lower);ctx.bezierCurveTo(x-width*.4,H*.6,x-width*.8,H*.3,x,H*.12);ctx.bezierCurveTo(x+width*.8,H*.3,x+width*.4,H*.6,x+width,lower);ctx.closePath();ctx.fill();for(let j=0;j<4;j++){const y=lower-j*H*.14-(reduced?0:(animation*30)%Math.max(20,H*.14));line([[x-12,y+9],[x,y-4],[x+12,y+9]],targeted?'#ffe5a1dd':'#a7d9c359',targeted?4:2)}if(targeted){line([[px+35,planeY],[x,planeY+(t.lane-run.lane)*H*.055]],'#ffe5a166',2,[5,10]);ctx.font='600 17px system-ui';ctx.fillStyle='#f3dda2';ctx.textAlign='center';ctx.fillText(say('TARGET THERMAL','목표 기류'),x,Math.max(32,planeY-45))}}
 const finish=goalBest||500,fx=worldX+(finish-run.distance)*meters;
 if(!ready&&fx> -40&&fx<W+40){line([[fx,H*.13],[fx,ground]],'#a3eee4aa',2,[10,9]);ctx.save();ctx.textAlign='center';ctx.font='700 20px system-ui';ctx.fillStyle='#bcfff2';ctx.fillText(say(goalBest?'YOUR BEST':'FIRST 500m',goalBest?'내 최고 기록':'첫 500m'),Math.max(80,Math.min(W-80,fx)),H*.13-12);ctx.restore()}
 const marker=Math.floor(run.distance/500)*500+500,mx=worldX+(marker-run.distance)*meters;if(mx>0&&mx<W){line([[mx,ground-5],[mx,ground-45]],'#e9d5a380',2);ctx.font='17px system-ui';ctx.fillStyle='#e9d5a3';ctx.fillText(marker+'m',mx+8,ground-22)}
 if(!reduced)for(let i=1;i<trail.length;i++)line([[worldX+(trail[i-1].x-run.distance)*meters,py(trail[i-1].h)],[worldX+(trail[i].x-run.distance)*meters,py(trail[i].h)]],`rgba(242,226,176,${i/trail.length*.26})`,3);
 if(!ready&&run.aerial){const gate=windGate(run);if(gate){const gx=worldX+(gate.x-run.distance)*meters;if(gx> -70&&gx<W+70){
  ctx.save();ctx.translate(gx,planeY);const gold=gate.perfect?'#fff3b1':gate.open?'#ffc85b':'#dda64a';
  ctx.strokeStyle=gold;ctx.lineWidth=gate.open?6:4;ctx.globalAlpha=.9;ctx.beginPath();ctx.ellipse(0,0,18,58,0,0,Math.PI*2);ctx.stroke();
  ctx.globalAlpha=.25;ctx.lineWidth=13;ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle=gold;ctx.font='700 18px system-ui';ctx.textAlign='center';ctx.fillText(say('WIND ','기류 ')+(gate.index+1),0,-73);ctx.restore();
 }}if(run.aerial.burst>0&&!reduced){ctx.save();ctx.strokeStyle='#ffe49d';ctx.lineWidth=3;ctx.globalAlpha=Math.sin(Math.PI*(1-run.aerial.burst/1.0))*.75;for(let i=0;i<5;i++)line([[px-35-i*17,planeY-20+i*10],[px-90-i*17,planeY-20+i*10]],'#ffe49d',2);ctx.restore()}}
 if(ready)return; // The draggable aircraft is the only plane shown before launch.
 if(!handoff)launchEffect(px,planeY);
 // Use the launch SVG's original paths and colors for every equipped aircraft.
 const size=handoff?mix(handoff.w/scale,100):100;
 const ax=handoff?mix(handoff.x*W,px):px,ay=planeY;
 const rotation=handoff?mix(handoff.angle,reduced?0:ribbon.pitch+ribbon.bank):(reduced?0:ribbon.pitch+ribbon.bank);
 if(t===1)handoff=null;
 const [body,trim]=craftPaths[run.craft];
 ctx.save();ctx.translate(ax,ay);ctx.rotate(rotation);ctx.scale(size/64,size/64);ctx.translate(-32,-19);
 ctx.fillStyle='#f7e7be';ctx.fill(body);ctx.strokeStyle='#a77d5b';ctx.lineWidth=2;ctx.stroke(trim);ctx.restore();
 if(run.vertical>.3){ctx.font='600 21px system-ui';ctx.fillStyle='#ffe5a3';ctx.fillText('↑ '+run.vertical.toFixed(1)+' m/s',px-20,planeY-49)}
}
function frame(now){const dt=Math.min(.05,(now-(last||now))/1000);last=now;if(!reduced)animation+=dt;if(open&&!paused&&!done&&!ready&&run){acc+=dt;while(acc>=STEP){const oldLane=run.lane,events=step(run);ribbon.pitch+=(Math.max(-.19,Math.min(.22,-Math.atan2(run.vertical,Math.max(12,run.speed))))-ribbon.pitch)*.23;ribbon.bank+=(Math.max(-.17,Math.min(.17,(run.lane-oldLane)*13))-ribbon.bank)*.26;acc-=STEP;for(const e of events){if(e.type==='thermal'&&notice<=0){notice=1.6;$('flight-event').textContent=say('Warm air caught · riding the current','기류에 진입했어요 · 바람을 타는 중');$('flight-event').classList.add('show')}if(e.type==='miss')announce(say('Ring passed · catch the next one!','고리가 지나갔어요 · 다음 기회를 노려봐요!'));if(e.type==='land'){land();break}}if(done)break}sinceSave+=dt;if(sinceSave>=1&&!done){sinceSave=0;checkpoint()}if(!reduced){trail.push({x:run.distance,h:run.altitude,lane:run.lane});if(trail.length>40)trail.shift()}hud()}if(notice>0){notice-=dt;if(notice<=0)$('flight-event').classList.remove('show')}draw();requestAnimationFrame(frame)}
Object.defineProperty(window,'SkiffFlight',{value:Object.freeze({version:'1.0.0',state:()=>structuredClone({run,record,open,paused,done,writable,view,ready,aim,ribbon})})});requestAnimationFrame(frame);
