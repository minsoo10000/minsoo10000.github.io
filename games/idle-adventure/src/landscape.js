/* Hand-cut scenery for the expedition, in the same local coordinates as the fight.
 * Once per region/lighting/density; the moving actors and combat text stay above it. */
(function (root) {
  'use strict';
  var PALETTES = {
    trees: ['#97b8b6', '#f2dfb2', '#85a59a', '#547e72', '#366454', '#77a06d', '#354d42', '#e9c994'],
    hills: ['#98bccb', '#f7e5ab', '#b2bf96', '#869e6f', '#5f805b', '#9cad67', '#555539', '#ffe8af'],
    cave: ['#222b46', '#678593', '#567c89', '#465775', '#304962', '#708b90', '#31374a', '#b1f2e9'],
    castle: ['#524c78', '#e0b2a6', '#8b7e93', '#645e7c', '#47405d', '#887a73', '#484058', '#ffc789'],
    peaks: ['#7a9cc0', '#edf3e7', '#adc4d2', '#7a9cb1', '#5e8198', '#b8d1d4', '#4d6b81', '#fff9dd'],
    stars: ['#1e254d', '#65618a', '#545680', '#44476c', '#32365c', '#545780', '#282b50', '#f3d6a4'],
    sea: ['#80aebf', '#f0e0bc', '#99c7bd', '#669b9f', '#4c8887', '#b0ae91', '#586c63', '#ffe3b2'],
    dunes: ['#99758b', '#ffd2a4', '#d5a386', '#b28170', '#916354', '#c09774', '#624759', '#ffe6a9'],
    mire: ['#283b4c', '#92a895', '#6c8d82', '#486f68', '#325b54', '#718675', '#2e4746', '#f6db9b'],
    clouds: ['#758eb6', '#f5d9b8', '#c7b9c6', '#8d9ab9', '#6a82a6', '#afbbca', '#4b5a7c', '#ffeac4']
  };
  var NIGHT = ['#1c244a', '#838aa0', '#6a7e93', '#485c79', '#334964', '#607485', '#263852', '#ffe2a8'];
  function tones(reg, night) { return night ? NIGHT : PALETTES[reg.deco]; }
  function rand(seed) { return function () { seed = Math.imul(seed, 1664525) + 1013904223 | 0; return (seed >>> 0) / 4294967296; }; }
  function path(g, points, c) {
    g.fillStyle = c; g.beginPath(); g.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.closePath(); g.fill();
  }
  function oval(g, x, y, rx, ry, c, a) {
    g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a || 0, 0, Math.PI * 2); g.fill();
  }
  function line(g, points, c, w) {
    g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]); g.stroke();
  }
  function land(g, points, c) {
    g.fillStyle = c; g.beginPath(); g.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 6) g.bezierCurveTo(points[i], points[i + 1], points[i + 2], points[i + 3], points[i + 4], points[i + 5]);
    g.lineTo(360, 210); g.lineTo(0, 210); g.closePath(); g.fill();
  }
  function tree(g, x, y, h, colour, light, conifer) {
    var tip = x + h * .09, w = h * .21;
    path(g, [x-w*.24,y,x-w*.12,y-h*.7,tip,y-h,x+w*.12,y-h*.57,x+w*.18,y], colour);
    if (conifer) {
      [0, .2, .41].forEach(function (z, i) {
        var top = y - h * (.99-z), wid = w * (.64 + i*.2), bottom = top + h*.33;
        path(g, [tip,top,x-wid,bottom,x-3,bottom-2,x+wid,bottom+2], colour);
        path(g, [tip,top,x-3,bottom-2,x+wid,bottom+2], light);
      });
    } else {
      oval(g, x-w*.34, y-h*.65, w, h*.19, colour, -.35);
      oval(g, tip, y-h*.82, w, h*.19, colour, .24);
      oval(g, x+w*.65, y-h*.58, w*.69, h*.15, colour, .44);
      oval(g, tip+w*.22, y-h*.865, w*.67, h*.10, light, .42);
      line(g,[x,y-2,x+1,y-h*.48,x-w*.26,y-h*.64],light,.8);
    }
  }
  function shard(g,x,y,h,w,c,hi) {
    var tip=x+w*.32, bottom=x+w*.7;
    path(g,[x-w,y-2,x-w*.7,y-h*.66,tip,y-h,x+w,y-h*.56,bottom,y],c);
    path(g,[tip,y-h,x+w*.12,y-h*.53,bottom,y,x+w,y-h*.56],hi);
    line(g,[tip,y-h,x+w*.12,y-h*.53,bottom,y],hi,.55);
  }
  function keep(g,x,y,h,w,c,detail,lit) {
    var batt = w/6, top=y-h;
    path(g,[x,y,x,top-batt,x+batt,top-batt,x+batt,top,x+2*batt,top,x+2*batt,top-batt,x+3*batt,top-batt,x+3*batt,top,
      x+4*batt,top,x+4*batt,top-batt,x+5*batt,top-batt,x+5*batt,top,x+w,top,x+w,y],c);
    g.fillStyle=detail;g.fillRect(x+w*.62,top+1,w*.28,h*.84);
    g.fillStyle=lit;g.fillRect(x+w*.25,top+h*.24,w*.12,h*.16);
    g.fillStyle=detail;g.fillRect(x+w*.24,top+h*.65,w*.14,h*.29);
  }
  function backdrop(g, reg, p, night, r) {
    var kind=reg.deco, x,y,i, tall=kind==='peaks', hard=tall||kind==='cave'||kind==='stars';
    var a=kind==='dunes'?92:hard?68:102;
    land(g,[0,a,37,a-36,82,a+13,125,a-7,184,a-63,217,a-34,257,a+5,294,a+25,327,a-37,360,a-12],p[2]);
    if (hard) {
      for(i=0;i<6;i++){
        x=-23+i*69+r()*16;y=39+r()*55;
        path(g,[x-31,156,x-12,y+32,x,y,x+12,y+14,x+41,151],p[2]);
        path(g,[x, y,x+12,y+14,x+37,148,x+9,126],p[3]);
        if(tall) path(g,[x-11,y+29,x,y,x+12,y+14,x+22,y+39,x+6,y+30,x+2,y+33,x-3,y+24],p[7]);
        if(kind==='cave') shard(g,x+29,142,30+r()*54,10+r()*5,p[4],p[2]);
        if(kind==='stars'&&i%2===0) shard(g,x+20,141,41+r()*35,11+r()*6,p[4],p[2]);
      }
    }
    if(kind==='sea'){
      land(g,[0,126,52,100,119,106,170,117,220,130,284,99,360,107],p[3]);
      for(i=0;i<16;i++){x=r()*350;y=113+r()*28;oval(g,x,y,6+r()*15,.58,'rgba(249,242,201,.58)');}
    } else if(kind==='dunes'){
      land(g,[0,119,52,75,108,84,158,119,226,160,284,66,360,99],p[3]);
      land(g,[0,140,89,106,120,136,174,146,247,157,325,99,360,124],p[4]);
    } else {
      land(g,[0,132,65,102,104,125,160,122,235,113,267,98,360,121],p[3]);
      land(g,[0,148,51,113,118,154,174,140,246,127,295,140,360,124],p[4]);
    }
    if(kind==='trees'||kind==='mire'||kind==='peaks'){
      for(i=0;i<16;i++){x=-10+i*25+r()*15;tree(g,x,143+r()*11,22+r()*29,p[3],p[2],true);}
      if(kind!=='peaks'){
        [6,35,328,356].forEach(function (tx,j){tree(g,tx,155+j%2*8,71+r()*46,p[4],night?p[3]:'rgba(205,233,186,.28)',kind==='mire');});
      }
    }
    if(kind==='castle'||kind==='clouds'){
      var cx=kind==='clouds'?239:228, cy=kind==='clouds'?116:133;
      keep(g,cx-47,cy,51,36,p[4],p[3],p[7]);
      keep(g,cx-15,cy+4,82,45,p[4],p[3],p[7]);
      keep(g,cx+21,cy,57,41,p[4],p[3],p[7]);
      if(kind==='clouds') for(i=0;i<5;i++)oval(g,cx-54+i*22,cy+10+Math.sin(i)*5,29,9,p[2]);
    }
    if(kind==='cave'){
      path(g,[0,0,360,0,360,18,335,39,324,66,309,35,268,16,214,29,182,22,150,39,131,15,91,35,80,72,58,37,20,65,0,85],p[0]);
      for(i=0;i<7;i++){x=i*56+6;shard(g,x,149,20+r()*33,7+r()*5,p[3],p[2]);}
    }
    if(kind==='hills'){
      line(g,[13,140,94,128,142,139,196,140,249,125,351,117],p[2],1.2);
      for(i=0;i<8;i++){x=14+i*46;y=123+Math.sin(i)*6;line(g,[x,y,x-1,y+16],p[4],1.6);}
    }
  }
  function verge(g,reg,p,r){
    var kind=reg.deco,i,x,y,sz;
    for(i=0;i<69;i++){
      x=r()*360;y=151+r()*55;sz=.7+r()*3.8;
      if(i%4===0) path(g,[x-sz,y+1,x-sz*.4,y-1,x+sz*.5,y-1.9,x+sz,y-.1,x+sz*.65,y+1.5],p[4]);
      else oval(g,x,y,sz,.25+r()*.7,i%3===0?'rgba(247,220,165,.34)':'rgba(19,29,47,.17)');
    }
    for(i=0;i<21;i++){
      x=i%2? r()*64:302+r()*59;y=180+r()*34;sz=3+r()*9;
      if(kind==='cave'||kind==='stars'||kind==='peaks') shard(g,x,y,sz*1.8,sz*.55,p[6],p[3]);
      else if(kind==='sea'){
        line(g,[x-3,y,x,y-6,x+3,y-12],p[4],1.2);
        oval(g,x+2,y-9,2.8,1.5,p[7],-.62);
      } else if(kind==='dunes'){
        line(g,[x-4,y,x,y-6,x+1,y-10],p[6],1.35);line(g,[x,y-5,x+6,y-8],p[6],.8);
      } else {
        path(g,[x-4,y,x-6,y-sz*.7,x-1,y-sz*.35,x,y-sz,x+2,y-sz*.25,x+7,y-sz*.65,x+5,y+1],p[6]);
        if(i%4===0)oval(g,x,y-sz,1.5,1.2,p[7]);
      }
    }
  }
  function ribbon(g,x,y,w,fl,c){
    g.fillStyle=c;g.beginPath();g.moveTo(x-w,y+fl*.4);
    g.bezierCurveTo(x-w*.58,y-fl,x+w*.46,y-fl*.34,x+w,y-fl*.72);
    g.bezierCurveTo(x+w*.51,y+fl*.5,x-w*.36,y+fl*.26,x-w,y+fl*.4);
    g.closePath();g.fill();
  }
  // Fixed scenic silhouettes, painted once into the existing region cache.
  // The open center is a view through the forest; branches never cross the HUD lane.
  function forestFrame(g, p, h, night) {
    var dark=night?'#172b3b':'#294c43', lit=night?'#385363':'#527363';
    g.save();
    [false,true].forEach(function(right){
      g.save();if(right){g.translate(360,0);g.scale(-1,1);}
      path(g,[0,0,27,0,22,h*.22,13,h*.47,7,h*.74,0,h*.91],dark);
      path(g,[0,h*.26,20,h*.20,44,h*.13,78,h*.10,100,h*.02,75,h*.14,46,h*.18,20,h*.30],dark);
      line(g,[7,h*.67,13,h*.38,21,h*.12],lit,1.8);
      [[20,.13,37,15],[50,.09,34,13],[83,.025,30,13],[5,.36,24,22]].forEach(function(t){
        oval(g,t[0],h*t[1],t[2],t[3],dark,-.18);
        oval(g,t[0]-4,h*t[1]-4,t[2]*.78,t[3]*.65,lit,-.18);
      });
      // Separate distant trunks imply depth without animated particles or filters.
      g.globalAlpha=.22;
      path(g,[43,h*.34,47,h*.12,52,0,57,0,52,h*.18,51,h*.37],lit);
      path(g,[78,h*.26,82,h*.08,86,0,89,0,86,h*.15,85,h*.28],lit);
      g.restore();
    });
    g.restore();
  }
  function upper(g, reg, p, h, night, r) {
    var grad=g.createLinearGradient(0,0,0,Math.max(1,h));grad.addColorStop(0,p[6]);grad.addColorStop(1,p[0]);
    g.fillStyle=grad;g.fillRect(0,0,360,h+1);
    // A distant, authored skyline fills tall phone sky with landscape, rather than empty gradient.
    // Its low-contrast silhouette fades back to the exact battle-strip seam colour.
    if(h>100) {
      var ridge=g.createLinearGradient(0,h*.36,0,h);
      ridge.addColorStop(0,night?'rgba(89,108,137,.32)':'rgba(89,134,125,.29)');
      ridge.addColorStop(1,p[0]);
      path(g,[0,h*.79,35,h*.72,76,h*.45,104,h*.62,151,h*.54,188,h*.77,227,h*.63,274,h*.38,311,h*.58,360,h*.73,360,h+1,0,h+1],ridge);
      var nearer=g.createLinearGradient(0,h*.7,0,h);
      nearer.addColorStop(0,night?'rgba(53,81,98,.30)':'rgba(59,109,102,.27)');
      nearer.addColorStop(1,p[0]);
      path(g,[0,h*.94,51,h*.87,94,h*.79,138,h*.85,183,h*.94,236,h*.87,293,h*.75,333,h*.83,360,h*.88,360,h+1,0,h+1],nearer);
    }
    if(h>90&&(reg.deco==='trees'||reg.deco==='mire'))forestFrame(g,p,h,night);
    if(night) {
      for(var i=0;i<64;i++)oval(g,r()*360,3+r()*Math.max(1,h-8),.3+r()*.7,.55,'rgba(255,238,199,.42)');
      if(h>105){
        ribbon(g,197,h*.62,151,25,'rgba(194,203,236,.075)');
        ribbon(g,248,h*.55,138,16,'rgba(204,205,237,.063)');
        path(g,[275,h*.30-4,276,h*.30,281,h*.30+1,276,h*.30+2,275,h*.30+6,274,h*.30+2,269,h*.30+1,274,h*.30],'rgba(255,239,205,.57)');
      }
    } else if(h>38){
      for(var j=0;j<6;j++)ribbon(g,25+r()*340,14+r()*(h-29),23+r()*80,3+r()*7,'rgba(253,228,196,.15)');
      if(h>116&&(reg.deco==='trees'||reg.deco==='mire')){
        line(g,[0,h*.31,17,h*.23,37,h*.19,64,h*.12,85,h*.09],'rgba(40,76,67,.31)',1.6);
        for(j=0;j<13;j++){var lx=7+j*5.5,ly=h*.27-j*h*.013;oval(g,lx,ly-(j%2?4:-4),7+r()*5,2+r()*2,j%2?'rgba(70,124,102,.36)':'rgba(46,90,78,.31)',j%2?-.65:.35);}
      }
    }
  }
  function paint(g,reg,night,upperH){
    var p=tones(reg,night),r=rand(reg.id.charCodeAt(0)*7919+reg.id.length*37),starry=night||reg.deco==='stars';
    if(upperH){upper(g,reg,p,upperH,starry,r); return;}
    var sky=g.createLinearGradient(0,0,0,151);
    sky.addColorStop(0,p[0]);sky.addColorStop(.66,p[1]);sky.addColorStop(1,p[2]);
    g.fillStyle=sky;g.fillRect(0,0,360,210);
    var sun=reg.deco==='cave'?196:278,sy=reg.id==='path'?47:54, radius=sy;
    var light=g.createRadialGradient(sun,sy,1,sun,sy,radius);
    light.addColorStop(0,starry?'rgba(252,226,184,.41)':'rgba(255,228,171,.76)');light.addColorStop(1,'rgba(255,228,171,0)');
    g.fillStyle=light;g.fillRect(sun-radius,0,radius*2,sy+radius);
    if(reg.deco!=='cave'){
      oval(g,sun,sy,starry?11:17,starry?11:17,p[7]);
      if(starry){oval(g,sun+5,sy-4,10,10,p[0]);for(var i=0;i<35;i++)oval(g,r()*357,8+r()*82,.4+r()*.7,.55,'rgba(255,236,211,.66)');}
      else for(var j=0;j<7;j++)oval(g,r()*360,27+r()*54,14+r()*30,2+r()*4,'rgba(250,239,202,.35)',-.13);
    }
    backdrop(g,reg,p,night,r);
    land(g,[0,153,47,142,114,151,156,149,231,143,277,157,360,147],p[5]);
    var soil=g.createLinearGradient(0,149,0,210);soil.addColorStop(0,p[5]);soil.addColorStop(1,p[6]);
    land(g,[0,166,61,150,118,158,158,156,249,151,291,166,360,157],soil);
    var road=g.createLinearGradient(0,156,0,197);road.addColorStop(0,'rgba(255,230,181,.22)');road.addColorStop(1,'rgba(255,223,167,.03)');
    g.fillStyle=road;g.beginPath();g.moveTo(0,167);g.bezierCurveTo(103,151,239,162,360,164);g.lineTo(360,183);
    g.bezierCurveTo(239,186,127,177,0,192);g.closePath();g.fill();
    // Quiet foreground ledges frame the road; the center remains clear for combat and HUD.
    for (var ledge = 0; ledge < 9; ledge++) {
      var lx = ledge < 4 ? ledge * 12 - 9 : 309 + (ledge - 4) * 13;
      var ly = 201 + (ledge % 3) * 3;
      oval(g,lx+3,ly+2,9,2.4,'rgba(6,10,23,.29)');
      path(g,[lx-7,ly,lx-4,ly-4,lx+4,ly-5,lx+9,ly-1,lx+5,ly+2,lx-5,ly+2],p[6]);
      line(g,[lx-4,ly-3,lx+3,ly-4,lx+7,ly-1],'rgba(255,229,188,.22)',.7);
    }
    // Hand-built waystation at the left edge: its roofline frames, never covers, the fight lane.
    if(reg.deco==='trees'||reg.deco==='mire'||reg.id==='path') {
      path(g,[0,155,4,124,18,116,31,123,35,155],p[6]);
      path(g,[2,125,18,105,37,125],p[3]);
      path(g,[7,123,18,110,28,123],p[4]);
      line(g,[18,109,18,152],'rgba(252,219,161,.38)',1.1);
      path(g,[7,136,14,134,14,151,6,151],p[5]);
      oval(g,27,149,7,2,'rgba(6,10,23,.32)');
      path(g,[23,145,24,138,30,138,32,145],p[3]);
      line(g,[23,139,30,139],'rgba(252,219,161,.58)',.8);
    }
    // Root and fern banks anchor the small companions to a hand-built woodland stage.
    if(reg.deco==='trees'||reg.deco==='mire') {
      [false,true].forEach(function(right){g.save();if(right){g.translate(360,0);g.scale(-1,1);}
        path(g,[0,210,0,142,8,147,12,168,25,179,40,182,20,185,10,181,15,199,32,210],p[6]);
        line(g,[1,149,6,174,17,182,32,184],'rgba(233,215,156,.32)',1);
        for(var fern=0;fern<4;fern++) {
          var bx=5+fern*7,by=207-fern*2;
          line(g,[bx,by,bx-3,by-17],p[4],1.1);
          for(var leaf=0;leaf<4;leaf++){var fy=by-3-leaf*3;path(g,[bx-2,fy,bx-11+leaf,fy-4,bx-3,fy-3],p[5]);path(g,[bx-2,fy,bx+5-leaf,fy-5,bx-3,fy-3],p[4]);}
        }g.restore();});
    }
    verge(g,reg,p,r);
    var shade=g.createLinearGradient(0,183,0,210);shade.addColorStop(0,'rgba(17,21,45,0)');shade.addColorStop(1,'rgba(17,21,45,.31)');
    g.fillStyle=shade;g.fillRect(0,183,360,27);
    var lamp=g.createRadialGradient(18,152,1,18,152,37);
    lamp.addColorStop(0,'rgba(252,186,98,.4)');lamp.addColorStop(1,'rgba(252,186,98,0)');
    g.fillStyle=lamp;g.fillRect(0,115,59,75);
  }
  root.IALandscape={ paint:paint };
})(typeof window !== 'undefined' ? window : this);
