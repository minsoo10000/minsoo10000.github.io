/* Campfire Company — original, deterministic combat mark-making.
 * Presentation only: these shapes consume existing events, never the game clock,
 * combat RNG, audio, input, saves or target health. All measurements are scene units. */
(function(root){
  'use strict';
  var MAX=24, painted=0, strokes=0;
  var COLORS={hit:['#fff1cd','#bd8757'],crit:['#fff8db','#eeb64b'],magic:['#e7e9ff','#8c92cd'],incoming:['#ffe2ce','#b56b52'],heal:['#e2f6cf','#7aa38a'],ward:['#eff5ef','#8caebe']};
  var supported={impact:1,arrow:1,slash:1,claw:1,ring:1,dome:1,burst:1,fall:1,wave:1,puff:1,dust:1,orb:1};
  function line(g,points,color,width,alpha){g.globalAlpha=alpha;g.strokeStyle=color;g.lineWidth=width;g.beginPath();for(var i=0;i<points.length;i++){var p=points[i];if(i===0)g.moveTo(p[0],p[1]);else g.lineTo(p[0],p[1]);}g.stroke();strokes++;}
  function disc(g,x,y,r,color,alpha){g.globalAlpha=alpha;g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
  function poly(g,points,color,alpha){g.globalAlpha=alpha;g.fillStyle=color;g.beginPath();points.forEach(function(p,i){if(!i)g.moveTo(p[0],p[1]);else g.lineTo(p[0],p[1]);});g.closePath();g.fill();}
  function ellipse(g,x,y,rx,ry,color,width,alpha){g.globalAlpha=alpha;g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.stroke();strokes++;}
  // A shaped crescent, not an expanding circle. Its narrow bright cutting edge
  // stays local to contact and leaves the protected damage/health lanes alone.
  function crescent(g,x,y,q,s,color,incoming){
    var a=(incoming?2.3:-1.1)+q*.48,r=(incoming?15:19)*s;
    g.save();g.translate(x,y);g.rotate(a);
    poly(g,[[-r*.62,-r*.65],[-r*.12,-r*.58],[r*.72,-r*.15],[r*.53,r*.2],[r*.06,r*.18],[-r*.4,-r*.13]],color,.26*(1-q));
    g.globalAlpha=(1-q)*.94;g.strokeStyle=color;g.lineWidth=1.1+s*.6;g.beginPath();g.moveTo(-r*.62,-r*.65);g.quadraticCurveTo(r*.26,-r*.72,r*.72,-r*.15);g.stroke();strokes++;g.restore();
  }
  function impact(g,e,q,calm){
    if(calm)return;
    var p=COLORS[e.kind]||COLORS.hit,x=e.x,y=e.y,a=Math.pow(1-q,1.4),r=3+q*12;
    if(e.kind==='heal'){
      // Leaves resolve upward into a small restored-life cross: visually distinct
      // from damage shards and from a protective shield.
      for(var j=0;j<3;j++){var lx=x+(j-1)*6,ly=y+7-q*12-Math.sin(j*2.1)*2;poly(g,[[lx,ly-3],[lx+2.4,ly],[lx,ly+3],[lx-1.5,ly]],p[j%2],a*.8);}
      line(g,[[x-2.3,y-2],[x+2.3,y-2]],p[0],1.5,a);line(g,[[x,y-4.3],[x,y+.3]],p[0],1.5,a);return;
    }
    if(e.kind==='ward'){
      var w=8+q*2,h=12;line(g,[[x-w,y-h*.35],[x,y-h*.65],[x+w,y-h*.35],[x+w*.72,y+h*.28],[x,y+h*.62],[x-w*.72,y+h*.28],[x-w,y-h*.35]],p[1],1.5,a);
      line(g,[[x-4,y-1],[x-1,y+2],[x+5,y-4]],p[0],1.2,a);ellipse(g,x,y+12,10+q*4,2.3,p[1],.7,a*.35);return;
    }
    if(e.kind==='magic'){
      // A split crystal seal with short, sharp fragments, no screen-size glow.
      poly(g,[[x,y-r],[x+r*.48,y],[x,y+r*.65],[x-r*.48,y]],p[1],a*.2);
      line(g,[[x,y-r],[x+r*.48,y],[x,y+r*.65],[x-r*.48,y],[x,y-r]],p[0],1,a*.85);
      for(var k=0;k<3;k++){var ang=k*2.1+.2;var dx=Math.cos(ang),dy=Math.sin(ang)*.6;line(g,[[x+dx*r*.65,y+dy*r*.65],[x+dx*r*1.25,y+dy*r*1.25]],p[1],1,a);}return;
    }
    crescent(g,x-2,y,q,e.kind==='crit'?1.1:.75,p[0],e.kind==='incoming');
    var count=e.kind==='crit'?5:3;
    for(var i=0;i<count;i++){
      var an=-1.3+i*.73,dir=e.kind==='incoming'?-1:1,dx=Math.cos(an)*dir,dy=Math.sin(an),reach=(5+q*(e.kind==='crit'?16:10))*(.7+i*.1);
      line(g,[[x+dx*reach*.56,y+dy*reach*.45],[x+dx*reach,y+dy*reach*.75]],i%2?p[1]:p[0],i%2?.85:1.5,a);
    }
    // Grounded grit is paired with contact rather than a generic radial cloud.
    if(e.kind==='crit'){ellipse(g,x,y+16,9+q*6,1.7,p[1],.8,a*.4);}
  }
  function projectile(g,e,q,calm){
    if(calm)return;
    var dx=e.x2-e.x,dy=e.y2-e.y,arch=e.k==='arrow'?8:12;
    var x=e.x+dx*q,y=e.y+dy*q-Math.sin(q*Math.PI)*arch;
    var tx=dx,ty=dy-Math.cos(q*Math.PI)*Math.PI*arch,theta=Math.atan2(ty,tx),heal=!!e.heal;
    g.save();g.translate(x,y);g.rotate(theta);
    if(e.k==='arrow'){
      line(g,[[-10,0],[2.5,0]],'#6b4936',1.5,.92);line(g,[[-8,-.5],[2,-.5]],'#e7d7ac',.75,.95);
      poly(g,[[4.2,0],[-.3,-2],[-.3,2]],'#dce3dd',1);
      line(g,[[-7,0],[-10,-2.4]],'#c4c6ad',1,.8);line(g,[[-7,0],[-10,2.4]],'#c4c6ad',1,.8);
      line(g,[[-19,0],[-12,0]],'#c7bda0',.65,.18);
    }else{
      var c=heal?'#bdd5a9':'#bcb7df',hi=heal?'#f1f2c9':'#f3e7dc';
      poly(g,[[-12,0],[-2,-2.7],[4,0],[-2,2.7]],c,.3);disc(g,0,0,3.2,c,.8);disc(g,1,-.7,1.2,hi,1);
      line(g,[[-7,-1],[-15,-2.2]],c,.8,.25);
    }g.restore();
  }
  function paint(g,e,q,calm){
    if(!e||!supported[e.k]||!Number.isFinite(q))return false;
    if(q<0||q>=1)return true;
    if(painted>=MAX)return true;
    painted++;g.save();
    if(e.k==='impact')impact(g,e,q,calm);
    else if(e.k==='arrow'||e.k==='orb')projectile(g,e,q,calm);
    else if(e.k==='slash'||e.k==='claw'){if(!calm)crescent(g,e.x,e.y,q,e.s||1,e.k==='claw'?'#d4a18b':e.c||'#eddfc1',e.k==='claw');}
    else if(e.k==='ring'||e.k==='dome'){
      var s=e.s||1,r=(e.k==='dome'?17:8)*s+(calm?0:q*9),a=(calm?.3:Math.pow(1-q,1.3)),c=e.c?e.c+'1)':'#a8bfbe';
      if(e.flat){ellipse(g,e.x,e.y+14,r*1.3,r*.22,c,1.2,a*.65);}
      else if(e.k==='dome'){
        g.globalAlpha=a*.11;g.fillStyle=c;g.beginPath();g.arc(e.x,e.y,r,Math.PI,Math.PI*2);g.lineTo(e.x+r,e.y+11);g.quadraticCurveTo(e.x,e.y+17,e.x-r,e.y+11);g.closePath();g.fill();
        ellipse(g,e.x,e.y+11,r,r*.23,c,.9,a*.7);g.globalAlpha=a*.8;g.strokeStyle=c;g.lineWidth=1.4;g.beginPath();g.arc(e.x,e.y,r,Math.PI,Math.PI*2);g.stroke();strokes++;
      }else{ellipse(g,e.x,e.y+8,r,r*.28,c,1,a*.65);if(!calm)for(var z=0;z<3;z++){var az=z*2.1+q*1.6;disc(g,e.x+Math.cos(az)*r,e.y+8+Math.sin(az)*r*.28,1,c,a*.75);}}
    }
    else if(e.k==='burst'){
      if(!calm){var rr=(e.s||1)*(7+q*16);for(var b=0;b<5;b++){var ba=b*1.26-.8;line(g,[[e.x+Math.cos(ba)*rr*.3,e.y+Math.sin(ba)*rr*.3],[e.x+Math.cos(ba)*rr,e.y+Math.sin(ba)*rr*.7]],'#e4c791',b%2?.7:1.6,(1-q)*.7);}}
    }
    else if(e.k==='fall'){
      if(!calm){var fy=e.y-(1-q)*46,fx=e.x+(1-q)*14;poly(g,[[fx-2,fy-8],[fx+2,fy-5],[fx+1,fy+2],[fx-1.5,fy]],e.star?'#ddc28b':'#c9d4cd',1-q);line(g,[[fx+2,fy-13],[fx,fy-6]],'#f4e5bd',1,(1-q)*.45);}
    }
    else if(e.k==='wave'){
      var pp=[];for(var w=-14;w<=14;w+=2)pp.push([e.x+w*(e.s||1),e.y+10-(calm?0:q*7)+Math.sin(w*.24+(calm?0:q*4))*2]);line(g,pp,'#a8c6c5',1.5,(1-q)*.75);
    }
    else if(e.k==='puff'||e.k==='dust'){
      if(!calm){var angle=e.a||2.5,pr=(4+q*12)*(e.r||1),px=e.x+Math.cos(angle)*pr,py=e.y+Math.sin(angle)*pr*.36+q*q*7;ellipse(g,px,py,2.7-q*1.6,1.5-q*.8,'#b6a68c',.8,(1-q)*.23);}
    }
    g.restore();return true;
  }
  // Safe lanes/values remain owned by render.js. Text is treated like lit relief,
  // not an opaque round UI badge pasted over the authored environment.
  function number(g,box,e,x){
    var y=box.y+box.h/2+.5,col=(COLORS[e.kind]||COLORS.hit)[0];
    g.save();g.lineJoin='round';g.lineWidth=3.2;g.strokeStyle='rgba(20,20,25,.9)';
    g.strokeText(e.text,x,y);g.fillStyle=col;g.fillText(e.text,x,y);
    if(e.kind==='crit'){poly(g,[[box.x+1,y-4],[box.x+3,y],[box.x+1,y+4],[box.x-1,y]],'#d9ae5d',.9);}
    else if(e.kind==='ward'){line(g,[[box.x+2,y-3],[box.x,y],[box.x+2,y+3]],'#b5cbd4',1,.8);}
    g.restore();
  }
  root.IACFX={number:number,begin:function(){painted=0;strokes=0;},paint:paint,stats:function(){return {budget:MAX,painted:painted,strokes:strokes};}};
})(typeof window!=='undefined'?window:globalThis);
