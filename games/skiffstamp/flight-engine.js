// Autonomous distance flights are isolated from historical mailboat charts.
export const STEP=1/60,MAX_LEVEL=12,KEYS=['launcher','wing','pilot','rider'];
export const CRAFT=[
 {en:'Paper plane',ko:'종이비행기',fee:0,need:0,h:0,v:0,sink:1,lift:1,scan:0},
 {en:'Glider',ko:'글라이더',fee:45,need:450,h:4,v:1,sink:.91,lift:1.12,scan:30},
 {en:'Pioneer biplane',ko:'라이트 형제 시대 복엽기',fee:110,need:710,h:7,v:5,sink:.93,lift:1.13,scan:35},
 {en:'Propeller racer',ko:'프로펠러 레이서',fee:235,need:1050,h:12,v:10,sink:.9,lift:1.16,scan:45},
 {en:'Unarmed jet',ko:'비무장 제트기',fee:460,need:1600,h:20,v:16,sink:.87,lift:1.18,scan:60},
 {en:'Stratosphere plane',ko:'성층권 비행기',fee:800,need:2400,h:32,v:20,sink:.81,lift:1.23,scan:85}
];
const craftId=i=>Number.isInteger(i)&&CRAFT[i]?i:0;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function levels(v={}){return Object.fromEntries(KEYS.map(k=>[k,Number.isInteger(v[k])?clamp(v[k],0,MAX_LEVEL):0]))}
export function price(kind,level){if(!KEYS.includes(kind)||!Number.isInteger(level)||level<0||level>=MAX_LEVEL)return null;return Math.round(({launcher:40,wing:60,pilot:50,rider:55})[kind]*Math.pow(1.55,level))}
export function stats(v){const l=levels(v);return{height:65+l.launcher*8,speed:42+l.launcher*4,sink:4.8/(1+l.wing*.14),scan:l.pilot?180+l.pilot*80:0,liftGain:1+l.rider*.09,core:.38+l.rider*.022,turn:l.pilot?.36+l.pilot*.24:0}}
export function sky(seed){let n=seed>>>0;const rnd=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};const thermals=[];let x=200;for(let i=0;i<50;i++){thermals.push({id:i,x,lane:i===0?0:(rnd()>.5?1:-1)*(.35+rnd()*.45),radius:78+rnd()*35,power:7+rnd()*2.5});x+=300+rnd()*140}return{thermals,windPhase:rnd()*Math.PI*2}}
export function effectiveStats(upgrades={},craft=0){
 const l=levels(upgrades),base=stats(l),c=CRAFT[craftId(craft)];
 return {...base,height:base.height+c.h,speed:base.speed+c.v,sink:base.sink*c.sink,scan:base.scan?base.scan+c.scan:0,liftGain:base.liftGain*c.lift,cruise:30+c.v*.48+l.wing*.7};
}
export function departure(upgrades={},craft=0,pull=.5,angle=.5){
 const l=levels(upgrades);craft=craftId(craft);const p=effectiveStats(l,craft);
 pull=clamp(Number.isFinite(pull)?pull:.5,0,1);angle=clamp(Number.isFinite(angle)?angle:.5,0,1);
 return{levels:l,craft,pull,angle,altitude:p.height+(pull-.5)*22+(angle-.5)*14,speed:p.speed+(pull-.5)*18-(angle-.5)*10}
}
export const groundSpeed=s=>Math.max(12,s.speed+s.wind);
const smooth=n=>n*n*(3-2*n);
export function create(seed=1,upgrades={},id=1,craft=0,pull=.5,angle=.5,arc=false,glide=arc,active=false,route=false){
 return{version:1,id,seed:seed>>>0,arc:arc===true,...(glide?{glide:true}:{}),...(active?{aerial:{version:1,index:0,grades:[],burst:0,quality:null}}:{}),...(active&&route?{route:{version:1,choice:null,remaining:0}}:{}),...departure(upgrades,craft,pull,angle),phase:'flying',time:0,distance:0,lane:0,target:0,lift:0,vertical:0,wind:0,climbs:0,thermalTime:0,liftTotal:0,visited:[],sky:sky(seed)}
}
export function thermalTarget(s,p=effectiveStats(s.levels,s.craft)){
 return p.scan?s.sky.thermals.find(t=>t.x>s.distance-(s.glide?t.radius*.53:20)&&t.x-s.distance<p.scan)??null:null;
}
// Spaced wind gates add optional timing, not continuous steering or button spam.
// Only explicitly marked new launches use these rules. Historical checkpoints stay exact.
export const WIND_GATES=Object.freeze(Array.from({length:80},(_,i)=>140+i*300));
export function windGate(s){
 if(!s?.aerial||s.phase!=='flying'||s.aerial.index>=WIND_GATES.length)return null;
 const x=WIND_GATES[s.aerial.index],delta=x-s.distance;
 return {index:s.aerial.index,x,delta,open:delta<=40&&delta>=-25,perfect:Math.abs(delta)<=10};
}
export function catchWind(s){
 const gate=windGate(s);if(!gate?.open)return null;
 const quality=gate.perfect?'perfect':'good';
 s.aerial.grades.push(quality);s.aerial.index++;s.aerial.burst=1.0;s.aerial.quality=quality;
 s.speed=Math.min(150,s.speed+(gate.perfect?1.8:1));
 return {type:'catch',quality,index:gate.index};
}
// A single optional mid-flight decision. No choice leaves the existing trajectory exact.
export const FORK_START=245,FORK_END=402,ROUTE_SECONDS=2.4;
export function forkOpen(s){return !!(s?.route&&s.phase==='flying'&&!s.route.choice&&s.distance>=FORK_START&&s.distance<=FORK_END)}
export function chooseRoute(s,choice){
 if(!forkOpen(s)||!['lift','dive'].includes(choice))return false;
 s.route.choice=choice;s.route.remaining=ROUTE_SECONDS;return true;
}
export function step(s,dt=STEP){if(s.phase!=='flying')return[];dt=clamp(dt,0,.05);const p=effectiveStats(s.levels,s.craft),events=[];s.time=Math.min(180,s.time+dt);
 const ahead=thermalTarget(s,p);const remaining=ahead?ahead.x+ahead.radius*.53-s.distance:0;
 const next=s.glide&&ahead&&remaining<45?s.sky.thermals[ahead.id+1]:null;
 const goal=next&&next.x-s.distance<p.scan?next.lane:0;
 s.target=ahead?(s.glide&&remaining<45?ahead.lane+(goal-ahead.lane)*smooth(clamp(1-remaining/45,0,1)):ahead.lane):0;
 const old=s.lane,error=s.target-s.lane;
 s.lane+=s.glide?clamp(error*2.7,-p.turn,p.turn)*dt:clamp(error,-p.turn*dt,p.turn*dt);const bank=Math.abs(s.lane-old)/Math.max(.001,dt);
 s.wind=4+Math.sin(s.distance*.002+s.sky.windPhase)*3+Math.sin(s.distance*.006+s.seed)*1.5;
 s.speed+=(p.cruise-s.speed)*dt*.095;
 let routeLift=0;if(s.route?.remaining>0){
  s.route.remaining=Math.max(0,s.route.remaining-dt);
  const phase=Math.sin(Math.PI*(1-s.route.remaining/ROUTE_SECONDS));
  if(s.route.choice==='lift')routeLift=3.2*phase;
  else{s.speed=Math.min(150,s.speed+8*phase*dt);routeLift=-4.1*phase;}
 }
 s.distance+=groundSpeed(s)*dt;let received=0;
 for(const t of s.sky.thermals){const d=Math.abs(t.x-s.distance);if(d>t.radius)continue;const lateral=Math.max(0,1-Math.abs(s.lane-t.lane)/p.core),strength=Math.max(0,1-d/t.radius);const lift=s.glide?t.power*smooth(strength)*smooth(lateral)*p.liftGain*(s.levels.pilot ? .96 : 1):t.power*strength*lateral*p.liftGain;received+=lift;if(lift>1.2&&!s.visited.includes(t.id)){s.visited.push(t.id);s.climbs++;events.push({type:'thermal',id:t.id})}}
 // Filter only the lift actually received, carrying that state in the existing lift field.
 s.lift=s.glide?s.lift+(received-s.lift)*(-Math.expm1(-dt/.33)):received;
 if(s.lift>1){s.thermalTime+=dt;s.liftTotal+=s.lift*dt}
 let burst=0;if(s.aerial){
  while(s.aerial.index<WIND_GATES.length&&s.distance>WIND_GATES[s.aerial.index]+25){s.aerial.grades.push('miss');s.aerial.index++;events.push({type:'miss'})}
  if(s.aerial.burst>0){s.aerial.burst=Math.max(0,s.aerial.burst-dt);burst=Math.sin(Math.PI*(1-s.aerial.burst/1.0))*(s.aerial.quality==='perfect'?7:4.7)}
 }
 const sink=p.sink+s.distance*.00036+bank*.45/(1+s.levels.pilot*.3);const oldHeight=s.altitude;const releaseRise=s.arc?Math.max(0,1-s.time/.72)*(3+s.angle*18)*(.65+s.pull*.65):0;s.altitude=clamp(s.altitude+(s.aerial?Math.min(29,s.lift+releaseRise+burst+routeLift-sink):s.lift+releaseRise-sink)*dt,0,360);s.vertical=dt?(s.altitude-oldHeight)/dt:0;
 if(s.altitude<=0||s.time>=180){s.phase='landed';s.altitude=0;events.push({type:'land',distance:Math.floor(s.distance)})}return events;
}
export function reward(s,first=false){return Math.max(1,Math.floor(s.distance/12))+s.climbs*8+(first?30:0)}
export function snapshot(s){return JSON.parse(JSON.stringify(s))}
export function restore(v){if(!v||v.version!==1||!Number.isInteger(v.id)||v.id<1||v.id>1e9||!Number.isInteger(v.seed)||v.seed<0||v.seed>0xffffffff||!['flying','landed'].includes(v.phase))return null;const ranges={time:[0,180],distance:[0,50000],altitude:[0,360],speed:[10,150],lane:[-1,1],target:[-1,1],lift:[0,30],vertical:[-50,30],wind:[-2,10]};for(const[k,[a,b]]of Object.entries(ranges))if(!Number.isFinite(v[k])||v[k]<a||v[k]>b)return null;if(!v.levels||KEYS.some(k=>!Number.isInteger((k==='rider'?v.levels[k]??0:v.levels[k]))||(v.levels[k]??0)<0||(v.levels[k]??0)>MAX_LEVEL)||!Array.isArray(v.visited)||v.visited.length>50||v.visited.some(i=>!Number.isInteger(i)||i<0||i>=50)||new Set(v.visited).size!==v.visited.length)return null;if(v.craft!==undefined&&(!Number.isInteger(v.craft)||!CRAFT[v.craft]))return null;if(v.arc!==undefined&&typeof v.arc!=='boolean'||v.glide!==undefined&&v.glide!==true)return null;if(v.aerial!==undefined){const a=v.aerial;
  if(!a||a.version!==1||!Number.isInteger(a.index)||a.index<0||a.index>WIND_GATES.length||!Array.isArray(a.grades)||a.grades.length!==a.index||a.grades.some(g=>!['good','perfect','miss'].includes(g))||!Number.isFinite(a.burst)||a.burst<0||a.burst>1.0||!['good','perfect',null].includes(a.quality)||a.burst>0&&a.quality===null)return null;
  if(a.grades.some((g,i)=>g==='miss'?v.distance<=WIND_GATES[i]+25:v.distance<WIND_GATES[i]-40)||a.index<WIND_GATES.length&&v.distance>WIND_GATES[a.index]+25+3)return null;
  if(a.quality!==(a.grades.filter(g=>g!=='miss').at(-1)??null)||a.burst>0&&a.grades.at(-1)==='miss')return null;
 }
 if(v.route!==undefined){const r=v.route;
  if(!v.aerial||!r||r.version!==1||![null,'lift','dive'].includes(r.choice)||!Number.isFinite(r.remaining)||r.remaining<0||r.remaining>ROUTE_SECONDS||r.choice===null&&r.remaining!==0||r.choice!==null&&v.distance<FORK_START)return null;
 }
 const s=create(v.seed,v.levels,v.id,v.craft,v.pull,v.angle,v.arc,v.glide===true,v.aerial!==undefined,v.route!==undefined);if(v.aerial)s.aerial=JSON.parse(JSON.stringify(v.aerial));if(v.route)s.route={...v.route};for(const k of Object.keys(ranges))s[k]=v[k];for(const [k,max] of [['thermalTime',181],['liftTotal',4000]]){const a=v[k]??0;if(!Number.isFinite(a)||a<0||a>max)return null;s[k]=a} if(s.thermalTime>s.time+.001)return null;s.phase=v.phase;s.visited=[...v.visited];s.climbs=s.visited.length;return s}
export function empty(){return{version:1,coins:0,levels:levels(),flights:0,best:0,craft:0,unlocked:0,next:1,settled:0,checkpoint:null,last:null}}
export function readRecord(v){if(!v||![1,2,3].includes(v.version)||v.checkpoint?.aerial&&v.version<2||v.checkpoint?.route&&v.version!==3)return null;for(const k of['coins','flights','next','settled'])if(!Number.isInteger(v[k])||v[k]<(k==='next'?1:0)||v[k]>1e9)return null;if(v.settled>=v.next||!Number.isFinite(v.best)||v.best<0||v.best>50000||!v.levels||KEYS.some(k=>!Number.isInteger((k==='rider'?v.levels[k]??0:v.levels[k]))||(v.levels[k]??0)<0||(v.levels[k]??0)>MAX_LEVEL))return null;if(v.checkpoint!==null&&(!restore(v.checkpoint)||v.checkpoint.phase!=='flying'||v.checkpoint.id<=v.settled||v.checkpoint.id>=v.next))return null;const craft=v.craft??0,unlocked=v.unlocked??0;if(!Number.isInteger(craft)||!Number.isInteger(unlocked)||!CRAFT[craft]||!CRAFT[unlocked]||craft>unlocked||v.checkpoint&&(v.checkpoint.craft??0)>unlocked)return null;return{...empty(),version:v.version,craft,unlocked,coins:v.coins,levels:levels(v.levels),flights:v.flights,best:v.best,next:v.next,settled:v.settled,checkpoint:v.checkpoint?snapshot(restore(v.checkpoint)):null,last:v.last&&typeof v.last==='object'?v.last:null}}
export function choose(record,id){
 if(record.checkpoint||!Number.isInteger(id)||!CRAFT[id])return false;
 if(id>record.unlocked){const item=CRAFT[id];if(id!==record.unlocked+1||record.best<item.need||record.coins<item.fee)return false;record.coins-=item.fee;record.unlocked=id}
 record.craft=id;return true
}
export function buy(record,kind){const c=price(kind,record.levels[kind]);if(c===null||record.coins<c||record.checkpoint)return false;record.coins-=c;record.levels[kind]++;return true}
export function settle(record,run){if(run.phase!=='landed'||run.id<=record.settled||record.checkpoint?.id!==run.id||run.id>=record.next)return null;const coins=reward(run,record.flights===0);if(run.route)record.version=3;else if(run.aerial)record.version=Math.max(2,record.version);record.coins+=coins;record.flights++;record.best=Math.max(record.best,Math.floor(run.distance));record.settled=run.id;record.checkpoint=null;record.last={id:run.id,seed:run.seed,distance:Math.floor(run.distance),climbs:run.climbs,time:run.time,coins,starter:record.flights===1?30:0};return record.last}

// Short bounded game-world forecast. Same seed, launch and integration as the real run.
export function launchPreview(seed,upgrades,craft,power,angle){
 const r=create(seed,upgrades,1,craft,power,angle,true),points=[{x:0,h:r.altitude,lane:0}];
 for(let i=1;i<=72&&r.phase==='flying';i++){step(r);if(i%6===0)points.push({x:r.distance,h:r.altitude,lane:r.lane});}
 return points;
}
