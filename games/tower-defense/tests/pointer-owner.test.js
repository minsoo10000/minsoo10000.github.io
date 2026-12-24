const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const LG=require('../src/engine.js'), viewRoot={LG}; vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/view.js'),'utf8'),viewRoot); const VIEW=viewRoot.LGView;
// Use the production event-handler block and real engine; only geometry, event delivery and labels are mocked.
const source=fs.readFileSync(path.join(__dirname,'../src/ui.js'),'utf8');
const begin=source.indexOf('    function tileAt(cx, cy) {'),end=source.indexOf('    board.tabIndex = 0;',begin);
A.ok(begin>=0&&end>begin);
const near=source.indexOf('  function lampAt(cx, cy, reach, skip) {'),nearEnd=source.indexOf('  function boardTap(cx, cy) {',near);   // shared with taps, so it sits outside the handler block
A.ok(near>=0&&nearEnd>near);
function fixture(){
 const st=LG.createGame(0,{rules:13,seed:74});st.gold=1000;LG.summon(st);
 const tiles=[];for(let y=0;y<LG.ROWS;y++)for(let x=0;x<LG.COLS;x++)if(LG.isBuildable(st.map,x,y,st.rules))tiles.push([x,y]);
 A.ok(tiles.length>=3);A.ok(LG.place(st,0,...tiles[0]).ok);
 const listeners={},rootListeners={},classes=new Set(),labels={},captures=[];let saves=0,taps=0;
 const label=id=>labels[id]??=( {hidden:true,dataset:{},textContent:''} );
 const G={st,paused:false,drag:null,cursor:null},board={addEventListener:(k,f)=>listeners[k]=f,getBoundingClientRect:()=>({left:0,top:0,width:LG.COLS*100,height:LG.ROWS*100}),classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},setPointerCapture:id=>captures.push(id)};
 const root={addEventListener:(k,f)=>rootListeners[k]=f};
 const context={LG,VIEW,G,board,root,down:null,doc:{querySelector:()=>null},$:id=>id==='board'?board:label(id),onScreen:()=>true,t:(k)=>k,tname:k=>k,detailNum:n=>n,footprintPercent:n=>0,boardTap:()=>taps++,setMode:()=>{},placeTip:()=>{},saveRun:()=>saves++};
 vm.runInNewContext(source.slice(near,nearEnd)+source.slice(begin,end),context);
 const event=(kind,id,tile,extra={})=>listeners[kind]({pointerId:id,pointerType:'touch',isPrimary:true,button:0,clientX:tile[0]*100+50,clientY:tile[1]*100+50,...extra});
 const start=()=>{event('pointerdown',7,tiles[0]);event('pointermove',7,tiles[1]);A.ok(G.drag);};
 const unchanged=before=>{A.equal(LG.serialize(st),before);A.equal(saves,0);A.equal(taps,0);};
 const done=tile=>{A.deepEqual([st.towers[0].x,st.towers[0].y],tile);A.equal(saves,1);A.equal(taps,0);A.equal(G.drag,null);A.equal(label('dragPreview').hidden,true);A.equal(classes.has('dragging'),false);};
 return {st,tiles,event,start,unchanged,done,G,rootListeners,board,captures,label};
}
for(const kind of ['pointercancel','lostpointercapture']){
 test('auxiliary '+kind+' does not cancel active owner',()=>{
 const x=fixture(),before=LG.serialize(x.st);x.start();
 x.event(kind,9,x.tiles[2],{isPrimary:false});A.ok(x.G.drag,'unrelated '+kind+' must not erase preview');
 x.unchanged(before);x.event('pointerup',9,x.tiles[2],{isPrimary:false});x.unchanged(before);
 x.event('pointerup',7,x.tiles[1]);x.done(x.tiles[1]);
 });
 test('owner '+kind+' cancels and fresh gesture works',()=>{
 const y=fixture(),raw=LG.serialize(y.st);y.start();y.event(kind,7,y.tiles[1]);A.equal(y.G.drag,null);
 y.event('pointerup',7,y.tiles[1]);y.unchanged(raw);y.start();y.event('pointerup',7,y.tiles[1]);y.done(y.tiles[1]);
 });
}
test('mixed primary pointer types preserve first captured owner',()=>{
 const x=fixture(),raw=LG.serialize(x.st);x.start();
 x.event('pointerdown',9,x.tiles[2],{pointerType:'mouse'});x.event('pointermove',9,x.tiles[0],{pointerType:'mouse'});
 x.event('pointerup',9,x.tiles[0],{pointerType:'mouse'});x.unchanged(raw);
 A.deepEqual(x.captures,[7]);A.ok(x.G.drag);x.event('pointerup',7,x.tiles[1]);x.done(x.tiles[1]);
});
test('blur cancels and permits fresh gesture',()=>{
 const x=fixture(),raw=LG.serialize(x.st);x.start();x.rootListeners.blur();A.equal(x.G.drag,null);
 x.event('pointerup',7,x.tiles[1]);x.unchanged(raw);x.start();x.event('pointerup',7,x.tiles[1]);x.done(x.tiles[1]);
});
