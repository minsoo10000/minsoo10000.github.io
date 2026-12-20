const B=require('../src/engine'),A=require('node:assert/strict'),crypto=require('node:crypto');
for(const v of require('./fixtures/bank-arc-legacy.json')) {const s=B.replay(v.key,v.log);A(s);A.equal(crypto.createHash('sha256').update(JSON.stringify(B.clone(s))).digest('hex'),v.sha,'legacy exact full state '+v.key)}
console.log('PASS old-key full-state parity: '+require('./fixtures/bank-arc-legacy.json').length);
