const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('reachable shop describes current stage benefits and fixed daily/weekly rules',()=>{
 const root=path.resolve(__dirname,'..');
 for(const rel of ['src/index.template.html','index.html']){const s=fs.readFileSync(path.join(root,rel),'utf8');assert.ok(!s.includes('스테이지 도전과 자유 원정 모두에 쓰여요.'));assert.ok(s.includes('상점 강화는 스테이지 도전에 적용돼요. 일일·주간 원정은 정해진 조건으로 진행해요.'));}
 const en=fs.readFileSync(path.join(root,'src/i18n.js'),'utf8');assert.ok(en.includes('Shop boosts apply to stage expeditions. Daily and weekly expeditions use fixed conditions.'));
});
