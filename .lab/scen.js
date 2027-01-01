// third pass: phone held sideways, and a look at each change
const pick=(c,re)=>c.find(b=>re.test(b.t+' #'+b.id));
const G=process.env.GAME;
const runs=[{game:G,kind:'land',lang:'ko'},{game:G,kind:'land',lang:'en',hash:'?3d=1'}];
const go=async(page,re,touch)=>{const b=page.getByRole('button',{name:re}).first();if(await b.isVisible().catch(()=>false)){await b.click({timeout:3000}).catch(()=>{});await page.waitForTimeout(900);return true}return false};
const size=()=>{const c=document.getElementById('board');return c?[c.clientWidth,c.clientHeight]:null};
if(G==='lantern'){
 runs.push({game:G,name:'fix-title',kind:'pc',lang:'ko',fn:async({page,shot})=>{await shot('title2d')}});
 for(const kind of ['small','phone'])runs.push({game:G,name:'fix-turn',kind,lang:'ko',fn:async({page,shot,log})=>{
  await go(page,/모험 시작/);log.push({board0:await page.evaluate(size)});await shot('start');
  await go(page,/^소환/);await go(page,/^소환/);log.push({board1:await page.evaluate(size)});await shot('two');
  await go(page,/건너뛰기/);await page.waitForTimeout(1200);log.push({board2:await page.evaluate(size)});await shot('skipped');
  await go(page,/웨이브 시작/);await page.waitForTimeout(2500);log.push({board3:await page.evaluate(size)});await shot('wave')}});
}
if(G==='bounce')for(const kind of ['small','phone','pc'])runs.push({game:G,name:'fix-result',kind,lang:'ko',fn:async({page,shot})=>{
  await go(page,/같은 판 연습/);await go(page,/쉬기/);await shot('pause');await go(page,/마치/);await go(page,/마치|한 번 더/);await page.waitForTimeout(1200);await shot('practice');
  await go(page,/처음 화면/);await go(page,/^놀기|이어서/);await go(page,/쉬기/);await go(page,/여기서 마치기/);await go(page,/마치|한 번 더/);await page.waitForTimeout(1200);await shot('over')}});
if(G==='ember')for(const kind of ['phone','pc'])runs.push({game:G,name:'fix-coach',kind,lang:'ko',fn:async({page,shot})=>{
  await go(page,/^시작/);const t=Date.now();while(Date.now()-t<120000){if(await page.locator('#banner.coach.on').isVisible().catch(()=>false)){await page.waitForTimeout(600);await shot('coach');break}
   const c=page.locator('#offerCards .ocard').first();if(await c.isVisible().catch(()=>false))await c.click().catch(()=>{});await page.waitForTimeout(150)}}});
module.exports={runs:G==='hub'?runs.slice(0,2):runs};
