// Deterministic longitudinal audit. Single never looks ahead; novice/casual/strong compare 2/4/19 candidate aims.
'use strict';
const B = require('../src/engine.js'), bot = require('./bot.js'), fs = require('node:fs');
function random(seed) { return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296); }
function choose(st, profile, rnd) {
  if (profile === 'single') return 20 + Math.floor(rnd() * 141);
  if (profile === 'sweep') return [30, 135, 55, 115, 80, 145][st.shots % 6];
  return bot.chooseAim(st, profile === 'strong' ? 'careful' : profile, rnd);
}
function audit(profile, seeds, maxStage, balanced, shop) {
  const out = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const rnd = random(seed); let key = (balanced ? B.balancedJourneyKey : B.journeyKey)(1, B.BASE_POOL, shop || {});
    for (let n = 1; key && n <= maxStage; n++) {
      const st = B.newGame(key), hp = st.ents.reduce((s,e) => s+e.hp+e.shield, 0);
      for (let t = 0; !st.over && t < 150; t++) {
        if (st.phase === 'pick') B.input(st, bot.pickUp(st, rnd));
        else B.shoot(st, choose(st, profile, rnd));
      }
      out.push({ profile, balanced, seed, n, initialHp: hp, shots: st.shots, heartsLost: st.heartsLost, cause: st.cause, balls: st.balls, power: st.power });
      key = st.cause === 'clear' ? B.nextChainKey(st) : '';
    }
  }
  return out;
}
function summarize(rows) {
  const stages = [];
  for (let n = 1; n <= 12; n++) {
    const a=rows.filter(x=>x.n===n); if (!a.length) continue;
    const shots=a.map(x=>x.shots).sort((a,b)=>a-b);
    stages.push({n, attempts:a.length, clears:a.filter(x=>x.cause==='clear').length, shots:shots[Math.floor(shots.length/2)], heartLosses:a.reduce((s,x)=>s+x.heartsLost,0)});
  }
  return stages;
}
if (require.main === module) {
  const args=process.argv.slice(2), value=(key, fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
  const seeds=+value('--seeds','4'), stages=+value('--stages','10'), profiles=value('--profiles','single,novice,casual').split(','), output=value('--out','');
  if (!(seeds>=1&&seeds<=32&&stages>=1&&stages<=12)) throw Error('audit bounds');
  if (output) fs.writeFileSync(output,'');
  for(const profile of profiles) for(const balanced of [false,true]) {
    const rows=audit(profile,seeds,stages,balanced,{}), text=JSON.stringify({profile,balanced,seeds,stages:summarize(rows),rows});
    if(output) fs.appendFileSync(output,text+'\n');
    console.log(text);
  }
}
module.exports={audit,summarize};
