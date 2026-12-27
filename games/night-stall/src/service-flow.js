// Authoritative Tour work: a dish exists only after an actor reaches a stove and cooks it.
// Drawing observes these actors; it cannot complete orders or create food.
(function(g){
'use strict';
const DT=1/60;
const spaces=new WeakMap,freeCells=new WeakMap,graphs=new WeakMap,placements=new WeakMap;
const active=s=>s.quality===3;
// The shelf is filled ahead of orders on a tour. The daily night keeps its rules, so scores of the same day stay comparable.
const ahead=s=>s.mode!=='daily';
const station=(s,id)=>s.stations.find(z=>String(z.uid)===String(id));
const front=z=>({x:z.x,y:Math.min(680,z.y+100)});
// A handoff must be reachable AND adjacent to the real customer, not merely the nearest point to a blocked offset.
function serving(s,c,a){
 const key=s.ops.flow.epoch+'|'+c.table.x+','+c.table.y;
 if(a.job?.serviceKey===key&&a.job?.servicePoint)return a.job.servicePoint;
 const points=[];for(let y=180;y<=820;y+=40)for(let x=180;x<=1100;x+=40){const q={x,y},d=dist(q,c.table);if(d>=35&&d<=100&&reachable(s,q))points.push(q);}
 const preferred={x:c.table.x-80,y:c.table.y};points.sort((p,q)=>(dist(p,preferred)+dist(p,a)*.01)-(dist(q,preferred)+dist(q,a)*.01));
 for(const q of points){const same=Math.floor(a.x/40)===Math.floor(q.x/40)&&Math.floor(a.y/40)===Math.floor(q.y/40);if(same||route(s,a,q).length){if(a.job){a.job.servicePoint=q;a.job.serviceKey=key;}return q;}}
 return null;
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// The same obstacle graph drives placement validation, work posts, entry and customer seats.
// Legacy dense saves retain every asset/coordinate; inaccessible equipment is visibly dormant until repaired.
const cellKey=p=>p.x+','+p.y,atCell=p=>({x:Math.floor(p.x/40)*40+20,y:Math.floor(p.y/40)*40+20});
function layoutGraph(s){
 const tag=topology(s),memo=graphs.get(s);if(memo?.tag===tag)return memo;
 const equipment=[...s.stations,...s.counters],open=new Map;
 for(let y=180;y<=820;y+=40)for(let x=180;x<=1100;x+=40){const p={x,y};if(!equipment.some(z=>Math.abs(x-z.x)<155&&y>z.y-55&&y<z.y+62))open.set(cellKey(p),p);}
 const unseen=new Set(open.keys()),groups=[];
 while(unseen.size){const first=unseen.values().next().value,keys=new Set([first]),points=[open.get(first)];unseen.delete(first);for(let i=0;i<points.length;i++){const p=points[i];for(const [dx,dy]of [[40,0],[-40,0],[0,40],[0,-40]]){const key=cellKey({x:p.x+dx,y:p.y+dy});if(unseen.delete(key)){keys.add(key);points.push(open.get(key));}}}if(points.some(p=>p.x===180||p.x===1100||p.y===180||p.y===820))groups.push({keys,points});}
 groups.sort((a,b)=>b.points.length-a.points.length);const main=groups[0]||{keys:new Set,points:[]},preferred={x:1100,y:820};
 const edges=main.points.filter(p=>p.x===180||p.x===1100||p.y===180||p.y===820).sort((a,b)=>dist(a,preferred)-dist(b,preferred)),entry=edges[0]||null;
 const outside=entry?entry.x===1100?{x:1400,y:entry.y}:entry.y===820?{x:entry.x,y:900}:entry.x===180?{x:-100,y:entry.y}:{x:entry.x,y:-100}:null;
 const post=z=>main.points.filter(p=>p.y>=z.y+60&&p.y<=z.y+145&&Math.abs(p.x-z.x)<=145&&dist(p,z)<=180).sort((a,b)=>dist(a,front(z))-dist(b,front(z)))[0]||null;
 const work=new Map,blockedStations=[];s.stations.forEach((z,i)=>{const id=String(z.uid||i+1),p=post(z);if(p)work.set(id,p);else blockedStations.push(id);});
 const blockedCounters=s.counters.map((z,i)=>post(z)?null:i).filter(i=>i!==null);
 const seats=[];for(const y of [660,740,820,580,500,420,340,260,180])for(const x of [220,460,700,940,1100])if(!(y===820&&x>=820)&&main.keys.has(cellKey({x,y}))&&equipment.every(z=>dist({x,y},z)>=170))seats.push({x,y});
 const blocked=[];for(let y=0;y<22;y++)for(let x=0;x<32;x++)if(!main.keys.has(cellKey({x:x*40+20,y:y*40+20})))blocked.push({x,y});
 const result={tag,equipment,...main,near:new Map,routes:new Map,entry,outside,work,blockedStations,blockedCounters,seats,seatKeys:new Set(seats.map(cellKey)),blocked,ok:!!entry&&!blockedStations.length&&!blockedCounters.length&&seats.length>=4};graphs.set(s,result);return result;
}
const runtimeGraph=s=>s.ops.flow?.graph||layoutGraph(s);
function reachable(s,p){return runtimeGraph(s).keys.has(cellKey(atCell(p)));}
function closestConnected(s,to){const graph=runtimeGraph(s),key=cellKey(to);if(graph.near.has(key))return graph.near.get(key);let best=null;for(const p of graph.points)if(!best||dist(p,to)<dist(best,to))best=p;if(graph.near.size>=512)graph.near.clear();graph.near.set(key,best);return best;}
// Bounded BFS on the exact connected service graph (including the visible front dining strip).
function route(s,from,to){
 const graph=runtimeGraph(s),a=atCell(from),b=atCell(to),start=cellKey(a),end=cellKey(b),key=start+'>'+end;if(start===end)return[];if(graph.routes.has(key))return graph.routes.get(key).map(p=>({...p}));
 if(!graph.keys.has(start)||!graph.keys.has(end))return[];const queue=[a],parents=new Map([[start,null]]);
 for(let i=0;i<queue.length&&!parents.has(end);i++){const p=queue[i];for(const [dx,dy]of [[0,-40],[-40,0],[40,0],[0,40]]){const n={x:p.x+dx,y:p.y+dy},id=cellKey(n);if(graph.keys.has(id)&&!parents.has(id)){parents.set(id,cellKey(p));queue.push(n);}}}
 const result=[];if(parents.has(end))for(let key=end;parents.get(key)!=null;key=parents.get(key)){const [x,y]=key.split(',').map(Number);result.push({x,y});}result.reverse();if(graph.routes.size>=512)graph.routes.clear();graph.routes.set(key,result);return result.map(p=>({...p}));
}
function workPoint(s,z){return z?runtimeGraph(s).work.get(String(z.uid||s.stations.indexOf(z)+1))||null:null;}
function availableStations(s){return s.stations.filter(z=>!!workPoint(s,z));}
function actorsSafe(s,graph){for(const a of [...(s.ops.flow?.actors||[]),...s.customers.map(c=>c.walker).filter(Boolean)])if(!a.entering&&!graph.keys.has(cellKey(atCell(a)))){const displaced=graph.equipment.some(z=>Math.abs(a.x-z.x)<155&&a.y>z.y-55&&a.y<z.y+62);if(!displaced||!graph.points.some(p=>dist(a,p)<=105))return false;}return true;}
function placement(s,item,q,kind='move'){
 if(!active(s))return true;const occupied=[...s.stations.filter(z=>!(kind==='move'&&z===item)),...s.counters.filter((z,i)=>!(kind==='counter'&&i===item))];if(occupied.some(z=>Math.abs(z.x-q.x)<230&&Math.abs(z.y-q.y)<100))return false;const before=layoutGraph(s),id=kind==='add'?'new':kind==='counter'?'c'+item:String(item.uid),key=[before.tag,id,q.x,q.y,kind].join('|');let memo=placements.get(s);if(!memo||memo.tag!==before.tag){memo={tag:before.tag,values:new Map};placements.set(s,memo);}if(memo.values.has(key)){const cached=memo.values.get(key);return cached.ok&&actorsSafe(s,cached.after);}
 let stations=s.stations,counters=s.counters;
 if(kind==='counterAdd')counters=[...s.counters,{...q}];
 else if(kind==='counter')counters=s.counters.map((z,i)=>i===item?{...z,...q}:z);
 else if(kind==='add')stations=[...s.stations,{id:item.id,uid:item.uid&&!s.stations.some(z=>z.uid===item.uid)?item.uid:Math.max(0,...s.stations.map(z=>z.uid||0))+1,...q}];
 else stations=s.stations.map(z=>z===item?{...z,...q}:z);
 const after=layoutGraph({...s,stations,counters,ops:{...s.ops,flow:null}});
 // Old layouts can be repaired incrementally, but new purchases cannot worsen or add to a blocked layout.
 const repair=kind!=='add'&&!before.ok&&after.entry&&after.points.length>=before.points.length&&after.seats.length>=before.seats.length&&after.blockedStations.length+after.blockedCounters.length<=before.blockedStations.length+before.blockedCounters.length&&[...before.work.keys()].every(id=>after.work.has(id));
 const ok=after.ok||!!repair;memo.values.set(key,{ok,after});return ok&&actorsSafe(s,after);
}
function freshLayout(s){
 if(!active(s))return s;const equipment=[...s.stations,...s.counters],overlap=equipment.some((a,i)=>equipment.slice(i+1).some(b=>Math.abs(a.x-b.x)<230&&Math.abs(a.y-b.y)<100));
 if(layoutGraph(s).ok&&!overlap)return s;
 const slots=[220,400,580].flatMap(y=>[220,460,700,940].map(x=>({x,y}))).filter(q=>s.counters.every(z=>Math.abs(q.x-z.x)>=230||Math.abs(q.y-z.y)>=100));
 let found=null;function choose(at,selected){if(found)return;if(selected.length===s.stations.length){const proposed=s.stations.map((z,i)=>({...z,...selected[i]}));if(layoutGraph({...s,stations:proposed}).ok)found=proposed;return;}for(let i=at;i<=slots.length-(s.stations.length-selected.length);i++){choose(i+1,[...selected,slots[i]]);if(found)return;}}choose(0,[]);if(found)s.stations=found;
 return s;
}
function prepare(s){
 const f=init(s),graph=layoutGraph(s);if(f.topology===graph.tag)return f;
 const first=!f.topology;f.topology=graph.tag;f.epoch++;f.blocked=graph.blocked;f.graph=graph;
 for(const a of f.actors){a.routeKey=null;if(!a.entering&&!graph.keys.has(cellKey(atCell(a)))){const p=closestConnected(s,a);if(p){if(first){a.x=p.x;a.y=p.y;}else a.evacuate=p;}}}
 for(const c of s.customers)if(c.walker&&!c.walker.entering&&!graph.keys.has(cellKey(atCell(c.walker))))c.walker.evacuate=closestConnected(s,c.walker);
 return f;
}
function init(s){
 if(s.ops.flow)return s.ops.flow;
 const ids=new Set;let next=Math.max(0,...s.stations.map(z=>Number.isSafeInteger(z.uid)?z.uid:0))+1;for(const z of s.stations){if(!Number.isSafeInteger(z.uid)||z.uid<1||ids.has(z.uid))z.uid=next++;ids.add(z.uid);}
 const a=s.player;Object.assign(a,{id:'owner',role:'owner',job:null,carry:null,steps:0});a.path=[];
 return s.ops.flow={actors:[a],nextDish:1,epoch:0,topology:'',ownerOrder:null,produced:0,delivered:0};
}
function free(s,p){const epoch=s.ops.flow?.topology||topology(s),isCell=p.x%40===20&&p.y%40===20,key=p.x+','+p.y;let memo=freeCells.get(s);if(!memo||memo.epoch!==epoch){memo={epoch,cells:new Map};freeCells.set(s,memo);}if(isCell&&memo.cells.has(key))return memo.cells.get(key);let ok=p.x>=160&&p.x<=1120&&p.y>=160&&p.y<=840;if(ok)for(const list of [s.stations,s.counters]){for(const z of list)if(Math.abs(p.x-z.x)<155&&p.y>z.y-55&&p.y<z.y+62){ok=false;break;}if(!ok)break;}if(isCell)memo.cells.set(key,ok);return ok;}
function topology(s){return [...s.stations,...s.counters].map(z=>[z.uid,z.x,z.y].join(',')).join(';');}
function grid(s){const out=[];for(let y=0;y<22;y++)for(let x=0;x<32;x++)if(!free(s,{x:x*40+20,y:y*40+20}))out.push({x,y});return out;}
function nearest(s,to){const t=s.ops.flow?.topology||topology(s);let memo=spaces.get(s);if(!memo||memo.t!==t){const points=[];for(let y=180;y<=820;y+=40)for(let x=180;x<=1100;x+=40)if(free(s,{x,y}))points.push({x,y});memo={t,points,cache:new Map};spaces.set(s,memo);}const key=to.x+','+to.y;if(memo.cache.has(key))return memo.cache.get(key);let best=null;for(const p of memo.points)if(!best||dist(p,to)<dist(best,to))best=p;if(memo.cache.size>256)memo.cache.clear();memo.cache.set(key,best);return best;}
function walk(s,a,to,api){
 if(a.entering){const entry=s.ops.flow.graph.entry;if(!entry)return false;const d=dist(a,entry),length=Math.min(d,DT*260);if(d){a.yaw=Math.atan2(entry.x-a.x,entry.y-a.y);a.x+=(entry.x-a.x)*length/d;a.y+=(entry.y-a.y)*length/d;}a.moving=length>0;a.steps+=length/70;if(d>length)return false;a.entering=false;a.routeKey=null;}
 const goal=closestConnected(s,to);if(!goal)return false;
 // A live furniture move may enclose somebody. Walk to the closest free edge before resuming any job.
 if(a.evacuate&&!reachable(s,a)){const d=dist(a,goal),length=Math.min(d,DT*230);if(d){a.x+=(goal.x-a.x)*length/d;a.y+=(goal.y-a.y)*length/d;}a.moving=length>0;a.steps+=length/70;return d<=length;}
 if(a.x===goal.x&&a.y===goal.y){a.moving=false;return true;}
 const key=goal.x+','+goal.y+'|'+s.ops.flow.epoch;
 if(a.routeKey!==key){a.path=route(s,a,goal);a.routeKey=key;if(!a.path.length&&Math.floor(a.x/40)===Math.floor(goal.x/40)&&Math.floor(a.y/40)===Math.floor(goal.y/40)&&dist(a,goal)>2)a.path=[{...goal}];}
 const before={x:a.x,y:a.y};let left=DT*(a.role==='cook'?230:260)*(s.plan==='compact'&&(a.carry||a.job?.phase==='toPickup')?4.25/3.35:1)*(1+.06*Math.min(30,s.lv.staff))*(1+api.effect(s,'staffSpeed'))*api.walkMultiplier(s);
 while(a.path.length&&left>0){const p=a.path[0],d=dist(a,p);if(d<=left){a.x=p.x;a.y=p.y;a.path.shift();left-=d;}else{a.x+=(p.x-a.x)*left/d;a.y+=(p.y-a.y)*left/d;left=0;}}
 a.moving=dist(before,a)>.001;a.steps+=dist(before,a)/70;if(a.moving)a.yaw=Math.atan2(a.x-before.x,a.y-before.y);return dist(a,goal)<2;
}
function cancel(s,a){if(a.job?.phase==='cooking'){const z=station(s,a.job.station);if(z)z.clock=0;}if(a.job?.dish){const q=s.ops.ready.find(q=>q.id===a.job.dish);if(q?.claim===a.id)delete q.claim;}a.job=null;a.path=[];a.routeKey=null;a.moving=false;}
function order(s,id,point){if(!active(s))return;const f=init(s),a=f.actors[0];cancel(s,a);f.ownerOrder=id==='balanced'?null:{kind:id,...(point?{point}:{} )};s.ops.errand=null;s.ops.errands=[];}
function guest(s,id){if(!active(s))return false;const f=init(s),o=s.ops;if(!s.customers.some(c=>c.id===id))return false;
 const list=o.errands||(o.errands=[]);if(o.errand?.id===id||list.includes(id)||list.length>=3)return false;
 if(!o.errand){cancel(s,f.actors[0]);f.ownerOrder=null;o.focus='balanced';o.errand={id};}else list.push(id);return true;
}
function customerSpot(s,c){
 if(c.table&&runtimeGraph(s).seatKeys.has(cellKey(c.table)))return c.table;
 const used=s.customers.filter(z=>z!==c&&z.table).map(z=>z.table),candidates=[];
 for(const p of runtimeGraph(s).seats)if(used.every(z=>dist(z,p)>95))candidates.push(p);
 // the big regular waits at one spot with a count over the head: nobody stands there or right behind, where the two would lie on each other
 const big=s.boss?closestConnected(s,{x:1100,y:420}):null,open=big?candidates.filter(p=>Math.abs(p.x-big.x)>110||p.y>big.y+60||p.y<big.y-180):candidates;
 c.table=open[0]||candidates[0]||null;return c.table;
}
function wanted(s,api){const list=s.customers.filter(c=>c.left>0&&c.table);
 if(s.ops.policy==='urgent')list.sort((a,b)=>a.left-b.left||a.id-b.id);
 if(s.ops.policy==='premium')list.sort((a,b)=>api.price(s,b.menu)-api.price(s,a.menu)||a.id-b.id);
 if(s.ops.policy==='sets')list.sort((a,b)=>b.original-a.original||a.id-b.id);
 if(s.boss&&!s.boss.done)for(const menu of s.boss.menus)if((s.boss.progress[menu]||0)<s.boss.need)list.push({id:'boss:'+menu,menu,table:closestConnected(s,{x:1100,y:420}),boss:true});
 if(s.boss&&!s.boss.done&&(s.served+s.ops.bossServes+1)%4===0)list.sort((a,b)=>Number(!!b.boss)-Number(!!a.boss));
 return list;
}
function claimed(s,id,a){return s.ops.flow.actors.some(b=>b!==a&&b.job?.customer===id);}
function available(s,menu){return s.ops.ready.find(q=>q.menu===menu&&!q.claim&&workPoint(s,station(s,q.station)));}
function stove(s,menu,a,forced){return s.stations.filter(z=>z.id===menu&&workPoint(s,z)&&(!forced||String(z.uid)===String(forced))&&!s.ops.flow.actors.some(b=>b!==a&&b.job?.station===z.uid&&['toCook','cooking'].includes(b.job.phase))).sort((x,y)=>dist(a,front(x))-dist(a,front(y)))[0];}
function assign(s,a,list,api){
 const f=s.ops.flow,o=s.ops;
 if(a.role==='owner'&&f.ownerOrder?.kind==='walk'){a.act='idle';walk(s,a,f.ownerOrder.point,api);return;}
 let role=a.role,exact=null;
 if(role==='owner'){
  if(o.errand){exact=list.find(c=>c.id===o.errand.id);if(!exact){o.errand=null;while(o.errands?.length&&!o.errand){const id=o.errands.shift();if(list.some(c=>c.id===id))o.errand={id};}exact=o.errand&&list.find(c=>c.id===o.errand.id);}}
  if(exact)role='full';else role=f.ownerOrder?.kind;
 }
 if(!['cook','service','full'].includes(role)){a.moving=false;a.act='idle';return;}
 if(a.carry){const c=(exact&&exact.menu===a.carry.menu&&!claimed(s,exact.id,a)?exact:null)||(exact?null:list.find(c=>c.menu===a.carry.menu&&!claimed(s,c.id,a)));if(c){a.job={phase:'toGuest',customer:c.id,menu:c.menu};return;}const original=station(s,a.carry.station),z=workPoint(s,original)?original:availableStations(s).find(z=>z.id===a.carry.menu);if(z)a.job={phase:'return',station:z.uid,menu:a.carry.menu};return;}
 const eligible=exact?[exact]:list;
 if(role==='service'||role==='full')for(const c of eligible){if(claimed(s,c.id,a))continue;const q=available(s,c.menu);if(q){q.claim=a.id;a.job={phase:'toPickup',customer:c.id,menu:c.menu,dish:q.id,station:q.station};return;}}
 if(role==='service')return;
 const full=()=>o.ready.length+f.actors.filter(z=>['toCook','cooking'].includes(z.job?.phase)).length>=api.displayCapacity(s);
 if(!ahead(s)&&full())return;
 const menuCounts={};for(const c of list)menuCounts[c.menu]=(menuCounts[c.menu]||0)+1;
 const seenMenus=new Set;for(const c of eligible){if(role==='cook'){if(seenMenus.has(c.menu))continue;seenMenus.add(c.menu);}if(role==='full'&&claimed(s,c.id,a))continue;
  const supply=o.ready.filter(q=>q.menu===c.menu).length+f.actors.filter(b=>b!==a&&(b.carry?.menu===c.menu||['toCook','cooking'].includes(b.job?.phase)&&b.job.menu===c.menu)).length;
  if(role==='cook'&&supply>=(menuCounts[c.menu]||0))continue;
  const z=stove(s,c.menu,a,role==='cook'&&a.role==='owner'?o.ownerStation:null);if(!z)continue;
  if(full()){const spare=o.ready.findIndex(q=>!q.claim&&o.ready.filter(x=>x.menu===q.menu).length>(menuCounts[q.menu]||0));if(spare<0)return;o.ready.splice(spare,1);}
  a.job={phase:'toCook',station:z.uid,menu:c.menu,...(role==='full'?{customer:c.id}:{} )};return;
 }
 // Nobody is waiting for a dish: a cook fills the free shelf slots for the next guests, the emptiest dish first.
 if(role==='cook'&&ahead(s)&&!full()){
  const made=id=>o.ready.filter(q=>q.menu===id).length+f.actors.filter(b=>b!==a&&['toCook','cooking'].includes(b.job?.phase)&&b.job.menu===id).length-(menuCounts[id]||0);
  const next=[...new Set(availableStations(s).map(z=>z.id))].map(id=>({id,n:made(id),z:stove(s,id,a,a.role==='owner'?o.ownerStation:null)})).filter(x=>x.z).sort((x,y)=>x.n-y.n)[0];
  if(next)a.job={phase:'toCook',station:next.z.uid,menu:next.id};
 }
}
function step(s,api){
 const f=prepare(s),o=s.ops;
 for(const role of ['cook','service'])for(let i=0;i<o.crew[role];i++)if(!f.actors.some(a=>a.id===role+i)){const p=f.graph.outside||{x:1400,y:820};f.actors.push({...p,entering:true,arriving:true,id:role+i,role,path:[],job:null,carry:null,steps:0});}
 // Customers walk to an unoccupied table. They never fetch food from a till.
 for(const c of s.customers){const p=customerSpot(s,c);if(!p){c.arrived=false;continue;}if(!c.walker)c.walker={...(f.graph.outside||{x:1400,y:820}),entering:true,path:[],role:'guest',steps:0};if(c.walker.evacuate){if(walk(s,c.walker,c.walker.evacuate,api))c.walker.evacuate=null;c.arrived=false;}else c.arrived=walk(s,c.walker,p,api);}
 const list=wanted(s,api);if(o.errand){const c=s.customers.find(c=>c.id===o.errand.id);if(c)c.left=Math.max(c.left,3);}
 o.ready=o.ready.filter(q=>station(s,q.station)&&s.time-q.at<(s.plan==='warm'?45:26));
 for(const a of f.actors){a.moving=false;a.act='idle';if(a.arriving){const rank=f.actors.indexOf(a)-1,target=closestConnected(s,{x:1100-rank*120,y:820});if(!target||!walk(s,a,target,api))continue;a.arriving=false;a.path=[];a.routeKey=null;}if(a.evacuate){if(walk(s,a,a.evacuate,api))a.evacuate=null;continue;}let j=a.job;
  if(j?.customer&&!list.some(c=>c.id===j.customer)){cancel(s,a);j=null;}
  if(!j){assign(s,a,list,api);j=a.job;if(!j)continue;}
  const z=station(s,j.station),c=list.find(c=>c.id===j.customer);
  if(['toCook','cooking','toPickup','return'].includes(j.phase)&&(!z||z.id!==j.menu||!workPoint(s,z))){cancel(s,a);continue;}
  if(j.phase==='toCook'){if(walk(s,a,workPoint(s,z),api)){j.phase='cooking';j.duration=Math.max(.55,api.menus.find(m=>m.id===j.menu).cook/(1+.15*s.lv.fire)/(1+api.effect(s,'menuCook',j.menu)));j.elapsed=0;j.stationAt={x:z.x,y:z.y};}continue;}
  if(j.phase==='cooking'){
   if(j.stationAt?.x!==z.x||j.stationAt?.y!==z.y||dist(a,workPoint(s,z))>2){j.phase='toCook';j.elapsed=0;z.clock=0;continue;}
   a.act='work';j.elapsed+=DT;z.clock=j.elapsed;
   if(j.elapsed+1e-9>=j.duration){if(!j.customer&&o.ready.length>=api.displayCapacity(s)){j.elapsed=j.duration;continue;}const q={id:f.nextDish++,menu:j.menu,station:z.uid,from:{x:z.x,y:z.y},at:s.time};f.produced++;z.clock=0;
    if(j.customer){a.carry=q;a.pickedAt=q.at;a.tray=[q.menu];a.job={phase:'toGuest',customer:j.customer,menu:j.menu};}else{o.ready.push(q);cancel(s,a);}}
   continue;
  }
  if(j.phase==='toPickup'){const q=o.ready.find(q=>q.id===j.dish&&q.claim===a.id);if(!q){cancel(s,a);continue;}
   if(walk(s,a,workPoint(s,z),api)){o.ready.splice(o.ready.indexOf(q),1);delete q.claim;a.carry=q;a.pickedAt=q.at;a.tray=[q.menu];a.job={phase:'toGuest',customer:j.customer,menu:j.menu};}continue;}
  if(j.phase==='return'){if(walk(s,a,workPoint(s,z),api)){if(a.carry){if(o.ready.length>=api.displayCapacity(s))continue;a.carry.station=z.uid;a.carry.from={x:z.x,y:z.y};o.ready.push(a.carry);}a.carry=null;a.tray=[];cancel(s,a);}continue;}
  if(j.phase==='toGuest'){
   if(!a.carry||a.carry.menu!==c?.menu){cancel(s,a);continue;}
   const point=serving(s,c,a);if(!point||!walk(s,a,point,api)||(!c.boss&&!c.arrived))continue;
   j.phase='handoff';j.elapsed=0;continue;
  }
  if(j.phase==='handoff'){
   const point=c&&serving(s,c,a);if(!a.carry||!c||!point||dist(a,point)>2||dist(a,c.table)>100||(!c.boss&&!c.arrived)){j.phase='toGuest';continue;}
   a.act='work';j.elapsed+=DT;if(j.elapsed<.3)continue;
   const before=s.revenue,ok=c.boss?api.bossProgress(s,j.menu):api.deliver(s,a,false,c);
   if(!ok){j.phase='toGuest';j.servicePoint=null;j.serviceKey=null;j.elapsed=0;continue;}
   if(ok){f.delivered++;if(c.boss){o.bossServes++;f.lastBossMenu=j.menu;}if(a.role==='owner'&&o.errand?.id===c.id){const tip=(s.revenue-before)*.2;s.revenue=api.cap(s.revenue+tip);s.coins=api.cap(s.coins+tip);const fx=s.fx.at(-1);if(fx?.who===c.id){fx.value+=tip;fx.heart=true;}o.cared=(o.cared||0)+1;}}
   a.carry=null;a.tray=[];cancel(s,a);
  }
 }
 const waiting=list.filter(c=>!c.boss);if(waiting.length){if(waiting.some(c=>o.ready.some(q=>q.menu===c.menu)))o.stalled.service+=DT;else o.stalled.cook+=DT;}
}
const api={active,init,prepare,freshLayout,layoutGraph,placement,closestConnected,workPoint,availableStations,reachable,step,order,guest,customerSpot,front,nearest,free};g.NSTServiceFlow=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
