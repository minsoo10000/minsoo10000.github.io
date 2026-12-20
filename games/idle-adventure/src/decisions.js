/* Read-only kit and near-term growth decisions. Does not predict a battle or reward. */
(function(root){
'use strict';
var E=typeof module!=='undefined'&&module.exports?require('./engine'):root.IA;
function view(d,id,item){var copy=Object.assign({},d),hs=Object.assign({},d.heroes),h=d.heroes[id];
 if(!h||!E.HERO[id]||!item||['w','a','c'].indexOf(item.s)<0)return null;
 copy.heroes=hs;hs[id]=Object.assign({},h,{g:Object.assign({},h.g)});hs[id].g[item.s]=item;
 var party=E.party(d),ids=party.indexOf(id)>=0?party:[id],before=E.heroStats(d,id,ids),after=E.heroStats(copy,id,ids);
 return {id:id,active:party.indexOf(id)>=0,before:before,after:after,powerBefore:E.power(d,ids),powerAfter:E.power(copy,ids),item:item,current:h.g[item.s]};
}
function nextLevels(d){return E.party(d).map(function(id){var h=d.heroes[id],n=Math.min(1e9,E.nextMilestone(h.lv)),copy=Object.assign({},d),total=0; copy.heroes=Object.assign({},d.heroes);copy.heroes[id]=Object.assign({},h);
 for(var i=h.lv;i<n;i++)total+=E.levelCostAt(d,id,i);
 copy.heroes[id].lv=n;var ids=E.party(d),before=E.heroStats(d,id,ids),after=E.heroStats(copy,id,ids);
 return {id:id,level:h.lv,target:n,cost:total,capped:n<=h.lv,affordable:n>h.lv&&total<=d.gold,missing:Math.max(0,total-d.gold),before:before,after:after};
});}
var api={gear:view,nextLevels:nextLevels};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.IADecisions=api;
})(this);
