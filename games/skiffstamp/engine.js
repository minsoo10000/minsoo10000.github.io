export const W=1000,H=700,STEP=1/120,MAX_PULL=175;
export const THEMES=[{name:'Lantern Inlet',ink:'#163b48',water:'#255966',edge:'#527f85',light:'#f4d993'},{name:'Glass Reeds',ink:'#183b4b',water:'#296779',edge:'#7faba8',light:'#b9ebc9'},{name:'The Moon Basin',ink:'#2a314e',water:'#414c72',edge:'#9293b2',light:'#f4d5a1'}];
export function rng(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
export function daySeed(day){let s=2166136261;for(const c of day){s=Math.imul(s^c.charCodeAt(0),16777619)}return s>>>0;}
export function routeFor(seed,index){const r=rng(seed+Math.imul(index+1,2654435761)),chapter=Math.min(2,Math.floor(index/4));let start={x:190,y:420},dock={x:770,y:280};if(index===1){start.y=310;dock.y=450;}else if(index>1){start.y=320+r()*180;dock.y=220+r()*240;}const flow=index<2?{x:0,y:0}:{x:(r()-.5)*60,y:(r()-.5)*95};const reefs=[];if(index>=4){const sign=r()>.5?1:-1;reefs.push({x:490+r()*90,y:350+sign*145,r:36+r()*12});}if(index>=9)reefs.push({x:690,y:545,r:39});return{index,chapter,start,dock,flow,reefs,motion:index<3?0:Math.min(34,12+index*1.7),phase:r()*Math.PI*2,stamp:{x:470,y:(start.y+dock.y)/2+(index%2?78:-78)},radius:index<2?64:Math.max(48,60-index*.5)};}
// Route revision 2 only applies to newly started voyages; version-1 checkpoints retain their exact charts.
const HARBORS=[
 {name:'Open inlet',ko:'첫 물길',startY:420,dockY:280,flow:[0,0],motion:0,stamp:[468,315],reefs:[]},
 {name:'Rising tide',ko:'밀려오는 조류',startY:460,dockY:235,flow:[8,-28],motion:0,stamp:[470,315],reefs:[]},
 {name:'Reed passage',ko:'갈대 사이',startY:260,dockY:420,flow:[12,19],motion:0,stamp:[480,320],reefs:[[550,470,36]]},
 {name:'Moving lantern',ko:'움직이는 등불',startY:420,dockY:290,flow:[0,-18],motion:24,stamp:[470,310],reefs:[[535,190,34]]},
 {name:'Long crossing',ko:'긴 건널목',startY:465,dockY:225,flow:[-14,-22],motion:10,stamp:[470,312],reefs:[[490,460,39]]},
 {name:'Island shoulder',ko:'섬 옆 물길',startY:260,dockY:430,flow:[12,22],motion:17,stamp:[475,315],reefs:[[555,240,42],[455,490,32]]},
 {name:'Against the current',ko:'거슬러 가는 물결',startY:435,dockY:260,flow:[-22,-19],motion:20,stamp:[470,300],reefs:[[505,420,41]]},
 {name:'Moon gate',ko:'달빛 문',startY:420,dockY:270,flow:[7,-27],motion:30,stamp:[475,310],reefs:[[535,205,36],[550,430,38]]}
];
export function routeForV2(seed,index){
 const step=index%8,base=HARBORS[step],r=rng((seed>>>0)+Math.imul(index+1,2246822519));
 // Seeded vertical variation starts immediately, but never increases an existing checkpoint's difficulty.
 const offset=(r()-.5)*(step===0?28:38),dockOffset=(r()-.5)*32,flip=index>=8&&Math.floor(index/8)%2===1;
 const y=v=>flip?670-v:v;
 return{index,chapter:Math.min(2,Math.floor(step/3)),name:base.name,nameKo:base.ko,pattern:step,
 start:{x:190,y:y(base.startY+offset)},dock:{x:770,y:y(base.dockY+dockOffset)},
 flow:{x:base.flow[0],y:(flip?-1:1)*base.flow[1]||0},motion:base.motion,phase:r()*Math.PI*2,
 reefs:base.reefs.map(([x,yy,rad])=>({x,y:y(yy+offset),r:rad})),
 stamp:{x:base.stamp[0],y:y(base.stamp[1]+(offset+dockOffset)/2)},radius:step<2?62:57};
}
// Revision 3 is voyage-only: old daily charts and both earlier route revisions remain exact.
export function routeForV3(seed,index){
 const r=routeForV2(seed,index);
 if(index<8)return r;
 const variant=index%4;
 // Later voyages change where to cross, rather than making the same tide faster.
 const cross=[{start:255,dock:395,stamp:342,reefs:[[515,470,40],[605,220,33]],name:'Upper channel',ko:'위쪽 물길'},
 {start:445,dock:290,stamp:337,reefs:[[480,215,42],[610,470,35]],name:'Lower channel',ko:'아래쪽 물길'},
 {start:365,dock:365,stamp:345,reefs:[[460,200,44],[590,490,40]],name:'Between the islands',ko:'섬 사이 물길'},
 {start:450,dock:255,stamp:318,reefs:[[470,475,42],[585,190,38]],name:'The angled crossing',ko:'비스듬한 횡단'}][variant];
 const n=rng((seed>>>0)+Math.imul(index+1,3266489917)),shift=(n()-.5)*18;
 return {...r,name:cross.name,nameKo:cross.ko,pattern:8+variant,
 start:{x:190,y:cross.start+shift},dock:{x:770,y:cross.dock-shift},
 flow:{x:variant===2?-8:5,y:variant===1?12:variant===2?0:-12},motion:variant===2?0:14,
 stamp:{x:470,y:cross.stamp},reefs:cross.reefs.map(([x,y,rad])=>({x,y,r:rad})),radius:57};
}
function routeOf(run){return run.version===3?routeForV3(run.seed,run.stage):run.version===2?routeForV2(run.seed,run.stage):routeFor(run.seed,run.stage);}
export function dockAt(route,time){return{x:route.dock.x+Math.sin(time*.8+route.phase)*route.motion*.28,y:route.dock.y+Math.sin(time*.65+route.phase)*route.motion};}
export function createRun(seed=54821,mode='voyage',day='',version=2){const v=version===1?1:version===3&&mode!=='daily'?3:2,route=v===1?routeFor(seed,0):v===3?routeForV3(seed,0):routeForV2(seed,0);return{version:v,seed:seed>>>0,mode:mode==='daily'?'daily':'voyage',day,stage:0,score:0,lives:3,perfects:0,stamps:0,shots:0,time:0,phase:'ready',boat:{...route.start,vx:0,vy:0,age:0,bumps:0},collected:false,route,last:null};}
export function launch(run,pull){if(run.phase!=='ready'||!Number.isFinite(pull.x)||!Number.isFinite(pull.y))return false;const len=Math.hypot(pull.x,pull.y);if(len<10)return false;const s=Math.min(1,MAX_PULL/len);run.boat={...run.route.start,vx:-pull.x*s*5.4,vy:-pull.y*s*5.4,age:0,bumps:0};run.shots++;run.phase='sailing';run.last=null;return true;}
function fail(run,reason){run.lives--;run.last={type:'miss',reason};run.phase=run.lives<=0?'over':'retry';return run.last;}
export function bonusFor(run){return run.version>=2?{clean:40,stamp:60}:{clean:60,stamp:40};}
export function tick(run,dt=STEP){if(!['ready','sailing'].includes(run.phase))return null;if(!Number.isFinite(dt)||dt<=0||dt>.05)throw Error('bounded timestep required');run.time+=dt;if(run.phase==='ready')return null;const b=run.boat;b.age+=dt;const old={x:b.x,y:b.y};b.vx+=(run.route.flow.x-.67*b.vx)*dt;b.vy+=(run.route.flow.y-.67*b.vy)*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
 if(b.x<50||b.x>950){b.x=Math.max(50,Math.min(950,b.x));b.vx*=-.6;b.bumps++;}if(b.y<100||b.y>570){b.y=Math.max(100,Math.min(570,b.y));b.vy*=-.6;b.bumps++;}
 if(!run.collected&&Math.hypot(b.x-run.route.stamp.x,b.y-run.route.stamp.y)<32){run.collected=true;}
 for(const reef of run.route.reefs){if(Math.hypot(b.x-reef.x,b.y-reef.y)<reef.r+15)return fail(run,'reef');}
 const target=dockAt(run.route,run.time);if(Math.hypot(b.x-target.x,b.y-target.y)<run.route.radius){const speed=Math.hypot(b.vx,b.vy);const cross=speed?Math.abs((target.x-b.x)*b.vy-(target.y-b.y)*b.vx)/speed:99;const perfect=cross<16&&b.bumps===0;const bonuses=bonusFor(run);const points=100+(perfect?bonuses.clean:0)+(run.collected?bonuses.stamp:0)+Math.min(100,run.stage*5);run.score+=points;run.perfects+=perfect?1:0;run.stamps+=run.collected?1:0;run.stage++;run.phase='landed';run.last={type:'land',perfect,points,stamp:run.collected,from:old,to:target};return run.last;}
 if(b.age>4.5||Math.hypot(b.vx,b.vy)<48||b.bumps>3)return fail(run, b.x<target.x-95?'short':'wide');return null;}
export function nextRoute(run){if(!['landed','retry'].includes(run.phase))return false;if(run.phase==='landed'&&run.mode==='daily'&&run.stage>=8){run.phase='complete';return true;}run.route=routeOf(run);run.boat={...run.route.start,vx:0,vy:0,age:0,bumps:0};run.phase='ready';run.collected=false;return true;}
export function preview(run,pull,seconds=3.6){const copy=structuredClone(run);if(!launch(copy,pull))return{points:[],result:null};const points=[];for(let i=0;i<seconds/STEP&&copy.phase==='sailing';i++){const event=tick(copy);if(i%8===0)points.push({x:copy.boat.x,y:copy.boat.y});if(event)return{points,result:event};}return{points,result:copy.last};}
export function snapshot(run){const copy=structuredClone(run);if(copy.phase==='sailing'){copy.phase='ready';copy.boat={...copy.route.start,vx:0,vy:0,age:0,bumps:0};copy.shots=Math.max(0,copy.shots-1);copy.collected=false;}return copy;}
export function restore(value){if(!value||![1,2,3].includes(value.version)||value.version===3&&value.mode==='daily'||!Number.isSafeInteger(value.seed)||value.seed<0||value.seed>4294967295||!['voyage','daily'].includes(value.mode)||!Number.isInteger(value.stage)||value.stage<0||value.stage>10000||value.mode==='daily'&&value.stage>=8||!Number.isInteger(value.lives)||value.lives<1||value.lives>3||!['ready','landed','retry'].includes(value.phase)||typeof value.day!=='string'||value.day.length>16)return null;for(const k of ['score','perfects','stamps','shots','time'])if(!Number.isFinite(value[k])||value[k]<0||value[k]>1e10)return null;const r=createRun(value.seed,value.mode,value.day,value.version);for(const k of ['stage','score','lives','perfects','stamps','shots','time'])r[k]=value[k];r.route=routeOf(r);r.boat={...r.route.start,vx:0,vy:0,age:0,bumps:0};return r;}
