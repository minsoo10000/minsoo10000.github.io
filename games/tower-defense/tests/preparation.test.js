// Preparation preferences are UI-only; existing explicit choices and unknown data survive.
'use strict';
const assert=require('assert/strict'), S=require('../src/save.js');
assert.equal(S.defaults().autoWave,false);
for(const raw of [null,'{',{}, {schema:1,cleared:{0:1}}, {schema:4,cleared:{},autoWave:'yes'}]) assert.equal(S.migrate(raw).autoWave,false);
for(const autoWave of [true,false]) {
  const original={schema:4,cleared:{0:1},autoWave,future:{keep:['yes']}};
  const before=JSON.stringify(original), result=S.migrate(original);
  assert.equal(result.autoWave,autoWave); assert.deepEqual(result.future,original.future); assert.equal(JSON.stringify(original),before);
}
console.log('PASS preparation: fresh/missing/invalid choices off; explicit choices and unknown data retained without mutating source');
