// second pass: play through to merges, wins and losses, with the 3D pictures forced on
const pickBy=(cand,res)=>{for(const re of res){const c=cand.find(b=>re.test(b.t+' #'+b.id));if(c)return c}return null};
const playFor=async(page,ms,step)=>{const t=Date.now();while(Date.now()-t<ms){await step()}};
const click=async(page,sel)=>{const e=page.locator(sel).first();if(await e.isVisible().catch(()=>false)){await e.click({timeout:1500}).catch(()=>{});return true}return false};
const vis=async page=>page.evaluate(()=>{const W=innerWidth,H=innerHeight,r=[];for(const b of document.querySelectorAll('button,[role=button]')){if(b.disabled)continue;const q=b.getBoundingClientRect();if(q.width<2||q.bottom<0||q.top>H||q.right<0||q.left>W)continue;const x=q.left+q.width/2,y=q.top+q.height/2,t=document.elementFromPoint(x,y);if(!t||!(b===t||b.contains(t)))continue;if(getComputedStyle(b).opacity<0.1)continue;r.push({t:(b.textContent||b.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,50),id:b.id,c:String(b.className),x,y})}return r});
const press=async(page,o,touch)=>{if(touch)await page.touchscreen.tap(o.x,o.y);else await page.mouse.click(o.x,o.y)};
const sig=a=>a.map(b=>b.t.replace(/\d+/g,'N')).sort().join('|').slice(0,200);
// generic loop: game-specific order of wishes, a picture whenever the set of buttons is new
const drive=(wishes,extra,secs,max)=>async({page,shot,log,AUDIT,lang,kind})=>{
 const touch=kind!=='pc',seen=new Set();let n=0,last='',same=0;
 await playFor(page,secs*1000,async()=>{
  const b=await vis(page).catch(()=>[]);const s=sig(b);
  if(!seen.has(s)&&n<max){seen.add(s);await page.waitForTimeout(450);const f=await shot();n++;log.push({shot:f,buttons:b.map(x=>x.t+' #'+x.id),audit:await page.evaluate(AUDIT,lang).catch(()=>[])})}
  same=s===last?same+1:0;last=s;
  const p=pickBy(b,wishes);
  if(p&&same<12){await press(page,p,touch).catch(()=>{});if(extra)await extra(page,p,shot,n)}
  else if(extra){await extra(page,null,shot,n)}
  if(same>=12){const q=b[Math.floor(Math.random()*b.length)];if(q&&!/reset|초기화|backup|백업|full|전체 화면/i.test(q.t))await press(page,q,touch).catch(()=>{});same=0}
  await page.waitForTimeout(500);
 });
};
const drag=async(page,x0,y0,x1,y1)=>{await page.mouse.move(x0,y0);await page.mouse.down();for(let i=1;i<=6;i++)await page.mouse.move(x0+(x1-x0)*i/6,y0+(y1-y0)*i/6);await page.mouse.up()};
let k=0;
const games={
 lantern:drive([/모두 합치|Merge all/i,/Merge →|합치기/i,/겠어요|Got it|계속하기|Resume/i,/^(Start Adventure|모험 시작|New Adventure|새 모험|이어서)/i,/^(Summon|소환)/i,/Start Wave|웨이브 시작|Next Wave|다음 웨이브/i],null,200,26),
 company:drive([/출발|Let.s go|계속|Keep/i,/모두 키우기|Level everyone/i,/받기|Claim|Collect|Open|열기|확인|OK|Great|좋아/i,/닫기|×|✕|Close/i],null,220,24),
 ember:drive([/계속|Keep going|이어|Continue/i,/^(시작|Play)/i,/폭발|Burst/i,/장작|^Log/i,/새 강화|새 공격|New boost|New attack|Lv \d/i,/다시 하기|Try again|Again|다음|Next/i],async(page,p)=>{if(!p){const b=await vis(page);const c=b.filter(x=>/choice|card/i.test(x.c));if(c.length)await page.mouse.click(c[0].x,c[0].y)}},230,24),
 bounce:drive([/강화 고르|\+\d|Pick|고르기/i,/^(Play|놀기|이어서 하기|Resume|Stage \d|스테이지 \d)/i,/다음 스테이지|Next stage|다음|Next|계속하기|Keep/i,/Start again|다시|Try again/i],async(page,p,shot,n)=>{
   if(p)return;const b=await vis(page);
   const cards=b.filter(x=>/card|pick|perk|choice/i.test(x.c));if(cards.length){await page.mouse.click(cards[0].x,cards[0].y);return}
   const v=page.viewportSize();const a=(k++*0.37)%1;await drag(page,v.width/2,v.height*0.72,v.width*(0.2+0.6*a),v.height*0.45);
   if(k<4){await page.waitForTimeout(700);await shot('flight')}await page.waitForTimeout(3500)},200,28),
 night:drive([/장사 시작|Open Stall|계속 장사|Keep serving|시장으로|Back to market/i,/한 번에 강화|Upgrade all/i,/다음 밤|Next night/i,/짧은 길|Short path|Short way/i,/손님 응대|Guests/i],async(page)=>{const v=page.viewportSize();await page.mouse.click(v.width*(v.width>800?0.3:0.5),v.height*(0.35+Math.random()*0.25))},230,22),
 skiff:drive([/날리기|^Fly|발사|Launch|다시 날리기|Fly again/i,/받기|Claim/i,/이어|Keep flying/i],async(page,p)=>{if(!p){const v=page.viewportSize();await page.mouse.click(v.width/2,v.height*0.6);await page.waitForTimeout(300)}},230,20),
 dice:drive([/보상|reward|넘어가기|Skip$/i,/^(Play|시작하기|이어하기|Continue|Keep playing|계속하기)/i,/Got it|알겠|다음$|^Next/i,/철벽|Armored|Rush|연격/i,/알아서 놓기|Place the rest/i,/주사위 \d$|Die \d/i,/End turn|턴 끝/i],async(page,p)=>{if(p&&/주사위 \d|Die \d/.test(p.t)){const b=await vis(page);const c=b.filter(x=>/card/i.test(x.c));if(c.length)await page.mouse.click(c[Math.floor(Math.random()*c.length)].x,c[0].y)}if(!p){const b=await vis(page);const c=b.filter(x=>/reward|pick|choice|card|boon|bless/i.test(x.c));if(c.length)await page.mouse.click(c[0].x,c[0].y)}},230,30),
};
const game=process.env.GAME;
module.exports={runs:game==='hub'?[]:[['phone','ko'],['pc','en']].map(([kind,lang])=>({game,name:'deep',kind,lang,hash:'?3d=1',fn:games[game]}))};
