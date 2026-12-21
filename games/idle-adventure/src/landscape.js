/* Original expedition dioramas. Static, deterministic, density-aware painted geometry.
 * Ground height and the battle lane stay fixed: this module never sees game state,
 * time, audio, storage or input. Region and night share a material system rather
 * than recolouring the same mountains. All surfaces are drawn once in IAR's cache. */
(function(root){
'use strict';
var W=360,H=210;
var BIOMES={
 trees:{sky:['#173b42','#739988','#d6c18a'],fog:'#839d88',dark:'#102f31',mid:'#305e4b',leaf:'#5a8054',light:'#c5c684',soil:'#646b46',road:'#9b8960',accent:'#e2c076'},
 hills:{sky:['#3e6974','#c2d5b4','#f0d8a2'],fog:'#a9bba0',dark:'#334e39',mid:'#6e8651',leaf:'#99a368',light:'#e6d998',soil:'#879261',road:'#c2ad7c',accent:'#d8b96f'},
 cave:{sky:['#0e1c2b','#283e4c','#477079'],fog:'#476c74',dark:'#142832',mid:'#35545b',leaf:'#50818a',light:'#a5d2cb',soil:'#536166',road:'#7c8580',accent:'#9fe2d2'},
 castle:{sky:['#302c47','#9a7f86','#d7af96'],fog:'#8a808a',dark:'#302c3c',mid:'#5c5764',leaf:'#77757a',light:'#c6b49c',soil:'#68625e',road:'#9d8c7a',accent:'#e4b875'},
 peaks:{sky:['#304d72','#9abaca','#e4ddd0'],fog:'#9fb8c9',dark:'#304b65',mid:'#58758a',leaf:'#8ca5ad',light:'#f0e8d4',soil:'#9faeb1',road:'#d0c9b6',accent:'#fff1c4'},
 stars:{sky:['#11172d','#353858','#725b72'],fog:'#4a4a72',dark:'#20253f',mid:'#474966',leaf:'#686487',light:'#bdadc6',soil:'#4a4868',road:'#7b6b88',accent:'#b9d9f4'},
 sea:{sky:['#346b7c','#a0c7c6','#e6d3a7'],fog:'#8bb5b4',dark:'#264d55',mid:'#578a87',leaf:'#84a89c',light:'#e5d9a7',soil:'#a3a68b',road:'#d4c098',accent:'#e9bc8e'},
 dunes:{sky:['#5c4058','#c68578','#f1c398'],fog:'#c2928b',dark:'#684755',mid:'#a47365',leaf:'#c59477',light:'#f0cd9b',soil:'#b38c72',road:'#d8b38a',accent:'#f5d19a'},
 mire:{sky:['#152e36','#53796b','#a5ac83'],fog:'#668d7e',dark:'#122f2d',mid:'#345c4b',leaf:'#557b51',light:'#c4cb83',soil:'#455e46',road:'#7d8260',accent:'#dbe19b'},
 clouds:{sky:['#495b85','#abb5ce','#ead5b8'],fog:'#acb8cc',dark:'#424c6f',mid:'#73819b',leaf:'#a0acb8',light:'#e9dfc9',soil:'#a4acb7',road:'#d1c6b7',accent:'#efd2a4'}
};
function rng(s){return function(){s=(Math.imul(s,1664525)+1013904223)|0;return(s>>>0)/4294967296;};}
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h;}
function rgb(c){var n=parseInt(c.slice(1),16);return[n>>16,n>>8&255,n&255];}
function mix(a,b,k){var x=rgb(a),y=rgb(b);return'rgb('+x.map(function(v,i){return Math.round(v+(y[i]-v)*k);}).join(',')+')';}
function alpha(c,a){var x=rgb(c);return'rgba('+x.join(',')+','+a+')';}
function material(base,night){if(!night)return base;var p={};Object.keys(base).forEach(function(k){p[k]=k==='sky'?['#101b30','#2e4354','#667578']:mixHex(base[k],'#14273d',.51);});p.accent='#dccea1';return p;}
function mixHex(a,b,k){var x=rgb(a),y=rgb(b);return'#'+x.map(function(v,i){return Math.round(v+(y[i]-v)*k).toString(16).padStart(2,'0');}).join('');}
function poly(g,a,c){g.fillStyle=c;g.beginPath();g.moveTo(a[0],a[1]);for(var i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();g.fill();}
function ellipse(g,x,y,rx,ry,c,angle){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,angle||0,0,Math.PI*2);g.fill();}
function stroke(g,a,c,w){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(a[0],a[1]);for(var i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.stroke();}
function gradient(g,a,b,stops){var v=g.createLinearGradient(a[0],a[1],b[0],b[1]);stops.forEach(function(s){v.addColorStop(s[0],s[1]);});return v;}
function glow(g,x,y,r,c,a){var v=g.createRadialGradient(x,y,0,x,y,r);v.addColorStop(0,alpha(c,a));v.addColorStop(1,alpha(c,0));g.fillStyle=v;g.fillRect(x-r,y-r,r*2,r*2);}
function rock(g,x,y,s,p,r,snow){var a=[x-s,y,x-s*.75,y-s*.65,x+s*.05,y-s*.9,x+s*.8,y-s*.5,x+s,y+s*.05,x+s*.3,y+s*.3];ellipse(g,x+s*.1,y+s*.25,s*1.13,s*.3,alpha(p.dark,.23));poly(g,a,p.mid);poly(g,[x-s*.75,y-s*.65,x+s*.05,y-s*.9,x+s*.3,y-s*.3,x-s*.23,y+s*.1,x-s,y],mix(p.mid,p.light,.30));poly(g,[x+s*.05,y-s*.9,x+s*.8,y-s*.5,x+s,y+s*.05,x+s*.3,y+s*.3,x+s*.3,y-s*.3],mix(p.mid,p.dark,.2));stroke(g,[x-s*.6,y-s*.58,x+s*.02,y-s*.8,x+s*.16,y-s*.39],alpha(p.light,.28),.45);if(snow)poly(g,[x-s*.76,y-s*.65,x+s*.05,y-s*.94,x+s*.8,y-s*.5,x+s*.3,y-s*.48,x+s*.15,y-s*.63,x-s*.1,y-s*.44],p.light);}
function leaf(g,x,y,s,c,a){g.save();g.translate(x,y);g.rotate(a||0);g.fillStyle=c;g.beginPath();g.moveTo(-s,0);g.quadraticCurveTo(-s*.3,-s*.65,s,0);g.quadraticCurveTo(s*.2,s*.45,-s,0);g.fill();g.restore();}
function branch(g,x,y,dx,dy,w,p,r){stroke(g,[x,y,x+dx*.45,y+dy*.35,x+dx,y+dy],p.dark,w);stroke(g,[x-w*.1,y,x+dx*.45-w*.1,y+dy*.35,x+dx-w*.1,y+dy],alpha(p.light,.17),w*.15);for(var i=0;i<11;i++){var t=.16+i*.077,bx=x+dx*t,by=y+dy*t;leaf(g,bx+(r()-.5)*w*4,by+(r()-.5)*w*3,w*.45+r()*w,p.leaf,Math.atan2(dy,dx)+(i%2?.8:-.7));}}
function trunk(g,x,y,h,w,p,r,near){
 var bend=(r()-.5)*w*6,top=x+w*.4+bend,shade=gradient(g,[x-w,y],[x+w,y],[[0,p.dark],[.33,mix(p.mid,p.dark,.2)],[.6,p.mid],[1,p.dark]]);
 poly(g,[x-w*1.7,y+3,x-w*.8+bend*.25,y-h*.3,x-w*.7+bend*.7,y-h*.68,top-w*.3,y-h,top+w*.35,y-h,x+w*.5+bend*.7,y-h*.63,x+w*.65+bend*.25,y-h*.3,x+w*1.8,y+3],shade);
 for(var i=0;i<(near?22:7);i++){var q=(r()-.5)*w*1.4;stroke(g,[x+q,y-r()*h*.1,x+q+(r()-.5)*w*.35,y-h*.4,x+q+w*.25,y-h*(.45+r()*.48)],alpha(i%3?p.dark:p.light,i%3?.45:.2),.3+r()*.6);}
 if(near){poly(g,[x-w,y-5,x-w*4,y+5,x-w*1.6,y+5,x-w*.3,y+1],p.dark);poly(g,[x+w*.5,y-5,x+w*4,y+5,x+w*1.5,y+5,x,y],p.dark);}
}
function canopy(g,x,y,w,h,p,r,distant){
 for(var i=0;i<(distant?40:105);i++){var a=r()*Math.PI*2,rad=Math.sqrt(r()),lx=x+Math.cos(a)*w*rad,ly=y+Math.sin(a)*h*rad;var c=i%5===0?mix(p.leaf,p.light,.42):i%3===0?p.mid:p.leaf;leaf(g,lx,ly,(distant?1.2:2.2)+r()*(distant?3:6),c,r()*Math.PI);}
}
function forest(g,p,r,mire,top){
 top=top||0;
 // Receding trunks use atmospheric material, not a repeating row of paper triangles.
 for(var layer=0;layer<3;layer++){var count=14-layer*3,depth=layer/3;for(var i=0;i<count;i++){var x=-12+i*390/count+r()*17,y=132+layer*5+r()*7,h=58+layer*20+r()*35+top,w=1.1+layer*.7;var q={dark:mixHex(p.dark,p.fog,.76-depth*.6),mid:mixHex(p.mid,p.fog,.77-depth*.4),light:p.light,leaf:mixHex(p.leaf,p.fog,.75-depth*.4)};trunk(g,x,y,h,w,q,r,false);if(layer<2)canopy(g,x+7,y-h*.84,24+layer*7,10+layer*4,q,r,true);}}
 var mist=gradient(g,[0,90],[0,151],[[0,alpha(p.fog,0)],[.65,alpha(p.fog,.3)],[1,alpha(p.fog,.04)]]);g.fillStyle=mist;g.fillRect(0,75,360,78);
 // Two framing trees and crossing high limbs establish the playable clearing.
 trunk(g,5,161,190+top,10,p,r,true);trunk(g,353,160,181+top,12,p,r,true);
 branch(g,8,48-top,80,-18,7,p,r);branch(g,351,31-top,-106,13,8,p,r);branch(g,354,84-top*.55,-40,-22,5,p,r);
 canopy(g,26,7-top,59,26,p,r,false);canopy(g,104,-3-top,60,22,p,r,false);canopy(g,316,9-top,68,29,p,r,false);
 if(mire){for(var j=0;j<8;j++){var xx=18+r()*320,yy=110+r()*35;glow(g,xx,yy,5,p.accent,.19);ellipse(g,xx,yy,.45,.55,p.light);}}
}
function mountain(g,x,y,h,w,p,snow){poly(g,[x-w,y,x-w*.33,y-h*.6,x,y-h,x+w*.32,y-h*.62,x+w,y],p.mid);poly(g,[x,y-h,x+w*.32,y-h*.62,x+w,y,x+w*.15,y-h*.2],mix(p.mid,p.dark,.3));if(snow)poly(g,[x-w*.36,y-h*.58,x,y-h,x+w*.34,y-h*.59,x+w*.11,y-h*.67,x-w*.05,y-h*.61,x-w*.13,y-h*.74],p.light);stroke(g,[x,y-h,x+w*.08,y-h*.68,x-w*.02,y-h*.47,x+w*.15,y-h*.2],alpha(p.light,.28),.6);}
function tower(g,x,y,h,w,p,r){
 var top=y-h;poly(g,[x,y,x,top,x+w,top-3,x+w, y],p.mid);poly(g,[x+w*.72,top-2,x+w,top-3,x+w,y,x+w*.72,y],p.dark);
 for(var yy=top+4;yy<y;yy+=6){stroke(g,[x,yy,x+w,yy-1],alpha(p.dark,.35),.5);for(var xx=x+((yy%12)?4:0);xx<x+w;xx+=8)stroke(g,[xx,yy,xx,Math.min(yy+6,y)],alpha(p.dark,.25),.4);}
 for(var i=0;i<5;i++){var tx=x+i*w/5;g.fillStyle=i%2?p.dark:p.mid;g.fillRect(tx,top-5,w/5+1,7);}
 for(var j=0;j<3;j++){var wy=top+13+j*17;if(wy<y-6){g.fillStyle=p.dark;g.fillRect(x+w*.32,wy,w*.2,5);g.fillStyle=alpha(p.accent,.65);g.fillRect(x+w*.35,wy+1,w*.08,3);}}
}
function crystal(g,x,y,s,p,r){var hh=s*2.4;poly(g,[x-s*.5,y,x-s*.8,y-hh*.62,x,y-hh,x+s*.6,y-hh*.7,x+s*.5,y],p.mid);poly(g,[x,y-hh,x+s*.6,y-hh*.7,x+s*.5,y,x,y-hh*.18],p.light);poly(g,[x,y-hh,x-s*.8,y-hh*.62,x-s*.5,y,x,y-hh*.18],mix(p.mid,p.dark,.25));stroke(g,[x,y-hh,x,y-hh*.18,x+s*.5,y],alpha(p.accent,.75),.5);}
function horizon(g,kind,p,r,top){
 if(kind==='trees'||kind==='mire'){forest(g,p,r,kind==='mire',top);return;}
 if(kind==='hills'||kind==='dunes'||kind==='sea'){
  for(var k=0;k<4;k++){var y=96+k*14;g.fillStyle=mix(p.fog,p.mid,k*.21);g.beginPath();g.moveTo(0,y+8);for(var x=0;x<=400;x+=40)g.lineTo(x,y+Math.sin(x*.021+k*1.7)*13+Math.sin(x*.05)*4);g.lineTo(360,152);g.lineTo(0,152);g.fill();}
  if(kind==='hills'){for(var i=0;i<26;i++){var x=r()*360,y=126+r()*16;trunk(g,x,y,11+r()*13,.7,p,r,false);canopy(g,x,y-13,6,5,p,r,true);}tower(g,252,130,40,15,p,r);}
  if(kind==='sea'){g.fillStyle=p.mid;g.fillRect(0,124,360,24);for(var i=0;i<120;i++){var xx=r()*360,yy=124+r()*23;stroke(g,[xx,yy,xx+1+r()*12,yy],alpha(p.light,.12+r()*.3),.35);}mountain(g,66,128,33,42,p,false);}
  if(kind==='dunes'){for(var i=0;i<4;i++)poly(g,[220+i*8,133,231+i*8,99+i*4,248+i*8,133],i%2?p.dark:p.mid);}
  return;
 }
 if(kind==='castle'||kind==='clouds'){
  for(var i=0;i<7;i++)tower(g,25+i*48,134+r()*8,30+r()*45,17+r()*15,{dark:mixHex(p.dark,p.fog,.45),mid:mixHex(p.mid,p.fog,.4),light:p.light,accent:p.accent},r);
  tower(g,237,146,95,29,p,r);tower(g,272,144,68,22,p,r);tower(g,213,146,53,20,p,r);
  if(kind==='clouds')for(var j=0;j<50;j++){var x=r()*360,y=122+r()*27;ellipse(g,x,y,12+r()*21,3+r()*6,alpha(p.light,.12));}
  return;
 }
 for(var i=0;i<6;i++){var x=-20+i*76+r()*17;mountain(g,x,146,40+r()*70,50,p,kind==='peaks');}
 if(kind==='cave'){poly(g,[0,0,360,0,360,31,332,15,312,48,296,20,265,36,235,7,210,29,185,17,159,42,132,12,107,39,78,19,49,52,21,22,0,62],p.dark);for(var j=0;j<13;j++)crystal(g,r()*360,144,3+r()*7,p,r);}
 if(kind==='stars'){for(var j=0;j<18;j++){var xx=r()*360,yy=58+r()*72;crystal(g,xx,yy,2+r()*6,p,r);ellipse(g,xx,yy+1,9,1,alpha(p.accent,.12));}}
}
function sky(g,p,night,r,kind,height){
 var h=height||151;g.fillStyle=gradient(g,[0,0],[0,h],[[0,p.sky[0]],[.66,p.sky[1]],[1,p.sky[2]]]);g.fillRect(0,0,W,h+1);
 if(night||kind==='stars'){for(var i=0;i<95;i++){var x=r()*360,y=r()*h;ellipse(g,x,y,.2+r()*.45,.2+r()*.45,alpha(p.light,.15+r()*.6));}glow(g,266,h*.32,25,p.light,.18);ellipse(g,266,h*.32,6,6,p.light);ellipse(g,269,h*.32-2,6,6,p.sky[0]);}
 else{glow(g,238,h*.43,62,p.accent,.21);glow(g,238,h*.43,25,p.light,.12);for(var j=0;j<12;j++){var x=r()*360,y=30+r()*(h-35);stroke(g,[x,y,x+15+r()*45,y-1],alpha(p.light,.08),1+r()*3);}}
}
function landmarks(g,kind,p,r){
 // An authored point of arrival per biome, away from the fight silhouettes.
 if(kind==='trees'||kind==='mire'){
  var q={dark:mixHex(p.dark,p.fog,.2),mid:mixHex(p.mid,p.fog,.16),light:p.light,leaf:p.leaf};
  trunk(g,55,147,126,4.9,q,r,true);branch(g,55,49,48,-9,4,q,r);canopy(g,56,31,38,14,q,r,false);
  trunk(g,310,146,105,3.2,q,r,true);branch(g,309,64,-23,-9,3,q,r);
  // Old mossbound masonry and a fallen timber identify this as a traveled ruin.
  for(var j=0;j<5;j++){
   var x=28+j*7,y=145-Math.sin(j*.7)*4;
   poly(g,[x,y,x+1,y-8,x+8,y-9,x+9,y],mix(p.mid,p.road,.3));
   poly(g,[x+1,y-8,x+8,y-9,x+9,y-7,x+3,y-6],mix(p.mid,p.light,.28));
   for(var k=0;k<4;k++)leaf(g,x+2+r()*7,y-8+r()*2,1.6,p.leaf,-.2);
  }
  stroke(g,[281,142,325,129],p.dark,5);stroke(g,[281,140,324,127],mix(p.mid,p.light,.18),1.5);
  for(var j=0;j<14;j++)leaf(g,283+j*3,139-j*.8,2.4,j%3?p.leaf:p.mid,-.1);
 }else if(kind==='hills'){
  var x=276,y=130;poly(g,[x-4,y,x-2,y-35,x+4,y-35,x+7,y],p.mid);poly(g,[x-6,y-35,x+1,y-43,x+8,y-35],p.dark);
  stroke(g,[x+1,y-32,x-14,y-48],p.dark,1.2);stroke(g,[x-13,y-47,x-10,y-43,x-2,y-35],p.light,2.5);
  stroke(g,[x+1,y-32,x+17,y-47],p.dark,1.2);stroke(g,[x+14,y-45,x+11,y-40,x+5,y-34],p.light,2.5);
  stroke(g,[x+1,y-32,x+16,y-17],p.dark,1.2);stroke(g,[x+13,y-19,x+10,y-23,x+5,y-28],p.light,2.5);
  stroke(g,[x+1,y-32,x-14,y-17],p.dark,1.2);stroke(g,[x-11,y-20,x-7,y-23,x-2,y-28],p.light,2.5);
 }else if(kind==='castle'||kind==='clouds'){
  // Foreground wall has arch-shaped gaps, a readable worn upper lip, and individual blocks.
  for(var i=0;i<11;i++){var x=45+i*22,y=139;g.fillStyle=p.mid;g.fillRect(x,y,22,8);g.fillStyle=alpha(p.light,.22);g.fillRect(x,y,22,1);stroke(g,[x+11,y+1,x+11,y+6],alpha(p.dark,.5),.45);}
  for(var i=0;i<4;i++){var x=55+i*64;poly(g,[x,147,x,133,x+5,129,x+11,133,x+11,147],p.mid);}
 }else if(kind==='cave'){
  for(var i=0;i<8;i++){var x=i*49-10,y=137;rock(g,x,y,14+r()*8,p,r,false);for(var j=0;j<3;j++)stroke(g,[x-12,y-8+j*3,x+11,y-12+j*3],alpha(p.light,.14),.4);}
 }else if(kind==='sea'){
  poly(g,[218,134,221,129,256,130,249,138,230,139],p.dark);stroke(g,[238,132,234,102],p.dark,1.2);poly(g,[234,105,223,126,237,125],alpha(p.light,.5));
  for(var i=0;i<16;i++){var x=18+i*22,y=149;stroke(g,[x,y,x-2,y-7,x-5,y-11],mix(p.mid,p.accent,.35),.7);stroke(g,[x-1,y-4,x+3,y-10],mix(p.mid,p.accent,.35),.6);}
 }else if(kind==='dunes'){
  var x=61,y=143;poly(g,[x-6,y,x-4,y-45,x,y-55,x+5,y-46,x+7,y],p.mid);poly(g,[x,y-55,x+5,y-46,x+7,y,x+1,y],p.dark);for(var i=0;i<5;i++)stroke(g,[x-2,y-12-i*6,x+1,y-12-i*6],alpha(p.light,.5),.7);
 }else if(kind==='peaks'){
  for(var i=0;i<4;i++){var x=35+i*92;trunk(g,x,144,35+r()*20,1.6,p,r,false);for(var k=0;k<4;k++){var yy=112+k*8;poly(g,[x,yy-14,x-7-k*2,yy,x+8+k*2,yy],p.mid);stroke(g,[x-6-k*2,yy-1,x+7+k*2,yy-1],alpha(p.light,.65),1.3);}}
 }
}
function ground(g,p,r,kind){
 g.fillStyle=gradient(g,[0,140],[0,210],[[0,p.soil],[.4,mix(p.soil,p.dark,.14)],[1,p.dark]]);g.beginPath();g.moveTo(0,148);g.bezierCurveTo(29,139,54,141,82,146);g.bezierCurveTo(137,151,181,142,219,146);g.bezierCurveTo(275,151,319,136,360,142);g.lineTo(360,210);g.lineTo(0,210);g.closePath();g.fill();
 // A worn route has a real perspective vanishing point, two gentle ruts and warm stepping stones.
 var road=gradient(g,[0,146],[0,200],[[0,alpha(p.road,.12)],[.48,alpha(p.road,.53)],[1,alpha(p.road,.05)]]);
 poly(g,[102,145,221,145,360,180,360,207,0,194,0,174],road);
 for(var edge=0;edge<53;edge++){var ex=edge*7,ey=145+Math.sin(edge*.47)*3;leaf(g,ex,ey,1.2+r()*2.7,mix(p.soil,p.leaf,.47),r()*2.7);}
 for(var i=0;i<930;i++){var x=r()*360,y=145+r()*65,d=(y-142)/68;var onRoad=y>153&&y<187&&x>25&&x<335;var c=onRoad?(i%3?alpha(p.dark,.12):alpha(p.light,.13)):(i%4?alpha(p.dark,.17):alpha(p.light,.2));ellipse(g,x,y,(.2+r()*1.3)*d,.15+r()*.4,c);}
 for(var j=0;j<26;j++){var x=r()*360,y=150+r()*47,d=(y-142)/68,s=1+r()*3.2*d;rock(g,x,y,s,p,r,kind==='peaks');}
 for(var slab=0;slab<10;slab++){var sx=13+slab*37,sy=187+Math.sin(slab*1.2)*6;var sd=4+r()*4;poly(g,[sx-sd,sy,sx-sd*.5,sy-2,sx+sd*.5,sy-2.5,sx+sd,sy+.3,sx+sd*.2,sy+1.8],alpha(p.road,.35));stroke(g,[sx-sd*.5,sy-2,sx+sd*.5,sy-2.5],alpha(p.light,.18),.5);}
 for(var k=0;k<13;k++){var yy=149+k*4;stroke(g,[134-k*10,yy,146-k*9,yy+.5],alpha(p.light,.14),.35);stroke(g,[236+k*8,yy,248+k*8,yy+.6],alpha(p.dark,.14),.5);}
 if(kind==='castle'||kind==='clouds'||kind==='cave'){for(var j=0;j<7;j++){var y=150+j*7;stroke(g,[0,y,360,y+3],alpha(p.dark,.22),.5);for(var x=-40+(j%2)*29;x<360;x+=57)stroke(g,[x,y,x-10,y+8],alpha(p.dark,.2),.4);}}
 if(kind==='mire'||kind==='sea'){for(var i=0;i<12;i++){var x=r()*360,y=147+r()*30;ellipse(g,x,y,5+r()*15,.8+r()*2,alpha(p.fog,.18));stroke(g,[x-4,y,x+6,y],alpha(p.light,.25),.4);}}
}
function foreground(g,p,r,kind){
 var verdant=['trees','mire','hills'].indexOf(kind)>=0;
 for(var side=0;side<2;side++){g.save();if(side){g.translate(360,0);g.scale(-1,1);}
  rock(g,8,211,25,p,r,kind==='peaks');rock(g,36,213,14,p,r,kind==='peaks');
  if(verdant){for(var k=0;k<11;k++){var x=r()*53,y=197+r()*20;stroke(g,[x,y,x-3,y-8-r()*15],p.dark,.7);for(var j=0;j<5;j++){leaf(g,x-2-j*.3,y-3-j*2.6,3.2-j*.25,j%2?p.leaf:p.mid,-.5);leaf(g,x+1,y-4-j*2.7,2.7-j*.2,j%2?p.mid:p.leaf,.5);}}for(var i=0;i<7;i++){var x=8+r()*38,y=190+r()*14;ellipse(g,x,y,1,1,p.accent);}}
  if(kind==='cave'||kind==='stars')for(var k=0;k<4;k++)crystal(g,4+k*11,211,4+r()*6,p,r);
  if(kind==='castle'||kind==='clouds'){rock(g,24,204,12,p,r);for(var i=0;i<5;i++)poly(g,[i*9,210,i*9+2,197-r()*6,i*9+7,210],p.dark);}
  g.restore();}
}
function atmosphere(g,p,night,kind,top){
 top=top||0;
 // Static optical depth and a warm/cool key: no full-screen blur, camera shake or per-frame random flicker.
 if(kind==='trees'||kind==='hills'||kind==='mire'){
  g.save();g.globalAlpha=night?.025:.065;
  poly(g,[216,-top,232,-top,143,151,101,164],p.light);poly(g,[249,-top,253,-top,197,148,179,158],p.light);poly(g,[268,-top,270,-top,238,145,226,149],p.light);g.restore();
 }
 g.fillStyle=gradient(g,[0,-top],[0,210],[[0,alpha(p.dark,.29)],[.25,alpha(p.dark,0)],[.75,alpha(p.dark,0)],[1,alpha(p.dark,.3)]]);g.fillRect(0,-top,360,210+top);
 glow(g,238,88,89,p.light,night?.035:.055);
}
function paint(g,reg,night,upperH,totalTop,full){
 var kind=BIOMES[reg.deco]?reg.deco:'trees',p=material(BIOMES[kind],!!night),r=rng(hash(reg.id+':'+kind+':atelier'));
 var top=Math.max(0,totalTop||upperH||0);
 // One full-aspect composition avoids a sky stripe or repeated canopy seam.
 // The optional clipped form remains useful for small preview surfaces.
 g.save();if(!full&&!upperH&&top)g.translate(0,-top);
 sky(g,p,!!night,r,kind,151+top);g.translate(0,top);
 horizon(g,kind,p,r,top);landmarks(g,kind,p,r);ground(g,p,r,kind);foreground(g,p,r,kind);atmosphere(g,p,!!night,kind,top);
 g.restore();
}
root.IALandscape={paint:paint,artVersion:2};
})(typeof window!=='undefined'?window:this);
