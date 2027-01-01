const G=process.env.GAME;
const go=async(page,re)=>{const b=page.getByRole('button',{name:re}).first();if(await b.isVisible().catch(()=>false)){await b.click({timeout:3000}).catch(()=>{});await page.waitForTimeout(900);return true}return false};
const runs=[];
if(G==='dice'){
 for(const kind of ['land','phone','pc'])runs.push({game:G,name:'fix',kind,lang:'ko',fn:async({page,shot,log})=>{
  await go(page,/시작하기/);await page.waitForTimeout(2500);await shot('battle');
  log.push({cards:await page.evaluate(()=>[...document.querySelectorAll('.cards .card')].map(c=>{const r=c.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),Math.round(r.bottom),c.scrollHeight>c.clientHeight+2]})),H:await page.evaluate(()=>innerHeight)});
  await page.evaluate(()=>{const d=document.createElement('div');d.className='legend';d.style.animation='none';d.innerHTML='<div class="lgx"><div class="lg0">전설의 족보</div><div class="lg1">포카드</div></div>';document.getElementById('stage').appendChild(d)});await page.waitForTimeout(300);await shot('legend')}});
}
if(G==='company')runs.push({game:G,name:'fix',kind:'land',lang:'ko',fn:async({page,shot,log})=>{
  await go(page,/출발/);await page.waitForTimeout(1500);await go(page,/모두 키우기/);await page.waitForTimeout(200);await shot('receipt');
  log.push({box:await page.evaluate(()=>['trainReceipt','squad','nextGoal'].map(i=>{const e=document.getElementById(i);if(!e)return null;const r=e.getBoundingClientRect();return [i,Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)]}).concat([(()=>{const r=document.querySelector('#app>.main').getBoundingClientRect();return ['main',r.left|0,r.top|0,r.right|0,r.bottom|0]})()]))})}});
if(G==='night')runs.push({game:G,name:'fix',kind:'small',lang:'en',fn:async({page,shot,log})=>{
  await go(page,/Open Stall/);for(let i=0;i<40;i++){await page.mouse.click(180,200+Math.random()*120);await go(page,/Upgrade all/);await page.waitForTimeout(700)}await shot('tiles');
  log.push({clipped:await page.evaluate(()=>[...document.querySelectorAll('.tile b')].filter(b=>b.offsetParent&&b.scrollWidth>b.clientWidth).map(b=>b.textContent))})}});
module.exports={runs};
