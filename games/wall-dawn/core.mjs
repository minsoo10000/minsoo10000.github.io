/* 성벽의 새벽 — original deterministic game rules. No browser or network dependencies. */
export const VERSION=1, WIDTH=34, HEIGHT=24, TPS=10, TOTAL_WAVES=8;
export const TYPES={
 wall:{name:'성벽',wood:7,stone:2,hp:200,color:'#a9a692',desc:'길을 막아 적이 공격하게 합니다.'},
 gate:{name:'성문',wood:16,stone:5,hp:220,color:'#b19a6d',desc:'성벽보다 튼튼한 요충지.'},
 tower:{name:'궁수탑',wood:35,stone:15,hp:150,range:6,damage:18,rate:8,color:'#dec591',desc:'빠르고 균형 잡힌 단일 공격.'},
 ballista:{name:'발리스타',wood:65,stone:35,hp:170,range:8,damage:70,rate:22,pierce:1,color:'#c88f62',desc:'중장갑과 우두머리에 강합니다.'},
 brazier:{name:'화염로',wood:45,stone:35,ember:12,hp:170,range:4,damage:16,rate:13,splash:1.6,color:'#fa955f',desc:'무리를 광역 공격합니다.'},
 frost:{name:'서리등',wood:30,stone:25,ember:8,hp:130,range:5,damage:4,rate:7,slow:1,color:'#91d4e4',desc:'이동과 공격 속도를 늦춥니다.'},
 mill:{name:'제재소',wood:30,stone:5,hp:100,color:'#d5ad77',desc:'숲 옆에서 목재를 생산합니다.'},
 quarry:{name:'채석장',wood:25,stone:15,hp:120,color:'#b1b9c3',desc:'광맥 옆에서 석재를 생산합니다.'},
 hearth:{name:'숯가마',wood:35,stone:20,hp:120,color:'#f9b47a',desc:'목재를 소모해 불씨를 생산합니다.'},
 store:{name:'창고',wood:50,stone:25,hp:180,color:'#c9b79a',desc:'저장량 +250, 건설 범위 +5칸.'}
};
const ENEMIES={scout:{hp:45,speed:.20,damage:7,rate:13,reward:3},runner:{hp:28,speed:.34,damage:5,rate:10,reward:3},brute:{hp:190,speed:.10,damage:22,rate:15,reward:8},spitter:{hp:65,speed:.14,damage:9,rate:16,range:3.5,reward:5},breaker:{hp:100,speed:.16,damage:40,rate:15,reward:6},boss:{hp:2000,speed:.09,damage:65,rate:18,reward:80}};
export const idx=(x,y)=>y*WIDTH+x;
export function hashSeed(input){let h=2166136261;for(const c of String(input))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0||1;}
function random(s){let x=s.rng>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng=x>>>0;return s.rng/4294967296;}
export function createGame(seed='DAWN',difficulty='normal'){
 if(!['calm','normal','hard'].includes(difficulty))throw Error('난이도가 올바르지 않습니다.');
 const s={version:VERSION,seed:String(seed).slice(0,32),difficulty,rng:hashSeed(seed),tick:0,phase:'site',wave:0,prepare:0,spawnQueue:[],enemies:[],buildings:[],effects:[],base:null,nextId:1,wood:130,stone:85,ember:15,cap:300,score:0,kills:0,damage:0,events:[],speed:1,terrain:[],lastEvent:0};
 for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){let r=random(s),edge=x<2||y<2||x>WIDTH-3||y>HEIGHT-3;s.terrain.push(edge?0:r<.065?2:r<.22?1:r<.29?3:0);}
 // Three open camp clearings have different nearby economics, never a single fixed solution.
 for(const [cx,cy]of[[8,8],[17,14],[25,8]])for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)s.terrain[idx(cx+dx,cy+dy)]=0;
 for(const [x,y,t]of[[5,8,1],[6,7,1],[7,5,3],[8,5,3],[16,18,1],[17,18,1],[21,14,3],[22,14,3],[28,8,1],[28,9,1],[25,4,3],[26,4,3]])s.terrain[idx(x,y)]=t;
 connectTerrain(s.terrain);
 return s;
}
// Every traversable region reaches the open border. Water never strands a wave.
function connectTerrain(terrain){
 const reached=new Set();function fill(start){const q=[start];reached.add(start);for(let n=0;n<q.length;n++){const k=q[n],x=k%WIDTH,y=Math.floor(k/WIDTH);for(const [dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,j=idx(nx,ny);if(nx<0||nx>=WIDTH||ny<0||ny>=HEIGHT||reached.has(j)||terrain[j]===2||terrain[j]===3)continue;reached.add(j);q.push(j);}}}
 fill(0);for(let k=0;k<terrain.length;k++)if((terrain[k]===0||terrain[k]===1)&&!reached.has(k)){let nearest=0,d=Infinity,x=k%WIDTH,y=Math.floor(k/WIDTH);for(const j of reached){const v=Math.abs(x-j%WIDTH)+Math.abs(y-Math.floor(j/WIDTH));if(v<d){d=v;nearest=j;}}let nx=nearest%WIDTH,ny=Math.floor(nearest/WIDTH);while(x!==nx||y!==ny){if(terrain[idx(x,y)]!==1)terrain[idx(x,y)]=0;if(x!==nx)x+=Math.sign(nx-x);else y+=Math.sign(ny-y);}fill(k);}
}
function emit(s,text){s.events.push({id:++s.lastEvent,text,tick:s.tick});if(s.events.length>8)s.events.shift();}
const finite=n=>typeof n==='number'&&Number.isFinite(n);
function cell(x,y){return Number.isInteger(x)&&Number.isInteger(y)&&x>=1&&x<WIDTH-1&&y>=1&&y<HEIGHT-1;}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const buildingAt=(s,x,y)=>s.buildings.find(b=>b.x===x&&b.y===y&&b.hp>0);
function supply(s,x,y){return s.base&&[s.base,...s.buildings.filter(b=>b.type==='store'&&b.hp>0)].some(b=>dist(b,{x,y})<=(b.type==='store'?10:11));}
function beside(s,x,y,t){for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(Math.abs(dx)+Math.abs(dy)<=2&&s.terrain[idx(x+dx,y+dy)]===t)return true;return false;}
function affordable(s,cost){return ['wood','stone','ember'].every(k=>s[k]>=(cost[k]||0));}
function spend(s,cost){for(const k of ['wood','stone','ember'])s[k]-=cost[k]||0;}
function buildError(s,type,x,y){
 const t=Object.hasOwn(TYPES,type)?TYPES[type]:null;if(!t)return '알 수 없는 건물입니다.';
 if(!cell(x,y))return '지도 안의 칸을 선택하세요.';
 if(!supply(s,x,y))return '전초기지 또는 창고 근처에 지으세요.';
 if(s.terrain[idx(x,y)]!==0)return '숲·물·광맥 위에는 건설할 수 없어요.';
 if(buildingAt(s,x,y)||(s.base&&dist(s.base,{x,y})<1.5))return '이미 건물이 있는 칸입니다.';
 if(s.enemies.some(e=>dist(e,{x:x+.5,y:y+.5})<.7))return '적이 있는 칸입니다.';
 if(type==='mill'&&!beside(s,x,y,1))return '제재소는 숲에서 두 칸 이내에 지으세요.';
 if(type==='quarry'&&!beside(s,x,y,3))return '채석장은 광맥에서 두 칸 이내에 지으세요.';
 if(!affordable(s,t))return '자원이 부족합니다.';
 if(s.buildings.length>=280)return '건물 한도에 도달했습니다.';
 return null;
}
export function quoteBuild(s,type,x,y){return buildError(s,type,x,y);}
export function quoteCamp(s,x,y){if(s.phase!=='site'||!cell(x,y))return '새 전초기지 위치를 선택하세요.';if(x<5||x>WIDTH-6||y<5||y>HEIGHT-6)return '가장자리에서 다섯 칸 이상 떨어져야 합니다.';for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(s.terrain[idx(x+dx,y+dy)]!==0)return '3×3의 평평한 땅을 선택하세요.';return null;}
/** Commands never accept arbitrary state, costs, damage, rewards, or player-provided time. */
export function command(s,c){
 if(!c||typeof c!=='object'||Array.isArray(c))return {ok:false,error:'명령 형식이 올바르지 않습니다.'};
 if(['won','lost'].includes(s.phase))return {ok:false,error:'이 원정은 끝났습니다.'};
 if(c.type==='camp'){
  const error=quoteCamp(s,c.x,c.y);if(error)return {ok:false,error};
  s.base={type:'camp',x:c.x,y:c.y,hp:1200,maxHp:1200};s.phase='prepare';s.prepare=550;emit(s,'첫 공세 전입니다. 제재소·채석장·궁수탑과 성벽을 배치하세요.');return {ok:true};
 }
 if(s.phase==='site')return {ok:false,error:'먼저 전초기지를 선택하세요.'};
 if(c.type==='build'){
  const e=buildError(s,c.building,c.x,c.y);if(e)return {ok:false,error:e};const t=TYPES[c.building];spend(s,t);s._route=null;s.buildings.push({id:s.nextId++,type:c.building,x:c.x,y:c.y,hp:t.hp,maxHp:t.hp,level:1,cooldown:0});if(c.building==='store')s.cap+=250;return {ok:true};
 }
 if(c.type==='repair'||c.type==='upgrade'||c.type==='sell'){
  const b=c.id===0?s.base:s.buildings.find(z=>z.id===c.id);if(!b||b.hp<=0)return {ok:false,error:'건물을 선택하세요.'};
  if(c.type==='repair'){if(b.hp>=b.maxHp)return {ok:false,error:'수리가 필요하지 않습니다.'};const amount=Math.min(120,b.maxHp-b.hp),cost={wood:Math.ceil(amount/8),stone:Math.ceil(amount/16)};if(!affordable(s,cost))return {ok:false,error:'수리 자원이 부족합니다.'};spend(s,cost);b.hp+=amount;return {ok:true};}
  if(b===s.base)return {ok:false,error:'전초기지는 수리만 할 수 있습니다.'};
  const t=TYPES[b.type];if(c.type==='sell'){if(s.enemies.some(e=>dist(e,b)<3))return {ok:false,error:'적이 가까우면 철거할 수 없습니다.'};s.wood=Math.min(s.cap,s.wood+Math.floor(t.wood*.5));s.stone=Math.min(s.cap,s.stone+Math.floor(t.stone*.5));s.buildings=s.buildings.filter(z=>z!==b);s._route=null;if(b.type==='store'){s.cap-=250;for(const k of ['wood','stone','ember'])s[k]=Math.min(s[k],s.cap);}return {ok:true};}
  if(b.level>=3)return {ok:false,error:'최고 단계입니다.'};const cost={wood:Math.ceil(t.wood*.8*b.level),stone:Math.ceil(t.stone*.8*b.level),ember:Math.ceil((t.ember||0)*.5*b.level)};if(!affordable(s,cost))return {ok:false,error:'강화 자원이 부족합니다.'};spend(s,cost);s._route=null;b.level++;b.maxHp=Math.round(b.maxHp*1.65);b.hp=b.maxHp;return {ok:true};
 }
 if(c.type==='ready'){if(s.phase!=='prepare')return {ok:false,error:'이미 공세가 진행 중입니다.'};s.prepare=0;return {ok:true};}
 return {ok:false,error:'허용되지 않은 명령입니다.'};
}
function spawnWave(s){s.wave++;s.phase='wave';const count=8+s.wave*5,m=s.difficulty==='hard'?1.25:s.difficulty==='calm'?.7:1;const dirs=[['북쪽',0],['동쪽',1],['남쪽',2],['서쪽',3]],dir=dirs[(s.wave-1)%4];for(let i=0;i<Math.ceil(count*m);i++){let type=s.wave>2&&i%7===0?'brute':s.wave>3&&i%9===0?'spitter':s.wave>4&&i%11===0?'breaker':i%3===0?'runner':'scout';s.spawnQueue.push({type,at:s.tick+i*5,dir:dir[1]});}if(s.wave===TOTAL_WAVES)s.spawnQueue.push({type:'boss',at:s.tick+25,dir:dir[1]});s.spawnQueue.sort((a,b)=>a.at-b.at);emit(s,`${s.wave}번째 공세 · ${dir[0]}${s.wave===TOTAL_WAVES?' · 안개의 군주':''}`);}
function spawn(s,z){const r=random(s),d=z.dir;let x=d===1?WIDTH-1.5:d===3?1.5:3+r*(WIDTH-6),y=d===0?1.5:d===2?HEIGHT-1.5:3+r*(HEIGHT-6);const t=ENEMIES[z.type],scale=1+(s.wave-1)*.17;s.enemies.push({id:s.nextId++,type:z.type,x,y,hp:Math.round(t.hp*scale),maxHp:Math.round(t.hp*scale),slowUntil:0,cooldown:0,path:[],pathAt:0});}
// Shared reverse weighted route field: walls cost time rather than making enemies freeze.
function route(s){const field=new Float64Array(WIDTH*HEIGHT).fill(Infinity),blocks=new Map(s.buildings.map(b=>[idx(b.x,b.y),b])),heap=[];
 function push(k,v){let n=heap.length;heap.push([k,v]);while(n>0){const parent=(n-1)>>1;if(heap[parent][1]<=v)break;heap[n]=heap[parent];n=parent;}heap[n]=[k,v];}
 function pop(){const first=heap[0],last=heap.pop();if(heap.length){let n=0;while(n*2+1<heap.length){let child=n*2+1;if(child+1<heap.length&&heap[child+1][1]<heap[child][1])child++;if(heap[child][1]>=last[1])break;heap[n]=heap[child];n=child;}heap[n]=last;}return first;}
 const base=idx(s.base.x,s.base.y);field[base]=0;push(base,0);while(heap.length){const[best,min]=pop();if(min!==field[best])continue;const x=best%WIDTH,y=Math.floor(best/WIDTH);for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||nx>=WIDTH||ny<0||ny>=HEIGHT)continue;const k=idx(nx,ny),t=s.terrain[k];if(t===2||t===3)continue;const b=blocks.get(k),w=1+(t===1?1.4:0)+(b?b.maxHp/35:0);if(min+w<field[k]){field[k]=min+w;push(k,min+w);}}}return{field,blocks};}
function effects(s,a,b,kind){s.effects.push({x:a.x+.5,y:a.y+.5,tx:b.x,ty:b.y,kind,until:s.tick+3});}
export function step(s,amount=1){if(!Number.isInteger(amount)||amount<1||amount>100)throw Error('Invalid tick count');for(let z=0;z<amount;z++)tick(s);return s;}
function tick(s){if(!['prepare','wave'].includes(s.phase))return;s.tick++;s.effects=s.effects.filter(e=>e.until>s.tick);
 if(s.tick%TPS===0){s.wood=Math.min(s.cap,s.wood+3);s.stone=Math.min(s.cap,s.stone+1);for(const b of s.buildings){const mult=b.level;if(b.type==='mill')s.wood=Math.min(s.cap,s.wood+4*mult);if(b.type==='quarry')s.stone=Math.min(s.cap,s.stone+3*mult);if(b.type==='hearth'&&s.wood>=2*mult){s.wood-=2*mult;s.ember=Math.min(s.cap,s.ember+mult);}}}
 if(s.phase==='prepare'){s.prepare=Math.max(0,s.prepare-1);if(s.prepare===0)spawnWave(s);return;}
 while(s.spawnQueue[0]?.at<=s.tick)spawn(s,s.spawnQueue.shift());
 for(const b of s.buildings){const t=TYPES[b.type];if(!t.range)continue;b.cooldown--;if(b.cooldown>0)continue;let targets=s.enemies.filter(e=>e.hp>0&&dist({x:b.x+.5,y:b.y+.5},e)<=t.range+.45*(b.level-1)).sort((a,c)=>dist(a,s.base)-dist(c,s.base));if(!targets.length)continue;let e=targets[0],d=t.damage*(1+.6*(b.level-1));e.hp-=d;if(t.slow)e.slowUntil=s.tick+16;if(t.splash)for(const other of targets.slice(1))if(dist(other,e)<=t.splash)other.hp-=d*.7;effects(s,b,e,b.type);b.cooldown=t.rate;}
 if(s.tick%4===0||!s._route)s._route=route(s);const routes=s._route;
 for(const e of s.enemies){if(e.hp<=0)continue;const t=ENEMIES[e.type];e.cooldown--;let target=dist(e,s.base)<1.7?s.base:null;
  if(!target){let nearby=s.buildings.filter(b=>dist(e,{x:b.x+.5,y:b.y+.5})<(t.range||1.25));if(nearby.length)target=nearby.sort((a,b)=>dist(a,s.base)-dist(b,s.base))[0];}
  if(target){if(e.cooldown<=0){target.hp-=t.damage*(e.slowUntil>s.tick?.7:1);s.damage+=t.damage;e.cooldown=t.rate;effects(s,{x:e.x-.5,y:e.y-.5},{x:target.x+.5,y:target.y+.5},'enemy');}continue;}
  let cx=Math.max(0,Math.min(WIDTH-1,Math.floor(e.x))),cy=Math.max(0,Math.min(HEIGHT-1,Math.floor(e.y))),best=null,min=Infinity;
  for(const [dx,dy]of[[0,0],[1,0],[-1,0],[0,1],[0,-1]]){let x=cx+dx,y=cy+dy;if(x<0||y<0||x>=WIDTH||y>=HEIGHT)continue;let value=routes.field[idx(x,y)];if(dx===0&&dy===0&&Math.hypot(e.x-x-.5,e.y-y-.5)<.18)continue;if(value<min){min=value;best={x:x+.5,y:y+.5};}}
  if(best){let b=buildingAt(s,Math.floor(best.x),Math.floor(best.y));if(b&&dist(e,b)<1.6){if(e.cooldown<=0){b.hp-=t.damage;e.cooldown=t.rate;}continue;}let d=dist(e,best),v=t.speed*(e.slowUntil>s.tick?.4:1);if(d>0){e.x+=(best.x-e.x)/d*Math.min(v,d);e.y+=(best.y-e.y)/d*Math.min(v,d);}}
 }
 const dead=s.enemies.filter(e=>e.hp<=0);for(const e of dead){s.kills++;s.score+=ENEMIES[e.type].reward*10;s.wood=Math.min(s.cap,s.wood+ENEMIES[e.type].reward);if(e.type==='brute'||e.type==='boss')s.ember=Math.min(s.cap,s.ember+3);}
 s.enemies=s.enemies.filter(e=>e.hp>0);const destroyed=s.buildings.filter(b=>b.hp<=0);for(const b of destroyed){if(b.type==='store')s.cap-=250;}s.buildings=s.buildings.filter(b=>b.hp>0);s.cap=Math.max(300,s.cap);for(const k of ['wood','stone','ember'])s[k]=Math.min(s[k],s.cap);if(destroyed.length)s._route=null;
 if(s.base.hp<=0){s.base.hp=0;s.phase='lost';emit(s,'전초기지가 무너졌습니다. 배치를 바꾸어 다시 도전하세요.');return;}
 if(!s.spawnQueue.length&&!s.enemies.length){if(s.wave>=TOTAL_WAVES){s.phase='won';s.score+=Math.round(s.base.hp)+s.wood+s.stone;emit(s,'새벽이 밝았습니다. 원정대를 지켜냈습니다!');}else{s.phase='prepare';s.prepare=Math.max(180,360-s.wave*15);s.wood=Math.min(s.cap,s.wood+35);s.stone=Math.min(s.cap,s.stone+20);emit(s,'공세를 막았습니다. 수리하고 다음 방향을 준비하세요.');}s._route=null;}
}
export function snapshot(s){return JSON.parse(JSON.stringify(s,(k,v)=>k.startsWith('_')?undefined:v));}
export function restore(data){
 if(!data||data.version!==VERSION||!Array.isArray(data.terrain)||data.terrain.length!==WIDTH*HEIGHT||!data.terrain.every(v=>[0,1,2,3].includes(v)))throw Error('저장 지도 형식 오류');
 if(!['site','prepare','wave','won','lost'].includes(data.phase)||!['calm','normal','hard'].includes(data.difficulty)||!Number.isInteger(data.wave)||data.wave<0||data.wave>TOTAL_WAVES)throw Error('저장 단계 오류');
 for(const k of ['rng','tick','nextId','wood','stone','ember','cap','score','kills','prepare','lastEvent'])if(!Number.isSafeInteger(data[k])||data[k]<0||data[k]>1e12)throw Error('저장 수치 오류');
 if(!finite(data.damage)||data.damage<0||data.damage>1e12||data.rng<1||data.rng>0xffffffff||data.nextId<1)throw Error('저장 수치 오류');
 if(data.cap<300||data.cap>70000||['wood','stone','ember'].some(k=>data[k]>data.cap))throw Error('저장 자원 오류');
 if(!Array.isArray(data.buildings)||data.buildings.length>280||!Array.isArray(data.enemies)||data.enemies.length>500||!Array.isArray(data.spawnQueue)||data.spawnQueue.length>500||!Array.isArray(data.effects)||data.effects.length>500||!Array.isArray(data.events)||data.events.length>8)throw Error('저장 객체 오류');
 const ids=new Set(),cells=new Set();for(const b of data.buildings){if(!b||!Object.hasOwn(TYPES,b.type)||!cell(b.x,b.y)||data.terrain[idx(b.x,b.y)]!==0||!Number.isSafeInteger(b.id)||b.id<1||ids.has(b.id)||cells.has(idx(b.x,b.y))||!finite(b.hp)||b.hp<=0||!finite(b.maxHp)||b.maxHp>100000||b.hp>b.maxHp||!Number.isInteger(b.level)||b.level<1||b.level>3||!Number.isSafeInteger(b.cooldown))throw Error('저장 건물 오류');ids.add(b.id);cells.add(idx(b.x,b.y));}
 for(const e of data.enemies)if(!e||!Object.hasOwn(ENEMIES,e.type)||!finite(e.x)||!finite(e.y)||e.x<0||e.y<0||e.x>WIDTH||e.y>HEIGHT||!finite(e.hp)||e.hp<=0||!finite(e.maxHp)||e.maxHp>100000||e.hp>e.maxHp||!Number.isSafeInteger(e.id)||e.id<1||ids.has(e.id)||!Number.isSafeInteger(e.slowUntil)||e.slowUntil<0||!Number.isSafeInteger(e.cooldown))throw Error('저장 공세 오류');else ids.add(e.id);
 for(const e of data.spawnQueue)if(!e||!Object.hasOwn(ENEMIES,e.type)||!Number.isInteger(e.dir)||e.dir<0||e.dir>3||!Number.isSafeInteger(e.at)||e.at<0)throw Error('저장 대기열 오류');
 if(data.phase==='site'){if(data.base!==null||data.wave!==0||data.tick!==0||data.prepare!==0||data.buildings.length||data.enemies.length||data.spawnQueue.length||data.effects.length)throw Error('저장 야영지 오류');}
 else{const b=data.base;if(!b||b.type!=='camp'||quoteCamp({...data,phase:'site'},b.x,b.y)||!finite(b.hp)||b.maxHp!==1200||b.hp<0||b.hp>b.maxHp||data.buildings.some(z=>dist(b,z)<1.5))throw Error('저장 전초기지 오류');
  if((data.phase==='lost')!==(b.hp===0))throw Error('저장 전초기지 체력 오류');
  if(data.phase==='prepare'&&(data.wave>=TOTAL_WAVES||data.prepare>550||data.enemies.length||data.spawnQueue.length))throw Error('저장 준비 단계 오류');
  if(data.phase!=='prepare'&&(data.wave<1||data.prepare!==0))throw Error('저장 공세 단계 오류');
  if(data.phase==='won'&&(data.wave!==TOTAL_WAVES||data.enemies.length||data.spawnQueue.length))throw Error('저장 승리 단계 오류');
 }
 if(data.cap!==300+250*data.buildings.filter(b=>b.type==='store').length)throw Error('저장 용량 오류');
 for(const e of data.effects)if(!e||!['x','y','tx','ty','until'].every(k=>finite(e[k]))||typeof e.kind!=='string')throw Error('저장 효과 오류');
 for(const e of data.events)if(!e||typeof e.text!=='string'||e.text.length>500||!finite(e.id)||!finite(e.tick))throw Error('저장 메시지 오류');
 if(data.nextId<=Math.max(0,...ids))throw Error('저장 식별자 오류');
 // Rebuild only known fields; drop injected route caches and other unexpected properties.
 const s=createGame(typeof data.seed==='string'?data.seed:'DAWN',data.difficulty);for(const k of Object.keys(s))if(k in data)s[k]=structuredClone(data[k]);return s;
}
