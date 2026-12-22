/* Lantern Garden: hand-drawn landscape, cut-paper props and baked lantern enamel.
   Visual-only. Map geometry is read, never rewritten. The game retains one sized board bitmap. */
(function (root) {
  'use strict';
  var LG = root.LGView || root.LG, TAU = Math.PI * 2;
  var forest = [
    ['#0a201c','#163d32','#265545','#316052','#243531','#427369'],
    ['#111f30','#1b3347','#284653','#536670','#202e3b','#49768b'],
    ['#13271e','#233e2a','#3e553a','#55674a','#35362b','#5c7a62'],
    ['#1d2234','#302d48','#3f4059','#625a72','#352d41','#657485'],
    ['#0b2a2d','#164049','#225358','#3b6b64','#263a43','#5a7c7d']
  ];
  function rng(seed) {
    var u = seed >>> 0;
    return function () { u = (Math.imul(u, 1664525) + 1013904223) >>> 0; return u / 4294967296; };
  }
  function oval(g, x, y, w, h, col, a) {
    g.beginPath(); g.ellipse(x, y, w, h, a || 0, 0, TAU); g.fillStyle = col; g.fill();
  }
  function line(g, points, col, w) {
    g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.stroke();
  }
  function poly(g, points, col, edge, w) {
    g.beginPath(); g.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.closePath(); g.fillStyle = col; g.fill();
    if (edge) { g.strokeStyle = edge; g.lineWidth = w || .018; g.stroke(); }
  }
  function grad(g, x, y, r, col) {
    var d = g.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, col); d.addColorStop(1, 'rgba(0,0,0,0)'); return d;
  }
  function pine(g, x, y, s, tilt, col, pale, dark, silhouette) {
    g.save(); g.translate(x, y); g.scale(s, s);
    if (!silhouette) oval(g, .12, .03, .51, .14, '#050f13aa', -.14);
    poly(g, [-.07,.05,-.045,-.62,.04,-.71,.09,.03], dark);
    for (var j = 0; j < 4; j++) {
      var h = -.10 - j * .215, w = .51 - j * .10, o = tilt * (j+1)*.05;
      poly(g,[o,h-.56,o+w*.39,h-.25,o+w,h-.06,o+w*.63,h-.05,o+w*.79,h+.015,o+w*.22,h+.04,o-w*.18,h-.01,o-w*.79,h+.035,o-w,h-.05,o-w*.48,h-.25],col);
      if (!silhouette) {
        poly(g,[o,h-.54,o-w*.43,h-.24,o-w*.9,h-.05,o-w*.42,h-.07,o-.035,h-.17],pale);
        line(g,[o-.028,h-.39,o-w*.44,h-.19,o-w*.57,h-.17], '#dae7d722', .025);
      }
    }
    g.restore();
  }
  function reed(g, x, y, s, col, pale) {
    g.save(); g.translate(x, y); g.scale(s,s);
    g.lineCap='round';
    for(var j=0;j<3;j++) {
      var a = (j-1)*.18;
      line(g,[0,.12,a*.68,-.06,a,-.25+(j%2)*.1],col,.027);
      oval(g,a,-.23+(j%2)*.1,.065,.026,pale, a*3-.8);
    }
    g.restore();
  }
  function boulder(g, x, y, s, col) {
    g.save(); g.translate(x,y); g.scale(s,s);
    oval(g,.08,.16,.43,.14,'#060e12b9');
    poly(g,[-.41,.08,-.29,-.18,-.08,-.31,.26,-.22,.38,-.07,.34,.16,-.09,.21],col[4],'#081619',.02);
    poly(g,[-.35,.06,-.26,-.19,-.08,-.31,.09,-.07,-.14,.06],col[5]);
    poly(g,[.09,-.07,.26,-.22,.38,-.07,.34,.16,.03,.09],'#182a33');
    line(g,[-.31,-.06,-.15,-.11,.05,-.08,.14,-.13], '#95b8a544', .026);
    line(g,[-.24,.14,-.12,.1,.04,.15], '#3a6662', .025);
    g.restore();
  }
  function stone(g, x, y, w, h, angle, salt) {
    g.save(); g.translate(x,y); g.rotate(angle);
    var n = (salt % 5) * .027;
    poly(g,[-w*.47,-h*.24,-w*.28,-h*.44,w*(.27+n),-h*.42,w*.48,-h*.18,w*.45,h*.23,w*.2,h*.41,-w*.32,h*.37,-w*.46,h*.16],
      ['#78634f','#86735b','#716451','#726555','#917c62'][salt%5],'#241c26',Math.max(.12,w*.04));
    line(g,[-w*.41,-h*.19,-w*.27,-h*.36,w*.24,-h*.34], '#ded2a674', Math.max(.12,w*.025));
    if (salt%3===0) line(g,[w*.08,-h*.34,w*.03,-h*.08,w*.16,h*.04,w*.09,h*.22], '#382f2b8c', w*.022);
    g.restore();
  }
  function moonWell(g, x, y, s) {
    g.save(); g.translate(x,y); g.scale(s,s);
    oval(g,0,.05,.58,.38,'#080f19ce');
    for (var i=0;i<10;i++) { var a=i/10*TAU; stone(g, Math.cos(a)*.42, .05+Math.sin(a)*.26, .19,.2,a+Math.PI*.5,i); }
    oval(g,0,.05,.31,.19,'#302a29'); oval(g,0,.05,.27,.15,'#776557');
    g.restore();
  }
  function path(g, p, T) {
    g.lineJoin='round'; g.lineCap='round'; g.beginPath();
    p.pts.forEach(function (pt, j) { if (j) g.lineTo(pt.x*T,pt.y*T); else g.moveTo(pt.x*T,pt.y*T); });
    var rails=[['#0b141cc4',.98],['#3b3930',.88],['#9d8c65',.76],['#342b2a',.69],['#615443',.63]];
    rails.forEach(function(r){g.strokeStyle=r[0];g.lineWidth=T*r[1];g.stroke();});
    for (var d=.10, k=0;d<p.total;d+=.40,k++) {
      var pt=LG.pathPos(p,d), after=LG.pathPos(p,Math.min(p.total,d+.034));
      var a=Math.atan2(after.y-pt.y,after.x-pt.x);
      stone(g,pt.x*T,pt.y*T,T*(.38+(k%3)*.013),T*(.64+(k%4)*.017),a,k);
    }
    // quiet arrow-footprints illuminate the actual travel direction at long straights
    for (d=.8,k=0;d<p.total-.55;d+=2.35,k++) {
      var c=LG.pathPos(p,d), q=LG.pathPos(p,d+.13), b=Math.atan2(q.y-c.y,q.x-c.x);
      g.save(); g.translate(c.x*T,c.y*T); g.rotate(b);
      line(g,[-T*.07,-T*.15,T*.08,0,-T*.07,T*.15],'#e3c996b4',Math.max(.9,T*.04));g.restore();
    }
  }
  // A baked gouache garden: raised sod islands have lit rims and shaded soil sides.
  // A separate local art RNG never touches battle/summon RNG or board geometry.
  function terraces(g, map, geo, T) {
    var paint = rng(720031 + Number(map || 0) * 113), palettes = [
      ['#8b9e80','#d6d0a8','#476457','#f4e7bb'], ['#7b9da0','#ceddd2','#365864','#e3e4c0'],
      ['#a4a47b','#e6dbab','#626b49','#f2e7b7'], ['#9691aa','#e0d1d6','#545371','#eee4d3'],
      ['#80a194','#cfe2c5','#3f655f','#ebedd0']
    ], col = palettes[Math.abs(LG.stageIndex(map)) % palettes.length] || palettes[0];
    for (var y=0;y<LG.ROWS;y++) for(var x=0;x<LG.COLS;x++) {
      if (!LG.isBuildable(map,x,y)) continue;
      var cx=(x+.5)*T, cy=(y+.5)*T, inset=.035+paint()*.035, l=cx-T*(.5-inset), r=cx+T*(.5-inset), top=cy-T*.40, bot=cy+T*.38;
      oval(g,cx+T*.055,bot+T*.10,T*.43,T*.13,'#06151264',.03);
      poly(g,[l,top+T*.13,l+T*.08,top,r-T*.05,top+T*.015,r,top+T*.10,r-T*.025,bot,l+T*.06,bot+T*.02],col[2]);
      poly(g,[l,top+T*.10,l+T*.08,top-T*.055,r-T*.05,top-T*.045,r,top+T*.04,r-T*.025,bot-T*.09,l+T*.06,bot-T*.07],col[0]);
      line(g,[l+T*.04,top+T*.10,l+T*.09,top-T*.025,r-T*.07,top-T*.015],col[1],T*.028);
      // The lip and clipped soil strata sit inside the tile, never over the travel path.
      line(g,[l+T*.07,bot-T*.025,r-T*.07,bot-T*.035], '#172c2b94',T*.025);
      line(g,[l+T*.09,top+T*.025,r-T*.09,top+T*.035], '#d8e1b853',T*.018);
      for(var seam=0;seam<3;seam++) {
        var sx=l+T*(.16+seam*.24);
        line(g,[sx,bot-T*.07,sx+T*.035,bot-T*.015],col[1],T*.012);
      }
      for(var n=0;n<5;n++) {
        var px=l+T*(.12+paint()*.68),py=top+T*(.07+paint()*.55);
        oval(g,px,py,T*(.055+paint()*.075),T*.026,n%2?'#c3cda514':'#102f2526',paint()-.5);
      }
      // The mineral faces carry shallow hand-cut corner inlays, not an animated grass grid.
      line(g,[l+T*.10,top+T*.15,l+T*.15,top+T*.075,l+T*.29,top+T*.07], '#f5ead08a',T*.020);
      line(g,[r-T*.10,bot-T*.20,r-T*.12,bot-T*.145,r-T*.26,bot-T*.145], '#344f485c',T*.017);
      // The buildable tile keeps an unobstructed center and four soft placement pebbles.
      [ [-.26,-.19],[.26,-.19],[-.26,.20],[.26,.20] ].forEach(function(q,i){
        oval(g,cx+q[0]*T,cy+q[1]*T,T*.025,T*.015,col[3],i*.6);
      });
      // Deterministic wear remains inside the tile; its centre is reserved for the lantern.
      if ((x*3+y*5)%4===0) {
        line(g,[l+T*.05,top+T*.23,l+T*.13,top+T*.29,l+T*.10,top+T*.38],'#102a2780',T*.024);
        oval(g,r-T*.10,bot-T*.13,T*.095,T*.035,'#5b815765',-.4);
        oval(g,r-T*.15,bot-T*.18,T*.055,T*.025,'#83a36350',.2);
      }
      if(paint()>.66) reed(g,l+T*.08,bot-T*.07,T*.25,col[1],col[3]);
    }
  }
  function drawMap(g, map, T, opts) {
    var geo=LG.mapGeo(map,opts && opts.rules), W=LG.COLS*T, H=LG.ROWS*T, R=rng(LG.hashSeed(String(map))^581237);
    var chapter=LG.stageOf(map), col=forest[(chapter ? chapter.chapter-1 : LG.hashSeed(String(map))%5 + 5)%5], thumb=opts && opts.thumb;
    var sky=g.createLinearGradient(0,0,W,H);
    sky.addColorStop(0,col[2]); sky.addColorStop(.60,col[1]); sky.addColorStop(1,col[0]);
    g.fillStyle=sky;g.fillRect(0,0,W,H);
    for(var i=0;i<(thumb?36:155);i++) {
      var x=R()*W,y=R()*H,z=T*(.11+R()*.83);
      oval(g,x,y,z,z*(.27+R()*.3),i%3===0?'#b1cc8215':'#10262929',R()*3);
    }
    if(!thumb) terraces(g,map,geo,T);
    for(var j=0;j<LG.ROWS;j++) for(i=0;i<LG.COLS;i++) {
      var c=geo.grid[j][i], xx=(i+.5)*T,yy=(j+.5)*T;
      if(c==='H' || c==='S') {
        oval(g,xx,yy+T*.1,T*.43,T*.34,c==='H'?'#49718f':'#ad8140');
        oval(g,xx,yy+T*.04,T*.35,T*.26,c==='H'?'#8fb7ce':'#f3c671');
        g.save();g.fillStyle='#18313b';g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.max(8,T*.42)+'px sans-serif';g.fillText(c==='H'?'▲':'☀',xx,yy);g.restore();
      }
      if(c==='W') {
        oval(g,xx,yy,T*.56,T*.55,'#081c28');oval(g,xx,yy,T*.48,T*.44,'#1e4e60');oval(g,xx,yy+T*.07,T*.39,T*.33,'#173a52');
        line(g,[xx-T*.31,yy+T*.05,xx-T*.15,yy+T*.02,xx+T*.03,yy+T*.05],'#8ecdd96f',T*.027);
        line(g,[xx+T*.08,yy-T*.17,xx+T*.21,yy-T*.20,xx+T*.36,yy-T*.17],'#bce7e664',T*.023);
      }
      if(!thumb && LG.isBuildable(map,i,j,opts && opts.rules)) {
        // Both center and corners locate accessible placement tiles, without a fluorescent tile grid.
        oval(g,xx,yy+T*.12,T*.32,T*.18,'#314f4148');
        oval(g,xx,yy+T*.10,T*.27,T*.13,'#efedc52b');
        line(g,[xx-T*.20,yy-T*.11,xx-T*.23,yy-T*.04,xx-T*.16,yy-T*.06],'#b4c9953d',T*.022);
        line(g,[xx+T*.14,yy+T*.22,xx+T*.20,yy+T*.19,xx+T*.22,yy+T*.14],'#abc59038',T*.022);
      }
    }
    geo.paths.forEach(function(p){ path(g,p,T); });
    moonWell(g,geo.goal.x*T,geo.goal.y*T,T);
    for(j=0;j<LG.ROWS;j++) for(i=0;i<LG.COLS;i++) {
      c=geo.grid[j][i]; xx=(i+.5)*T; yy=(j+.52)*T;
      if(c==='T') {
        var v=R();
        if(!thumb) { pine(g,xx+T*.22,yy+T*.01,T*.56,-1,col[0],col[1],'#0b2023'); pine(g,xx-T*.24,yy+T*.30,T*.55,1,col[1],col[2],'#142626'); }
        pine(g,xx+T*(v-.5)*.2,yy+T*.26,T*(.70+v*.19),v-.5,col[2],col[3],'#2b3430');
      } else if(c==='R') boulder(g,xx,yy,T*(.91+R()*.15),col);
      else if(c==='M') {
        oval(g,xx,yy+T*.12,T*.37,T*.16,'#0a2025');
        for(var m=0;m<3;m++) {
          var mx=xx+(m-1)*T*.22,my=yy+(m===1?-.11:.08)*T, size=T*(m===1?.17:.11);
          var hue=m%2?'#faabac':'#88e4df';
          if(!thumb) {g.fillStyle=grad(g,mx,my,size*2.1,m%2?'#e27d8b65':'#73e4c55e');g.fillRect(mx-size*2.1,my-size*2.1,size*4.2,size*4.2);}
          line(g,[mx-size*.13,my+size*1.1,mx,my+size*.08],'#cbbba6',Math.max(.6,size*.27));
          oval(g,mx,my,size,size*.48,hue);oval(g,mx-size*.27,my-size*.12,size*.18,size*.09,'#f9efce');
        }
      } else if(c==='F') {
        reed(g,xx-T*.14,yy,T*.9,col[5],'#dab6a7'); reed(g,xx+T*.19,yy+T*.17,T*.75,col[5],'#e8ce9f');
      }
    }
    if(!thumb) {
      // Baked porcelain conservatory rails: narrow edge-only paint, not colliders.
      g.save();
      var rail=g.createLinearGradient(0,0,W,H);rail.addColorStop(0,'#ead6a0');rail.addColorStop(.48,'#44665c');rail.addColorStop(1,'#c4a76c');
      g.strokeStyle='#071c20';g.lineWidth=T*.19;g.strokeRect(T*.025,T*.025,W-T*.05,H-T*.05);
      g.strokeStyle=rail;g.lineWidth=T*.035;g.strokeRect(T*.065,T*.065,W-T*.13,H-T*.13);
      for(var edge=0;edge<4;edge++) {
        var ex=edge%2?W:0,ey=edge>1?H:0,dx=edge%2?-1:1,dy=edge>1?-1:1;
        poly(g,[ex,ey,ex+dx*T*.40,ey,ex+dx*T*.25,ey+dy*T*.12,ex+dx*T*.12,ey+dy*T*.25,ex,ey+dy*T*.40],'#152c2c','#bea56c',T*.022);
        oval(g,ex+dx*T*.12,ey+dy*T*.12,T*.045,T*.045,'#e9d79c');
      }
      // Small side-panel clasps align with the sculpted frame, never tile centres.
      for(var clasp=1;clasp<5;clasp++) for(var side=0;side<2;side++) {
        var sx=side?W-T*.055:T*.055,sy=H*clasp/5;
        poly(g,[sx,sy-T*.11,sx+T*.04,sy,sx,sy+T*.11,sx-T*.04,sy],'#d0bf89');
      }
      g.restore();
      // The board is a fitted miniature tray. Edge paint never covers a tile center.
      g.strokeStyle='#081d22';g.lineWidth=Math.max(1,T*.075);g.strokeRect(T*.025,T*.025,W-T*.05,H-T*.05);
      g.strokeStyle='#c4c5a47a';g.lineWidth=Math.max(.6,T*.018);g.strokeRect(T*.065,T*.065,W-T*.13,H-T*.13);
      var vignette=g.createRadialGradient(W*.5,H*.48,W*.26,W*.5,H*.48,Math.hypot(W,H)*.59);
      vignette.addColorStop(0,'#09152200');vignette.addColorStop(.8,'#09152236');vignette.addColorStop(1,'#091522b6');
      g.fillStyle=vignette;g.fillRect(0,0,W,H);
    }
  }

  function titleBackdrop(g,w,h) {
    var R=rng(80280), s=w/340;
    g.save();g.scale(s,s);
    var sky=g.createLinearGradient(0,0,0,214);
    sky.addColorStop(0,'#111b35');sky.addColorStop(.46,'#244556');sky.addColorStop(.76,'#324d49');sky.addColorStop(1,'#0d251f');
    g.fillStyle=sky;g.fillRect(0,0,340,214);
    g.fillStyle=grad(g,203,48,62,'#c1dbc08a');g.fillRect(131,0,153,124);
    oval(g,203,47,27,27,'#dce3c0');oval(g,215,42,24,26,'#385365');
    for(var i=0;i<48;i++) {
      var x=R()*340,y=R()*107,r=(i%8===0)?1.2:.46;oval(g,x,y,r,r,i%8===0?'#eff0c9c9':'#d5eadc70');
    }
    poly(g,[0,113,35,88,56,94,79,70,94,76,120,108,143,98,163,82,180,91,207,87,228,72,254,84,275,66,300,84,340,70,340,214,0,214],'#385856');
    poly(g,[0,145,35,119,75,127,99,112,129,139,162,113,193,126,222,116,264,125,298,102,340,119,340,214,0,214],'#2e5249');
    for(i=0;i<35;i++) {x=i*10-6;var y2=128+R()*20;pine(g,x,y2,17+R()*19,R()-.5,'#26473f','','#26473f',true);}
    oval(g,183,132,146,21,'#86a89527',-.015); oval(g,192,137,152,16,'#c1cbac17',-.05);
    poly(g,[0,164,37,151,72,150,104,135,154,140,182,127,217,131,260,145,305,152,340,146,340,214,0,214],'#23483d');
    poly(g,[0,177,25,172,58,184,102,174,143,161,169,168,213,154,244,172,290,163,340,186,340,214,0,214],'#133830');
    g.beginPath();g.moveTo(189,138);g.bezierCurveTo(134,144,236,172,168,191);g.bezierCurveTo(146,197,114,196,81,214);
    g.lineWidth=25;g.strokeStyle='#172729';g.lineCap='round';g.stroke();g.lineWidth=20;g.strokeStyle='#736455';g.stroke();g.lineWidth=15;g.strokeStyle='#514d43';g.stroke();
    for(i=0;i<17;i++) {
      var xs=i/16, x2=188+Math.sin(xs*4.6)*23-xs*xs*87, v=3+xs*5;
      stone(g,x2,139+xs*77,v*2,v, -.36+Math.sin(xs*5)*.5,i);
    }
    for(i=0;i<18;i++) {x=R()*.92*340+13;var yy=168+R()*43;if(x<75||x>240)reed(g,x,yy,12+R()*17,'#52816a','#9ea783');}
    [[19,189,112,-1],[47,195,86,-1],[74,161,64,-1],[7,155,115,0],[315,191,105,1],[338,179,119,1],[284,164,66,1]].forEach(function(p){pine(g,p[0],p[1],p[2],p[3],'#102e2d','#23463d','#172926');});
    moonWell(g,184,139,47);
    boulder(g,102,195,27,forest[0]);boulder(g,277,191,32,forest[0]);
    var edge=g.createLinearGradient(0,178,0,214);edge.addColorStop(0,'#081a2000');edge.addColorStop(1,'#081a20ba');
    g.fillStyle=edge;g.fillRect(0,178,340,36);g.restore();
  }

  var bodyCache = Object.create(null), haloCache=Object.create(null);
  var colors={spark:['#bf6534','#ffb74f','#fff2b5'],mortar:['#a27354','#e0ae75','#fff5c5'],
    frost:['#487f97','#97dbf2','#e7ffff'],needle:['#618076','#ced7aa','#fffae1'],
    lens:['#95733d','#edc76b','#fffae1'],hive:['#976036','#ffbc44','#fff0ad']};
  function ornament(g,type,level,side) {
    var c=colors[type]||colors.spark, br=c[1], hi=c[2], lo=c[0], edge='#111822', plate='#31404a';
    if (type==='mortar') {
      poly(g,[-.33,.12,-.27,-.04,.25,-.04,.31,.10,.25,.19,-.28,.18],lo,edge);
      poly(g,[-.27,.07,-.21,-.02,.23,-.02,.25,.03,.16,.07],br,edge);
      g.scale(side,1);g.rotate(-.53);
      poly(g,[-.29,-.25,.09,-.28,.10,-.33,.33,-.32,.37,-.26,.37,-.08,.30,-.025,.10,-.035,.06,-.08,-.25,-.06,-.31,-.12],plate,edge,.025);
      line(g,[-.23,-.23,.28,-.25],br,.06);
      oval(g,.34,-.18,.095,.135,lo);oval(g,.38,-.18,.052,.094,edge);
      line(g,[.31,-.266,.36,-.262,.39,-.20],hi,.018);
    } else if (type==='frost') {
      poly(g,[-.21,.12,-.16,-.07,-.14,-.32,0,-.59,.14,-.32,.16,-.07,.21,.12,0,.14],plate,edge,.022);
      poly(g,[-.22,-.23,-.17,-.4,0,-.55,.18,-.42,.24,-.23,0,-.05],br,edge,.025);
      poly(g,[-.17,-.39,0,-.53,.03,-.27,-.1,-.2],hi);
      poly(g,[.03,-.27,.17,-.41,.24,-.23,0,-.08],lo);
      line(g,[-.16,-.25,.14,-.25,0,-.45,0,-.11,.14,-.25],hi,.02);
      line(g,[-.20,-.32,-.30,-.37,-.27,-.11,-.16,-.07],br,.045);
      line(g,[.20,-.32,.30,-.37,.27,-.11,.16,-.07],br,.045);
    } else if (type==='needle') {
      poly(g,[-.24,.10,-.10,-.075,-.065,-.25,.065,-.25,.11,-.08,.24,.10,0,.15],lo,edge,.02);
      for(var i=0;i<8;i++) { var a=i/8*TAU, u=i%2===0?.31:.24;
        poly(g,[Math.cos(a-.16)*.13,-.32+Math.sin(a-.16)*.13,Math.cos(a)*u,-.32+Math.sin(a)*u,Math.cos(a+.16)*.13,-.32+Math.sin(a+.16)*.13],i%2===0?hi:br,edge,.012);}
      oval(g,0,-.32,.161,.158,edge);oval(g,0,-.32,.129,.126,br);oval(g,-.027,-.35,.075,.075,hi);
      line(g,[-.12,-.31,.10,-.31,0,-.41,0,-.23],lo,.02);
    } else if (type==='lens') {
      poly(g,[-.25,.14,-.14,-.12,-.14,-.35,0,-.58,.15,-.35,.15,-.11,.25,.14],lo,edge,.02);
      var ox=side*.047;
      oval(g,ox,-.29,.242,.216,edge);oval(g,ox,-.31,.216,.195,br);oval(g,ox+side*.021,-.31,.173,.152,lo);
      oval(g,ox+side*.023,-.31,.142,.131,'#89c5bd');oval(g,ox,-.34,.102,.091,'#cae6db');oval(g,ox-.032,-.37,.055,.052,hi);
      line(g,[-.17,-.18,-.08,-.21,.12,-.20,.18,-.16],hi,.027);
    } else if (type==='hive') {
      poly(g,[-.22,.12,-.29,.02,-.29,-.19,-.17,-.42,0,-.57,.22,-.35,.29,-.18,.28,.05,.22,.13],lo,edge,.025);
      for(var j=0;j<4;j++){ var w=.27-j*j*.012; oval(g,0,-.015-j*.105,w,.07,j%2===0?br:'#d38734');line(g,[-w*.77,-.041-j*.105,-w*.38,-.065-j*.105,w*.43,-.058-j*.105],hi,.023);}
      oval(g,0,-.027,.083,.060,edge);oval(g,.14,-.42,.058,.042,hi,-.4);
      line(g,[-.06,-.5,0,-.56,.07,-.5],hi,.02);
    } else {
      poly(g,[-.23,.1,-.20,.01,-.22,-.37,-.13,-.48,0,-.62,.13,-.48,.23,-.37,.18,.025,.24,.10,0,.16],plate,edge,.023);
      poly(g,[-.16,-.35,-.095,-.42,.095,-.42,.16,-.33,.11,-.025,-.13,-.025],lo,edge,.02);
      poly(g,[-.12,-.34,-.07,-.39,.075,-.39,.13,-.34,.085,-.055,-.10,-.055],br);
      poly(g,[-.079,-.14,-.027,-.21,-.011,-.32,.06,-.21,.074,-.146,.031,-.10,-.035,-.1],hi);
      poly(g,[-.23,-.38,-.147,-.474,0,-.565,.143,-.472,.235,-.38,.17,-.356,-.16,-.356],plate,edge,.021);
      line(g,[-.202,-.392,0,-.54,.197,-.393],br,.023);
      line(g,[-.16,-.33,-.12,-.065,.125,-.065,.163,-.33],br,.018);
      oval(g,0,-.594,.039,.044,hi);
    }
    if(level>0) {
      g.scale(type==='mortar'?side:1, 1);
      if(type==='mortar')g.rotate(.53*side);
      line(g,[-.21,.10,-.12,.055,.13,.055,.21,.10],br,.027);
      if(level>1) { poly(g,[-.035,.078,0,.045,.035,.078,0,.13],hi,edge,.014); }
    }
  }
  // Porcelain footing and brass fittings are baked into the bounded sprite, not animated.
  function ceramicFoot(g,type,level) {
    var c=colors[type]||colors.spark;
    oval(g,0,.205,.37,.105,'#061517a8');
    poly(g,[-.28,.05,-.20,-.015,.20,-.015,.28,.05,.27,.19,.17,.24,-.18,.24,-.28,.17],'#283e42','#10252b',.018);
    poly(g,[-.28,.05,-.20,-.015,.20,-.015,.28,.05,.16,.11,-.17,.11],'#e3dcc0','#3e5758',.018);
    poly(g,[-.17,.11,.16,.11,.27,.05,.27,.19,.17,.24,-.18,.24],'#6b8d88');
    line(g,[-.25,.055,-.16,.12,.16,.12,.25,.055],c[1],.022);
    line(g,[-.16,.15,-.16,.20,.14,.20], '#dfd4a174',.015);
    for(var i=0;i<=level;i++) oval(g,-.075+i*.075,.185,.017,.017,c[2]);
  }
  function ceramicDetails(g,type) {
    // Crown silhouettes: asymmetric leaf, icy diamond, broad lens and pointed wick.
    if(type==='needle') { poly(g,[-.05,-.50,-.29,-.70,-.11,-.68,.03,-.51],'#cddfc0','#173a35',.024); }
    else if(type==='frost') {poly(g,[0,-.80,.13,-.61,0,-.44,-.13,-.61],'#d7f9ff','#203b51',.025);}
    else if(type==='mortar') {oval(g,0,-.54,.24,.10,'#e9d4af');line(g,[-.18,-.58,.18,-.58],'#38434b',.035);}
    else if(type==='spark') {poly(g,[0,-.80,.06,-.62,.02,-.55,-.09,-.61],'#fff2be','#344c50',.025);}

    var c=colors[type]||colors.spark;
    // Paired rivets and a left edge reflection describe actual volume at phone scale.
    oval(g,-.18,-.07,.024,.024,c[2]);oval(g,.18,-.07,.024,.024,c[0]);
    if(type==='spark') {
      poly(g,[-.27,-.36,-.17,-.48,0,-.64,.17,-.48,.27,-.36,.18,-.31,-.18,-.31],'#405d62','#10252b',.024);
      line(g,[-.24,-.37,0,-.59,.24,-.37], '#d8dec6',.025);
      line(g,[-.17,-.30,-.14,-.06], '#fff2c575',.025);
    } else if(type==='hive') {
      line(g,[-.22,-.36,-.08,-.50,.08,-.50,.22,-.36], '#fff3cf',.026);
      oval(g,-.17,-.18,.024,.025,'#fff2cf');
    } else if(type==='frost') {
      poly(g,[-.10,-.37,0,-.50,.02,-.29,-.09,-.20],'#ffffff94');
      poly(g,[-.27,-.14,-.37,-.25,-.30,-.48,-.21,-.34], '#81bdd2','#193c52',.018);
      poly(g,[.24,-.13,.35,-.29,.30,-.47,.19,-.33], '#c8eef1','#193c52',.018);
    } else if(type==='needle') {
      for(var leaf=0;leaf<4;leaf++) {var la=leaf*TAU/4;g.save();g.translate(0,-.31);g.rotate(la);
        poly(g,[-.06,-.11,-.12,-.29,0,-.41,.12,-.29,.06,-.11],'#91ae8d','#193c38',.016);
        line(g,[0,-.15,0,-.35],'#e7e7be',.014);g.restore();}
      oval(g,0,-.31,.075,.072,'#ffdd86');
    } else if(type==='lens') {
      line(g,[-.19,-.35,-.13,-.43,-.05,-.47], '#fff5c5',.027);
    }
  }
  function cachedBody(type, level, side, high) {
    var k=type+':'+level+':'+side+':'+high;
    if(bodyCache[k])return bodyCache[k];
    var cv=document.createElement('canvas');cv.width=cv.height=96;
    var g=cv.getContext('2d');g.setTransform(72,0,0,72,48,60);g.lineJoin='round';g.lineCap='round';
    if(high) {
      var hue=(colors[type]||colors.spark)[1];oval(g,0,.176,.35,.11,'#14191b');oval(g,0,.14,.30,.095,'#50473b');
      line(g,[-.24,.14,-.125,.09,.13,.09,.24,.14],hue,.025);
    }
    ceramicFoot(g,type,level);
    ornament(g,type,level,side);
    ceramicDetails(g,type);
    bodyCache[k]=cv;return cv;
  }
  function body(g,type,level,aim,x,y,s,base) {
    if(!colors[type])type='spark';
    var side=(type==='mortar'||type==='lens')&&Math.cos(aim)<0?-1:1;
    var cv=cachedBody(type,Math.min(2,Math.max(0,level)),side,!!base);
    g.drawImage(cv,x-s*2/3,y-s*5/6,s*4/3,s*4/3);
  }
  function lanternGlaze(g,color,x,y,T,a) {
    if(!haloCache[color]) {
      var cv=document.createElement('canvas');cv.width=cv.height=64;var q=cv.getContext('2d');
      q.fillStyle=grad(q,32,32,29,color+'a8');q.fillRect(0,0,64,64);haloCache[color]=cv;
    }
    g.save();g.globalAlpha=a;g.drawImage(haloCache[color],x-T*.65,y-T*.48,T*1.3,T*.96);g.restore();
  }
  function fourCorners(g,x,y,T,col) {
    g.strokeStyle=col;g.lineWidth=Math.max(1.4,T*.042);g.lineCap='round';g.lineJoin='round';
    g.beginPath();
    for(var i=0;i<4;i++){var sx=i%2?1:-1,sy=i>=2?1:-1;g.moveTo(x+sx*T*.25,y+sy*T*.42);g.lineTo(x+sx*T*.42,y+sy*T*.42);g.lineTo(x+sx*T*.42,y+sy*T*.25);}
    g.stroke();
  }
  function portal(g,x,y,angle,T,alert,time) {
    g.save();g.translate(x,y);g.rotate(angle+Math.PI/2);
    var skin=alert?'#e194ac':'#9eb4bf', light=alert?'#f5b3bf':'#a0d6d1';
    oval(g,0,0,T*.35,T*.22,'#181326da');
    for(var i=-1;i<=1;i+=2) {
      poly(g,[i*T*.32,-T*.28,i*T*.17,-T*.29,i*T*.10,-T*.17,i*T*.11,T*.27,i*T*.24,T*.32,i*T*.36,T*.21], '#30384b','#111823', T*.035);
      line(g,[i*T*.32,-T*.25,i*T*.20,-T*.216,i*T*.16,T*.26],skin,T*.035);
    }
    g.beginPath();g.ellipse(0,0,T*.152,T*.218,.06,0,TAU);g.strokeStyle=skin;g.lineWidth=T*.045;g.stroke();
    lanternGlaze(g,alert?'#ff5d97':'#85bccb',0,0,T*.84, alert?.8+.15*Math.sin(time*4):.38);
    poly(g,[-T*.055,0,0,-T*.125,T*.055,0,0,T*.13],light);
    g.restore();
  }
  root.LGArt={map:drawMap,title:titleBackdrop,body:body,glaze:lanternGlaze,corners:fourCorners,portal:portal,well:moonWell};
})(window);
