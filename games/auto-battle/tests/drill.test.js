const A=require('node:assert/strict'),D=require('../src/drill.js');
function run(route, inputs){const s=D.make(route);while(!s.result){if(inputs[s.round]&&inputs[s.round].includes(s.tick))D.burst(s);D.step(s);}return s;}
let s=run(0,[[46],[90],[84]]);A.equal(s.result,'won');A.equal(s.hp,5);A.equal(s.blocked,5);A.equal(s.pairs,2);A.equal(s.wasted,0);
s=run(0,[[46],[40,136],[84]]);A.equal(s.result,'won');A.equal(s.hp,2);A.equal(s.pairs,1);A.equal(s.wasted,1);
s=run(0,[[],[],[]]);A.equal(s.result,'lost');A.equal(s.hp,0);A.equal(s.blocked,0);
s=run(0,[[0,30],[0],[0]]);A.ok(s.wasted>0);A.equal(s.result,'lost');
s=run(1,[[46],[82],[58,155]]);A.equal(s.result,'won');A.equal(s.blocked,6);A.equal(s.hp,5);
const a=D.make(0),b=D.make(0);D.burst(a);A.notDeepEqual(a,b);A.equal(D.burst(a),false);for(let i=0;i<D.COOLDOWN;i++)D.step(a);A.equal(a.cd,0);A.equal(b.tick,0);
console.log('Quick Defense: timing, cooldown, survival, feint, overlap, difficulty order and isolated attempts pass');
