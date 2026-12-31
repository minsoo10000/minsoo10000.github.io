/* Opt-in memory forge. Pure decisions; all star/skill changes use the existing forge. */
(function(root){
 'use strict';
 var node=typeof module!=='undefined'&&module.exports,D=node?require('./data.js'):root.IAD,E=node?require('./engine.js'):root.IA;
 var known=new Set(D.HEROES.map(function(h){return h.id;}));
 var protectable=new Set(D.HEROES.concat(D.MIXES).map(function(h){return h.id;}));
 function fresh(){return {v:1,enabled:false,protected:{},handled:'',recent:[]};}
 function clean(x){
  if(x&&x.v!==undefined&&x.v!==1)return JSON.parse(JSON.stringify(x)); // future settings remain inert and intact
  var a=fresh();
  if(x===undefined)return a;
  if(!x||typeof x!=='object'||Array.isArray(x))return {v:0,raw:JSON.parse(JSON.stringify(x))};
  // Malformed opt-in/protection envelopes must not erase a lock and remain enabled.
  if(x.v!==1||typeof x.enabled!=='boolean'||!x.protected||typeof x.protected!=='object'||Array.isArray(x.protected)||Object.keys(x.protected).some(function(id){return !protectable.has(id)||x.protected[id]!==true;})||typeof x.handled!=='string'||x.handled.length>600||!Array.isArray(x.recent))return {v:0,raw:JSON.parse(JSON.stringify(x))};
  a.enabled=x.enabled===true;
  if(x.protected&&typeof x.protected==='object')Object.keys(x.protected).forEach(function(id){if(protectable.has(id)&&x.protected[id]===true)a.protected[id]=true;});
  if(typeof x.handled==='string'&&x.handled.length<=600)a.handled=x.handled;
  if(x.recent.some(function(r){return !(r&&known.has(r.target)&&Array.isArray(r.mats)&&r.mats.length===2&&r.mats[0]!==r.mats[1]&&r.mats.every(function(id){return known.has(id)&&id!==r.target;})&&Number.isInteger(r.before)&&r.before>=1&&r.after===r.before+1&&known.has(r.skill)&&Number.isInteger(r.serial)&&r.serial>=0);}))return {v:0,raw:JSON.parse(JSON.stringify(x))};
  a.recent=x.recent.slice(-5).map(function(r){return {target:r.target,mats:r.mats.slice(),before:r.before,after:r.after,skill:r.skill,serial:r.serial};});
  return a;
 }
 function settings(d){var a=clean(d.autoMerge);return a.v===1?a:{v:a.v,enabled:false,protected:{},handled:'',recent:[]};}
 function token(d){return String(+d.copyN||0)+':'+d.order.filter(function(id){return known.has(id);}).join(',');}
 function equipped(d,id){var g=d.heroes[id]&&d.heroes[id].g;return !!g&&Object.keys(g).some(function(k){return !!g[k];});}
 function protectedMaterial(d,id,a){return a.protected[id]||E.party(d).indexOf(id)>=0||equipped(d,id)||E.shinyOf(d,id)||!!E.giftOf(d,id)||E.awakeOf(d,id)>0;}
 function preview(d){
  var a=settings(d);if(a.v!==1||d.skillWait||d.giftWait)return null;
  var targets=d.order.filter(function(id){return d.heroes[id]&&known.has(id)&&!a.protected[id]&&!E.shinyOf(d,id);});
  for(var n=0;n<targets.length;n++){
   var target=targets[n],role=E.HERO[target].role,stars=E.starOf(d,target);
   var mats=d.order.filter(function(id){return id!==target&&d.heroes[id]&&known.has(id)&&E.HERO[id].role===role&&E.starOf(d,id)===stars&&E.copiesOf(d,id)>=1&&!protectedMaterial(d,id,a);}).sort().slice(0,2);
   if(mats.length!==2||!E.canSkillSynth(d,target,mats))continue;
   var w=E.skillChoices(d,target,mats);if(!w)continue;
   var s=E.equippedSkill(d,target);
   return {target:target,mats:w.mats.slice(),before:stars,after:stars+1,skill:s.source,rank:Math.max(s.rank,E.sigRank(stars+1)),serial:w.serial,recipe:w.recipe};
  }
  return null;
 }
 function same(a,b){return !!a&&JSON.stringify(a)===JSON.stringify(b);}
 function apply(d,expected,automatic){
  var a=settings(d);if(a.v!==1||automatic&&!a.enabled)return false;
  if(automatic&&a.handled===token(d))return false;
  var p=preview(d);if(!same(p,expected))return false;
  // Keep the recipient's selected skill. The two donors remain owned; only one spare memory each is spent.
  var w=E.prepareSkillSynth(d,p.target,p.mats);if(!w||!E.chooseSkill(d,w.serial,0))return false;
  a.handled=token(d);a.recent.push({target:p.target,mats:p.mats.slice(),before:p.before,after:p.after,skill:p.skill,serial:p.serial});a.recent=a.recent.slice(-5);d.autoMerge=a;
  return true;
 }
 function due(d){var a=settings(d);return a.v===1&&a.enabled&&a.handled!==token(d);}
 function handleEmpty(d){var a=settings(d);if(a.v!==1)return false;a.handled=token(d);d.autoMerge=a;return true;}
 var api={fresh:fresh,clean:clean,settings:settings,preview:preview,apply:apply,due:due,handleEmpty:handleEmpty,token:token};
 if(node)module.exports=api;else root.IAAutoMerge=api;
})(this);
