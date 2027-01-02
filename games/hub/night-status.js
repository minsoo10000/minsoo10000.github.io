(function(root){const globalThis={};
(function(g){'use strict';const W=32,H=18,C=40,key=p=>p.x+','+p.y,d=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);function find(a,b,blocked=[]){a={x:Math.max(0,Math.min(31,Math.floor(a.x))),y:Math.max(0,Math.min(17,Math.floor(a.y)))};b={x:Math.max(0,Math.min(31,Math.floor(b.x))),y:Math.max(0,Math.min(17,Math.floor(b.y)))};const walls=new Set(blocked.map(key)),ok=p=>p.x>=0&&p.y>=0&&p.x<W&&p.y<H&&!walls.has(key(p));if(!ok(b)){let z=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(ok({x,y}))z.push({x,y});z.sort((x,y)=>d(x,b)-d(y,b)||d(x,a)-d(y,a));b=z[0];if(!b)return[];}const open=[{...a,g:0,f:d(a,b)}],cost=new Map([[key(a),0]]),parents=new Map;while(open.length){open.sort((x,y)=>x.f-y.f||x.y-y.y||x.x-y.x);let p=open.shift();if(key(p)===key(b)){let out=[],k=key(p);while(parents.has(k)){let[x,y]=k.split(',').map(Number);out.push({x:x*C+20,y:y*C+20});k=parents.get(k);}return out.reverse();}for(const[v,w]of[[0,-1],[-1,0],[1,0],[0,1]]){const n={x:p.x+v,y:p.y+w},k=key(n),q=p.g+1;if(!ok(n)||(cost.has(k)&&cost.get(k)<=q))continue;cost.set(k,q);parents.set(k,key(p));open.push({...n,g:q,f:q+d(n,b)});}}return[];}const cache=new Map;function route(a,b,blocked=[]){const k=[Math.floor(a.x),Math.floor(a.y),Math.floor(b.x),Math.floor(b.y),blocked.map(key).join(';')].join('|');if(cache.has(k))return cache.get(k).map(p=>({...p}));const result=find(a,b,blocked);if(cache.size>=512)cache.delete(cache.keys().next().value);cache.set(k,result.map(p=>({...p})));return result;}const api={route};g.NSTPath=api;if(typeof module!=='undefined')module.exports=api;})(globalThis);
(function(g){const menus=[{id:'odeng',cook:1.6,price:3,cost:0},{id:'tteok',cook:2.4,price:5,cost:40},{id:'pancake',cook:3,price:8,cost:0},{id:'punch',cook:1.2,price:4,cost:0},{id:'fishbun',cook:3.5,price:11,cost:0},{id:'potato',cook:4.5,price:15,cost:0},{id:'dumpling',cook:5,price:20,cost:0}],draftTargets=[49,61,97,119,158,206,263,333,835,1172,1507,1929,2422,2889,3433,4064,5057,5948,6974,8156,9207,10727,12048,13566,26016,30117,33734,37864,43674,50291,56200,62914,99237,110746,123788,141724,157968,176328,199556,224213,300029,342086,379369,407189,437569,469436,504195,529405];const targets=[49,78,85,90,133,191,230,524,818,1730,2467,5020,6124,7579,10525,16366,17352,19137,23625,41975,42814,44064,47928,78190,93288,105231,117163,122549,128952,134489,142131,144974,237781,256663,261796,271420,284771,290466,324243,436491,445221,454125,463208,472472,481921,491559,501390,618638];const cap=n=>Math.min(1e300,Number.isFinite(n)?Math.max(0,n):1e300),pow=(n,x)=>Math.exp(Math.min(Math.log(1e300),Math.log(n)*x));function target(n){return n<=48?targets[n-1]:cap(targets[47]*pow(1.06,n-48));}function cost(id,l){let a={taste:[30,1.22],fire:[25,1.2],sign:[35,1.22],tray:[20,1.26],staff:[150,3.2]}[id];return Math.round(cap(a[0]*pow(a[1],l)));}function korean(){try{return !!g.document&&g.document.documentElement.lang==='ko';}catch{return false;}}function compact(n){if(!Number.isFinite(n)||n<0)return '—';if(n<1000)return String(Math.floor(n));/* Korean counts in ten thousands, as the other games do; past 10^24 the letters go on */if(n<1e24&&korean()){if(n<9999.5)return Math.floor(n).toLocaleString('en-US');let u=1,q=n/1e4;while(q>=9999.5&&u<5){q/=1e4;u++;}const t=q>=999.5?Math.round(q).toLocaleString('en-US'):q.toFixed(q>=100?0:q>=10?1:2).replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');return t+['','만','억','조','경','해'][u];}let group=Math.floor(Math.log10(n)/3),base=n/Math.pow(1000,group);if(base>=999.5){group++;base=n/Math.pow(1000,group);}const tags=['','K','M','B','T'],q=group-5,suffix=group<5?tags[group]:String.fromCharCode(97+Math.floor(q/26))+String.fromCharCode(97+q%26),str=base.toFixed(base>=100?0:base>=10?1:2);return(str.includes('.')?str.replace(/0+$/,'').replace(/\.$/,''):str)+suffix;}const api={compact,menus,targets,draftTargets,target,cost,pow,cap};g.NSTEcon=api;if(typeof module!=='undefined')module.exports=api;})(globalThis);
(function(g){'use strict';
// Authored content only: no timers, storage, DOM, tuning or engine side effects.
const menuIds=['odeng','tteok','pancake','punch','fishbun','potato','dumpling'];
const i18n={ko:{},en:{}};
function words(key,ko,en){i18n.ko[key]=ko;i18n.en[key]=en;return key;}
const rule=(id,ko,en,data={})=>({id,key:words('rule.'+id,ko,en),...data});
const rules=[
 rule('basic','음식을 나르고 손님을 맞아요','Carry food and welcome guests'),
 rule('gulls','갈매기를 탭하거나 다가가서 쫓아요','Tap or approach gulls to chase them away',{steal:1}),
 rule('fireworks','불꽃이 터지면 손님이 몰려와요','Fireworks bring a rush of guests',{duration:20,arrivalMultiplier:2}),
 rule('sets','서로 다른 메뉴 세 개를 내면 세트 팁을 받아요','Serve three different dishes for a set tip',{distinctMenus:3,tipMultiplier:1.5}),
 rule('warmth','따뜻한 음식은 더 인기 있고 식혜는 조금 덜 팔려요','Warm dishes earn more; rice punch earns less',{warmMultiplier:1.3,coldMultiplier:.7,coldMenus:['punch']}),
 rule('twoQueues','계산대 두 곳에서 손님을 맞아요','Welcome guests at two counters',{counterCount:2})
];
const events=[
 {id:'rain',key:words('event.rain','비 오는 밤','Rainy night'),windows:[{start:0,duration:120}],arrivalMultiplier:.7,tipMultiplier:1.5},
 {id:'sailors',key:words('event.sailors','배가 들어오는 밤','A ship comes in'),windows:[{start:30,duration:30}],guestKind:'sailor'},
 {id:'doubleFireworks',key:words('event.doubleFireworks','두 번 터지는 불꽃','Double fireworks'),windows:[{start:30,duration:20},{start:80,duration:20}],arrivalMultiplier:2},
 {id:'mist',key:words('event.mist','안개 낀 밤','A misty night'),windows:[{start:0,duration:135}],visualOnly:true},
 {id:'blizzard',key:words('event.blizzard','눈보라가 몰아쳐요','Snow squalls'),windows:[{start:35,duration:20},{start:90,duration:20}],walkMultiplier:.75},
 {id:'meteors',key:words('event.meteors','별똥별의 동전 줄기','Meteor coin trails'),windows:[{start:20,duration:110}],coinTrails:true}
];
const bossSpecs=[
 ['goblin','대식가 도깨비','The hungry goblin',['odeng','tteok'],30,'portions'],
 ['gullCaptain','갈매기 대장','The gull captain',['pancake'],40,'portions'],
 ['fireworkMaker','불꽃 장인','The firework maker',['punch','pancake'],50,'portions'],
 ['mountainGrandma','산신령 할머니','Grandma of the mountain',['odeng','pancake','fishbun'],12,'sets'],
 ['snowKing','눈사람 왕','The snowman king',['potato'],45,'portions'],
 ['moonRabbit','달토끼 임금님','The moon rabbit king',menuIds.slice(),10,'allMenus']
];
const names=[['골목 시장','Alley Market'],['항구 부두','Harbor Pier'],['강변 불꽃','Riverside Fireworks'],['산사 가는 길','Temple Trail'],['눈 축제','Snow Festival'],['달 위의 장터','Moon Market']];
const addedMenu=['odeng','pancake','punch','fishbun','potato','dumpling'];
function positions(chapter){
 const ox=chapter%2?40:0,oy=chapter===3?40:0;
 const kitchen=[{x:380+ox,y:220},{x:540+ox,y:220},{x:700+ox,y:220},{x:860+ox,y:220},{x:380+ox,y:340+oy},{x:540+ox,y:340+oy},{x:700+ox,y:340+oy}];
 return {stations:menuIds.map((id,n)=>({id,...kitchen[n]})),counter:{x:740,y:460},counters:chapter===5?[{x:740,y:460},{x:980,y:500}]:[{x:740,y:460}],pad:{x:1060,y:620},player:{x:620,y:620},entrance:{x:100,y:500},blocked:[]};
}
const chapters=names.map((name,index)=>{let b=bossSpecs[index];return{id:index+1,nameKey:words('chapter.'+(index+1),...name),menu:addedMenu[index],rule:rules[index],event:events[index],boss:{id:b[0],key:words('boss.'+b[0],b[1],b[2]),menus:b[3],need:b[4],kind:b[5],revenueMultiplier:1.5,shards:10,bonusStars:1},positions:positions(index)};});
const rumors=[
 {id:'patience',rarity:'common',stat:'patience',amount:4,key:words('rumor.patience','손님 기다림 +4초','Guest patience +4s')},
 {id:'tray',rarity:'common',stat:'tray',amount:1,key:words('rumor.tray','쟁반 +1개','Tray capacity +1')},
 {id:'tteokPrice',rarity:'common',stat:'menuPrice',menu:'tteok',amount:.2,key:words('rumor.tteokPrice','떡볶이 가격 +20%','Rice cake price +20%')},
 {id:'odengFire',rarity:'common',stat:'menuCook',menu:'odeng',amount:.25,key:words('rumor.odengFire','어묵 조리 속도 +25%','Fish cake cooking speed +25%')},
 {id:'nextCash',rarity:'common',stat:'nextCoins',amount:.1,key:words('rumor.nextCash','다음 밤 시작 동전 +10%','Next night starting coins +10%')},
 {id:'staffSpeed',rarity:'rare',stat:'staffSpeed',amount:.2,key:words('rumor.staffSpeed','알바 속도 +20%','Helper speed +20%')},
 {id:'twoTip',rarity:'rare',stat:'multiOrderTip',amount:2,key:words('rumor.twoTip','두 개 이상 주문하면 팁 +2','Tips +2 on multi-item orders')},
 {id:'rush',rarity:'rare',stat:'rushSeconds',amount:15,key:words('rumor.rush','밤마다 15초 동안 손님이 몰려요','A 15s crowd of extra guests nightly')},
 {id:'padDiscount',rarity:'rare',stat:'padDiscount',amount:.1,key:words('rumor.padDiscount','발판 값 −10%','Upgrade pad prices −10%')},
 {id:'taste',rarity:'special',stat:'allPrice',amount:.12,key:words('rumor.taste','모든 가격 +12%','All dish prices +12%')},
 {id:'extraStation',rarity:'special',stat:'freeStation',amount:1,key:words('rumor.extraStation','조리대 하나 무료 추가','Add one free cooking station')},
 {id:'relight',rarity:'special',stat:'lantern',amount:1,fullLanternCoins:.3,key:words('rumor.relight','등불 하나 회복 · 가득 차면 동전 +30%','Restore one lantern; +30% coins if full')}
];
const cosmetics=[
 [10,'awning','차양','Awning'],[25,'lanterns','연등','Paper lanterns'],[45,'ownerHat','주인 모자','Owner hat'],[70,'signStyle','간판 글꼴','Sign style'],[100,'staffOutfit','알바 옷','Helper outfit'],[144,'goldStall','황금 포장마차','Golden stall']
].map(([stars,kind,ko,en])=>({stars,kind,key:words('cosmetic.'+kind,ko,en)}));
const rarityWeights={common:.7,rare:.25,special:.05};
function validNight(n){if(!Number.isSafeInteger(n)||n<1)throw new RangeError('night must be a positive safe integer');return n;}
function chapterFor(n){return chapters[Math.floor((validNight(n)-1)/8)%6];}
function eventFor(n){validNight(n);const chapter=chapterFor(n),within=(n-1)%8+1;if(within===8)return{type:'boss',chapter:chapter.id,boss:chapter.boss,cycle:Math.floor((n-1)/48)};if(within===4)return{type:'event',chapter:chapter.id,event:chapter.event};return null;}
function roll(rng){const value=rng();if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>=1)throw new RangeError('rng must return a finite number from 0 inclusive to 1 exclusive');return value;}
function pickRumor(rng){if(typeof rng!=='function')throw new TypeError('rng required');const r=roll(rng),rarity=r<.7?'common':r<.95?'rare':'special',pool=rumors.filter(x=>x.rarity===rarity);return pool[Math.floor(roll(rng)*pool.length)];}
function deepFreeze(x){for(const value of Object.values(x))if(value&&typeof value==='object'&&!Object.isFrozen(value))deepFreeze(value);return Object.freeze(x);}
const api={menuIds,chapters,rumors,cosmetics,i18n,rarityWeights,chapterFor,eventFor,pickRumor};deepFreeze(api);g.NSTContent=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);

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
 c.table=candidates[0]||null;return c.table;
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

(function(g){
'use strict';
const P=g.NSTPath||(typeof require==='function'?require('./path'):null);
const C=g.NSTEcon||(typeof require==='function'?require('./economy'):null);
const F=g.NSTServiceFlow||(typeof require==='function'?require('./service-flow'):null);
const D=g.NSTContent||(typeof require==='function'?require('./content'):null);
const DT=1/60,MAX=1e300,UPGRADES=['taste','fire','sign','tray','staff'];
const clone=x=>JSON.parse(JSON.stringify(x)),cap=C.cap;
const near=(a,b,r=47)=>Math.hypot(a.x-b.x,a.y-b.y)<r;
function rand(s){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng/4294967296;}
const effects=new WeakMap,chapters=new Map,events=new Map;
function effect(s,stat,menu){let memo=effects.get(s);if(!memo||memo.cards!==s.cards||memo.length!==s.cards.length){const sums={};for(const id of s.cards){const card=D.rumors.find(x=>x.id===id);if(!card)continue;const key=card.stat+(card.menu?'|'+card.menu:'');sums[key]=(sums[key]||0)+card.amount;}memo={cards:s.cards,length:s.cards.length,sums};effects.set(s,memo);}return (memo.sums[stat]||0)+(menu?memo.sums[stat+'|'+menu]||0:0);}
function chapter(n){const key=(n-1)%48+1;if(!chapters.has(key))chapters.set(key,D.chapterFor(key));return chapters.get(key);}
function eventFor(n){const key=(n-1)%48+1;if(!events.has(key))events.set(key,D.eventFor(key));return events.get(key);}
function nightEvent(s){const e=eventFor(s.night);return e?.type==='event'?e.event:null;}
function positions(n){if(n<=8)return{stations:[{id:'odeng',x:400,y:280},{id:'tteok',x:560,y:280}],counter:{x:760,y:400},counters:[{x:760,y:400}],player:{x:640,y:480},pad:{x:660,y:320}};return chapter(n).positions;}
function menusFor(n){const end=Math.min(6,Math.ceil(n/8));return C.menus.filter((m,i)=>i===0||i===1||i<=end).map(x=>x.id);}
function create(seed=1,night=1,meta={},context={}){
 const ch=chapter(night),pos=positions(night),opened=night<=8?['odeng']:menusFor(night);
 const boss=night%8===0?{id:ch.boss.id,menus:ch.boss.menus.slice(),need:Math.round(cap(ch.boss.need*C.pow(1.1,Math.floor((night-1)/48)))),kind:ch.boss.kind,served:0,done:false,progress:{}}:null;
 const state={v:1,...(context.quality===3?{serviceRules:2}:{}),quality:context.quality===3||(context.mode!=='daily'&&context.quality===2)?context.quality:1,plan:context.plan||null,input:{x:0,y:0},mode:context.mode||'tour',day:context.day||null,week:context.week||null,weekly:context.weekly||null,seed:seed>>>0,rng:seed>>>0,night,phase:'playing',frame:0,time:0,duration:night<=16?120:night<=32?135:150,revenue:0,coins:20+15*(meta.startCoins||0),served:0,lost:0,stars:0,lv:{taste:0,fire:0,sign:0,tray:0,staff:0},meta:{startCoins:0,sauce:0,regulars:0,arms:0,...meta},mastery:{},player:{...pos.player,path:[],tray:[]},upgradePad:{x:1140,y:660},purchase:null,stations:opened.map((id,i)=>({id,...(context.quality===3?{uid:i+1}:{}),...(pos.stations.find(x=>x.id===id)||pos.stations[0]),stock:6,clock:0})),counter:{...(context.quality===2&&context.mode!=='daily'&&night<=8?{x:700,y:400}:pos.counter)},counters:clone(context.quality===2&&context.mode!=='daily'&&night<=8?[{x:700,y:400}]:pos.counters),pad:{id:'tteok',...(context.quality===2&&context.mode!=='daily'&&night<=8?{x:500,y:600}:pos.pad),cost:40,hold:0},customers:[],spawn:0,premiumSpawn:6,nextId:1,tutorial:0,lanterns:3,cards:[],rumorChoice:null,helpers:[],boss,settled:false,ops:{crew:{cook:0,service:0},wages:0,policy:'fifo',speed:1,ready:[],service:0,stalled:{cook:0,service:0},parts:0,bossServes:0,worker:null,focus:'balanced',focusUntil:0},gulls:[],gullClock:10,bonusCoins:0,pickups:[],fx:[],lastSale:0};if(F.active(state))F.freshLayout(state);return state;
}
function capacity(s){return Math.max(1,Math.floor((s.quality===2?2:4)+(s.plan==='tray'?2:0)+s.lv.tray+(s.meta.arms||0)+effect(s,'tray')));}
// Deep pockets alone (15 coins on the first night) never carried a tour any further, so each level also adds 6% to prices.
function price(s,id){const def=C.menus.find(x=>x.id===id),ch=chapter(s.night),count=s.mastery[id]||0,mastery=count<100?0:1+Math.floor(Math.log(count/100)/Math.log(3));let warmth=ch.rule.id==='warmth'?(id==='punch'?.7:1.3):1;return cap(def.price*(1+.15*s.lv.taste)*C.pow(1.18,s.meta.sauce||0)*C.pow(1.06,s.meta.startCoins||0)*(1+effect(s,'allPrice'))*(1+effect(s,'menuPrice',id))*(1+.03*mastery)*warmth*(s.night===4?1.5:1)*(s.night>=49&&s.weekly?(id===s.weekly.menu?s.weekly.boost:s.weekly.other):1));}
function displayCapacity(s){return Math.min(64,2+s.lv.tray+(s.plan==='tray'?2:0)+Math.min(32,s.meta.arms||0)+effect(s,'tray'));}
function quote(s,id){const level=s.lv[id],value=C.cost(id,level),discount=Math.max(.1,1-effect(s,'padDiscount'));return Math.round(cap(value*discount));}
function approach(z){return{x:z.x,y:z.y+80};}
function managed(s){return s.quality===3;}
function quality(s){return s.quality===2;}
function drive(s,x,y){if(s.phase!=='playing')return;const n=Math.hypot(x,y);s.input={x:n>1?x/n:x,y:n>1?y/n:y};if(n){s.player.path=[];s.purchase=null;s.target=null;}}
function walkable(s,x,y){return x>=150&&x<=1150&&y>=150&&y<=670&&![...s.stations,...s.counters].some(z=>x>z.x-64&&x<z.x+64&&y>z.y+18&&y<z.y+55);}
function direct(s,dt,speed){const p=s.player,q=s.input||{x:0,y:0};for(const axis of ['x','y']){const value=p[axis]+q[axis]*dt*speed,point={x:p.x,y:p.y,[axis]:value};if(walkable(s,point.x,point.y))p[axis]=value;}p.facing=q.x<0?-1:q.x>0?1:p.facing||1;}
function context(s){const p=s.player,spots=[...s.stations.map(z=>({kind:'pick',id:z.id,...approach(z)})),...s.counters.map(z=>({kind:'serve',id:'counter',...approach(z)}))];if(!s.stations.some(z=>z.id==='tteok'))spots.push({kind:'open',id:'pad',x:s.pad.x,y:s.pad.y});return spots.filter(q=>near(p,q,q.kind==='open'?75:95)).sort((a,b)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(p.x-b.x,p.y-b.y))[0]||null;}
function action(s){const target=context(s);if(!quality(s))return{target,enabled:false,reason:'legacyAuto'};if(s.phase!=='playing'||!target)return{target:null,enabled:false,reason:'approach'};const p=s.player;if(target.kind==='pick'){const st=s.stations.find(z=>z.id===target.id&&z.x===target.x&&z.y+80===target.y);if(p.tray.length&&p.tray.every(id=>id===target.id))return{target,enabled:false,reason:'fullTray'};if(!st||st.stock+(st.reserve||0)<=0)return{target,enabled:false,reason:'cooking'};return{target,enabled:true,reason:p.tray.length?'exchange':'actionpick'};}if(target.kind==='serve'){if(!p.tray.length)return{target,enabled:false,reason:'needFood'};if(!s.customers.some(q=>p.tray.includes(q.menu)&&q.age>.2&&near(p,approach(s.counters[q.counter||0]),100))&&!(s.boss&&!s.boss.done&&p.tray.some(id=>s.boss.menus.includes(id))))return{target,enabled:false,reason:'waitingOrder'};}if(target.kind==='open'&&s.coins<40)return{target,enabled:false,reason:'actionopen'};return{target,enabled:true,reason:'action'+target.kind};}
function compactFirst(s){const first=s.stations.find(z=>z.id==='odeng');if(!first)return;const old={x:first.x,y:first.y},others=[...s.stations.filter(z=>z!==first),...s.counters],slots=[{x:500,y:480},{x:500,y:520},{x:460,y:480},{x:460,y:520}];for(const y of [220,380,540])for(const x of [220,400,580,760,940,1060])slots.push({x,y});const destination=slots.find(q=>{if(others.some(z=>Math.abs(q.x-z.x)<180&&Math.abs(q.y-z.y)<160))return false;first.x=q.x;first.y=q.y;const ok=walkable(s,q.x,q.y+80)&&P.route({x:s.player.x/40,y:s.player.y/40},{x:q.x/40,y:(q.y+80)/40}).length>0;first.x=old.x;first.y=old.y;return ok;});if(destination)Object.assign(first,destination);}

function interact(s){if(!quality(s)||s.phase!=='playing')return false;const hint=action(s);if(!hint.enabled)return false;const z=hint.target;s.player.actionAt=s.time;s.player.action=z.kind;if(z.kind==='pick'){const st=s.stations.find(q=>q.id===z.id&&q.x===z.x&&q.y+80===z.y),before=s.player.tray.length;if(before&&s.player.tray.every(id=>id===st.id))return false;pickUp(s,s.player,st);if(s.player.tray.length)s.player.pickedAt=s.time;s.tutorial=Math.max(1,s.tutorial);return s.player.tray.length>before||!!(before&&s.player.tray[0]===st.id);}if(z.kind==='serve')return deliver(s,s.player,true);if(z.kind==='open')return buy(s,'tteok');return false;}
function choosePlan(s,id){if(!(quality(s)||managed(s))||s.phase!=='result'||s.night!==1||s.plan||!['compact','warm','tray'].includes(id))return false;s.plan=id;return true;}
function point(s,x,y,snap=true){if(s.phase!=='playing')return;if(F.active(s)){F.order(s,'walk',{x,y});return;}s.purchase=null;s.input={x:0,y:0};if(quality(s)){const target=snap?[...s.stations,...s.counters].filter(z=>Math.hypot(x-z.x,y-z.y)<110).sort((a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y))[0]:null;if(target){const a=approach(target);x=a.x;y=a.y;}s.target={x,y};}for(let i=s.gulls.length-1;i>=0;i--)if(Math.hypot(x-s.gulls[i].x,y-s.gulls[i].y)<64)s.gulls.splice(i,1);const blocked=[];if(quality(s))for(let yy=0;yy<18;yy++)for(let xx=0;xx<32;xx++)if(!walkable(s,xx*40+20,yy*40+20))blocked.push({x:xx,y:yy});s.player.path=P.route({x:s.player.x/40,y:s.player.y/40},{x:x/40,y:y/40},blocked);}
function stationSpot(s){if(s.stations.length>=32||(managed(s)&&(s.stations.length+(s.layout?.stored.length||0)>=64||!identityAvailable(s))))return null;if(F.active(s))return LAYOUT_SLOTS.find(q=>layoutFree(s,q)&&F.placement(s,{id:s.stations[0].id},q,'add'))||null;if(managed(s)&&s.layout?.active)return LAYOUT_SLOTS.find(q=>layoutFree(s,q)&&(!F.active(s)||F.placement(s,{id:s.stations[0].id},q,'add')))||null;for(const y of [220,340,460,580])for(const x of [220,380,540,700,860,1020]){const q={x,y};if([...s.stations,...s.counters,s.pad,s.upgradePad].every(a=>Math.hypot(x-a.x,y-a.y)>=90)&&P.route({x:s.player.x/40,y:s.player.y/40},{x:x/40,y:y/40}).some(z=>near(z,q))&&(!F.active(s)||F.placement(s,{id:s.stations[0].id},q,'add')))return q;}return null;}
function ownedStations(s){return managed(s)?[...s.stations,...(s.layout?.stored||[])]:s.stations;}
function firstTteokSpot(s){if(ownedStations(s).some(x=>x.id==='tteok')||(managed(s)&&(s.layout?.unclaimed.includes('tteok')||s.stations.length>=32||ownedStations(s).length>=64||!identityAvailable(s))))return null;const q=managed(s)&&s.layout?.active?stationSpot(s):(positions(s.night).stations.find(x=>x.id==='tteok')||{x:560,y:280});return !q?null:!F.active(s)||F.placement(s,{id:'tteok'},q,'add')?q:stationSpot(s);}
function firstTteokQuote(s){return firstTteokSpot(s)?40:null;}
function stationQuote(s,id){const n=ownedStations(s).filter(x=>x.id===id).length;return n&&stationSpot(s)?Math.round(cap((id==='tteok'?120:90)*C.pow(1.6,n-1))):null;}
function command(s,id){if(s.phase!=='playing')return false;if(id.startsWith('station:')){const price=stationQuote(s,id.slice(8));if(price===null||s.coins<price)return false;point(s,s.upgradePad.x,s.upgradePad.y,false);s.purchase={id,hold:0};return true;}if(id.startsWith('upgrade:')){const key=id.slice(8);if(!UPGRADES.includes(key)||s.coins<quote(s,key))return false;point(s,s.upgradePad.x,s.upgradePad.y,false);s.purchase={id:key,hold:0};return true;}let z=id==='counter2'?s.counters[1]:id==='counter'?(s.counters[(s.customers.find(c=>s.player.tray.includes(c.menu))||{}).counter||0]||s.counter):id==='pad'?s.pad:id==='gull'?s.gulls[0]:s.stations.filter(x=>x.id===id).sort((a,b)=>(Number(b.stock+(b.reserve||0)>0)-Number(a.stock+(a.reserve||0)>0))||Math.hypot(a.x-s.player.x,a.y-s.player.y)-Math.hypot(b.x-s.player.x,b.y-s.player.y))[0];if(z){const a=quality(s)&&[...s.stations,...s.counters].includes(z)?approach(z):z;point(s,a.x,a.y,false);if(id==='pad'&&!quality(s))s.purchase={id:'tteok',hold:0};}return !!z;}
function move(p,dt,speed=230){let left=dt*speed;while(p.path.length&&left>0){let z=p.path[0],d=Math.hypot(z.x-p.x,z.y-p.y);if(d<=left){p.x=z.x;p.y=z.y;p.path.shift();left-=d;}else{p.x+=(z.x-p.x)*left/d;p.y+=(z.y-p.y)*left/d;left=0;}}}
function makeHelper(){return{x:780,y:580,path:[],tray:[]};}
function buy(s,id){const before=s.coins,ok=purchase(s,id);if(ok&&managed(s)&&(s.frame>0||s.phase==='result'))s.ops.equipmentSpend=cap((s.ops.equipmentSpend||0)+Math.max(0,before-s.coins));return ok;}
function purchase(s,id){if(!['playing','result'].includes(s.phase))return false;
 if(id==='tteok'){const z=firstTteokSpot(s);if(!z||s.coins<40)return false;s.coins-=40;s.stations.push({id,...(managed(s)?{uid:nextEquipmentId(s)}:{}),...z,stock:6+s.lv.tray,clock:0});return true;}
 if(id.startsWith('station:')){const menu=id.slice(8),cost=stationQuote(s,menu),spot=stationSpot(s);if(cost===null||!spot||s.coins<cost)return false;s.coins-=cost;s.stations.push({id:menu,...(managed(s)?{uid:nextEquipmentId(s)}:{}),...spot,stock:6+s.lv.tray,clock:0});return true;}
 if(!UPGRADES.includes(id))return false;if(managed(s)&&((id==='tray'&&displayCapacity(s)>=64)||(id==='staff'&&s.lv.staff>=20)))return false;const cost=quote(s,id);if(s.coins<cost||!Number.isSafeInteger(s.lv[id]+1))return false;s.coins=Math.max(0,s.coins-cost);s.lv[id]++;if(id==='staff'&&s.helpers.length<6)s.helpers.push(makeHelper());return true;
}
function pickUp(s,p,st){const n=capacity(s);if(p.tray.some(id=>id!==st.id)){for(const id of p.tray.filter(id=>id!==st.id)){const old=s.stations.find(x=>x.id===id);if(old){if(old.stock<6+s.lv.tray)old.stock++;else old.reserve=(old.reserve||0)+1;}}p.tray=p.tray.filter(id=>id===st.id);}let k=Math.min(st.stock+(st.reserve||0),Math.max(0,n-p.tray.length)),take=k,ready=Math.min(st.stock,k);st.stock-=ready;st.reserve=(st.reserve||0)-(k-ready);while(take-->0)p.tray.push(st.id);}
function targetOrder(s){const current=s.customers[0];return current?current.menu:(s.boss&&!s.boss.done?s.boss.menus.find(id=>(s.boss.progress[id]||0)<s.boss.need)||s.stations[0].id:s.stations[0].id);}
function bossProgress(s,id){if(!s.boss||s.boss.done||!s.boss.menus.includes(id))return false;const b=s.boss;b.progress[id]=(b.progress[id]||0)+1;if(b.kind==='portions')b.served=Object.values(b.progress).reduce((a,n)=>a+n,0);else b.served=Math.min(...b.menus.map(x=>b.progress[x]||0));b.done=b.served>=b.need;return true;}
function selectOrder(s,id){if(!quality(s)||!s.customers.some(q=>q.id===id))return false;s.selectedCustomer=id;const q=s.customers.find(q=>q.id===id);const co=s.counters[q.counter||0];point(s,co.x,co.y+80,false);return true;}
// On a tour a well filled shelf sells: the more dishes wait on it, the more the next one served brings. Each one adds a
// little less than the one before, up to SHELF_SALE. The daily night keeps its rules, so scores of one day stay comparable.
const SHELF_SALE=.25,SHELF_HALF=8;
// A guest with part of the order on the table stays at least this long for the next dish. Without it nobody who orders three
// different dishes is ever done on a busy night.
const NEXT_DISH=12;
function shelfBonus(s,n=s.ops.ready.length){return managed(s)&&s.mode!=='daily'?SHELF_SALE*n/(n+SHELF_HALF):0;}
function deliver(s,p,manual=false,exact=null){if(F.active(s)&&(!s.ops.flow?.actors.includes(p)||p.job?.phase!=='handoff'||!p.carry||p.job.customer!==exact?.id||p.carry.menu!==exact?.menu))return false;const list=s.selectedCustomer?[...s.customers.filter(q=>q.id===s.selectedCustomer),...s.customers.filter(q=>q.id!==s.selectedCustomer)]:s.customers;const chosen=list.find(c=>(!exact||c===exact)&&p.tray.includes(c.menu)&&c.age>.2&&near(p,F.active(s)?c.table:quality(s)&&manual?approach(s.counters[c.counter||0]):s.counters[c.counter||0],F.active(s)?105:quality(s)&&manual?100:47));const ci=s.customers.indexOf(chosen);if(ci>=0){const c=s.customers[ci],id=c.menu;p.tray.splice(p.tray.indexOf(id),1);const age=Math.max(0,s.time-(p.pickedAt??s.time)),fresh=quality(s)&&manual?Math.max(0,1-age/(s.plan==='warm'?36:14)):0,value=price(s,id)*(1+fresh*.25+(managed(s)&&s.plan==='warm'?.14*Math.max(0,1-age/28):0)+shelfBonus(s));if(quality(s)&&manual)s.freshSales=(s.freshSales||0)+(fresh>.5?1:0);s.revenue=cap(s.revenue+value);s.coins=cap(s.coins+value);s.mastery[id]=(s.mastery[id]||0)+1;s.lastSale=s.time;if(s.fx.length<30)s.fx.push({x:p.x,y:p.y-40,t:s.time,value,who:c.id});c.items.shift();c.menu=c.items[0];if(c.items.length&&managed(s)&&s.mode!=='daily')c.left=Math.max(c.left,NEXT_DISH);if(!c.items.length){s.customers.splice(ci,1);s.served++;if(c.set){const tip=value*.5;s.coins=cap(s.coins+tip);s.revenue=cap(s.revenue+tip);}if(c.original>1){s.coins=cap(s.coins+effect(s,'multiOrderTip'));s.revenue=cap(s.revenue+effect(s,'multiOrderTip'));}}s.tutorial=Math.max(2,s.tutorial);return true;}
 if(s.boss&&!s.boss.done){const i=p.tray.findIndex(id=>s.boss.menus.includes(id));if(i>=0){const id=p.tray.splice(i,1)[0];bossProgress(s,id);return true;}}return false;}
function arrivalMultiplier(s){const ch=chapter(s.night),ev=eventFor(s.night);let mult=1;if(ch.rule.id==='fireworks'&&s.time%50>=25&&s.time%50<45)mult*=2;if(effect(s,'rushSeconds')&&s.time>=50&&s.time<50+effect(s,'rushSeconds'))mult*=2;if(ev?.type==='event'){let e=ev.event;if(e.windows.some(w=>s.time>=w.start&&s.time<w.start+w.duration)){mult*=e.arrivalMultiplier||1;if(e.id==='sailors')mult*=2;}}return mult;}
function spawn(s,id){if(s.customers.length>=40)return;const ch=chapter(s.night),available=(F.active(s)?F.availableStations(s):s.stations).map(x=>x.id);if(!available.length||(id&&!available.includes(id)))return;let menu=id||available[Math.floor(rand(s)*available.length)],items=[menu],set=false;if(ch.rule.id==='sets'&&available.length>=3){items=available.slice().sort(()=>0).slice(-3);set=true;}else if(s.night>8){const count=s.night<=24?1+Math.floor(rand(s)*2):1+Math.floor(rand(s)*3);items=Array.from({length:count},()=>menu);}s.customers.push({id:s.nextId++,menu:items[0],items,original:items.length,set,counter:ch.rule.id==='twoQueues'?(rand(s)<.5?0:1):0,left:(s.night<=16?30:s.night<=32?27:25)+effect(s,'patience'),age:0});}
function walkMultiplier(s){const ev=eventFor(s.night);return ev?.type==='event'&&ev.event.walkMultiplier&&ev.event.windows.some(w=>s.time>=w.start&&s.time<w.start+w.duration)?ev.event.walkMultiplier:1;}
function end(s){s.phase='result';if(s.boss?.done){s.coins=cap(s.coins+s.revenue*.5);s.revenue=cap(s.revenue*1.5);}const t=goal(s);s.stars=s.revenue>=t*2.2?3:s.revenue>=t*1.5?2:s.revenue>=t?1:0;if(s.boss?.done)s.stars=Math.min(3,s.stars+1);if(!s.stars)s.lanterns=Math.max(0,s.lanterns-1);else if(s.night%8===0)s.lanterns=Math.min(3,s.lanterns+1);if((quality(s)||managed(s))&&s.night===1){s.rumorChoice=null;return;}s.rumorChoice=s.night===1?['taste','patience','tray']:[];while(s.rumorChoice.length<3){const id=D.pickRumor(()=>rand(s)).id;if(!s.rumorChoice.includes(id))s.rumorChoice.push(id);}}
// The opening shift can end on the player's terms once the existing sales target is secured.
function canCloseOpening(s){if(!managed(s)||s.mode!=='tour'||s.phase!=='playing'||s.time>=s.duration)return false;return s.night===1?s.time>=45&&s.revenue>=goal(s):s.time>=20&&s.revenue>=goal(s)*2.2&&(!s.boss||s.boss.done);}
function closeOpening(s){if(!canCloseOpening(s))return false;end(s);return true;}
// Physical travel replaces the old virtual delivery timer. The early curve is retuned (1.31 vs 1.62)
// so paid crews plus active owner work can still progress through the first district without resetting assets.
// Targets keep pace with a stall that is being improved. A first tour without permanent boosts ends about a quarter in;
// the boosts bought with moon shards carry later tours further, and the target keeps rising after night 48.
const GOAL={start:100,early:1.31,turn:11,late:1.12,boss:1.18,endless:1.06},LEGACY_GOAL={...GOAL,start:115,early:1.62};
// The daily night starts everyone alike, so its stars are set per market, not per tour.
const DAILY=[160,440,620,1450,1800,1850],WORK_DAILY=[70,90,110,140,180,200];
function goal(s){if(managed(s)&&s.mode==='daily')return (s.serviceRules===2?WORK_DAILY:DAILY)[Math.ceil(((s.night-1)%48+1)/8)-1];if(!managed(s)||s.night<=3)return C.target(s.night);const n=s.night,G=s.serviceRules===1?LEGACY_GOAL:GOAL;return Math.round(cap(G.start*C.pow(G.early,Math.min(n,G.turn)-4)*C.pow(G.late,Math.min(48,Math.max(n,G.turn))-G.turn)*(n%8===0?G.boss:1)*C.pow(G.endless,Math.max(0,n-48))));}
function hireQuote(s,role){return ['cook','service'].includes(role)?12+8*(s.ops.crew.cook+s.ops.crew.service):null;}
function hire(s,role){const cost=hireQuote(s,role),o=s.ops;if(!managed(s)||s.phase!=='playing'||cost===null||s.coins<cost||o.crew.cook+o.crew.service>=3)return false;s.coins-=cost;o.wages+=cost;o.crew[role]++;return true;}
function policy(s,id){if(!managed(s)||!['fifo','urgent','sets','premium'].includes(id))return false;s.ops.policy=id;return true;}
// The owner can help one station at a time. Assignment never grants money or changes Daily.
function focus(s,id,force=false){if(!managed(s)||s.phase!=='playing'||!['balanced','cook','service'].includes(id)||!force&&s.ops.focus===id)return false;if(F.active(s)){F.order(s,id);delete s.ops.ownerStation;delete s.ops.ownerCounter;}s.ops.focus=id;s.ops.focusUntil=0;s.ops.ownerCommand=(s.ops.ownerCommand||0)+1;delete s.ops.ownerPoint;return true;}
function bottleneck(s){if(!managed(s))return 'idle';const waiting=s.customers.filter(c=>c.age>.2);if(!waiting.length)return 'idle';return waiting.some(c=>s.ops.ready.some(q=>q.menu===c.menu))?'service':'cook';}
// The owner speeds up the side he stands on, unless he is away looking after a guest himself.
function post(s,side){const o=s.ops;if(o.errand)return 1;return o.focus===side?1.5:o.focus==='balanced'?1:.84;}
// Tap a guest and the owner fetches that order himself: cook it if it is not ready, carry it over, get a small tip.
const ERRANDS=3;
function errand(s,id){if(F.active(s))return F.guest(s,id);const o=s.ops;if(!managed(s)||s.phase!=='playing'||!s.customers.some(c=>c.id===id))return false;const list=o.errands||(o.errands=[]);if(o.errand?.id===id||list.includes(id)||list.length>=ERRANDS)return false;list.push(id);if(!o.errand)startErrand(s);return true;}
function startErrand(s,again=false){const o=s.ops;o.errand=null;while(o.errands?.length){const id=again?again:o.errands.shift(),c=s.customers.find(q=>q.id===id);again=false;if(!c)continue;const quick=1+.04*Math.min(25,s.lv.staff),ready=o.ready.findIndex(q=>q.menu===c.menu);let cook=0;if(ready>=0)o.ready.splice(ready,1);else{const z=s.stations.find(z=>z.id===c.menu&&z.stock>0);if(z)z.stock--;cook=(z?1.1:2.2)/(1+.06*Math.min(25,s.lv.fire));}o.errand={id,menu:c.menu,start:s.time,cook:s.time+cook,at:s.time+cook+1.5/quick};return;}}
function ownerStep(s){const o=s.ops,e=o.errand;if(!e)return;const c=s.customers.find(q=>q.id===e.id);if(!c||c.menu!==e.menu){startErrand(s);return;}c.left=Math.max(c.left,.5);if(s.time<e.at)return;const co=s.counters[c.counter||0],before=s.revenue;deliver(s,{...co,tray:[e.menu],pickedAt:s.time},false,c);const tip=(s.revenue-before)*.2;s.coins=cap(s.coins+tip);s.revenue=cap(s.revenue+tip);const last=s.fx.at(-1);if(last?.who===c.id){last.value+=tip;last.heart=true;}o.cared=(o.cared||0)+1;if(c.items.length){(o.errands||(o.errands=[])).unshift(c.id);}startErrand(s);}
function shoo(s,i){if(!managed(s)||s.phase!=='playing'||!s.gulls[i])return false;s.gulls.splice(i,1);return true;}
function grab(s,i){if(!managed(s)||s.phase!=='playing'||!s.pickups[i])return false;const q=s.pickups.splice(i,1)[0];s.coins=cap(s.coins+q.value);s.bonusCoins+=q.value;return true;}
// One button: spend what there is on what the stall needs most. Same prices and rules as buying one by one.
// Without a cook and a server nothing sells unless every guest is tapped, so the first helper on each side comes before any
// equipment (one each; more hands stay the player's choice, and nobody is hired for the last moments of a night).
const HIRE={cook:'hire-cook',service:'hire-service'};
// A third helper is only offered while guests are walking away or piling up, on the side that keeps them waiting. Somebody who
// lives by the one button otherwise never gets one, and that costs more nights than any equipment makes up for.
const crowded=s=>s.lost>s.served*.08||s.customers.length>=9;
function thirdHelper(s){const o=s.ops;if(s.mode==='daily'||s.night<2||!o.crew.cook||!o.crew.service||o.crew.cook+o.crew.service>=3||s.time<8||s.duration-s.time<30||!crowded(s))return [];const role=o.stalled.cook>=o.stalled.service?'cook':'service';return [{id:HIRE[role],role,cost:hireQuote(s,role),score:50}];}
function helperNeeds(s){if(s.phase!=='playing'||s.duration-s.time<20)return [];const third=thirdHelper(s);if(third.length)return third;return ['cook','service'].filter(role=>!s.ops.crew[role]&&hireQuote(s,role)!==null&&s.ops.crew.cook+s.ops.crew.service<3).map(role=>({id:HIRE[role],role,cost:hireQuote(s,role),score:99}));}
// The one button never spends tomorrow's opening wages (one cook, one server): an evening that starts with no helper and no
// money sells nothing. Between nights, and in the last moments of a night, that much stays in the purse.
const WAGES=12+20;
function spendable(s){return Math.max(0,s.coins-(s.phase==='result'||s.duration-s.time<20?WAGES:0));}
// With a helper on one side only, food piles up or never gets made. An owner who is just standing by takes the other side.
function cover(s){const o=s.ops;if(!managed(s)||s.phase!=='playing'||o.focus!=='balanced'||o.errand||!o.crew.cook===!o.crew.service)return false;return focus(s,o.crew.cook?'service':'cook',true);}
// What one more level brings, in per cent of a night's income. While every guest is served, faster hands bring nothing and only
// more guests, better food and a fuller shelf do; once guests walk away it is the other way round.
function worth(s,slow){
 if(s.mode==='daily')return {fire:slow==='cook'?1.5:.9,staff:.8,taste:1.35,tray:.75,sign:1};
 const lv=s.lv,busy=crowded(s);
 return {taste:15/(1+.15*lv.taste),sign:busy?.2:10/(1+.1*lv.sign),tray:100*(shelfBonus(s,displayCapacity(s)+1)-shelfBonus(s,displayCapacity(s))),fire:busy&&slow==='cook'?9:.5,staff:busy?6:1};
}
function shopping(s){const list=helperNeeds(s),flow=s.ops.stalled,slow=flow.cook>flow.service?'cook':'service',weight=worth(s,slow);if(!s.stations.some(x=>x.id==='tteok')&&firstTteokQuote(s)!=null)list.push({id:'tteok',cost:40,score:9});for(const id of UPGRADES){if((id==='tray'&&displayCapacity(s)>=64)||(id==='staff'&&s.lv.staff>=20))continue;const cost=quote(s,id);list.push({id,cost,score:weight[id]/cost});}return list.sort((a,b)=>b.score-a.score);}
function invest(s){const bought={};if(!managed(s)||!['playing','result'].includes(s.phase))return bought;for(let i=0;i<400;i++){const top=shopping(s).find(x=>x.cost<=(x.role?s.coins:spendable(s)));if(!top||!(top.role?hire(s,top.role):buy(s,top.id)))break;bought[top.id]=(bought[top.id]||0)+1;}return bought;}
function investPlan(s){const list=shopping(s),has=x=>x.role?s.coins:spendable(s),top=list.find(x=>x.cost<=has(x))||list.sort((a,b)=>a.cost-b.cost)[0];return top?{...top,ready:top.cost<=has(top),short:Math.max(0,top.cost-has(top))}:null;}
// Call back the same crew as last night, as far as the money goes.
function rehire(s,crew){let n=0;if(!managed(s)||!crew)return n;for(const role of ['service','cook'])for(let i=0;i<(crew[role]||0);i++)if(hire(s,role))n++;return n;}
function management(s){
 const o=s.ops, space=displayCapacity(s), waiting=s.customers.filter(c=>c.age>.2&&c.id!==o.errand?.id);
 if(o.policy==='urgent')waiting.sort((a,b)=>a.left-b.left||a.id-b.id);
 if(o.policy==='premium')waiting.sort((a,b)=>price(s,b.menu)-price(s,a.menu)||a.id-b.id);
 if(o.policy==='sets')waiting.sort((a,b)=>b.original-a.original||a.id-b.id);
 o.ready=o.ready.filter(q=>s.time-q.at<(s.plan==='warm'?45:26));
 const wanted={};for(const c of waiting)wanted[c.menu]=(wanted[c.menu]||0)+1;
 if(s.boss&&!s.boss.done)for(const menu of s.boss.menus)wanted[menu]=(wanted[menu]||0)+1;
 const have={};for(const q of o.ready)have[q.menu]=(have[q.menu]||0)+1;
 o.parts-=DT;
 if(o.parts<=0&&o.ready.length<space){
   const z=Object.keys(wanted).filter(id=>wanted[id]>(have[id]||0)).map(id=>s.stations.find(k=>k.id===id&&k.stock>0)).find(Boolean);
   if(z){z.stock--;o.ready.push({menu:z.id,at:s.time,...(s.layout?.active?{from:{x:z.x,y:z.y}}:{})});o.parts=2.9/(1+.65*o.crew.cook+.13*s.lv.fire)/post(s,'cook');}
 }
 if(waiting.length&&!waiting.some(c=>o.ready.some(q=>q.menu===c.menu)))o.stalled.cook+=DT;
 else if(waiting.length&&o.service>0)o.stalled.service+=DT;
 o.service=Math.max(0,o.service-DT);
 if(o.service>0)return;
 const bossSlot=s.boss&&!s.boss.done&&(s.served+o.bossServes+1)%4===0&&o.ready.some(q=>s.boss.menus.includes(q.menu)&&(s.boss.progress[q.menu]||0)<s.boss.need);const c=bossSlot?null:waiting.find(c=>o.ready.some(q=>q.menu===c.menu));
 if(c){const i=o.ready.findIndex(q=>q.menu===c.menu),q=o.ready.splice(i,1)[0];const co=s.counters[c.counter||0],z=s.stations.find(z=>z.id===q.menu)||s.stations[0];deliver(s,{...co,tray:[q.menu],pickedAt:q.at},false,c);o.worker={menu:q.menu,from:approach(z),to:approach(co),source:q.from||z,counter:co,at:s.time};}
 else if(s.boss&&!s.boss.done){const i=o.ready.findIndex(q=>s.boss.menus.includes(q.menu)&&(s.boss.progress[q.menu]||0)<s.boss.need);if(i<0)return;const q=o.ready.splice(i,1)[0];bossProgress(s,q.menu);o.bossServes++;o.worker={menu:q.menu,from:approach(s.stations.find(z=>z.id===q.menu)||s.stations[0]),to:approach(s.counter),source:q.from||s.stations.find(z=>z.id===q.menu)||s.stations[0],counter:s.counter,at:s.time};}
 else return;
 o.service=serviceInterval(s,o.worker?.source||s.stations[0],o.worker?.counter||s.counter);
}
function step(s){if(s.phase!=='playing')return;if(F.active(s))F.prepare(s);s.frame++;s.time=Math.min(s.duration,s.frame*DT);s.fx=s.fx.filter(x=>s.time-x.t<.8);const speed=230*walkMultiplier(s);if(quality(s)&&(s.input?.x||s.input?.y))direct(s,DT,speed);else if(!F.active(s))move(s.player,DT,speed);
 for(const st of s.stations){const m=C.menus.find(x=>x.id===st.id);if(!F.active(s)){st.clock+=DT*(1+.15*s.lv.fire+(managed(s)?.45*s.ops.crew.cook:0))*(1+effect(s,'menuCook',st.id));const made=Math.floor(st.clock/m.cook);if(made){st.clock%=m.cook;st.stock=Math.min(6+s.lv.tray,st.stock+made);}}if(!managed(s)&&!quality(s)&&near(s.player,st)){pickUp(s,s.player,st);s.tutorial=Math.max(1,s.tutorial);}}
 const interval=Math.max(.05,Math.max(.9,(managed(s)?3.15:4)*Math.pow(.965,s.night-1))/(1+.1*s.lv.sign)/C.pow(1.06,s.meta.regulars||0)/arrivalMultiplier(s));
 s.spawn-=DT;if(s.spawn<=0){s.spawn+=interval;spawn(s,s.night===1?'odeng':null);}
 if(s.night===1&&s.stations.some(x=>x.id==='tteok')){s.premiumSpawn-=DT;if(s.premiumSpawn<=0){s.premiumSpawn+=6;spawn(s,'tteok');}}
 for(const c of s.customers){c.left-=DT;c.age+=DT;}if(F.active(s))F.step(s,{price,effect,walkMultiplier,displayCapacity,menus:C.menus,deliver,bossProgress,cap});else if(managed(s)){ownerStep(s);management(s);}else if(!quality(s)&&s.counters.some(c=>near(s.player,c)))deliver(s,s.player);
 for(const h of (managed(s)?[]:s.helpers)){move(h,DT,speed*(1+.12*Math.max(0,s.lv.staff-6))*(1+effect(s,'staffSpeed')));if(h.path.length)continue;const kitchen=s.stations.find(st=>near(h,st));if(kitchen)pickUp(s,h,kitchen);if(h.tray.length&&s.counters.some(c=>near(h,c))){if(deliver(s,h))continue;const st=s.stations.find(x=>x.id===targetOrder(s))||s.stations[0];h.path=P.route({x:h.x/40,y:h.y/40},{x:st.x/40,y:st.y/40});}else{const dest=h.tray.length?s.counters[(s.customers.find(c=>h.tray.includes(c.menu))||{}).counter||0]:s.stations.find(x=>x.id===targetOrder(s))||s.stations[0];h.path=P.route({x:h.x/40,y:h.y/40},{x:dest.x/40,y:dest.y/40});}}

 for(let i=s.customers.length-1;i>=0;i--)if(s.customers[i].left<=0){s.customers.splice(i,1);s.lost++;}
 if(!managed(s)&&!quality(s)&&near(s.player,s.pad)&&!s.stations.some(x=>x.id==='tteok')&&s.coins>=40){s.pad.hold+=DT;if(s.pad.hold>=.6)buy(s,'tteok');}else s.pad.hold=0;if(s.purchase){const intent=s.purchase,where=intent.id==='tteok'?s.pad:s.upgradePad;if(near(s.player,where)){intent.hold+=DT;if(intent.hold+1e-9>=.6){buy(s,intent.id);s.purchase=null;}}else intent.hold=0;}
 if(chapter(s.night).rule.id==='gulls'){s.gullClock-=DT;if(s.gullClock<=0&&s.gulls.length<3){s.gullClock=12;const st=s.stations[Math.floor(rand(s)*s.stations.length)];s.gulls.push({x:st.x,y:st.y-40,age:0,menu:st.id});}for(let i=s.gulls.length-1;i>=0;i--){let bird=s.gulls[i];bird.age+=DT;if((managed(s)&&s.ops.focus==='balanced'&&bird.age>=1.5)||near(s.player,bird,80))s.gulls.splice(i,1);else if(bird.age>=4){const st=s.stations.find(x=>x.id===bird.menu);if(st)st.stock=Math.max(0,st.stock-1);s.gulls.splice(i,1);}}}
 const ev=eventFor(s.night);if(ev?.type==='event'&&ev.event.coinTrails&&s.frame%600===0){if(s.pickups.length<30)s.pickups.push({x:220+Math.floor(rand(s)*23)*40,y:380+Math.floor(rand(s)*5)*40,value:5});}
 for(let i=s.pickups.length-1;i>=0;i--)if((managed(s)&&s.ops.focus==='balanced')||near(s.player,s.pickups[i])){if(managed(s)&&s.fx.length<30)s.fx.push({x:s.counter.x,y:s.counter.y-40,t:s.time,value:s.pickups[i].value});s.coins=cap(s.coins+s.pickups[i].value);s.bonusCoins+=s.pickups[i].value;s.pickups.splice(i,1);}if(s.time>=s.duration)end(s);
}
function choose(s,id){if(s.phase!=='result'||!s.rumorChoice?.includes(id))return false;const card=D.rumors.find(x=>x.id===id);if(!card)return false;if(card.stat==='lantern'){if(s.lanterns<3)s.lanterns++;else s.coins=cap(s.coins*1.3);}else if(card.stat==='freeStation'){const st=s.stations[0],spots=[];for(const y of [340,460,580])for(const x of [220,380,540,700,860,1020])spots.push({x,y});const spot=managed(s)&&s.layout?.active?LAYOUT_SLOTS.find(q=>layoutFree(s,q)&&(!F.active(s)||F.placement(s,st,q,'add'))):spots.find(z=>[...s.stations,...s.counters,s.pad].every(q=>Math.hypot(z.x-q.x,z.y-q.y)>=90)&&(!F.active(s)||F.placement(s,st,z,'add')));if(spot&&s.stations.length<32&&s.stations.length+(s.layout?.stored.length||0)<64&&identityAvailable(s))s.stations.push({...st,...(managed(s)?{uid:nextEquipmentId(s)}:{}),...spot,stock:6+s.lv.tray,reserve:0,clock:0});else if(F.active(s)&&ownedStations(s).length<64&&identityAvailable(s)){ensureLayout(s);if(s.layout.stored.length<32)s.layout.stored.push({...st,uid:nextEquipmentId(s),stock:6+s.lv.tray,reserve:0,clock:0});else s.lv.fire++;}else s.lv.fire++;}else if(managed(s)&&card.stat==='tray'&&displayCapacity(s)>=64)s.coins=cap(s.coins+10);else s.cards.push(id);s.rumorChoice=null;return true;}

const LAYOUT_SLOTS=Object.freeze([220,400,580].flatMap(y=>[220,460,700,940].map(x=>Object.freeze({x,y}))));
function identityAvailable(s){return Math.max(s.layout?.next||0,s.stations.length+1,...s.stations.map(x=>(x.uid||0)+1),...(s.layout?.stored||[]).map(x=>x.uid+1))<999999;}
function nextEquipmentId(s){const current=Math.max(s.stations.length,...s.stations.map(x=>x.uid||0),...(s.layout?.stored||[]).map(x=>x.uid||0));const id=Math.max(current+1,s.layout?.next||1);if(s.layout)s.layout.next=id+1;return id;}
function equipment(s,id){if(!managed(s))return null;if(typeof id==='string'&&/^c[01]$/.test(id)){const index=Number(id.slice(1)),item=s.counters[index];return item?{id,index,item,counter:true,stored:false}:null;}const n=Number(id);if(!Number.isSafeInteger(n)||n<1)return null;let index=s.stations.findIndex((x,i)=>(x.uid||i+1)===n);if(index>=0)return{id:String(n),index,item:s.stations[index],counter:false,stored:false};index=(s.layout?.stored||[]).findIndex(x=>x.uid===n);return index<0?null:{id:String(n),index,item:s.layout.stored[index],counter:false,stored:true};}
function layoutFree(s,q,ignore=null){return [...s.stations.map((item,i)=>({item,id:String(item.uid||i+1)})),...s.counters.map((item,i)=>({item,id:'c'+i}))].every(x=>x.id===String(ignore)||Math.hypot(q.x-x.item.x,q.y-x.item.y)>=130);}
function ensureLayout(s){if(s.layout)return;s.stations.forEach((x,i)=>x.uid=x.uid||i+1);s.layout={v:1,active:false,core:s.stations.find(x=>x.id==='odeng')?.uid||s.stations[0].uid,next:Math.max(...s.stations.map(x=>x.uid))+1,stored:[],counters:clone(s.counters),unclaimed:[]};}
// Compatibility-only timer estimate for historical rules. Physical UI never presents it as a real travel ETA.
function serviceInterval(s,from=s.stations[0],counter=s.counter,forceLayout=false){const ratio=(forceLayout||s.layout?.active)?Math.max(.8,Math.min(1.25,Math.hypot(from.x-counter.x,from.y-counter.y)/380)):1;return Math.max(DT,(s.plan==='compact'?3.35:4.25)*ratio/(1+.70*s.ops.crew.service+.08*Math.min(20,s.lv.staff))/(1+effect(s,'staffSpeed'))/post(s,'service'));}
function servicePreview(s,from=s.stations[0],counter=s.counter,forceLayout=false){const view=s.phase==='result'?{...s,ops:{...s.ops,crew:{cook:0,service:0},focus:'balanced'}}:s;return serviceInterval(view,from,counter,forceLayout);}
function layoutQuote(s,id,slot){const e=equipment(s,id),q=LAYOUT_SLOTS[slot];if(!e||!Number.isInteger(slot)||!q)return{ok:false,reason:'invalid'};const before=e.counter?servicePreview(s,s.stations[0],e.item):servicePreview(s,e.item,s.counter),after=e.counter?servicePreview(s,s.stations[0],q,true):servicePreview(s,q,s.counter,true);if(s.mode==='daily'||!['playing','result'].includes(s.phase))return{ok:false,reason:'duringShift',before,after};if(!e.stored&&e.item.x===q.x&&e.item.y===q.y)return{ok:false,reason:'same',before,after};if(!layoutFree(s,q,e.stored?null:e.id))return{ok:false,reason:'occupied',before,after};if(e.stored&&s.stations.length>=32)return{ok:false,reason:'activeFull',before,after};if(F.active(s)&&!F.placement(s,e.counter?e.index:e.item,q,e.counter?'counter':e.stored?'add':'move'))return{ok:false,reason:'route',before,after};return{ok:true,reason:'free',before,after};}
function moveEquipment(s,id,slot){const q=layoutQuote(s,id,slot),e=equipment(s,id);if(!q.ok||!e||e.stored)return false;ensureLayout(s);Object.assign(e.item,LAYOUT_SLOTS[slot]);if(e.counter){s.layout.counters=clone(s.counters);s.counter=s.counters[0];}s.layout.active=true;return true;}
function storeReason(s,id){const e=equipment(s,id);if(!e||e.counter||e.stored)return'core';if(s.phase!=='result'&&s.frame!==0)return'duringShift';const coreIndex=Math.max(0,s.stations.findIndex(x=>x.id==='odeng')),core=s.layout?.core||s.stations[coreIndex].uid||coreIndex+1;if(Number(e.id)===core||s.stations.length<=1)return'core';if((s.layout?.stored.length||0)>=32)return'storageFull';if(s.phase==='playing'&&s.stations.filter(x=>x.id===e.item.id).length===1&&(s.customers.some(c=>c.items.includes(e.item.id))||(s.boss&&!s.boss.done&&s.boss.menus.includes(e.item.id))))return'orders';return null;}
function storeEquipment(s,id){if(storeReason(s,id))return false;const e=equipment(s,id);ensureLayout(s);s.layout.stored.push(clone(e.item));s.stations.splice(e.index,1);return true;}
function restoreEquipment(s,id,slot){const q=layoutQuote(s,id,slot),e=equipment(s,id);if(!q.ok||!e?.stored)return false;const item=s.layout.stored.splice(e.index,1)[0];Object.assign(item,LAYOUT_SLOTS[slot]);s.stations.push(item);s.layout.active=true;return true;}
function validLayout(v,s){const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),point=x=>obj(x)&&Number.isFinite(x.x)&&Number.isFinite(x.y)&&x.x>=0&&x.x<=1280&&x.y>=0&&x.y<=720,id=x=>Number.isSafeInteger(x)&&x>0&&x<1000000,finite=x=>Number.isFinite(x)&&x>=0&&x<=1e300;if(!obj(v))return false;const deferred=v.sharedQueues===true&&F.active(s)&&s.counters.length===2&&Array.isArray(v.counters)&&v.counters.length===1;if(v.sharedQueues!=null&&(typeof v.sharedQueues!=='boolean'||v.sharedQueues&&!deferred))return false;if(!obj(v)||v.v!==1||typeof v.active!=='boolean'||!id(v.core)||!id(v.next)||!Array.isArray(v.stored)||v.stored.length>32||!Array.isArray(v.counters)||(v.counters.length<(deferred?1:s.counters.length)||v.counters.length>2)||v.counters.some(x=>!point(x))||!Array.isArray(v.unclaimed)||v.unclaimed.length>7||new Set(v.unclaimed).size!==v.unclaimed.length||v.unclaimed.some(id=>!C.menus.some(m=>m.id===id)))return false;const all=[...s.stations,...v.stored];if(all.length>64||all.some(x=>!id(x.uid))||new Set(all.map(x=>x.uid)).size!==all.length||v.next<=Math.max(...all.map(x=>x.uid))||!s.stations.some(x=>x.uid===v.core))return false;if(v.stored.some(x=>!point(x)||!C.menus.some(m=>m.id===x.id)||!finite(x.stock)||!finite(x.clock)||(x.reserve!=null&&!finite(x.reserve))))return false;return !v.unclaimed.some(id=>all.some(x=>x.id===id));}
function carryLayout(s,n){const authoredCounters=clone(n.counters),unlocked=n.night<=8?['odeng']:menusFor(n.night),prior=new Set(ownedStations(s).map(x=>x.id));n.stations=s.stations.map(x=>({...x,stock:6+n.lv.tray,reserve:0,clock:0}));n.layout=clone(s.layout);n.layout.stored=n.layout.stored.map(x=>({...x,stock:6+n.lv.tray,reserve:0,clock:0}));n.counters=clone(n.layout.counters);while(n.counters.length<authoredCounters.length){const options=[...LAYOUT_SLOTS,...[180,300,420,540].flatMap(y=>[180,1060].map(x=>({x,y})))],spot=options.find(q=>layoutFree(n,q)&&(!F.active(n)||F.placement(n,n.counters.length,q,'counterAdd')));if(!spot){n.layout.sharedQueues=true;break;}n.counters.push({...spot});delete n.layout.sharedQueues;}if(n.counters.length>=authoredCounters.length)delete n.layout.sharedQueues;n.layout.counters=clone(n.counters);n.counter=n.counters[0];for(const id of unlocked){if(prior.has(id)||n.layout.unclaimed.includes(id))continue;if(n.stations.length+n.layout.stored.length>=64||!identityAvailable(n)){n.layout.unclaimed.push(id);continue;}const spot=LAYOUT_SLOTS.find(q=>layoutFree(n,q)&&(!F.active(n)||F.placement(n,{id},q,'add')));const item={id,uid:nextEquipmentId(n),...(spot||{x:220,y:220}),stock:6+n.lv.tray,clock:0};if(spot&&n.stations.length<32)n.stations.push(item);else if(n.layout.stored.length<32)n.layout.stored.push(item);else n.layout.unclaimed.push(id);}return n;}
function canClaimRecipe(s,id,slot){return !(!managed(s)||!s.layout?.unclaimed.includes(id)||(s.phase!=='result'&&s.frame!==0)||s.stations.length>=32||s.stations.length+s.layout.stored.length>=64||!identityAvailable(s)||!LAYOUT_SLOTS[slot]||!layoutFree(s,LAYOUT_SLOTS[slot])||(F.active(s)&&!F.placement(s,{id},LAYOUT_SLOTS[slot],'add')));}
function recipeSlot(s,id){return LAYOUT_SLOTS.findIndex((_,slot)=>canClaimRecipe(s,id,slot));}
function claimRecipe(s,id,slot){if(!canClaimRecipe(s,id,slot))return false;s.stations.push({id,uid:nextEquipmentId(s),...LAYOUT_SLOTS[slot],stock:6+s.lv.tray,clock:0});s.layout.unclaimed=s.layout.unclaimed.filter(x=>x!==id);s.layout.active=true;return true;}
function boundary(s){return{...(managed(s)?{serviceRules:s.serviceRules||2}:{}),quality:s.quality||1,plan:s.plan||null,mode:s.mode,day:s.day,week:s.week,weekly:s.weekly,night:s.night,seed:s.seed,coins:s.coins,lv:{...s.lv},meta:{...s.meta},mastery:{...s.mastery},cards:s.cards.slice(),lanterns:s.lanterns,stations:s.stations.map((x,i)=>({id:x.id,...(managed(s)?{uid:x.uid||i+1}:{}),x:x.x,y:x.y,stock:6+s.lv.tray,clock:0})),...(managed(s)&&s.layout?{layout:clone(s.layout)}:{}),...(managed(s)&&s.ops.crew.cook+s.ops.crew.service>0?{prepaid:{...s.ops.crew,wages:s.ops.wages}}:{})};}
function restore(v){const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),level=x=>Number.isSafeInteger(x)&&x>=0;if(!v||(v.serviceRules!=null&&![1,2].includes(v.serviceRules))||(v.quality!=null&&![1,2,3].includes(v.quality))||(v.quality===2&&v.mode==='daily')||(v.plan!=null&&!['compact','warm','tray'].includes(v.plan))||!Number.isInteger(v.seed)||v.seed<0||v.seed>4294967295||!obj(v.meta)||['startCoins','sauce','regulars','arms'].some(k=>!level(v.meta[k]))||(v.meta.shards!=null&&(!Number.isFinite(v.meta.shards)||v.meta.shards<0||v.meta.shards>MAX))||(v.mastery!=null&&(!obj(v.mastery)||Object.values(v.mastery).some(x=>!level(x))))||(v.mode!=null&&!['tour','daily'].includes(v.mode))||['day','week'].some(k=>v[k]!=null&&(typeof v[k]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v[k])))||(v.weekly!=null&&(!obj(v.weekly)||!C.menus.some(x=>x.id===v.weekly.menu)||![v.weekly.boost,v.weekly.other].every(n=>Number.isFinite(n)&&n>0&&n<=10)))||!Number.isSafeInteger(v.night)||v.night<1||!Number.isFinite(v.coins)||v.coins<0||v.coins>MAX||!Number.isInteger(v.lanterns)||v.lanterns<1||v.lanterns>3||!v.lv||!Array.isArray(v.cards)||!Array.isArray(v.stations)||v.stations.length>32||v.cards.length>10000||v.cards.some(id=>!D.rumors.some(x=>x.id===id)))return null;for(const key of UPGRADES)if(!Number.isSafeInteger(v.lv[key])||v.lv[key]<0)return null;const s=create(v.seed,v.night,v.meta,{quality:v.quality,plan:v.plan,mode:v.mode,day:v.day,week:v.week,weekly:v.weekly});s.coins=v.coins;s.lv={...v.lv};s.cards=v.cards.slice();s.lanterns=v.lanterns;s.mastery=v.mastery&&typeof v.mastery==='object'?{...v.mastery}:{};s.stations=v.stations.filter(x=>C.menus.some(m=>m.id===x.id)).map((x,i)=>({id:x.id,...(managed(s)?{uid:x.uid||i+1}:{}),x:x.x,y:x.y,stock:6+s.lv.tray,clock:0}));if(!s.stations.length||s.stations.some(x=>!Number.isFinite(x.x)||!Number.isFinite(x.y)||x.x<0||x.x>1280||x.y<0||x.y>720))return null;if(v.prepaid!=null){const p=v.prepaid,n=p&&p.cook+p.service;if(!managed(s)||!p||typeof p!=='object'||Array.isArray(p)||!['cook','service'].every(k=>Number.isInteger(p[k])&&p[k]>=0&&p[k]<=3)||n>3||p.wages!==[0,12,32,60][n])return null;s.ops.crew={cook:p.cook,service:p.service};s.ops.wages=p.wages;}if(managed(s)&&v.layout==null){const seen=new Set;let next=1;for(const item of s.stations){if(!Number.isSafeInteger(item.uid)||item.uid<1||item.uid>=999999||seen.has(item.uid)){while(seen.has(next))next++;item.uid=next;}seen.add(item.uid);}}if(v.layout!=null){if(v.stations.some(x=>!Number.isSafeInteger(x.uid)||x.uid<1))return null;if(!managed(s)||!validLayout(v.layout,s))return null;s.layout=clone(v.layout);s.counters=clone(s.layout.counters);s.counter=s.counters[0];}s.helpers=Array.from({length:Math.min(6,s.lv.staff)},makeHelper);return s;}
function next(s){if(s.phase!=='result'||!s.lanterns||s.rumorChoice)return null;if(F.active(s)&&!s.layout)ensureLayout(s);let night=s.night===48&&!s.stars?48:s.night+1,n=create(s.seed+1,night,s.meta,{quality:s.quality,plan:s.plan,mode:s.mode,day:s.day,week:s.week,weekly:s.weekly});n.coins=cap(s.coins*(1+effect(s,'nextCoins')));n.lv={...s.lv};n.cards=s.cards.slice();n.lanterns=s.lanterns;n.mastery={...s.mastery};if(!(managed(s)&&s.layout)){if(chapter(night).id===chapter(s.night).id)n.stations=s.stations.map(x=>({...x,stock:6+n.lv.tray,clock:0}));else{const counts={};for(const old of s.stations)counts[old.id]=(counts[old.id]||0)+1;for(const [id,count]of Object.entries(counts)){let have=n.stations.filter(x=>x.id===id).length;while(have<count&&n.stations.length<32){const authored=positions(night).stations.find(x=>x.id===id),spots=[];if(authored)spots.push(authored);for(const y of [220,340,460,580])for(const x of [220,380,540,700,860,1020])spots.push({x,y});const spot=spots.find(z=>[...n.stations,...n.counters,n.pad].every(q=>Math.hypot(z.x-q.x,z.y-q.y)>=90));if(!spot){n.lv.fire+=count-have;break;}n.stations.push({id,...spot,stock:6+n.lv.tray,clock:0});have++;}if(have<count&&n.stations.length>=32)n.lv.fire+=count-have;}}}if(quality(n)&&n.plan==='compact'&&n.night===2)compactFirst(n);if(managed(s)&&s.layout)carryLayout(s,n);n.helpers=Array.from({length:Math.min(6,n.lv.staff)},makeHelper);return n;}
function records(stats,s){return s.mode==='tour'?{...stats,maxReached:Math.max(stats.maxReached||0,s.night),maxEndlessPassed:Math.max(stats.maxEndlessPassed||0,s.night>48&&s.stars?s.night:0)}:stats;}
function settlement(s,discovered=[]){const ch=chapter(s.night).id,isNew=!!s.stars&&!discovered.includes(ch);return{reward:s.stars*2+(s.boss?.done?10:0)+(s.night>48&&s.stars?Math.floor((s.night-48)/4):0)+(isNew?5:0),discovered:isNew?[...discovered,ch]:discovered.slice(),mastery:{...s.mastery}};}
function clock(s){let acc=0;return dt=>{acc+=Math.max(0,dt);while(acc+1e-10>=DT){step(s);acc-=DT;}};}
const api={create,managed,shelfBonus,nightEvent,errand,shoo,grab,invest,investPlan,spendable,WAGES,cover,rehire,canCloseOpening,closeOpening,layoutFree,equipment,layoutQuote,moveEquipment,storeReason,storeEquipment,restoreEquipment,claimRecipe,recipeSlot,serviceInterval,servicePreview,layoutSlots:LAYOUT_SLOTS,focus,bottleneck,goal,hire,hireQuote,policy,action,selectOrder,drive,interact,context,choosePlan,walkable,point,command,buy,step,clock,DT,choose,next,boundary,restore,capacity,displayCapacity,price,quote,effect,chapter,targetOrder,settlement,stationQuote,firstTteokQuote,records};g.NSTEngine=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);

(function(g){
'use strict';
const KEY='nst.save';
const finite=n=>Number.isFinite(n)&&n>=0&&n<=1e300;
const level=n=>Number.isSafeInteger(n)&&n>=0;
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
function valid(s,validateTour){
 if(!object(s)||s.v!==1||!object(s.stats)||!finite(s.stats.best)||!level(s.stats.nights)||['maxReached','maxEndlessPassed'].some(k=>s.stats[k]!=null&&!level(s.stats[k]))||(s.stats.maxEndlessPassed||0)>(s.stats.maxReached||0)||(s.stats.maxEndlessPassed>0&&s.stats.maxEndlessPassed<49))return false;
 if(s.lang!=null&&!['ko','en'].includes(s.lang))return false;
 if(s.meta){if(!object(s.meta)||!finite(s.meta.shards)||!object(s.meta.lv))return false;for(const k of ['startCoins','sauce','regulars','arms'])if(!level(s.meta.lv[k]))return false;if(s.meta.coupons!=null&&!level(s.meta.coupons))return false;if(s.meta.mastery&&!object(s.meta.mastery))return false;if(s.meta.mastery&&Object.values(s.meta.mastery).some(v=>!level(v)))return false;}
 if(s.stars&&(!Array.isArray(s.stars)||s.stars.length>48||s.stars.some(n=>!Number.isInteger(n)||n<0||n>3)))return false;
 if(s.discovered&&(!Array.isArray(s.discovered)||s.discovered.some(n=>!Number.isInteger(n)||n<1||n>6)))return false;
 if(s.settings&&!object(s.settings))return false;if(s.cosmetics&&(!object(s.cosmetics)||Object.entries(s.cosmetics).some(([k,v])=>!['awning','lanterns','ownerHat','signStyle','staffOutfit','goldStall'].includes(k)||typeof v!=='boolean')))return false;
 if(s.daily){if(!object(s.daily))return false;for(const k of ['claimed','completed','adDays'])if(s.daily[k]&&(!Array.isArray(s.daily[k])||s.daily[k].length>366||s.daily[k].some(x=>typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))))return false;if(s.daily.best&&(!object(s.daily.best)||Object.values(s.daily.best).some(x=>!finite(x))))return false;if(s.daily.bestWork&&(!object(s.daily.bestWork)||Object.keys(s.daily.bestWork).length>31||Object.entries(s.daily.bestWork).some(([day,score])=>!/^\d{4}-\d{2}-\d{2}$/.test(day)||!finite(score))))return false;}
 if(s.adUsed&&(!object(s.adUsed)||!Array.isArray(s.adUsed.claims)||s.adUsed.claims.length>500||s.adUsed.claims.some(x=>typeof x!=='string')))return false;
 if(validateTour){if(s.tour&&!validateTour(s.tour))return false;for(const k of ['pending','dailyPending'])if(s[k]){const p=s[k];if(!object(p)||!p.tour||!validateTour({...p.tour,lanterns:Math.max(1,p.tour.lanterns)})||![p.revenue,p.served,p.lost,p.stars].every(finite)||p.stars>3)return false;if(p.equipmentSpend!=null&&!finite(p.equipmentSpend))return false;if(p.wait!=null&&(!object(p.wait)||!['cook','service'].every(k=>Number.isFinite(p.wait[k])&&p.wait[k]>=0&&p.wait[k]<=150)))return false;if(p.rumorChoice!=null&&(!Array.isArray(p.rumorChoice)||p.rumorChoice.length>3||p.rumorChoice.some(id=>typeof id!=='string'||!globalThis.NSTContent?.rumors.some(r=>r.id===id))))return false;if(p.boss!=null&&(!object(p.boss)||typeof p.boss.done!=='boolean'||!object(p.boss.progress)||Object.values(p.boss.progress).some(n=>!finite(n))||!Array.isArray(p.boss.menus)||p.boss.menus.some(id=>!['odeng','tteok','pancake','punch','fishbun','potato','dumpling'].includes(id))||!finite(p.boss.need)||!finite(p.boss.served)))return false;}}
 return true;
}
function blank(raw=null,blocked=false){return{v:1,lang:null,stats:{nights:0,best:0},raw,blocked};}
function read(storage,validateTour){let raw=null;try{raw=storage.getItem(KEY);if(!raw)return blank();if(raw.length>1000000)throw Error('oversize');let s=JSON.parse(raw);if(s.v===0){s={...s,v:1,stats:{nights:level(s.nights)?s.nights:0,best:finite(s.best)?s.best:0}};}if(!valid(s,validateTour))throw Error('invalid');return{...s,raw};}catch{try{const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object'&&'v' in parsed&&![0,1].includes(parsed.v))return blank(raw,true);}catch{}try{const backup=storage.getItem(KEY+'.bak');if(backup&&backup.length<=1000000){const b=JSON.parse(backup);if(valid(b,validateTour))return{...b,raw,blocked:true,recovered:true,recoveryRaw:backup};}}catch{}return blank(raw,true);}}
function write(storage,s){if(s.blocked)return false;try{if(storage.getItem(KEY)!==s.raw){s.blocked=true;return false;}const v={...s};delete v.raw;delete v.blocked;const raw=JSON.stringify(v);if(raw.length>20000||!valid(v)){s.blocked=true;return false;}if(s.raw){try{const old=JSON.parse(s.raw);if(valid(old))storage.setItem(KEY+'.bak',s.raw);}catch{}}storage.setItem(KEY,raw);s.raw=raw;return true;}catch{s.blocked=true;return false;}}
function recover(storage,s,validateTour){if(!s.recovered||!s.recoveryRaw)return false;try{if(storage.getItem(KEY)!==s.raw||storage.getItem(KEY+'.bak')!==s.recoveryRaw)return false;const backup=JSON.parse(s.recoveryRaw);if(!valid(backup,validateTour))return false;const broken=storage.getItem(KEY+'.broken');if(broken!=null&&broken!==s.raw)return false;if(s.raw!=null)storage.setItem(KEY+'.broken',s.raw);storage.setItem(KEY,s.recoveryRaw);return true;}catch{return false;}}
const api={KEY,read,write,valid,recover};g.NSTSave=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);

// Read-only display and import validation. Restore decisions never use a display badge as validity.
const NightStatus={best(get){try{if(this.inspect(get)!=='localFound')return 0;const raw=get('nst.director.save')??get('nst.management.save')??get('nst.save');const s=JSON.parse(raw);return globalThis.NSTSave.valid(s,globalThis.NSTEngine.restore)&&Number.isSafeInteger(s.stats.maxReached)&&s.stats.maxReached>0?s.stats.maxReached:0;}catch{return 0;}},inspect(get){
 try {
  const current=get('nst.director.save');
  const primary=current??get('nst.management.save')??get('nst.save');
  if(primary==null)return 'localNone';
  if(!primary)return 'localUnavailable';
  if(primary.length>1000000)return 'localUnavailable';
  const value=JSON.parse(primary);
  if(value&&value.v!=null&&![0,1].includes(value.v))return 'localUnavailable';
  const adapted={getItem(k){if(k==='nst.save')return primary;const suffix=k.slice('nst.save'.length);return get('nst.director.save'+suffix)??(current==null?(get('nst.management.save'+suffix)??get(k)):null);}};
  const s=globalThis.NSTSave.read(adapted,globalThis.NSTEngine.restore);
  if(s.blocked)return 'localUnavailable';
  const progress=s.tour||s.pending||s.dailyPending||s.stats.nights>0||s.stats.best>0||s.stats.maxReached>0||s.stars?.some(n=>n>0)||s.daily?.completed?.length||s.daily?.claimed?.length||s.meta?.shards>0||Object.values(s.meta?.lv||{}).some(n=>n>0);
  return progress?'localFound':'localNone';
 }catch{return 'localUnavailable';}
}};

// Pure import planning: the Hub owns writes; existing game/backup slots are never removed here.
const nightPrimary=['nst.director.save','nst.management.save','nst.save'];
const nightSlots=nightPrimary.flatMap(k=>[k,k+'.bak',k+'.broken']);
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const meaningful=v=>v!=null&&v!==false&&v!==0&&v!==''&&(!Array.isArray(v)||v.length>0)&&(!object(v)||Object.keys(v).length>0);
const extra=(v,known)=>object(v)&&Object.keys(v).some(k=>!known.includes(k));
function importInfo(raw){
 if(typeof raw!=='string'||!raw)return{valid:false,progress:false,preserve:false,future:false};
 // Above the supported limit, the version is UNKNOWN, not known to be old/corrupt.
 if(raw.length>1000000)return{valid:false,progress:false,preserve:true,future:null,uninterpretable:true};
 let value;try{value=JSON.parse(raw);}catch{return{valid:false,progress:false,preserve:false,future:false};}
 const future=object(value)&&value.v!=null&&![0,1].includes(value.v);
 if(future)return{valid:false,progress:false,preserve:true,future:true};
 const s=globalThis.NSTSave.read({getItem:k=>k==='nst.save'?raw:null},globalThis.NSTEngine.restore);
 if(s.blocked)return{valid:false,progress:false,preserve:false,future:false};
 const positive=v=>Number.isFinite(v)&&v>0;
 const progress=!!(s.tour||s.pending||s.dailyPending||['nights','best','maxReached','maxEndlessPassed'].some(k=>positive(s.stats[k]))||s.stars?.some(positive)||s.discovered?.some(n=>n>1)||s.daily?.completed?.length||s.daily?.claimed?.length||s.daily?.adDays?.length||Object.keys(s.daily?.best||{}).length||Object.keys(s.daily?.bestWork||{}).length||positive(s.meta?.shards)||positive(s.meta?.coupons)||['startCoins','sauce','regulars','arms'].some(k=>positive(s.meta?.lv?.[k]))||globalThis.NSTContent.menuIds.some(k=>positive(s.meta?.mastery?.[k]))||Object.values(s.cosmetics||{}).some(v=>v===true)||s.adUsed?.claims?.length||positive(s.adUsed?.lastDouble)||s.adUsed?.relight===true);
 // Unknown retained fields are not proof that an incoming zero-record file contains progress.
 // They are nevertheless preserved when considering whether settings may replace existing data.
 const retained=Object.keys(s.meta?.mastery||{}).length>0||extra(value,['v','lang','stats','meta','stars','discovered','settings','cosmetics','daily','adUsed','tour','pending','dailyPending','tourId',...(value.v===0?['nights','best']:[])])||extra(s.stats,['nights','best','maxReached','maxEndlessPassed'])||extra(s.meta,['shards','lv','coupons','mastery'])||extra(s.meta?.lv,['startCoins','sauce','regulars','arms'])||extra(s.meta?.mastery,globalThis.NSTContent.menuIds)||extra(s.daily,['claimed','completed','adDays','best','bestWork'])||extra(s.adUsed,['lastDouble','relight','claims'])||(meaningful(s.adUsed?.lastDouble)&&!Number.isFinite(s.adUsed.lastDouble))||(meaningful(s.adUsed?.relight)&&typeof s.adUsed.relight!=='boolean');
 return{valid:true,progress,preserve:progress||retained,future:false};
}
NightStatus.importInfo=importInfo;
NightStatus.restoreSnapshot=function(get){
 try{const values={};for(const k of nightSlots){const raw=get(k);if(raw!==null&&typeof raw!=='string')throw Error('unreadable');values[k]=raw;}return{readable:true,values};}
 catch{return{readable:false,values:null};}
};
NightStatus.sameRestoreSnapshot=function(a,b){return !!(a?.readable&&b?.readable&&nightSlots.every(k=>a.values[k]===b.values[k]));};
NightStatus.restorePlan=function(snapshot,data){
 const source=object(data)&&nightPrimary.find(k=>Object.prototype.hasOwnProperty.call(data,k));
 if(!source)return{kind:'none'};
 const raw=data[source],incoming=importInfo(raw);
 if(!incoming.valid)return{kind:'invalid',source};
 if(!snapshot?.readable)return{kind:'unavailable',source};
 // Keep exact runtime priority: a present current key, even malformed, cannot select a lower legacy input.
 const slots=nightSlots.map(k=>({key:k,raw:snapshot.values[k],info:importInfo(snapshot.values[k])}));
 if(slots.some(s=>nightPrimary.includes(s.key)&&s.raw!==null&&s.info.uninterpretable))return{kind:'uninterpretable',source};
 if(slots.some(s=>nightPrimary.includes(s.key)&&s.raw!==null&&s.info.future))return{kind:'future',source};
 if(!incoming.progress&&slots.some(s=>s.raw!==null&&(s.info.preserve||!s.info.valid)))return{kind:'protected',source};
 return{kind:'ready',source,raw,progress:incoming.progress};
};

root.NightStatus=NightStatus;if(typeof module!=="undefined")module.exports=NightStatus;})(typeof window!=="undefined"?window:globalThis);
