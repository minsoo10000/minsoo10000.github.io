// Newcomer bot: plays each game the way a first-time player taps, saves a picture of every new screen and audits it.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.resolve(process.env.SITE||'site'), OUT=path.resolve(process.env.OUT||'out');
const GAME=process.env.GAME, SCEN=process.env.SCEN||'';
const URLS={lantern:'games/tower-defense/',company:'games/idle-adventure/',ember:'games/auto-battle/',bounce:'games/bounce-brigade/',night:'games/night-stall/',skiff:'games/skiffstamp/',dice:'dice-dungeon/',hub:'games/'};
const VP={phone:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true},small:{viewport:{width:360,height:640},deviceScaleFactor:2,isMobile:true,hasTouch:true},pc:{viewport:{width:1366,height:768}},land:{viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true}};
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
function serve(){return new Promise(ok=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0].split('#')[0]);let f=path.join(ROOT,p);if(p.endsWith('/'))f=path.join(f,'index.html');fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(d)})});s.listen(8731,()=>ok(s))})}
const AUDIT=(lang)=>{
 const out=[],W=innerWidth,H=innerHeight;
 const vis=e=>{for(let n=e;n&&n.nodeType===1;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<0.05||n.inert)return false}const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&r.right>0&&r.bottom>0&&r.left<W&&r.top<H};
 const onTop=e=>{const r=e.getBoundingClientRect(),x=Math.min(W-1,Math.max(0,r.left+r.width/2)),y=Math.min(H-1,Math.max(0,r.top+r.height/2)),t=document.elementFromPoint(x,y);return t&&(e===t||e.contains(t)||t.contains(e))?true:t};
 const name=e=>(e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):''));
 const scroller=e=>{for(let n=e.parentElement;n;n=n.parentElement){const s=getComputedStyle(n);if(/auto|scroll/.test(s.overflowX+s.overflowY)&&(n.scrollWidth>n.clientWidth+2||n.scrollHeight>n.clientHeight+2))return n}return null};
 for(const e of document.querySelectorAll('body *')){
  if(/^(script|style|option|svg|path)$/i.test(e.tagName))continue;
  const own=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(' ');
  if(!own||!vis(e))continue; const s=getComputedStyle(e),r=e.getBoundingClientRect();
  if(r.width<3||r.height<3||s.clip!=='auto'&&s.position==='absolute')continue;
  if(onTop(e)!==true)continue;
  const fs_=parseFloat(s.fontSize); if(fs_<11)out.push('tinytext '+fs_+' '+name(e)+' "'+own.slice(0,30)+'"');
  if((e.scrollWidth>e.clientWidth+1&&e.clientWidth>0&&s.overflow!=='visible')||(e.scrollHeight>e.clientHeight+3&&e.clientHeight>0&&/hidden|clip/.test(s.overflowY)))out.push('clipped '+name(e)+' "'+own.slice(0,40)+'"');
  if(!scroller(e)&&(r.left<-2||r.right>W+2||r.top<-3||r.bottom>H+3))out.push('offscreen '+name(e)+' "'+own.slice(0,30)+'" '+[r.left,r.top,r.right,r.bottom].map(Math.round));
  if(lang==='en'&&/[가-힣]/.test(own)&&!/한국어/.test(own))out.push('hangul-in-en '+name(e)+' "'+own.slice(0,40)+'"');
  if(lang==='ko'&&/\b[a-z]{4,}\b/.test(own)&&!/[가-힣]/.test(own))out.push('english-in-ko '+name(e)+' "'+own.slice(0,40)+'"');
 }
 for(const b of document.querySelectorAll('button,a[href],[role=button]')){
  if(!vis(b))continue;const r=b.getBoundingClientRect(),t=(b.textContent||b.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,30);
  const top=onTop(b);
  if(top===true){ if(!b.disabled&&(r.height<36||r.width<36))out.push('smalltap '+name(b)+' "'+t+'" '+Math.round(r.width)+'x'+Math.round(r.height));
   if(!b.disabled&&!scroller(b)&&(r.bottom>H+2||r.right>W+2||r.left<-2))out.push('cutbutton '+name(b)+' "'+t+'" '+[r.left,r.top,r.right,r.bottom].map(Math.round)); }
 }
 const de=document.documentElement; if(de.scrollWidth>W+1)out.push('page-hscroll '+de.scrollWidth);
 return out;
};
const LIST=()=>{
 const W=innerWidth,H=innerHeight,res=[];
 const vis=e=>{for(let n=e;n&&n.nodeType===1;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<0.05||n.inert)return false}const r=e.getBoundingClientRect();return r.width>1&&r.height>1};
 let i=0;for(const b of document.querySelectorAll('button,a[href],[role=button],summary,input[type=checkbox],[data-act],[data-a],[tabindex="0"]')){
  b.removeAttribute('data-lab'); if(b.disabled||b.getAttribute('aria-disabled')==='true'||!vis(b))continue;
  let r=b.getBoundingClientRect(); if(r.bottom<=0||r.top>=H||r.right<=0||r.left>=W)continue;
  const x=Math.min(W-1,Math.max(0,r.left+r.width/2)),y=Math.min(H-1,Math.max(0,r.top+r.height/2)),t=document.elementFromPoint(x,y);
  if(!t||!(b===t||b.contains(t)||t.contains(b)))continue;
  b.setAttribute('data-lab',i);res.push({i,t:((b.textContent||'').trim()||b.getAttribute('aria-label')||b.id||'').replace(/\s+/g,' ').slice(0,40),id:b.id,c:String(b.className).slice(0,60),href:b.getAttribute('href')||'',x,y,w:r.width,h:r.height});i++}
 const head=[...document.querySelectorAll('h1,h2,h3,[role=dialog]')].filter(vis).map(e=>e.textContent.trim().slice(0,24));
 return {res,head,text:document.body.innerText.replace(/\s+/g,' ').slice(0,1500)};
};
let seed=7;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
const AVOID=/reset|delete|erase|import|restore|backup|초기화|삭제|지우|되살|백업|불러|내보|share|공유|copy|복사|full ?screen|전체 화면|소리|음악|sound|music|mute|language|한국어|english|^en$|^ko$|게임 상자|game ?box|모든 게임|all games|2d|3d|처음부터|start over|start again|abandon|포기|give up|quit|그만/i;
async function bot(page,o){
 const {steps,shot,lang,log,prefer}=o;const seen=new Map(),used={};let lastSig='',stuck=0;
 for(let s=0;s<steps;s++){
  let st;try{st=await page.evaluate(LIST)}catch(e){await page.waitForTimeout(500);continue}
  const sig=st.head.join('|')+'#'+[...new Set(st.res.map(b=>b.t.replace(/\d+/g,'N')))].sort().join(',').slice(0,300);
  if(!seen.has(sig)&&seen.size<o.maxShots){await page.waitForTimeout(350);const n=await shot();seen.set(sig,n);
   const a=await page.evaluate(AUDIT,lang).catch(e=>['audit-failed '+e.message]);
   log.push({step:s,shot:n,head:st.head,buttons:st.res.map(b=>b.t+(b.id?' #'+b.id:'')),audit:[...new Set(a)],text:st.text.slice(0,700)});}
  stuck=sig===lastSig?stuck+1:0;lastSig=sig;
  const cand=st.res.filter(b=>!AVOID.test(b.t+' '+b.id)&&!(b.href&&!/^#/.test(b.href)));
  let pick=null;
  if(prefer){pick=await prefer(page,cand,s,{rnd,used,stuck,st});if(pick==='done'){await page.waitForTimeout(o.wait);continue}}
  if(!pick&&cand.length){
   const w=cand.map(b=>{const k=b.t.replace(/\d+/g,'N')+b.id;let v=1/(1+(used[k]||0)*1.5);if(/primary|main|cta|big|go\b|play|start/i.test(b.c+' '+b.id))v*=6;if(/시작|출발|계속|다음|받기|확인|start|play|next|continue|claim|ok\b/i.test(b.t))v*=4;if(/back|뒤로|닫기|close|×|✕/i.test(b.t+b.id))v*=stuck>2?3:.4;return v});
   let sum=w.reduce((a,b)=>a+b,0),r=rnd()*sum;for(let i=0;i<cand.length;i++){r-=w[i];if(r<=0){pick=cand[i];break}}
  }
  if(pick){const k=pick.t.replace(/\d+/g,'N')+pick.id;used[k]=(used[k]||0)+1;
   try{if(o.touch)await page.touchscreen.tap(pick.x,pick.y);else await page.mouse.click(pick.x,pick.y)}catch(e){}}
  else {const v=page.viewportSize();await page.mouse.click(v.width*rnd(),v.height*rnd());}
  await page.waitForTimeout(o.wait);
 }
}
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});await serve();
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 let scen={};if(SCEN)scen=require(path.resolve(SCEN));
 const runs=scen.runs||[];
 if(!runs.length)for(const kind of (process.env.KINDS||'phone,small,pc').split(','))for(const lang of (process.env.LANGS||'ko,en').split(','))runs.push({game:GAME,kind,lang});
 for(const run of runs){
  const {game,kind,lang}=run,tag=[game,run.name||'',kind,lang].filter(Boolean).join('-');
  const ctx=await browser.newContext({...VP[kind],locale:lang==='ko'?'ko-KR':'en-US',serviceWorkers:'block'});
  await ctx.addInitScript(l=>{try{if(!localStorage.getItem('gamebox:lang'))localStorage.setItem('gamebox:lang',l)}catch(e){}},lang);
  if(run.init)await ctx.addInitScript(run.init);
  const page=await ctx.newPage(),log=[],errs=[];let n=0;
  page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+' '+m.text().slice(0,200))});page.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+r.url())});
  page.on('dialog',d=>d.dismiss().catch(()=>{}));
  const shot=async(label)=>{const f=tag+'-'+String(n++).padStart(2,'0')+(label?'-'+label:'')+'.jpg';await page.screenshot({path:path.join(OUT,f),type:'jpeg',quality:82,scale:'css',timeout:60000}).catch(e=>errs.push('shot '+e.message));return f};
  const t0=Date.now();
  try{
   await page.goto('http://127.0.0.1:8731/'+URLS[game]+(run.hash||''));await page.waitForTimeout(3500);
   if(run.fn)await run.fn({page,shot,log,AUDIT,LIST,lang,kind,bot:o=>bot(page,{shot,lang,log,touch:kind!=='pc',maxShots:22,steps:60,wait:700,...o})});
   else await bot(page,{shot,lang,log,touch:kind!=='pc',maxShots:+(process.env.SHOTS||20),steps:+(process.env.STEPS||70),wait:700,prefer:scen.prefer});
  }catch(e){errs.push('run '+e.stack.slice(0,600))}
  fs.writeFileSync(path.join(OUT,tag+'.json'),JSON.stringify({errs:[...new Set(errs)],secs:(Date.now()-t0)/1000|0,log},null,1));
  console.log(tag,'shots',n,'errs',errs.length,'secs',(Date.now()-t0)/1000|0);
  await ctx.close();
 }
 await browser.close();process.exit(0);
})();
