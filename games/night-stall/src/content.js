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
