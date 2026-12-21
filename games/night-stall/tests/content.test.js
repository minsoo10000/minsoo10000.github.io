'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C=require('../src/content'),P=require('../src/path'),E=require('../src/economy');
test('authored chapter/menu order follows the six districts',()=>{
 A.equal(C.chapters.length,6);A.deepEqual(C.chapters.map(x=>x.id),[1,2,3,4,5,6]);
 A.deepEqual(C.chapters.map(x=>x.menu),['odeng','pancake','punch','fishbun','potato','dumpling']);
 A.deepEqual(C.menuIds,E.menus.map(x=>x.id));
 for(let i=0;i<6;i++){const ch=C.chapters[i],available=new Set(C.menuIds.slice(0,i+2));A.ok(available.has(ch.menu));for(const id of ch.boss.menus)A.ok(available.has(id));A.ok(ch.boss.need>0);A.equal(ch.boss.bonusStars,1);}
});
test('chapter cycle and event/boss nights keep campaign and endless cadence',()=>{
 for(let n=1;n<=10000;n++){const ch=C.chapterFor(n),within=(n-1)%8+1,e=C.eventFor(n);A.equal(ch.id,Math.floor((n-1)/8)%6+1);if(within===8){A.equal(e.type,'boss');A.equal(e.boss,ch.boss);A.equal(e.cycle,Math.floor((n-1)/48));}else if(within===4){A.equal(e.type,'event');A.equal(e.event,ch.event);}else A.equal(e,null);}
 A.equal(C.chapterFor(49).id,1);A.equal(C.chapterFor(48).id,6);for(let n of [0,-1,1.5,NaN,Infinity,'1',Number.MAX_SAFE_INTEGER+1]){A.throws(()=>C.chapterFor(n),RangeError);A.throws(()=>C.eventFor(n),RangeError);}
});
test('all logical interaction locations stay distinct, grid-centered and path reachable',()=>{
 for(const ch of C.chapters){const p=ch.positions,all=[...p.stations,...p.counters,p.pad,p.player,p.entrance];A.deepEqual(p.counter,p.counters[0]);A.equal(p.stations.length,7);A.equal(p.counters.length,ch.id===6?2:1);
  for(const st of p.stations)A.ok(p.counters.some(c=>Math.abs(st.x-c.x)+Math.abs(st.y-c.y)<=600),'kitchen to a counter within 600 logical path units');
  for(const q of all){A.ok(q.x>=20&&q.x<=1260&&q.y>=100&&q.y<=700);A.equal(q.x%40,20);A.equal(q.y%40,20);const route=P.route({x:p.player.x/40,y:p.player.y/40},{x:q.x/40,y:q.y/40},p.blocked);if(q!==p.player)A.deepEqual(route.at(-1),{x:q.x,y:q.y});}
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)A.ok(Math.hypot(all[i].x-all[j].x,all[i].y-all[j].y)>=72,'distinct 72px targets');
 }
});
test('events fit their actual night lengths and are nonoverlapping',()=>{
 for(let i=0;i<6;i++){const n=i*8+4,len=n<=16?120:n<=32?135:150,ev=C.chapters[i].event;let end=0;for(const w of ev.windows){A.ok(w.start>=end&&w.duration>0&&w.start+w.duration<=len);end=w.start+w.duration;}}
 A.equal(C.chapters[3].event.visualOnly,true);A.equal(C.chapters[4].event.walkMultiplier,.75);A.equal(C.chapters[5].event.coinTrails,true);
});
test('rumor IDs retain existing cards and weighted categories have exact boundaries',()=>{
 A.equal(C.rumors.length,12);A.equal(new Set(C.rumors.map(x=>x.id)).size,12);for(const id of ['taste','patience','tray'])A.ok(C.rumors.some(x=>x.id===id));A.equal(C.rumors.find(x=>x.id==='taste').amount,.12);
 A.deepEqual(C.rarityWeights,{common:.7,rare:.25,special:.05});
 for(const [r,rarity] of [[0,'common'],[.699999,'common'],[.7,'rare'],[.949999,'rare'],[.95,'special'],[.999999,'special']]){const seq=[r,.999999];const card=C.pickRumor(()=>seq.shift());A.equal(card.rarity,rarity);A.equal(seq.length,0);}
 const categories={common:0,rare:0,special:0};for(let i=0;i<1000;i++){const seq=[i/1000,.5];categories[C.pickRumor(()=>seq.shift()).rarity]++;}A.deepEqual(categories,{common:700,rare:250,special:50});
 for(const value of [-1,1,NaN,Infinity,undefined])A.throws(()=>C.pickRumor(()=>value));A.throws(()=>C.pickRumor());
});
test('all content labels have matching nonempty Korean/English strings',()=>{
 A.deepEqual(Object.keys(C.i18n.ko).sort(),Object.keys(C.i18n.en).sort());const keys=[...C.chapters.flatMap(c=>[c.nameKey,c.rule.key,c.event.key,c.boss.key]),...C.rumors.map(r=>r.key),...C.cosmetics.map(c=>c.key)];
 for(const k of keys)for(const lang of ['ko','en'])A.ok(typeof C.i18n[lang][k]==='string'&&C.i18n[lang][k].trim());
 A.equal(new Set(keys).size,keys.length);A.deepEqual(C.cosmetics.map(c=>c.stars),[10,25,45,70,100,144]);A.equal(new Set(C.cosmetics.map(c=>c.kind)).size,6);
});
test('content is immutable and browser/global module matches CommonJS without side effects',()=>{
 A.ok(Object.isFrozen(C));A.ok(Object.isFrozen(C.chapters[0].positions.stations));A.throws(()=>{C.chapters[0].boss.need=0;},TypeError);
 const code=fs.readFileSync(path.join(__dirname,'../src/content.js'),'utf8'),context=vm.createContext({});vm.runInContext(code,context);A.equal(context.NSTContent.chapterFor(52).id,1);A.equal(context.NSTContent.eventFor(56).type,'boss');A.equal(JSON.stringify(context.NSTContent.chapters),JSON.stringify(C.chapters));A.deepEqual(Object.keys(context),['NSTContent']);
});
