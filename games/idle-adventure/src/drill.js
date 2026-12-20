/* Campfire Drill is intentionally ephemeral and never receives a player save. */
(function (root) {
  'use strict';
  var IA = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.IA;
  var S = typeof module !== 'undefined' && module.exports ? require('./save.js') : root.IAS;
  var TEAMS = Object.freeze({ shield: Object.freeze(['bori','doto','saebyeok','morae']), tempo: Object.freeze(['bori','doto','sol','morae']) });
  function start(key) {
    if (!Object.prototype.hasOwnProperty.call(TEAMS,key)) return null;
    var d=S.migrate(null); d.party=TEAMS[key].slice();
    d.party.forEach(function(id){d.heroes[id]={lv:5,g:{}};});
    d.att=0;
    var b=IA.createBattle(d,7,{at:Date.UTC(2026,0,1),week:{m:{}},season:{oi:-1}});
    return { key:key, field:{d:d,b:b}, acc:0, result:null, last:null, counts:{shelter:0,tempo:0} };
  }
  function advance(run, dt) {
    if (!run || run.result || !isFinite(dt) || dt<=0) return [];
    var b=run.field.b, ev=[];run.acc+=Math.min(.25,dt);
    while (run.acc >= IA.T && !run.result) {
      run.acc-=IA.T;IA.tick(b);
      b.ev.forEach(function(e){
        if(e.k==='combo'&&Object.prototype.hasOwnProperty.call(run.counts,e.tactic)){
          run.counts[e.tactic]++;run.last=e.tactic;
          if(e.tactic==='tempo')b.H.forEach(function(h,i){if(h.alive&&h.role==='warrior')ev.push({k:'drillCue',i:i});});
        }
        // Combat rendering only. Don't forward loot, rewards or progression events.
        if(e.k==='combo'||e.k==='act'||e.k==='heal'||e.k==='skill'||e.k==='hit'||e.k==='death')ev.push(e);
      });
      b.ev=[];
      if(b.done||b.time>=35)run.result=b.done==='clear'?'clear':b.done==='wipe'?'wipe':'time';
    }
    return ev;
  }
  var api={teams:TEAMS,start:start,advance:advance};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.IADrill=api;
})(this);