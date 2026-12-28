/* Original miniature models for Campfire Company. XYZ vertices, closed solid meshes,
 * perspective projection, depth-sorted faces and directional material lighting.
 * This is a small CPU 3D renderer on the existing 2D canvas, not sprite filters.
 * Model data is cached; it never reads or writes game progression or RNG. */
(function(root){
  'use strict';
  var models=Object.create(null), cacheOrder=[], detailOrder=[], imageFrames=Object.create(null), imageOrder=[], modelId=0, PI=Math.PI, LIGHT=[-.47,.72,.51], cameraYaw=.48, cameraPitch=.12;
  function rgb(c){var n=parseInt(c.slice(1),16);return[n>>16&255,n>>8&255,n&255];}
  function material(c,metal){return {rgb:rgb(c),metal:metal===true,emissive:metal==='emissive',finish:typeof metal==='string'?metal:'solid'};}
  function make(high){return {id:++modelId,high:!!high,v:[],f:[],groups:{},materials:Object.create(null)};}
  function group(m,name,pivot){m.groups[name]={pivot:pivot||[0,0,0]};}
  function vertex(m,x,y,z,part){m.v.push([x,y,z,part||'body']);return m.v.length-1;}
  function face(m,ids,color,metal){var k=color+":"+metal;m.f.push({v:ids,c:m.materials[k]||(m.materials[k]=material(color,metal))});}
  function solid(m,pts,polys,col,part,metal){var offset=m.v.length;pts.forEach(function(p){vertex(m,p[0],p[1],p[2],part);});polys.forEach(function(p){face(m,p.map(function(i){return offset+i;}),col,metal);});}
  function box(m,x,y,z,w,h,d,col,part,metal){var a=w/2,b=h/2,c=d/2;solid(m,[[-a+x,-b+y,-c+z],[a+x,-b+y,-c+z],[a+x,b+y,-c+z],[-a+x,b+y,-c+z],[-a+x,-b+y,c+z],[a+x,-b+y,c+z],[a+x,b+y,c+z],[-a+x,b+y,c+z]],[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]],col,part,metal);}
  function rings(m,x,y,z,spec,col,part,segments,metal){var n=segments||8,offset=m.v.length;
    if(m.high&&n>=7){
      n=Math.min(24,Math.round(n*1.5));
      // Interpolate the radius profile, not planar polygon faces: the new
      // mid-sections change the surface normals and the outer silhouette.
      var dense=[];
      function radius(r,j){return r[j]==null?r[1]:r[j];}
      for(var k=0;k<spec.length-1;k++){
        var a=spec[k],b=spec[k+1],prev=spec[Math.max(0,k-1)],next=spec[Math.min(spec.length-1,k+2)],dy=b[0]-a[0];
        dense.push(a);
        if(dy>1.4&&Math.max(a[1],b[1])>=2.8){var mid=[(a[0]+b[0])/2];for(var j=1;j<=2;j++){
          var av=radius(a,j),bv=radius(b,j),da=(bv-radius(prev,j))*dy/(b[0]-prev[0]),db=(radius(next,j)-av)*dy/(next[0]-a[0]);
          mid.push(Math.max(.05,(av+bv)*.5+(da-db)*.125));
        }dense.push(mid);}
      }
      dense.push(spec[spec.length-1]);spec=dense;
    }
    spec.forEach(function(r){for(var j=0;j<n;j++){var a=2*PI*j/n;vertex(m,x+Math.cos(a)*r[1],y+r[0],z+Math.sin(a)*(r[2]==null?r[1]:r[2]),part);}});for(var k=0;k<spec.length-1;k++)for(var i=0;i<n;i++){var a=offset+k*n+i,b=offset+k*n+(i+1)%n;face(m,[a+n,b+n,b,a],col,metal);}face(m,Array.from({length:n},function(_,i){return offset+i;}),col,metal);face(m,Array.from({length:n},function(_,i){return offset+(spec.length-1)*n+n-1-i;}),col,metal);}
  function ball(m,x,y,z,rx,ry,rz,col,part,n){n=n||8;rings(m,x,y,z,[[-ry,rx*.15,rz*.15],[-ry*.65,rx*.78,rz*.78],[0,rx,rz],[ry*.65,rx*.78,rz*.78],[ry,rx*.15,rz*.15]],col,part,n);}
  function rod(m,a,b,r,col,part,metal){var dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.sqrt(dx*dx+dy*dy+dz*dz),u=Math.abs(dy/len)<.9?[0,1,0]:[1,0,0],nx=dy*u[2]-dz*u[1],ny=dz*u[0]-dx*u[2],nz=dx*u[1]-dy*u[0],nl=Math.sqrt(nx*nx+ny*ny+nz*nz);nx/=nl;ny/=nl;nz/=nl;var vx=(dy*nz-dz*ny)/len,vy=(dz*nx-dx*nz)/len,vz=(dx*ny-dy*nx)/len,offset=m.v.length,n=m.high&&r>=.63?8:5,bevel=n>5?Math.min(.40,r*.32/len):0,sections=bevel?[[0,.76],[bevel,1],[1-bevel,1],[1,.76]]:[[0,1],[1,1]];
    sections.forEach(function(k){for(var i=0;i<n;i++){var t=i*2*PI/n;vertex(m,a[0]+k[0]*dx+r*k[1]*(nx*Math.cos(t)+vx*Math.sin(t)),a[1]+k[0]*dy+r*k[1]*(ny*Math.cos(t)+vy*Math.sin(t)),a[2]+k[0]*dz+r*k[1]*(nz*Math.cos(t)+vz*Math.sin(t)),part);}});
    for(var k=0;k<sections.length-1;k++)for(var j=0;j<n;j++){var i=offset+k*n+j,p=offset+k*n+(j+1)%n;face(m,[i,p,p+n,i+n],col,metal);}
    face(m,Array.from({length:n},function(_,j){return offset+n-1-j;}),col,metal);face(m,Array.from({length:n},function(_,j){return offset+(sections.length-1)*n+j;}),col,metal);
  }
  function gem(m,x,y,z,r,c,part){rings(m,x,y,z,[[-r,.1,.1],[0,r,r*.65],[r*.9,.1,.1]],c,part,6,true);}
  function eye(m,x,y,z){ball(m,x,y,z,.82,1.25,.55,'#252736','head',6);ball(m,x-.17,y+.42,z+.42,.25,.3,.17,'#fff6db','head',4);}
  function hat(m,kind,hair,cloth){var g='head';
    if(MIXHAT[kind])return;                       // fused companions get their headwear from mixParts
    if(kind==='helm'){rings(m,0,41,0,[[0,10.2,7.7],[5,9.6,7.4],[9,5.4,4.8],[10,.8,1]],'#82949f',g,8,true);box(m,0,42,7,19,2,2,'#d5c7a6',g,true);}
    else if(kind==='acorn'){rings(m,0,42,0,[[0,10.6,7.4],[4,10,7],[8,5,4],[9,.3,.3]],'#9a6847',g,8);rod(m,[0,50,0],[2,54,-1],1,'#58412e',g);}
    else if(kind==='sunhat'){rings(m,0,43,0,[[-1,14,10],[1,14,10],[2,8,6],[7,7,5],[8,3,2]],'#d9bd70',g,10);rings(m,0,45,0,[[0,8.2,6.2],[1.8,8.2,6.2]],'#cf6153',g,10);}
    else if(kind==='horns'){rings(m,0,42,0,[[0,10,7],[5,9,6],[8,3,3]],'#606f7c',g,8,true);[-1,1].forEach(function(s){rod(m,[s*7,47,0],[s*12,51,0],2,'#d6cbb1',g);rod(m,[s*12,51,0],[s*11,56,-1],1.2,'#eee2c4',g);});}
    else if(kind==='beanie'){rings(m,0,42,0,[[0,10,7],[6,8.5,6],[9,3.5,3],[10,.4,.4]],cloth,g,8);rings(m,0,42,0,[[-1,10.5,7.4],[1.5,10.5,7.4]],'#c4b19b',g,8);ball(m,0,53,0,2.1,2.1,2.1,'#ebdfc2',g,6);}
    else if(kind==='bandana'){rings(m,0,40,0,[[0,10,7.5],[3,10,7.4],[7,7,5],[8,.5,.5]],'#bc5c4d',g,8);solid(m,[[-9,42,0],[-17,38,0],[-15,43,1],[-9,44,1]],[[0,1,2,3],[3,2,1,0]],'#bc5c4d',g);}
    else if(kind==='ribbon'){[-1,1].forEach(function(s){ball(m,s*3,49,3,3.3,3,1.3,'#df82a4',g,6);});ball(m,0,49,4,1.5,1.6,1.2,'#f5b4c5',g,6);}
    else if(kind==='feather'||kind==='tail'){rings(m,0,42,0,[[0,10,7],[2,10,7]],cloth,g,8);rod(m,[5,44,0],[10,56,-1],.7,'#d9d3af',g);solid(m,[[6,44,0],[6,53,0],[10,58,0],[12,51,0],[6,44,1],[6,53,1],[10,58,1],[12,51,1]],[[0,1,2,3],[7,6,5,4],[1,5,6,2],[2,6,7,3],[3,7,4,0],[0,4,5,1]],kind==='tail'?'#8ebca6':'#f4e9c9',g);}
    else if(kind==='antenna'){[-1,1].forEach(function(s){rod(m,[s*4,46,0],[s*7,54,0],.6,'#5b523b',g);gem(m,s*7,55,0,1.9,'#e4e495',g);});}
    else if(kind==='cloud'||kind==='moss'||kind==='rock'){[-1,0,1].forEach(function(s){ball(m,s*5,46+((s===0)?2:0),0,kind==='rock'?5:4.5,kind==='rock'?5:3.4,4.5,kind==='cloud'?'#dce8e9':kind==='rock'?'#999c91':'#82a76c',g,6);});}
    else if(kind==='leaf'){solid(m,[[0,46,0],[-3,52,0],[1,59,0],[5,53,0],[0,46,1],[-3,52,1],[1,59,1],[5,53,1]],[[0,1,2,3],[4,7,6,5],[1,5,6,2],[2,6,7,3],[3,7,4,0],[0,4,5,1]],'#8db67a',g);}
    else if(kind==='crest'){rings(m,0,42,0,[[0,10,7],[4,8.7,6.8],[7,4,4]],'#c59862',g,8,true);solid(m,[[-1,48,-5],[-1,57,0],[-1,52,7],[1,48,-5],[1,57,0],[1,52,7]],[[0,1,2],[5,4,3],[0,3,4,1],[1,4,5,2],[2,5,3,0]],'#d86249',g);}
    else {rings(m,0,42,0,[[0,10,7],[2,10,7]],cloth,g,8);gem(m,0,kind==='comet'?52:49,5,kind==='pearl'?3:3.7,kind==='drop'?'#86d9ed':kind==='shell'?'#e9b99e':kind==='pearl'?'#e9f0dd':'#e5ce8a',g);}
  }
  // The trail-company silhouettes are cut around equipment and weight, not a
  // shared toy-sized head: broad guard, swept swordsman, narrow hooded hunter.
  var TAILOR={
    tank:{w:1.13,hem:1.01,foot:1.13,skin:'#dcaa89',ink:'#263c46',thread:'#a9c2c0'},
    warrior:{w:1.02,hem:1.22,foot:1.02,skin:'#dfaa87',ink:'#53292e',thread:'#e0ad79'},
    ranger:{w:.89,hem:1.13,foot:.90,skin:'#d4a184',ink:'#233e43',thread:'#b9d59c'},
    healer:{w:.92,hem:1.23,foot:.88,skin:'#ebc4a3',ink:'#657476',thread:'#f1d598'},
    mage:{w:.87,hem:1.30,foot:.86,skin:'#e4b094',ink:'#393c65',thread:'#c5abd9'},
    bard:{w:.96,hem:1.12,foot:.94,skin:'#ca997b',ink:'#50383e',thread:'#dfc48f'}
  };
  function dye(hex,ar){var cc=rgb(hex);return '#'+cc.map(function(n,i){return Math.max(0,Math.min(255,Math.round(n*ar+(i===2?9:4)))).toString(16).padStart(2,'0');}).join('');}
  function prism(m,outline,z,d,color,part,metal){
    var n=outline.length,pts=[],f=[[],[]];
    outline.forEach(function(p,i){pts.push([p[0],p[1],z-d*.5]);f[0].push(n-1-i);});
    outline.forEach(function(p,i){pts.push([p[0],p[1],z+d*.5]);f[1].push(n+i);f.push([i,(i+1)%n,(i+1)%n+n,i+n]);});
    solid(m,pts,f,color,part,metal);
  }
  // Closed bent strips keep seams, capes and collars from disappearing when
  // viewed from the other side. Winding is explicit on both cloth surfaces.
  function fold(m,front,back,quads,col,part,metal){
    var faces=[],boundary=Object.create(null),n=front.length;
    quads.forEach(function(q){faces.push(q.slice());faces.push(q.slice().reverse().map(function(i){return i+n;}));
      q.forEach(function(a,i){var b=q[(i+1)%q.length],key=Math.min(a,b)+':'+Math.max(a,b);if(boundary[key])delete boundary[key];else boundary[key]=[a,b];});
    });
    Object.keys(boundary).forEach(function(key){var p=boundary[key];faces.push([p[1],p[0],p[0]+n,p[1]+n]);});
    solid(m,front.concat(back),faces,col,part,metal);
  }
  function clothDrape(m,col,w,part){
    var a=[[-w,27,-1.9],[-4,27,-6],[4,28,-6],[w,28,-2.1],[-w-2,10,-4.3],[-3,5,-8],[4,7,-9],[w+1,11,-5.7]];
    if(m.high){
      var b=[[-w-1,19,-4],[-w*.48,20,-5.9],[0,19,-8.4],[w*.52,18.9,-6.75],[w+.6,19,-4.9]],
        t=[a[0],[-w*.54,27.1,-4.85],[0,27.4,-6.55],[w*.48,27.9,-5.7],a[3]],
        h=[a[4],[-w*.54,7.2,-5.9],[.45,5.7,-9.5],[w*.57,7.8,-8.40],a[7]],v=t.concat(b,h),f=[];
      for(var i=0;i<4;i++){f.push([5+i,6+i,1+i,i],[10+i,11+i,6+i,5+i]);}
      fold(m,v,v.map(function(p){return[p[0],p[1],p[2]-.59];}),f,col,part,'fiber');
      rod(m,h[0],h[1],.29,dye(col,1.32),part);rod(m,h[1],h[2],.29,dye(col,1.32),part);
      rod(m,h[2],h[3],.29,dye(col,1.32),part);rod(m,h[3],h[4],.29,dye(col,1.32),part);return;
    }
    fold(m,a,a.map(function(p){return[p[0],p[1],p[2]-.58];}),[[4,5,1,0],[5,6,2,1],[6,7,3,2]],col,part);
    rod(m,a[0],a[4],.34,dye(col,1.25),part);rod(m,a[4],a[5],.34,dye(col,1.25),part);
  }
  function headSculpt(m,def,cloth,pal){
    var b='head',skin=pal.skin,hair=def.c[0],tint=dye(skin,.84),rank=def.id.charCodeAt(0)%4,sc=[.96,1,1.05,.99][rank];
    // Jaw, cheek and brow are separate sculpted rings. Tiny inlaid brow/eye
    // shapes avoid button eyes and stay aligned with the cheeks in depth.
    rings(m,0,40,0,[[-5.6,2.45*sc,2.9],[-4.4,4.05*sc,4],[0,5.45*sc,4.95],[2.65,5.20*sc,4.75],[4.85,3.65*sc,3.88],[5.8,1.50,1.5]],skin,b,12,'skin');
    rings(m,0,41,-.85,[[-1,5.55,4.45],[2.5,5.52,5.03],[5,4.3,4.0],[6.1,1.45,1.7]],hair,b,10,'fiber');
    // Ear/back locks are narrow profiles, varied by the original role.
    for(var s=-1;s<=1;s+=2){ball(m,s*5.14,39.6,-.45,.92,1.6,.8,skin,b,6);rod(m,[s*4.8,43,-.7],[s*4.65,39.7,-.6],.67,hair,b);}
    for(s=-1;s<=1;s+=2){
      var ex=s*2.50*sc,z=4.60;
      solid(m,[[ex-1.05,40.3,z-.15],[ex,40.1,z+.20],[ex+1.0,40.45,z-.18],[ex,40.75,z+.09],[ex,40.44,z+.5]],[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[3,2,1,0]],'#302733',b);
      rod(m,[ex-1.02,41.38,z],[ex+.93,41.67,z],.25,hair,b);ball(m,ex-.23,40.53,z+.37,.20,.18,.20,'#f8ded0',b,4);
    }
    solid(m,[[-.54,39.35,5.0],[.55,39.4,5.0],[0,41.0,4.76],[.08,39.34,5.91]],[[0,1,3],[1,2,3],[2,0,3],[1,0,2]],skin,b,'skin');
    rod(m,[-.87,37.62,4.18],[.72,37.75,4.39],.16,tint,b);
    if(m.high){
      // Finite depth at these landmarks still reads in a rotating portrait.
      for(var side=-1;side<=1;side+=2){
        ball(m,side*5.57,39.6,-.1,.37,.79,.38,dye(skin,.74),b,7);
        ball(m,side*3.17,39.04,4.02,1.30,.65,.72,dye(skin,.97),b,8);
        ball(m,side*2.5,40.63,4.62,.90,.24,.32,dye(skin,.84),b,7);
      }
      ball(m,-.32,37.67,4.31,.47,.18,.32,tint,b,7);
      ball(m,.35,37.62,4.37,.50,.17,.34,tint,b,7);
      ball(m,0,37.30,4.25,.73,.23,.30,dye(skin,.92),b,7);
    }
    // Existing twenty identity headpieces retain their shapes, scaled around
    // the new head rather than reused as oversized toy helmets.
    var start=m.v.length;
    hat(m,def.hat,hair,cloth);
    m.v.slice(start).forEach(function(v){v[0]*=.69;v[1]=45.8+(v[1]-42)*.74;v[2]*=.72;});
    if(def.role==='ranger'){
      var hood=[[-6.1,38.4,1.3],[-5.9,46.6,2],[-2.8,49.5,.4],[3,49,.58],[6,45.2,1.1],[6,38.6,.3],[3.3,36.2,-2],[-4.4,36.2,-2]];
      fold(m,hood,hood.map(function(v){return[v[0]*.86,v[1]-.47,v[2]-1.2];}),[[0,7,2,1],[2,7,6,3],[3,6,5,4]],pal.ink,b);
      rod(m,hood[0],hood[1],.33,pal.thread,b);rod(m,hood[1],hood[2],.33,pal.thread,b);
    }
    if(def.role==='mage')rings(m,0,46,-1,[[0,7.8,6.1],[1.25,8.4,5.9],[2.4,5.4,4.2],[8.4,2.1,1.8],[10.5,.32,.36]],dye(cloth,.73),b,10,'fiber');
  }
  // ---- fused companions (2.7): each wears a silhouette of its own, built from the two friends it came from
  var MIXHAT={oakcrown:1,tricorn:1,wingcap:1,antlers:1,orbit:1,sunhat2:1,mossrock:1,stonehood:1,rainbow:1,mirrormask:1};
  function arc(m,cx,cy,z,rx,ry,a0,a1,n,r,col,part,metal){var p=null;for(var i=0;i<=n;i++){var a=a0+(a1-a0)*i/n,q=[cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,z];if(p)rod(m,p,q,r,typeof col==='string'?col:col[i%col.length],part,metal);p=q;}}
  function mixParts(m,def,w){
    var k=def.hat,h='head',i,s;
    if(k==='oakcrown'){
      rings(m,0,43.5,0,[[0,6.5,5.8],[2.2,6.9,6.1]],'#d8b25e',h,10,true);
      for(s=-1;s<=1;s+=2){rod(m,[s*4,45,-1],[s*9,53,-2],1.15,'#6b4a30',h,'wood');rod(m,[s*7,50,-1.6],[s*13,54,-2],.8,'#7d5838',h,'wood');rod(m,[s*8.4,52,-2],[s*7,60,-2],.8,'#7d5838',h,'wood');
        [[13,55],[7,61],[10,57]].forEach(function(q){ball(m,s*q[0],q[1],-2,2.6,2.2,2,'#6fae5a',h,6);});
        ball(m,s*(w+1.6),30,0,5.4,3.9,5,'#7a5232',s<0?'armL':'armR',8);ball(m,s*(w+2.4),32.6,0,3.7,2.1,3.6,'#6fae5a',s<0?'armL':'armR',7);}
      rod(m,[-5,22,6.6],[5,27,6.6],1.2,'#d8b25e','body',true);
      gem(m,0,24.6,8.2,2.6,'#ffcf6a','body');
    }else if(k==='tricorn'){
      rings(m,0,43.6,0,[[0,10.2,9.4],[1.4,10.6,9.6],[1.9,6.7,6],[6.2,5.7,5],[7,2,2]],'#27466e',h,12,'leather');
      for(s=-1;s<=1;s+=2)prism(m,s<0?[[-12.4,44.4],[-4,45.2],[-5,51.6]]:[[5,51.6],[4,45.2],[12.4,44.4]],4.8,1.5,'#315a8c',h,'leather');
      prism(m,[[-5.4,45],[5.4,45],[0,51.8]],8.6,1.4,'#315a8c',h,'leather');gem(m,0,47.6,9.9,2.2,'#ffd76a',h);
      rod(m,[5.4,48,-1],[13,57,-4],1.25,'#f3efe2',h);rod(m,[13,57,-4],[17,55,-5],1,'#f3efe2',h);
      for(s=-1;s<=1;s+=2){ball(m,s*(w+.9),29.4,0,4,1.8,4,'#ffd76a',s<0?'armL':'armR',8);for(i=-1;i<=1;i++)rod(m,[s*(w+1.6)+i*1.5,28.6,2.6],[s*(w+2)+i*1.6,25.4,3.2],.45,'#ffd76a',s<0?'armL':'armR',true);}
      for(i=0;i<3;i++)gem(m,0,26-i*4,5.8,.9,'#ffd76a','body');
    }else if(k==='wingcap'){
      rings(m,0,43.4,0,[[0,6.4,5.8],[1.6,6.6,6]],'#ffd97a',h,10,true);gem(m,0,45,6.4,1.9,'#fff2b0',h);
      for(s=-1;s<=1;s+=2)for(i=0;i<5;i++){var a=.15+i*.27,l=[25,24,21,17,12][i];
        rod(m,[s*4,25,-6],[s*(4+Math.cos(a)*l),25+Math.sin(a)*l*1.18,-8-i*.5],[1.9,1.8,1.6,1.4,1.2][i],['#ffe9a6','#ffd47a','#f7b45e','#c98fc8','#6f6fc0'][i],'cape','emissive');}
    }else if(k==='antlers'){
      for(s=-1;s<=1;s+=2){rod(m,[s*3.6,45,0],[s*8,53,-1],1.05,'#c79a62',h,'wood');rod(m,[s*8,53,-1],[s*7,63,-1],.85,'#d8b07a',h,'wood');rod(m,[s*8,53,-1],[s*14,57,-1],.8,'#d8b07a',h,'wood');rod(m,[s*7.6,57,-1],[s*12,63,-1],.65,'#e6c794',h,'wood');
        gem(m,s*14.6,54.2,0,1.5,'#ffd76a',h);gem(m,s*7,64.4,0,1.3,'#b6e08a',h);}
      rings(m,0,27.2,0,[[0,8.6,6.5],[1.8,7.8,5.9],[3.4,5.2,4.3]],'#5f8f56','body',10,'fiber');
      for(i=0;i<6;i++){var t=i*Math.PI/3;ball(m,Math.cos(t)*8,27.6,Math.sin(t)*6,1.9,1.4,1.6,i%2?'#d98a3a':'#7fae5a','body',6);}
      rod(m,[-w-1.6,16,4],[-w-8,30,8],.55,'#fff3d0','armL','emissive');
    }else if(k==='orbit'){
      var ring=[];for(i=0;i<=20;i++){var th=i*Math.PI/10;ring.push([Math.cos(th)*19,34+Math.sin(th)*6.2,Math.sin(th)*15-2]);if(i)rod(m,ring[i-1],ring[i],.55,i%3?'#8fe3ea':'#ffffff','body','emissive');}
      [[3,2.7,'#ffe08a'],[9,2.1,'#7fd7e8'],[15,2.4,'#c9a6ff']].forEach(function(q){ball(m,ring[q[0]][0],ring[q[0]][1],ring[q[0]][2],q[1],q[1],q[1],q[2],'body',8);});
      gem(m,0,61,0,2.7,'#fff0b0',h);
      for(s=-1;s<=1;s+=2)gem(m,s*(w+1.6),31.6,0,2.5,'#7fd7e8',s<0?'armL':'armR');
    }else if(k==='sunhat2'){
      rings(m,0,45,-.6,[[0,14.6,12.4],[1,15,12.8],[1.8,8.4,7]],'#6b2a50',h,14,'fiber');rings(m,0,46.8,-.6,[[0,8.6,7.2],[2,8.1,6.8]],'#ffc65a',h,12,'emissive');
      rings(m,0,34,-10,[[-.1,.1,.1],[0,.1,.1]],'#ffb347','cape',6);
      for(i=0;i<12;i++){var b=i*Math.PI/6;rod(m,[Math.cos(b)*12.4,36+Math.sin(b)*12.4,-9],[Math.cos(b)*(i%2?17:21.5),36+Math.sin(b)*(i%2?17:21.5),-9.6],i%2?1:1.5,i%2?'#ff8f3f':'#ffcf5a','cape','emissive');}
      arc(m,0,36,-9,12.4,12.4,0,Math.PI*2,18,1.25,'#ffd86f','cape','emissive');
    }else if(k==='mossrock'){
      ball(m,0,44,-.8,8.6,4.6,7.6,'#7d8478',h,9);ball(m,-2,47.2,0,7,2.8,6.2,'#7fae5a',h,8);ball(m,5,46.2,1,4.2,2.4,4,'#94c268',h,7);rod(m,[2,48,0],[3,55,0],.55,'#5c8a44',h);ball(m,3,56,0,1.9,1.7,1.9,'#f3c7d8',h,6);
      for(s=-1;s<=1;s+=2){var ar=s<0?'armL':'armR';ball(m,s*(w+3),29.4,-.4,7.4,6,6.4,'#7d8478',ar,9);ball(m,s*(w+3.6),33.6,-.4,5.7,2.6,5.2,'#7fae5a',ar,8);ball(m,s*(w+3),17,2.2,4.4,4.8,4.4,'#8b9186',ar,8);}
      ball(m,0,17,-5.6,9.5,10,5,'#6d766c','body',9);ball(m,-1,24.6,-6.6,7.6,3.4,4.2,'#7fae5a','body',8);
    }else if(k==='stonehood'){
      for(i=-1;i<=1;i++)gem(m,i*4.4,46.8-Math.abs(i)*1.6,1,3.1-Math.abs(i)*.6,i?'#c9a06a':'#f0c47a',h);
      for(s=-1;s<=1;s+=2){var ap=s<0?'armL':'armR';prism(m,s<0?[[-w-7.4,27],[-w+1,26],[-w+1.6,33],[-w-3,38],[-w-8.4,33]]:[[w+8.4,33],[w+3,38],[w-1.6,33],[w-1,26],[w+7.4,27]],0,7.4,'#8d8577',ap,'leather');gem(m,s*(w+3.4),31.6,4.6,1.7,'#f0c47a',ap);}
      for(i=0;i<3;i++)ball(m,(i-1)*7.6,12+i%2*3,-7.4,4.4,4,3.4,i%2?'#8d8577':'#77705f','body',7);
    }else if(k==='rainbow'){
      ['#ff9aa8','#ffc98a','#fff0a0','#a8e6a4','#98d2f2','#c9b0f2'].forEach(function(c,j){var r=22.5-j*2.1;arc(m,0,27,-8-j*.15,r,r*1.12,.12,Math.PI-.12,14,1.2,c,'cape','emissive');});
      for(s=-1;s<=1;s+=2){ball(m,s*21,28,-7,5.2,3.7,3.6,'#f7fbff','cape',8);ball(m,s*15.6,26.6,-6.4,4.2,3.1,3.2,'#e6f0fa','cape',8);ball(m,s*4.4,47,0,4.4,3.3,4,'#f7fbff',h,8);}
      ball(m,0,49.4,0,5.2,3.9,4.6,'#ffffff',h,8);
      rings(m,0,26.6,0,[[0,8.2,6.1],[2.4,8.6,6.5],[4,5.6,4.6]],'#f2f7fd','body',10,'fiber');
    }else if(k==='mirrormask'){
      prism(m,[[-5,38.2],[0,36.4],[5,38.2],[5.6,42],[0,43],[-5.6,42]],5.4,1,'#dff2fb',h,true);rod(m,[-4,40.2,6.1],[-1.3,39.8,6.3],.5,'#2f4a78',h);rod(m,[4,40.2,6.1],[1.3,39.8,6.3],.5,'#2f4a78',h);
      rings(m,0,43.6,-.4,[[0,6.2,5.6],[1.8,6.4,5.8],[5,4.2,3.6],[6.4,.6,.6]],'#dff2fb',h,10,true);rod(m,[0,48,-1],[9,56,-7],1.2,'#7fb7dc',h);rod(m,[9,56,-7],[16,51,-9],.9,'#a7d3ec',h);
      for(s=-1;s<=1;s+=2){prism(m,s<0?[[-24,16],[-16,12],[-13,30],[-19,40],[-25,33]]:[[25,33],[19,40],[13,30],[16,12],[24,16]],-9,1.1,'#bfe4f7','cape',true);rod(m,[s*18,17,-8.2],[s*20,35,-8.2],.45,'#ffffff','cape','emissive');}
    }
  }
  function heroModel(def,style){
    var m=make(style.high),role=def.role,p=TAILOR[role]||TAILOR.warrior,cloth=style.cloth||def.c[1],trim=style.trim||p.thread,lv=style.look||0,
      w=7.6*p.w,hem=7.1*p.hem,skin=p.skin,s;
    m.kind='hero';
    group(m,'body');group(m,'head',[0,35,0]);group(m,'armL',[-w,28,0]);group(m,'armR',[w,28,0]);
    group(m,'legL',[-3.4,15.5,-.6]);group(m,'legR',[3.4,15.5,.55]);group(m,'cape',[0,27,-4.1]);
    [-1,1].forEach(function(sign){
      var part=sign<0?'legL':'legR',z=sign<0?-.95:1.12,x=sign*3.55;
      rings(m,x,4,z,[[0,2.34*p.foot,2.12],[4.2,2.18*p.foot,2.35],[8,2.7*p.foot,2.3],[12.2,2.62*p.foot,2.5]],p.ink,part,7,'fiber');
      rings(m,x,0,z+.7,[[0,2.6*p.foot,3.9],[1.45,2.74*p.foot,3.98],[3.7,2.45*p.foot,3.32],[6.3,2.27*p.foot,2.19]],'#5b4239',part,8,'leather');
      rod(m,[x-1.65,3,z+3.2],[x+1.57,3,z+3.2],.24,'#bb966f',part);
      if(role==='tank')rings(m,x,6.1,z,[[0,2.45,2.23],[2,2.69,2.75],[4.05,2.64,2.41]],'#859ba0',part,7,true);
    });
    if(role==='ranger'||role==='mage'||role==='healer'||lv>=3)clothDrape(m,lv>=3?style.cape||p.ink:p.ink,w,'cape');
    rings(m,0,9,0,[[0,hem,4.4],[2,hem*.98,4.55],[8,5.9,4.1],[14,w*.92,4.6],[19,w,4.75],[21,4.24,3]],cloth,'body',10,'fiber');
    if(role==='warrior'||role==='healer'||role==='mage'){
      var tab=[[-2.25,10,3.75],[2.25,10,3.75],[3.0,22,4.55],[-2.8,22,4.55]];
      fold(m,tab,tab.map(function(v){return[v[0],v[1],v[2]-.38];}),[[0,1,2,3]],dye(cloth,1.19),'body');
      rod(m,tab[0],tab[3],.30,trim,'body');rod(m,tab[0],tab[1],.28,trim,'body');
    }
    rings(m,0,15.2,0,[[0,6.45,4.56],[2.05,6.57,4.62]],'#5b3e37','body',10,'leather');box(m,.3,16.16,4.8,3.05,2.12,1.2,trim,'body',true);
    box(m,-5.0,14.2,3.3,3.0,4.2,2.7,'#865f43','body','leather');
    if(role==='tank'){
      prism(m,[[-5.4,20],[-6.9,24],[-7.1,28],[-4.5,29.1],[0,27.3],[4.5,29.1],[7.1,28],[6.9,24],[5.4,20]].reverse(),4.35,2.35,'#667e8f','body',true);
      for(s=-1;s<=1;s+=2){rod(m,[s*.15,23,6.0],[s*4.7,25.6,5.5],.36,'#b4cbca','body',true);ball(m,s*w,28.5,0,4.15,2.55,4.05,'#819aa9',s<0?'armL':'armR',8);}
    }else{
      rod(m,[-w*.72,27.2,4.0],[4.9,17.9,4.7],.78,'#9a6b49','body','leather');
      rod(m,[-w*.72,27.5,4.75],[4.9,18.2,5.38],.23,trim,'body');
    }
    [-1,1].forEach(function(sign){
      var part=sign<0?'armL':'armR',x0=sign*(w-.2),x1=sign*(w+1.8),z=sign<0?-.9:1.1;
      rod(m,[x0,28,z],[x1,21,z],2.12,cloth,part,'fiber');
      rod(m,[x1,21,z],[x1,17,2.85+z],1.57,'#725345',part,'leather');
      rings(m,x1,17,2.85+z,[[0,1.62,1.86],[2.3,1.72,1.85]],trim,part,6,true);
      ball(m,x1,16.1,3+z,1.5,1.72,1.37,skin,part,6);
      if(m.high){
        for(var fin=0;fin<4;fin++)ball(m,x1-1+fin*.62,15.34+(fin===1?.09:0),4.02+z,.40,.73-fin*.04,.40,dye(skin,.93),part,7);
        ball(m,x1-sign*1.22,16.32,4.06+z,.57,.75,.47,skin,part,8);
        rings(m,x1,18.1,1.9+z,[[0,1.67,1.45],[.8,1.78,1.53],[1.36,1.7,1.41]],dye(p.ink,1.43),part,8,'leather');
      }
    });
    if(m.high){
      for(s=-1;s<=1;s+=2){
        if(role==='tank'){
          for(var layer=0;layer<3;layer++){
            var yy=18.4+layer*1.65,zz=4.76+layer*.29;
            prism(m,(s<0?[3,2,1,0]:[0,1,2,3]).map(function(i){return [[s*1.4,yy],[s*5.7,yy+.25],[s*6.1,yy+1.28],[s*3.42,yy+1.64]][i];}),zz,.60,layer%2?'#8e9ea1':'#687e87','body',true);
          }
          gem(m,s*5.54,24.5,5.8,.42,trim,'body');
        }else{
          var panel=[[s*2.2,9.8,3.82],[s*6.09,9.4,2.80],[s*5.98,13.3,2.88],[s*3.9,15.85,3.42],[s*2.56,13.1,4.40]];
          var pf=[[0,1,4],[1,2,4],[2,3,4]].map(function(f){return s<0?f.slice().reverse():f;});
          fold(m,panel,panel.map(function(v){return[v[0],v[1],v[2]-.37];}),pf,dye(cloth,.91),'body','fiber');
          rod(m,panel[0],panel[1],.19,trim,'body');
        }
      }
    }
    // A modeled trapezius and neck anchor the head through every rig pose.
    rings(m,0,27,-.25,[[0,4.31,3.30],[2.75,3.81,3.23],[4.10,3.36,3.0],[8.03,2.71,2.64]],skin,'body',8,'skin');
    var lapels=[[-4.8,29.0,2.42],[-1.4,25.7,5.00],[1.8,23.9,5.01],[4.5,28.9,3.0]];
    rod(m,lapels[0],lapels[1],.53,p.ink,'body','fiber');
    rod(m,lapels[1],lapels[2],.50,p.ink,'body','fiber');
    rod(m,lapels[2],lapels[3],.53,p.ink,'body','fiber');
    rod(m,[-4.64,29.15,2.76],[-1.43,25.73,5.43],.20,trim,'body');
    if(role==='ranger'||role==='mage'||role==='healer')gem(m,-1.2,25.7,5.37,.93,trim,'body');
    var hstart=m.v.length;headSculpt(m,def,cloth,p);
    m.v.slice(hstart).forEach(function(v){v[1]-=2.15;});
    var hand=w+1.7;
    if(role==='warrior'){
      rod(m,[hand,15.4,4.0],[hand+.7,20.5,5.35],.86,'#583c38','armR','leather');
      rod(m,[hand-2.7,20.5,5.65],[hand+3.7,20.5,5.65],.65,trim,'armR',true);
      var blade=[[hand-.18,21,5],[hand+1.9,21.4,5],[hand+10.0,40.1,4.8],[hand+11.2,46,4.7],[hand+7.55,42.6,4.95]];
      if(m.high){
        var ridge=[[hand+1.02,21.6,5.78],[hand+8.9,41.8,5.46]],bs=blade.concat(ridge);
        fold(m,bs,bs.map(function(v,i){return[v[0],v[1],i>=5?v[2]-1.64:v[2]-.73];}),[[0,1,5],[1,2,6,5],[2,3,6],[3,4,6],[4,0,5,6]],'#9eabb5','armR',true);
      }else fold(m,blade,blade.map(function(v){return[v[0],v[1],v[2]-.9];}),[[0,1,2,3,4]],'#9eabb5','armR',true);
      rod(m,[hand+.92,22,5.24],[hand+10.1,44.4,4.94],.32,'#e0e4d8','armR',true);
    }else if(role==='tank'){
      prism(m,[[hand-6,15],[hand-6.7,24],[hand-3.8,28],[hand+3.2,29],[hand+6,25],[hand+5,17],[hand,11]].reverse(),8.1,2.2,'#b38e60','armR',true);
      prism(m,[[hand-4.8,15.8],[hand-5.2,23.5],[hand-2.8,26],[hand+2.7,27],[hand+4.65,24.7],[hand+3.7,17.8],[hand,13.3]].reverse(),9.66,1.12,'#46606f','armR','leather');
      prism(m,[[hand-2.0,20],[hand,18.2],[hand+2.1,20],[hand,24.2]],10.45,.9,'#dbc389','armR',true);
    }else if(role==='ranger'){
      var pts=[];
      for(var i=0;i<=7;i++){var a=-PI/2+i*PI/7;pts.push([hand+2.8+Math.cos(a)*6,23+Math.sin(a)*13.3,4.7]);if(i)rod(m,pts[i-1],pts[i],.62,i%3?'#b88a62':'#e3be88','armR','wood');}
      rod(m,pts[0],pts[7],.24,'#e7d7ac','armR');rod(m,[hand+5.5,22,4.7],[hand+8.4,27,4.7],.51,'#523c39','armR','leather');
      rod(m,[-5.8,14,-5.2],[-7.15,30,-5.7],2.35,'#795c49','body','leather');
      [-1,0,1].forEach(function(sign){rod(m,[-6.75+sign*1.35,22,-5.7],[-8+sign*1.65,36+Math.abs(sign),-5.95],.35,'#dbbf93','body');});
    }else if(role==='mage'||role==='healer'){
      rod(m,[hand,2,4.7],[hand+.7,45,4.9],.8,'#785a45','armR','wood');
      rings(m,hand+.67,43,4.9,[[0,2.45,2.1],[3.15,2.2,2.4],[4.5,.94,1.0]],trim,'armR',7,true);
      gem(m,hand+.7,48,4.9,role==='mage'?3.55:2.75,role==='mage'?'#b3a6eb':'#cbe0a2','armR');
      if(role==='healer')rod(m,[-2.3,19,5.05],[2.4,19,5.32],.35,'#dfbb7b','body',true);
    }else{
      ball(m,hand+.7,16.7,6.8,5.65,6.9,2.55,'#bd9160','armR',9);
      rod(m,[hand+.3,20.7,6.95],[hand-.3,34.1,7.3],1.1,'#68483a','armR','wood');
      ball(m,hand+.7,17,9.22,1.65,1.8,.25,'#523638','armR',7);
      for(var t=-1;t<=1;t++)rod(m,[hand+.7+t*.43,12.6,9.3],[hand-.1+t*.43,33,8.4],.13,'#ecd0aa','armR');
    }
    if(lv>=1)rings(m,0,28.5,0,[[0,4.55,3.55],[1.8,4.54,3.38],[2.25,4.15,3.02]],style.scarf||p.thread,'body',9,'fiber');
    if(lv>=2)gem(m,.05,23,6.15,1.56,'#e3ba72','body');
    if(lv>=4)rings(m,0,50.05,0,[[0,3.6,3.03],[1.25,3.7,2.98],[1.6,3.54,2.85]],'#e1b56d','head',9,true);
    if(def.mix)mixParts(m,def,w);
    // The model remains within the existing actor and portrait bounds.
    m.v.forEach(function(v){if(v[1]>49)v[1]=49+(v[1]-49)*.67;});
    return m;
  }
  function foeModel(shape,color,high){
    var m=make(high),c=color,deep=dye(c,.62),lit=dye(c,1.23),ivory='#d8c49d',ash='#494950';
    m.kind='foe';group(m,'body');group(m,'head',[0,18,0]);
    if(shape==='blob'){
      rings(m,0,0,0,[[0,11.9,7.8],[2,14,10],[7,13.3,9.7],[13,10.5,8],[18,5.55,5.1],[20,.7,1.5]],c,'body',12,'skin');
      // Floating lacquer pearls and a membrane lip make the ooze feel alive.
      rings(m,0,1,0,[[0,12.1,8.05],[1,13.2,9.29]],deep,'body',12,'skin');
      ball(m,-4.6,13.6,5.9,1.9,2,.72,lit,'body',6);ball(m,4.4,9,9.2,1.16,1.55,.7,lit,'body',6);
      eye(m,-4,8.7,9.3);eye(m,2.8,8.9,9.5);
      rod(m,[-2.4,5.8,9.7],[1.1,5.9,9.66],.36,deep,'body');
    }else if(shape==='shroom'){
      // Porcini cap with rolled edge, radial gills, twisted stem and root feet.
      rings(m,0,0,0,[[0,4.3,3.55],[2.1,6,4.6],[7.2,4.2,3.64],[14.2,4.12,4.22],[19.8,4.95,4.83]],ivory,'body',10,'fiber');
      rings(m,0,14.6,0,[[0,11.9,9],[1.7,15.2,11],[3.8,13.9,10.3],[7.75,10.7,8.4],[11.7,5.55,5.02],[12.7,1.4,1.5]],c,'body',12,'leather');
      rings(m,0,14.4,0,[[0,10.9,8.7],[1.03,14.95,10.64]],'#78604e','body',12,'fiber');
      for(var j=0;j<7;j++){var ang=.15+j*.43;rod(m,[Math.cos(ang)*5.1,14.45,Math.sin(ang)*4.07],[Math.cos(ang)*11.9,14.48,Math.sin(ang)*9.4],.21,'#a08665','body');}
      [[-7.3,21.6,6.35,1.75],[.4,24.1,6.38,2.11],[7.25,20.5,7.17,1.12]].forEach(function(a){ball(m,a[0],a[1],a[2],a[3],.52,a[3]*.65,'#efd6a3','body',7);});
      rod(m,[-7.2,.95,1.25],[-3.1,3.1,.8],1.73,'#b99d7a','body','fiber');rod(m,[7.3,.85,1.5],[3.0,3.1,.95],1.52,'#c8ac84','body','fiber');
      eye(m,-2.1,9.4,3.95);eye(m,2.15,9.21,3.91);rod(m,[-1.5,5.6,4.08],[1.2,5.5,4.18],.25,'#846e60','body');
    }else if(shape==='flyer'){
      group(m,'wingL',[-4,26,0]);group(m,'wingR',[4,26,0]);
      ball(m,0,27,0,6.65,7.7,5.7,c,'body',9);ball(m,0,25,2.2,4.1,5.2,3.5,lit,'body',7);
      [-1,1].forEach(function(v){
        var part=v<0?'wingL':'wingR';
        var p=[[v*4,28,1],[v*9,36,0],[v*14,38,-1],[v*21,33,-2],[v*24,29,-2],[v*18,27,-.9],[v*16,22,.1],[v*11,25,1],[v*9,21,1.13],[v*5,23,1.26],[v*11,29,1.7]];
        var faces=[[0,10,1],[1,10,2],[2,10,3],[3,10,4],[4,10,5],[5,10,6],[6,10,7],[7,10,8],[8,10,9],[9,10,0]];
        if(m.high){
          // Tension through five raised membrane lobes. Each curved panel
          // joins the same closed perimeter and its existing animated wing.
          var dense=[];
          faces.forEach(function(f,i){var a=p[f[0]],b=p[f[1]],z=p[f[2]],n=p.length;
            p.push([(a[0]+b[0]+z[0])/3,(a[1]+b[1]+z[1])/3,(a[2]+b[2]+z[2])/3+(i%2?.49:.92)]);
            dense.push([f[0],f[1],n],[f[1],f[2],n],[f[2],f[0],n]);
          });faces=dense;
        }
        fold(m,p,p.map(function(q){return[q[0],q[1],q[2]-.65];}),faces.map(function(f){return v<0?f:f.slice().reverse();}),c,part,'leather');
        [[2,3],[4,1],[6,0],[8,0]].forEach(function(i){rod(m,p[i[0]],p[i[1]],.29,deep,part);});
        rings(m,v*2.7,31,-.1,[[0,1.95,1.48],[4.7,.25,.23]],deep,'head',6);
      });
      eye(m,-2.15,28.7,5.15);eye(m,2.15,28.7,5.15);
    }else if(shape==='biped'){
      // Barkbound guardian: real roots, overlapping bark plates, stone maul.
      [-1,1].forEach(function(v){
        rod(m,[v*4,2,1],[v*5,12,0],2.73,deep,'body','wood');
        rod(m,[v*6,1.1,2.7],[v*3.2,4.6,1],.8,c,'body','wood');
        rod(m,[v*8.2,23,-.18],[v*11.5,11.5,1.7],3.2,c,'body','wood');
      });
      rings(m,0,8,0,[[0,6,5],[5,6.8,5.44],[13,9.25,6.44],[18,7.85,5.13],[20,4.73,3.7]],c,'body',9,'wood');
      rings(m,0,26,-.5,[[0,4,3.8],[1.6,6.32,4.95],[8.2,7.11,5.5],[11.1,4.98,4.32],[13,.81,1.3]],deep,'head',9,'wood');
      eye(m,-2.4,33,3.9);eye(m,2.26,32.7,3.95);
      for(var i=-1;i<=1;i++){rod(m,[i*3.2,13,4.97],[i*4.15,26,5.0],.49,lit,'body','wood');}
      rod(m,[-11,8,3],[-15,27,4],1.32,'#795a40','body','wood');ball(m,-15,28.6,4,3.75,4.25,2.6,ash,'body',7);
    }else if(shape==='beast'){
      // Four separate knuckles and a long muzzle read as a prowler in profile.
      ball(m,1.5,12.9,0,13,8.7,7.2,c,'body',11);
      ball(m,-9.8,17.6,.55,7.75,6.55,6.05,c,'head',10);
      ball(m,-14.3,15.15,3.15,4.96,3.37,3.9,deep,'head',8);
      ball(m,-18.55,15.85,3.01,1.4,1.62,1.8,'#50454a','head',7);
      [-1,1].forEach(function(v){
        for(var i=-1;i<=1;i+=2)rod(m,[i*7.8,11,v*4.75],[i*9.1,1,v*5.4],2.0,i===v?deep:c,'body','leather');
        rings(m,-8.57,20.9,v*4.1,[[0,2.5,2.02],[3.5,2.8,2.23],[6.95,.09,.18]],deep,'head',6);
      });
      rod(m,[11.25,15.3,-1],[18.5,20.0,-.45],1.28,c,'body','leather');
      eye(m,-12.9,18.3,5.73);rod(m,[-15.8,12.55,5.44],[-11.8,12.43,5.46],.17,'#3e343d','head');
    }else if(shape==='crab'){
      // Shell lip, articulated legs and split stone-red pincers.
      rings(m,0,6,0,[[0,9.5,6],[2.1,13.3,8.9],[6.9,14.8,9.18],[10.3,10.17,6.92],[12.5,3.07,2.05]],c,'body',12,'leather');
      rings(m,0,8,0,[[0,13.25,8.91],[1.12,14.47,9.33]],deep,'body',12,'leather');
      [-1,1].forEach(function(v){
        for(var j=0;j<3;j++){
          var z=j*4.5-4,p=[v*(13.4+j),5.5,z-.45];
          rod(m,[v*8,9,z],p,.96,deep,'body');rod(m,p,[v*(17+j*1.5),.8,z+.4],.67,c,'body');
        }
        rod(m,[v*10.6,12,3],[v*17.4,19.1,3.19],1.5,deep,'body');
        ball(m,v*17.9,20.1,2.8,4.9,4.8,3.1,c,'body',8);
        rod(m,[v*18.76,22.32,3.19],[v*22.33,26.9,3.24],1.48,c,'body','leather');
        rod(m,[v*16.58,22.57,3.2],[v*20.31,28.1,3.75],1.18,lit,'body','leather');
        rod(m,[v*3.5,15,4.75],[v*4.7,22,4.7],.87,ivory,'head');
        eye(m,v*4.7,22.0,4.88);
      });
    }else{
      // Floating watcher: an inset iris held in an ornate moth-like hood.
      rings(m,0,25,0,[[-13,2.32,2.3],[-8.3,7.45,5.52],[-2.5,12.52,8.5],[5.73,11.4,8.55],[10.59,8.5,7.55],[13.34,2.10,2.47]],c,'body',12,'fiber');
      ball(m,0,27,7.5,7.0,6.5,1.8,ivory,'head',12);
      ball(m,-.8,27,9.2,4.4,4.25,1.08,lit,'head',10);
      ball(m,-1.05,27.14,10.17,2.24,3.77,.48,'#312936','head',9);
      ball(m,-1.85,28.55,10.65,1.15,.92,.24,'#f6e5c0','head',6);
      for(var p=-1;p<=1;p+=2){rod(m,[p*8,33,1],[p*13.4,38,-.4],1.63,c,'body');gem(m,p*13.4,39,-.32,1.85,lit,'body');}
      rod(m,[-2.45,14,2],[0,7,1.2],.74,deep,'body');gem(m,0,6,1.2,2.0,lit,'body');
    }
    if(m.high){
      if(shape==='shroom'){
        for(var j=0;j<11;j++){var a=.08+j*.29;rod(m,[Math.cos(a)*6.4,14.1,Math.sin(a)*5.06],[Math.cos(a)*12,14.25,Math.sin(a)*9.2],.23,j%2?'#9c8067':'#c3a17e','body');}
        [[-9.1,18.9,8.82],[3.7,22.3,8.0],[10,18,8.1]].forEach(function(q){ball(m,q[0],q[1],q[2],.65,.42,.72,'#edd0a3','body',8);});
      }else if(shape==='crab'){
        [-1,1].forEach(function(v){for(var i=0;i<3;i++)ball(m,v*(13.4+i),5.82,i*4.5-4.45,1.30,1.23,1.22,lit,'body',8);});
      }else if(shape==='biped'){
        [-1,1].forEach(function(v){for(var i=0;i<3;i++)prism(m,[[v*1.8,15+i*3],[v*5.46,16+i*3],[v*5.8,17.1+i*3],[v*1.95,16.6+i*3]],5.69+i*.16,.8,i%2?deep:lit,'body','wood');});
      }else if(shape==='flyer'){
        [-1,1].forEach(function(v){var part=v<0?'wingL':'wingR';rod(m,[v*5,27,1.95],[v*12,30.2,2.1],.44,deep,part,'leather');rod(m,[v*12,30.2,2.1],[v*19,32.3,-1.56],.43,deep,part,'leather');});
      }else if(shape==='beast'){
        for(var k=-1;k<=1;k++)ball(m,-13.8+k*1.46,14.83,6.27,.65,.68,.55,lit,'head',8);
      }else if(shape==='blob'){
        for(var k=0;k<4;k++)ball(m,-8.8+k*5.1,3.12+(k%2)*1.1,8.0+(k===1||k===2?.95:0),.85,.52,.58,lit,'body',8);
      }else{
        for(var k=0;k<6;k++){var a=k*PI/3;ball(m,Math.cos(a)*5.2-.65,27+Math.sin(a)*4.8,8.9,.64,.60,.37,deep,'head',7);}
      }
    }
    return m;
  }
  // Near-field furnishings use the same solid projection as the party. Only
  // foreground objects are modeled; the authored scenic paintings are unchanged.
  function propModel(kind,step,high){
    var m=make(high);group(m,'body');
    if(kind==='lantern'){
      box(m,0,1,0,14,2,11,'#594438');
      box(m,0,3,0,11,2,9,'#a67543','body',true);
      rings(m,0,4,0,[[0,4,3],[2,4,3],[8,2.7,2.4],[10,.7,.65]],'#ffd283','body',8,'emissive');
      [-1,1].forEach(function(x){[-1,1].forEach(function(z){rod(m,[x*4,4,z*3],[x*3.1,14,z*2.5],.48,'#624d3b','body',true);});});
      rings(m,0,13,0,[[0,5.5,4.5],[2,5.2,4.2],[4,2.5,2.1]],'#b58e5f','body',m.high?10:6,true);
      if(m.high){
        var prev;
        for(var k=0;k<=10;k++){
          var t=k*Math.PI/10,p=[2.65*Math.cos(t),16.65+2.20*Math.sin(t),0];
          if(prev)rod(m,prev,p,.32,'#d8b17b','body',true);prev=p;
        }
        rings(m,0,3.05,0,[[0,5.55,4.64],[.52,5.95,4.82],[1.18,5.45,4.22]],'#695045','body',10,true);
      }
    }else if(kind==='chest'){
      box(m,0,6,0,24,12,15,'#9c5f3b');
      for(var n=-1;n<=1;n++)box(m,0,5+n*3,7.6,22,.27,.35,'#623e37');
      box(m,0,10,0,25,2,16,'#ab8454','body',true);
      box(m,0,1.5,0,24.5,1.7,15.5,'#765a42','body',true);
      [-1,1].forEach(function(sign){box(m,sign*8,6,7.9,1.5,11,.8,'#c6985c','body',true);});
      // The solid lid opens on a rear hinge, never changing the loot event.
      var lid=make(high);
      if(m.high){
        var outline=[[-.45,.0],[13.45,.0],[13.8,1.25],[13.35,2.93],[11.96,4.12],[9.66,4.82],[6.50,5.05],[3.39,4.80],[1.0,3.92],[-.43,2.49],[-.8,1.12]];
        var shell=[],faces=[[],[]],n=outline.length;
        [-12.5,12.5].forEach(function(x,i){outline.forEach(function(yz,j){shell.push([x,yz[1],yz[0]]);faces[i].push(i?n+(n-1-j):j);});});
        outline.forEach(function(yz,j){var k=(j+1)%n;faces.push([j,k,k+n,j+n]);});
        solid(lid,shell,faces,'#a9724c','body','wood');
        [-1,1].forEach(function(sign){for(var i=2;i<outline.length;i++){
          var a=outline[i-1],b=outline[i],x=sign*8;rod(lid,[x,a[1]+.31,a[0]],[x,b[1]+.31,b[0]],.46,'#d0a76c','body',true);
        }});
        for(var i=-1;i<=1;i++)ball(m,i*7.6,10.6,8.16,.60,.59,.44,'#e1b66f','body',8);
      }else{box(lid,0,1.9,6.5,25,3.8,14,'#ad744a');box(lid,0,3.9,6.5,25,1.2,14,'#c7955d');}
      if(!m.high)[-1,1].forEach(function(sign){box(lid,sign*8,4.5,6.5,1.5,.7,14,'#e1bd7a','body',true);});
      var a=step*.055,cc=Math.cos(a),ss=Math.sin(a),start=m.v.length;
      lid.v.forEach(function(v){vertex(m,v[0],12+v[1]*cc+v[2]*ss,-7+v[2]*cc-v[1]*ss);});
      lid.f.forEach(function(f){m.f.push({v:f.v.map(function(q){return q+start;}),c:f.c});});
      box(m,0,10,8.2,4,5,1.2,'#e1b46a','body',true);box(m,0,9.5,8.9,.9,1.4,.25,'#65493b');
    }else if(kind==='campfire'){
      for(var j=0;j<10;j++){
        var t=j*2*PI/10;
        ball(m,Math.cos(t)*14,1.5,Math.sin(t)*10,3.9,2.4,3,j%2?'#aa9780':'#7d7060','body',m.high?8:6);
      }
      rod(m,[-12,3,-6],[12,3,6],2.8,'#76513c','body');
      rod(m,[-12,5,6],[12,5,-6],2.7,'#915f41','body');
      for(var k=-1;k<=1;k+=2)ball(m,k*11.8,4,5.8,1.9,2.4,2,'#d19f62','body',6);
      var h=[29,32,34,30][step]||29,sway=[-2,0,2,1][step]||0;
      rings(m,0,5,0,[[0,9,5],[7,10,6],[13,6,4],[20,4,2.5],[h-5,.3,.2]],'#f1803b','body',7,'emissive');
      rings(m,sway,6,4,[[0,5.8,3.2],[7,5.3,3.2],[12,3.2,2.3],[h-15,.2,.15]],'#ffcf66','body',7,'emissive');
      rings(m,-4.2,6,-1,[[0,3.3,2.2],[8,3.4,2.4],[16,.25,.2]],'#e75e2f','body',6,'emissive');
    }
    return m;
  }
  function prop(kind,step,high,cachedOnly){var max=kind==='chest'?8:kind==='campfire'?3:0;
    step=Math.max(0,Math.min(max,Math.round(step)||0));
    var key='prop:'+kind+':'+step+':'+(high?'detail':'compact');
    // Small, finite set of geometry poses; projected frames share the atlas cap.
    return models[key]||(!cachedOnly?keep(key,propModel(kind,step,high)):null);
  }
  function transform(v,m,t,pose,calm,yaw){
    var x=v[0],y=v[1],z=v[2],part=v[3],pivot=m.groups[part].pivot,angle=0,roll=0,
      stride=calm||pose.walk==null?0:Math.sin(pose.walk),strike=calm?0:pose.swing||0;
    if(!calm){
      if(part==='legL'||part==='legR'){var sign=part==='legL'?1:-1;angle=stride*sign*.40;roll=.075*stride*sign;}
      else if(part==='armR'){angle=-strike*.57-stride*.16;roll=strike*.63+stride*.025;}
      else if(part==='armL'){angle=strike*.23+stride*.22;roll=-strike*.12-stride*.03;}
      else if(part==='head'&&m.kind==='hero'){angle=-strike*.11;roll=-strike*.08;}
      else if(part==='cape'){angle=-strike*.24-Math.abs(stride)*.22;roll=stride*.07;}
      else if(part==='wingL'||part==='wingR'){angle=Math.sin(t*7)*.32;roll=(part==='wingL'?-1:1)*Math.sin(t*7)*.24;}
    }
    if(angle){var py=y-pivot[1],pz=z-pivot[2],c=Math.cos(angle),s=Math.sin(angle);y=pivot[1]+py*c-pz*s;z=pivot[2]+py*s+pz*c;}
    if(roll){var dx=x-pivot[0],dy=y-pivot[1],cr=Math.cos(roll),sr=Math.sin(roll);x=pivot[0]+dx*cr-dy*sr;y=pivot[1]+dx*sr+dy*cr;}
    var yy=yaw+(m.kind==='hero'?strike*.11:0),co=Math.cos(yy),si=Math.sin(yy),x1=x*co+z*si,z1=-x*si+z*co,c0=Math.cos(cameraPitch),s0=Math.sin(cameraPitch);
    return [x1,y*c0-z1*s0,y*s0+z1*c0];
  }
  function paintRaw(g,m,opts){
    var t=opts.time||0,pose=opts.pose||{},vs=m.v.map(function(v){return transform(v,m,t,pose,opts.calm,opts.yaw==null?cameraYaw:opts.yaw);}),projected=vs.map(function(v){var k=220/(220-v[2]);return[v[0]*k,-v[1]*k];}),polys=[];
    m.f.forEach(function(f){
      var a=vs[f.v[0]],b=vs[f.v[1]],c=vs[f.v[2]],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],
        nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,nl=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
      nx/=nl;ny/=nl;nz/=nl;if(nz<=.00001)return;
      var key=Math.max(0,nx*LIGHT[0]+ny*LIGHT[1]+nz*LIGHT[2]),rim=Math.pow(Math.max(0,nx*.70+ny*.24+nz*.19),2),
        scatter=Math.max(0,-nx*.21+ny*.68+nz*.71),spec=0,base=.48,finish=f.c.finish;
      if(f.c.metal){base=.43;spec=36*Math.pow(scatter,8)+7*rim;}
      else if(finish==='skin'){base=.62;spec=11*Math.pow(scatter,2);}
      else if(finish==='leather'){base=.47;spec=14*Math.pow(scatter,4);}
      else if(finish==='wood'){base=.44;spec=7*Math.pow(scatter,3);}
      else if(finish==='fiber'){base=.51;spec=10*rim;}
      if(f.c.emissive)base=.88;
      var illum=base+(1-base)*key,oc=m.kind==='hero' ? .88+.12*Math.min(1,Math.max(0,a[1])/32) : 1,cc=f.c.rgb,
        lit=cc.map(function(v,i){return Math.max(0,Math.min(255,Math.round(v*illum*oc+(i===2?14:i===1?11:3)*rim+(i===0?1.13:i===1?1:.8)*spec)));});
      polys.push({f:f,z:f.v.reduce(function(sum,i){return sum+vs[i][2];},0)/f.v.length,c:'rgb('+lit.join(',')+')'});
    });
    polys.sort(function(a,b){return a.z-b.z;});
    polys.forEach(function(p){
      var cx=0,cy=0,n=p.f.v.length;
      if(m.high){p.f.v.forEach(function(i){cx+=projected[i][0];cy+=projected[i][1];});cx/=n;cy/=n;}
      g.beginPath();p.f.v.forEach(function(i,j){var v=projected[i],x=v[0],y=v[1];
        // Expand only subpixel gaps at depth-sorted shared boundaries; no stroke
        // grid, outlining or smoothing the modeled silhouettes into a sprite.
        if(m.high){x+=Math.max(-.10,Math.min(.10,(x-cx)*.075));y+=Math.max(-.10,Math.min(.10,(y-cy)*.075));}
        if(j)g.lineTo(x,y);else g.moveTo(x,y);
      });g.closePath();g.fillStyle=p.c;g.fill();
    });
    return polys.length;
  }
  // A bounded local 3x atlas stores poses generated from the actual XYZ meshes.
  // World movement, strike contacts and canvas dimensions remain unchanged. Idle
  // figures reuse their solid render; articulated limbs use discrete model poses.
  // Unsupported OffscreenCanvas still draws the same geometry, never a flat fallback.
  var detailFrameReady=true;
  function raster(){
    if(typeof root.OffscreenCanvas==='function')return new root.OffscreenCanvas(192,228);
    if(root.document&&root.document.createElement){var c=root.document.createElement('canvas');c.width=192;c.height=228;return c;}
    return null;
  }
  function paint(g,m,opts,compact){

    if(typeof root.OffscreenCanvas!=='function'&&!(root.document&&root.document.createElement))return paintRaw(g,m,opts);
    var calm=!!opts.calm,pose=opts.pose||{},walk=calm||pose.walk==null?null:Math.round(pose.walk/(2*PI)*12)%12,
      swing=calm||walk!=null?0:Math.round((pose.swing||0)*10)/10,phase=calm?0:Math.round(((opts.time||0)%(2*PI/7))*7/(2*PI)*12)%12,
      hasWings=!!m.groups.wingL, yaw=opts.yaw==null?cameraYaw:opts.yaw;
    var key=m.id+':'+yaw+':'+walk+':'+swing+':'+(hasWings?phase:0),entry=imageFrames[key];
    if(!entry){
      if(compact&&m.high&&opts.govern&&typeof root.requestAnimationFrame==='function'){
        if(!detailFrameReady)return paint(g,compact(),opts);
        // A whole party can spawn together: build just one uncached detail
        // projection per animation frame and show the compact geometry meanwhile.
        detailFrameReady=false;
        root.requestAnimationFrame(function(){detailFrameReady=true;});
      }
      var c=raster(),ctx=c&&typeof c.getContext==='function'&&c.getContext('2d');if(!ctx)return paintRaw(g,m,opts);
      ctx.setTransform(3,0,0,3,96,204);
      var count=paintRaw(ctx,m,{calm:calm,time:hasWings?phase*2*PI/(12*7):0,yaw:yaw,pose:{walk:walk==null?null:walk*2*PI/12,swing:swing}});
      entry={canvas:c,faces:count};imageFrames[key]=entry;imageOrder.push(key);
      if(imageOrder.length>128)delete imageFrames[imageOrder.shift()];
    }
    g.drawImage(entry.canvas,-32,-68,64,76);return entry.faces;
  }
  function keep(key,m){
    models[key]=m;cacheOrder.push(key);
    if(m.high)detailOrder.push(key);
    function remove(k){delete models[k];var a=cacheOrder.indexOf(k),b=detailOrder.indexOf(k);if(a>=0)cacheOrder.splice(a,1);if(b>=0)detailOrder.splice(b,1);}
    // Detailed geometry is denser but bounded independently across outfits
    // and regions. The projected bitmaps still share the same 128-image cap.
    if(detailOrder.length>48)remove(detailOrder[0]);
    if(cacheOrder.length>192)remove(cacheOrder[0]);return m;
  }
  function waitDetail(high,opts){return high&&opts&&opts.govern&&!detailFrameReady;}

  function model(def,style,cachedOnly){style=Object.assign({},style||{});style.look=Math.min(4,Math.max(0,style.look||0));var key=[def.id,def.role,def.hat,style.cloth,style.trim,style.look,style.scarf,style.cape,style.high?'detail':'compact'].join(':');if(!models[key]&&!cachedOnly)keep(key,heroModel(def,style));return models[key];}
  function foe(shape,color,high,cachedOnly){var key='foe:'+shape+':'+color+':'+(high?'detail':'compact');
    if(!models[key]&&!cachedOnly)keep(key,foeModel(shape,color,high));return models[key];}
  root.IAFigures={prop:function(g,kind,opts){
    opts=opts||{};if(kind!=='lantern'&&kind!=='chest'&&kind!=='campfire')return 0;
    var compact=function(){return prop(kind,opts.step,false);};
    return paint(g,prop(kind,opts.step,opts.high,waitDetail(opts.high,opts))||compact(),{calm:true,yaw:opts.yaw,govern:opts.govern},compact);
  },propMesh:prop,foe:function(g,shape,color,opts){
    opts=opts||{};if(root.IA3&&root.IA3.on&&color!=='#ffffff'&&root.IA3.picture(g,['f',shape,color].join(),function(){return foe(shape,color,true);},Object.assign({yaw:cameraYaw},opts)))return 0;var compact=function(){return foe(shape,color,false);};
    return paint(g,foe(shape,color,opts.high,waitDetail(opts.high,opts))||compact(),opts,compact);
  },foeMesh:foe,hero:function(g,def,style,opts){
    if(root.IA3&&root.IA3.on){var st3=Object.assign({},style,{high:true});st3.look=Math.min(4,st3.look||0);if(root.IA3.picture(g,['h',def.id,st3.cloth,st3.trim,st3.look,st3.scarf,st3.cape].join(),function(){return model(def,st3);},Object.assign({yaw:cameraYaw},opts)))return 0;}
    var compact=function(){return model(def,Object.assign({},style,{high:false}));};
    return paint(g,model(def,style,waitDetail(style&&style.high,opts))||compact(),opts||{},compact);
  }, model:model,project:function(point,yaw){return transform([point[0],point[1],point[2],'body'],{groups:{body:{pivot:[0,0,0]}}},0,{},true,yaw==null?cameraYaw:yaw);}, stats:function(def,style){var m=model(def,style);return {vertices:m.v.length,faces:m.f.length,depth:Math.max.apply(null,m.v.map(function(v){return v[2];}))-Math.min.apply(null,m.v.map(function(v){return v[2];})),groups:Object.keys(m.groups)};},cacheSize:function(){return Object.keys(models).length;},frameCacheSize:function(){return imageOrder.length;},detailCacheSize:function(){return detailOrder.length;}};
})(typeof window!=='undefined'?window:globalThis);
