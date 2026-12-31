/** Optional authoritative 2–4 player co-op host. No third-party packages. */
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {createGame,command,step,snapshot} from './core.mjs';
const ROOT=new URL('./',import.meta.url),MAX_BODY=2048,ROOM_TTL=30*60*1000;
const STATIC=new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],['/ui.mjs','ui.mjs'],['/render.mjs','render.mjs'],['/core.mjs','core.mjs']]);
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8'};
const codePattern=/^[A-HJ-NP-Z2-9]{6}$/;
const safeEqual=(a,b)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const cleanName=v=>typeof v==='string'?v.replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,20):'';
function fail(status,error){throw Object.assign(new Error(error),{status});}
export function createCoopServer({allowedOrigins=[],allowedHosts=[],clock=()=>Date.now(),maxRooms=24}={}){
 // Explicit deployment hosts are independent of the request's untrusted Host header.
 const configuredHosts=new Set(allowedHosts);const configuredOrigins=new Set(allowedOrigins);
 const rooms=new Map(),rates=new Map();let tickTimer;
 function token(){return randomBytes(24).toString('base64url');}
 function roomCode(){const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code;do{code=Array.from(randomBytes(6),n=>alphabet[n%alphabet.length]).join('');}while(rooms.has(code));return code;}
 function player(name,host=false){return {id:token().slice(0,12),token:token(),name:cleanName(name)||'원정대원',ready:false,seen:clock(),seq:0,host};}
 function view(room,p,includeToken=false){return {code:room.code,me:p.id,...(includeToken?{token:p.token}:{}),host:room.host,status:room.status,paused:room.paused,revision:room.revision,seq:p.seq,state:snapshot(room.state),players:room.players.map(z=>({id:z.id,name:z.name,ready:z.ready,connected:clock()-z.seen<12000}))};}
 function auth(room,req){const value=req.headers.authorization;if(typeof value!=='string'||!value.startsWith('Bearer '))fail(401,'원정대 인증이 필요합니다.');const t=value.slice(7);const p=room.players.find(z=>safeEqual(t,z.token));if(!p)fail(401,'재접속 인증을 확인하세요.');p.seen=clock();room.lastSeen=clock();return p;}
 function limit(key,max,ms){const now=clock();let r=rates.get(key);if(!r||now>=r.until){if(!r&&rates.size>=4096)fail(503,'서버가 잠시 바쁩니다.');r={n:0,until:now+ms};rates.set(key,r);}if(++r.n>max)fail(429,'요청이 많습니다. 잠시 뒤 다시 시도하세요.');}
 async function body(req){let bytes=0,parts=[];for await(const part of req){bytes+=part.length;if(bytes>MAX_BODY)fail(413,'요청이 너무 큽니다.');parts.push(part);}let value;try{value=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{fail(400,'JSON 요청이 필요합니다.');}if(!value||typeof value!=='object'||Array.isArray(value))fail(400,'요청 형식이 올바르지 않습니다.');return value;}
 function expire(){const now=clock();for(const [code,r]of rooms)if(now-r.lastSeen>ROOM_TTL)rooms.delete(code);for(const [key,r]of rates)if(now>=r.until)rates.delete(key);}
 const server=http.createServer(async(req,res)=>{
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' http: https:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"};
  const send=(status,value)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
  try{
   const host=req.headers.host||'',origin=req.headers.origin,addr=server.address();
   const trustedHosts=new Set(configuredHosts);
   if(addr&&typeof addr==='object'){const suffix=addr.port===80?'':`:${addr.port}`;
    if(!['0.0.0.0','::'].includes(addr.address)){const literal=addr.address.includes(':')?`[${addr.address}]`:addr.address;trustedHosts.add(literal+suffix);}
    if(addr.address==='127.0.0.1'||addr.address==='::1'){trustedHosts.add('localhost'+suffix);}
   }
   if(!trustedHosts.has(host))fail(403,'허용된 서버 주소에서 접속하세요.');
   const sameOrigins=new Set([`http://${host}`,...configuredOrigins]);
   if(origin&&!sameOrigins.has(origin))fail(403,'허용된 사이트에서 접속하세요.');
   if(origin){headers['Access-Control-Allow-Origin']=origin;headers.Vary='Origin';}
   if(req.method==='OPTIONS'){headers['Access-Control-Allow-Methods']='GET, POST, OPTIONS';headers['Access-Control-Allow-Headers']='Content-Type, Authorization';res.writeHead(204,headers);res.end();return;}
   const url=new URL(req.url,'http://localhost');if(url.search)fail(400,'쿼리 문자열은 지원하지 않습니다.');
   const ip=req.socket.remoteAddress||'unknown';expire();limit(`ip:${ip}`,420,10000);
   if(!url.pathname.startsWith('/api/')){if(req.method!=='GET')fail(405,'GET 요청만 가능합니다.');const file=STATIC.get(url.pathname);if(!file)fail(404,'파일이 없습니다.');const bytes=await readFile(new URL(file,ROOT));res.writeHead(200,{...headers,'Content-Type':mime[file.split('.').at(-1)],'Cache-Control':'no-cache'});res.end(bytes);return;}
   if(url.pathname==='/api/health'&&req.method==='GET'){send(200,{ok:true,version:1});return;}
   if(req.method==='POST'&&['/api/rooms','/api/rooms/join'].includes(url.pathname)){
    if(!String(req.headers['content-type']||'').startsWith('application/json'))fail(415,'JSON 요청이 필요합니다.');limit(`create:${ip}`,12,60000);const b=await body(req);let r,p;
    if(url.pathname==='/api/rooms'){
     if(rooms.size>=maxRooms)fail(503,'서버 방이 가득 찼습니다.');if(b.difficulty!==undefined&&!['calm','normal','hard'].includes(b.difficulty))fail(400,'난이도를 확인하세요.');if(b.seed!==undefined&&(typeof b.seed!=='string'||b.seed.length>32))fail(400,'지도 이름은 32자까지 가능합니다.');
     p=player(b.name,true);r={code:roomCode(),host:p.id,players:[p],state:createGame(b.seed||'새벽의 숲',b.difficulty||'normal'),status:'lobby',paused:false,revision:1,lastSeen:clock()};rooms.set(r.code,r);
    }else{
     if(!codePattern.test(b.code||''))fail(400,'방 코드 여섯 자리를 확인하세요.');r=rooms.get(b.code);if(!r)fail(404,'방이 없거나 만료되었습니다.');if(r.status!=='lobby')fail(409,'시작한 원정에는 저장된 인증으로 재접속만 가능합니다.');if(r.players.length>=4)fail(409,'원정대는 최대 네 명입니다.');p=player(b.name);r.players.push(p);r.lastSeen=clock();r.revision++;
    }send(201,view(r,p,true));return;
   }
   const match=/^\/api\/rooms\/([A-HJ-NP-Z2-9]{6})(?:\/(action|ready|start|pause))?$/.exec(url.pathname);if(!match)fail(404,'경로가 없습니다.');const r=rooms.get(match[1]);if(!r)fail(404,'방이 없거나 만료되었습니다.');const p=auth(r,req);limit(`player:${p.token}`,80,10000);
   if(req.method==='GET'&&!match[2]){send(200,view(r,p));return;}
   if(req.method!=='POST'||!match[2])fail(405,'요청 방법이 올바르지 않습니다.');if(!String(req.headers['content-type']||'').startsWith('application/json'))fail(415,'JSON 요청이 필요합니다.');const b=await body(req);
   if(!Number.isSafeInteger(b.seq)||b.seq<=p.seq)fail(409,'이미 처리한 명령입니다. 재접속 후 다시 시도하세요.');const kind=match[2];
   if(kind==='ready'){if(r.status!=='lobby')fail(409,'이미 시작한 원정입니다.');if(typeof b.ready!=='boolean')fail(400,'준비 상태를 확인하세요.');p.ready=b.ready;}
   if(kind==='start'){if(r.host!==p.id)fail(403,'방장만 시작할 수 있습니다.');if(r.status!=='lobby'||r.players.length<2||!r.players.every(z=>z.ready))fail(409,'2~4명 모두 준비한 뒤 시작하세요.');r.status='playing';}
   if(kind==='pause'){if(r.host!==p.id)fail(403,'방장만 멈출 수 있습니다.');if(r.status!=='playing'||typeof b.paused!=='boolean')fail(409,'시작한 원정에서만 멈출 수 있습니다.');r.paused=b.paused;}
   if(kind==='action'){if(r.status!=='playing'||r.paused)fail(409,'원정을 시작하거나 일시정지를 풀어 주세요.');const result=command(r.state,b.command);if(!result.ok)fail(400,result.error);r.state._route=null;}
   p.seq=b.seq;r.revision++;send(200,view(r,p));
  }catch(e){send(e.status||500,e.status?{error:e.message}:{error:'서버에서 요청을 처리하지 못했습니다.'});}
 });
 // One authoritative fixed tick per interval; lag slows the host instead of accepting client time.
 tickTimer=setInterval(()=>{expire();for(const r of rooms.values())if(r.status==='playing'&&!r.paused){const previous=r.state.tick;step(r.state);if(r.state.tick!==previous)r.revision++;if(['won','lost'].includes(r.state.phase)){r.status='finished';r.revision++;}}},100);tickTimer.unref();
 server.requestTimeout=5000;server.headersTimeout=5000;server.keepAliveTimeout=1000;
 server.on('close',()=>clearInterval(tickTimer));return server;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||8787);if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT must be 1..65535');const allowedOrigins=(process.env.ALLOWED_ORIGINS||'').split(',').filter(Boolean).map(v=>new URL(v).origin);const allowedHosts=(process.env.ALLOWED_HOSTS||'').split(',').map(v=>v.trim()).filter(Boolean);const server=createCoopServer({allowedOrigins,allowedHosts});server.listen(port,host,()=>console.log(`성벽의 새벽 협동 서버: http://${host}:${port} (방 상태는 메모리에만 저장됩니다.)`));
}
