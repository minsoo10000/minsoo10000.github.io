const assert=require('node:assert/strict');
const S=require('../src/save.js');
for(const raw of ['{bad','null','[]','17','"hello"']){
 const b=JSON.stringify({data:{[S.KEY]:raw}});
 assert.equal(S.readBackup(b).ok,false,raw+' must not erase current progress');
}
const d=S.defaults(); d.candy=137; d.futureField={n:7};
const valid=S.readBackup(JSON.stringify({app:'games-box',data:{[S.KEY]:JSON.stringify(d)}}));
assert.equal(valid.ok,true);const got=JSON.parse(valid.entries[S.KEY]);assert.equal(got.candy,137);assert.deepEqual(got.futureField,{n:7});
console.log('PASS backup rejects corrupt payload without losing compatible saves');
