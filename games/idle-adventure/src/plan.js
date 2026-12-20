/* Read-only real-roster rehearsal. No session, loot or persistent writes. */
(function(root){
'use strict';
var E=typeof module!=='undefined'&&module.exports?require('./engine'):root.IA;
// Fingerprint the resolved combatants rather than a hand-picked subset of save fields.
// Changes in inherited skills, gifts, stars, bonds, awakenings, equipment and shiny bonuses
// are reflected by heroStats even if their storage format changes later.
function signature(d,n,at){
 var ids=E.party(d),week=E.weekRule(at),season=E.seasonAt(at);
 return JSON.stringify([n,ids,ids.map(function(id){return E.heroStats(d,id,ids);}),E.globalMul(d),d.att,d.cur,E.maxFloor(d),E.quickRoad(d,n),d.camp.luck|0,week.key,season.key]);
}
function options(d){var current=E.party(d),out=[{id:'current',party:current.slice()}];
 function add(id,ids){if(ids.length&&out.every(function(x){return x.party.join('|')!==ids.join('|');}))out.push({id:id,party:ids});}
 var tank=current.slice().sort(function(a,b){return (E.HERO[b].role==='tank')-(E.HERO[a].role==='tank')||current.indexOf(a)-current.indexOf(b);});add('front',tank);
 current.forEach(function(id,i){if(i>0){var p=current.slice();p.splice(i,1);p.unshift(id);add('front-'+id,p);}});
 return out.slice(0,5);
}
function preview(d,n,at){n=Math.floor(+n);if(!isFinite(n)||n<1||n>E.maxFloor(d)||!E.party(d).length)return null;
 var sig=signature(d,n,at),sample=E.hash('formation rehearsal',n),rows=options(d).map(function(o){var copy=JSON.parse(JSON.stringify(d));copy.party=o.party.slice();copy.att=sample;var b=E.createBattle(copy,n,{at:at});
 for(var i=0;i<600&&!b.done;i++)E.tick(b);
 var hp=b.H.reduce(function(v,h){return v+Math.max(0,h.hp);},0),max=b.H.reduce(function(v,h){return v+h.max;},0);
 return {id:o.id,party:o.party,result:b.done||'ongoing',seconds:Math.round(b.time*10)/10,hp:Math.round(100*hp/max),wave:b.wave+1,power:E.power(copy)};});
 return {n:n,signature:sig,rows:rows};
}
var api={preview:preview,signature:signature};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.IAPlan=api;
})(this);
