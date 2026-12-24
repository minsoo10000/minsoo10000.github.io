// Deterministic longitudinal audit. Single never looks ahead; novice/casual/strong compare 2/4/19 candidate aims.
//   node tools/balance-audit.js [--seeds 4] [--stages 10] [--profiles single,novice,casual] [--routes current] [--out file]
// --routes: current = the journey a new player starts today (picture walls, every brick, party balls; the next stage
//           comes from the save module exactly as in the game); old = the I/T route; balanced = the A route of 2026-12-19.
//           Old and balanced are only for comparing with earlier notes: players keep them only in saved runs.
'use strict';
const B = require('../src/engine.js'), S = require('../src/save.js'), bot = require('./bot.js'), fs = require('node:fs');
function random(seed) { return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296); }
function choose(st, profile, rnd) {
  if (profile === 'single') return 20 + Math.floor(rnd() * 141);
  if (profile === 'sweep') return [30, 135, 55, 115, 80, 145][st.shots % 6];
  return bot.chooseAim(st, profile === 'strong' ? 'careful' : profile, rnd);
}
const ROUTES = ['current', 'old', 'balanced'];
// route: 'current' | 'old' | 'balanced' (true/false still mean balanced/old for older callers)
function audit(profile, seeds, maxStage, route, shop) {
  if (route === true) route = 'balanced'; else if (route === false || route == null) route = 'old';
  if (ROUTES.indexOf(route) < 0) throw Error('unknown route ' + route);
  const out = [], balanced = route === 'balanced';
  for (let seed = 1; seed <= seeds; seed++) {
    const rnd = random(seed), d = route === 'current' ? S.migrate(null) : null;
    let key = route === 'current' ? B.allBricksKey(B.partyJourneyKey(1, B.BASE_POOL, shop || {})) : (balanced ? B.balancedJourneyKey : B.journeyKey)(1, B.BASE_POOL, shop || {});
    for (let n = 1; key && n <= maxStage; n++) {
      const st = B.newGame(key), hp = st.ents.reduce((s,e) => s+e.hp+e.shield, 0);
      for (let t = 0; !st.over && t < 150; t++) {
        if (st.phase === 'pick') B.input(st, bot.pickUp(st, rnd));
        else B.shoot(st, choose(st, profile, rnd));
      }
      out.push({ profile, route, balanced, seed, n, initialHp: hp, shots: st.shots, heartsLost: st.heartsLost, cause: st.cause, balls: st.balls, power: st.power });
      if (d) { S.recordRun(d, B.summary(st), { journey: true }); key = st.cause === 'clear' && d.journey ? d.journey.key : ''; }
      else key = st.cause === 'clear' ? B.nextChainKey(st) : '';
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
  const seeds=+value('--seeds','4'), stages=+value('--stages','10'), profiles=value('--profiles','single,novice,casual').split(','), output=value('--out',''), routes=value('--routes','current').split(',');
  if (!(seeds>=1&&seeds<=32&&stages>=1&&stages<=12)) throw Error('audit bounds');
  if (output) fs.writeFileSync(output,'');
  const table=[];
  for(const route of routes) for(const profile of profiles) {
    const rows=audit(profile,seeds,stages,route,{}), sum=summarize(rows), text=JSON.stringify({profile,route,seeds,stages:sum,rows});
    if(output) fs.appendFileSync(output,text+'\n');
    const last=sum[sum.length-1]||{n:0};
    table.push({route,profile,'cleared per stage':sum.map(x=>x.clears+'/'+x.attempts).join(' '),'median shots':sum.map(x=>x.shots).join(' '),'last stage reached':last.n});
  }
  console.table(table);
  if(!output) console.log('(--out file keeps every run as JSON lines)');
}
module.exports={audit,summarize,ROUTES};
