/* Quick Defense: local scoreless timing scenario, independent of all Journey/Daily saves. */
(function(root){
  'use strict';
  var TPS=30, ROUND=180, COOLDOWN=96, HP=6;
  // Telegraph ticks, impact ticks, damage, ring position. Damage 0 marks a visibly off-fire feint.
  var plans=[
    [[[18,63,2,0]],[[15,58,1,1],[69,117,2,0],[81,132,2,2]],[[11,54,0,3],[47,96,2,2],[76,120,2,1]]],
    [[[15,58,0,3],[35,78,2,2]],[[12,56,1,0],[54,105,2,1],[74,124,2,2]],[[13,72,2,0],[50,91,2,1],[110,156,1,2]]]
  ];
  function make(route){
    route=route===1?1:0;
    var waves=plans[route].map(function(list){return list.map(function(a){return {show:a[0], hit:a[1], dmg:a[2], position:a[3], done:false};});});
    return {route:route, round:0, tick:0, hp:HP, cd:0, blocked:0, pairs:0, wasted:0, damage:0, result:null, event:null, waves:waves};
  }
  function threats(s){return s.waves[s.round].filter(function(a){return !a.done&&a.show<=s.tick&&s.tick<a.hit;});}
  function burst(s){
    if(s.result||s.cd>0)return false;
    var selected=threats(s).filter(function(a){return a.dmg>0;});
    selected.forEach(function(a){a.done=true;});
    s.blocked+=selected.length;if(selected.length>=2)s.pairs++;
    if(!selected.length)s.wasted++;
    s.cd=COOLDOWN;s.event={kind:selected.length?'block':'miss', count:selected.length};return true;
  }
  function step(s){
    if(s.result)return;
    s.tick++;if(s.cd>0)s.cd--;
    var dmg=0;
    s.waves[s.round].forEach(function(a){if(!a.done&&a.hit===s.tick){a.done=true;dmg+=a.dmg;}});
    if(dmg){s.hp=Math.max(0,s.hp-dmg);s.damage+=dmg;s.event={kind:'hurt',count:dmg};}
    if(!s.hp){s.result='lost';return;}
    if(s.tick===ROUND){
      if(s.round===s.waves.length-1){s.result='won';return;}
      s.round++;s.tick=0;s.event={kind:'round',count:s.round+1};
    }
  }
  var api={TPS:TPS,ROUND:ROUND,COOLDOWN:COOLDOWN,HP:HP,make:make,threats:threats,burst:burst,step:step};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.EKD=api;
})(typeof window!=='undefined'?window:this);
