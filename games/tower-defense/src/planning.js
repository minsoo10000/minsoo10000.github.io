/* Read-only decisions: use the current engine's actual stats and actions on detached shadows.
 * No random draw, gold, replay, discoveries, cooldown or save field is changed by reading a preview. */
(function(root,factory){'use strict';var api=factory(typeof module!=='undefined'&&module.exports?require('./engine.js'):root.LG);if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LGPlan=api;})(typeof window!=='undefined'?window:globalThis,function(LG){
  'use strict';
  function copy(o){return Object.assign({},o);}
  function stats(st,tower){
    // effLv caches by tower identity; preview clones must never replace the live tower's cached stats.
    var x=LG.effLv(st,copy(tower));
    return {hit:x.dmg==null?null:x.dmg,beamMin:x.dpsMin==null?null:x.dpsMin,beamMax:x.dpsMax==null?null:x.dpsMax,rate:x.rate||null,crit:x.crit||0,range:x.range};
  }
  function kindUpgrade(st,type){
    if(!st||st.rules<4||!Array.isArray(st.towers)||LG.TOWER_ORDER.indexOf(type)<0)return null;
    var level=(st.kup&&st.kup[type])||0, field=st.towers.filter(function(t){return t.type===type;});
    field.sort(function(a,b){return (b.g||1)-(a.g||1)||a.id-b.id;});
    var basis=field[0]||{type:type,g:1,lvl:0,x:-1,y:-1,cx:-.5,cy:-.5};
    function at(delta){var next=copy(st);next.kup=copy(st.kup);next.kup[type]=level+delta;return stats(next,basis);}
    return {type:type,level:level,cost:LG.kupCost(st,type),field:field.length,sample:{id:basis.id||null,g:basis.g||1,x:field.length?basis.x:null,y:field.length?basis.y:null},before:at(0),normal:at(1),great:at(2),normalChance:1-LG.KIND_GREAT_CHANCE,greatChance:LG.KIND_GREAT_CHANCE};
  }
  function merge(st,target,plan){
    if(!st||!target||!plan)return null;
    var result=LG.mergeResult({t:target.type,g:target.g},plan.item,st);if(!result)return null;
    var shadow=JSON.parse(LG.serialize(st)); // Engine actions may touch several nested bookkeeping lists.
    var before=LG.placementFootprint(st,target,target.x,target.y), partner=plan.tower?LG.placementFootprint(st,plan.tower,plan.tower.x,plan.tower.y):null;
    var applied=plan.tower?LG.move(shadow,plan.tower.id,target.x,target.y):LG.place(shadow,plan.hand,target.x,target.y);
    if(!applied.ok||!applied.tower)return null;
    return {now:stats(st,target),from:st.towers.length,to:shadow.towers.length,fieldMaterial:!!plan.tower,type:applied.tower.type,g:applied.tower.g,before:before,partner:partner,after:LG.placementFootprint(shadow,applied.tower,target.x,target.y),stats:stats(shadow,applied.tower)};
  }
  return {kindUpgrade:kindUpgrade,merge:merge};
});
