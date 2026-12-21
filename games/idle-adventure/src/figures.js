/* Original miniature models for Campfire Company. XYZ vertices, closed solid meshes,
 * perspective projection, depth-sorted faces and directional material lighting.
 * This is a small CPU 3D renderer on the existing 2D canvas, not sprite filters.
 * Model data is cached; it never reads or writes game progression or RNG. */
(function(root){
  'use strict';
  var models=Object.create(null), cacheOrder=[], imageFrames=Object.create(null), imageOrder=[], modelId=0, PI=Math.PI, LIGHT=[-.43,.72,.55], cameraYaw=.48, cameraPitch=.12;
  function rgb(c){var n=parseInt(c.slice(1),16);return[n>>16&255,n>>8&255,n&255];}
  function material(c,metal){return {rgb:rgb(c),metal:metal===true,emissive:metal==='emissive'};}
  function make(){return {id:++modelId,v:[],f:[],groups:{}};}
  function group(m,name,pivot){m.groups[name]={pivot:pivot||[0,0,0]};}
  function vertex(m,x,y,z,part){m.v.push([x,y,z,part||'body']);return m.v.length-1;}
  function face(m,ids,color,metal){m.f.push({v:ids,c:material(color,metal)});}
  function solid(m,pts,polys,col,part,metal){var offset=m.v.length;pts.forEach(function(p){vertex(m,p[0],p[1],p[2],part);});polys.forEach(function(p){face(m,p.map(function(i){return offset+i;}),col,metal);});}
  function box(m,x,y,z,w,h,d,col,part,metal){var a=w/2,b=h/2,c=d/2;solid(m,[[-a+x,-b+y,-c+z],[a+x,-b+y,-c+z],[a+x,b+y,-c+z],[-a+x,b+y,-c+z],[-a+x,-b+y,c+z],[a+x,-b+y,c+z],[a+x,b+y,c+z],[-a+x,b+y,c+z]],[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]],col,part,metal);}
  function rings(m,x,y,z,spec,col,part,segments,metal){var n=segments||8,offset=m.v.length;spec.forEach(function(r){for(var j=0;j<n;j++){var a=2*PI*j/n;vertex(m,x+Math.cos(a)*r[1],y+r[0],z+Math.sin(a)*(r[2]==null?r[1]:r[2]),part);}});for(var k=0;k<spec.length-1;k++)for(var i=0;i<n;i++){var a=offset+k*n+i,b=offset+k*n+(i+1)%n;face(m,[a+n,b+n,b,a],col,metal);}face(m,Array.from({length:n},function(_,i){return offset+i;}),col,metal);face(m,Array.from({length:n},function(_,i){return offset+(spec.length-1)*n+n-1-i;}),col,metal);}
  function ball(m,x,y,z,rx,ry,rz,col,part,n){n=n||8;rings(m,x,y,z,[[-ry,rx*.15,rz*.15],[-ry*.65,rx*.78,rz*.78],[0,rx,rz],[ry*.65,rx*.78,rz*.78],[ry,rx*.15,rz*.15]],col,part,n);}
  function rod(m,a,b,r,col,part,metal){var dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.sqrt(dx*dx+dy*dy+dz*dz),u=Math.abs(dy/len)<.9?[0,1,0]:[1,0,0],nx=dy*u[2]-dz*u[1],ny=dz*u[0]-dx*u[2],nz=dx*u[1]-dy*u[0],nl=Math.sqrt(nx*nx+ny*ny+nz*nz);nx/=nl;ny/=nl;nz/=nl;var vx=(dy*nz-dz*ny)/len,vy=(dz*nx-dx*nz)/len,vz=(dx*ny-dy*nx)/len,offset=m.v.length;[a,b].forEach(function(p){for(var i=0;i<5;i++){var t=i*2*PI/5;vertex(m,p[0]+r*(nx*Math.cos(t)+vx*Math.sin(t)),p[1]+r*(ny*Math.cos(t)+vy*Math.sin(t)),p[2]+r*(nz*Math.cos(t)+vz*Math.sin(t)),part);}});for(var j=0;j<5;j++)face(m,[offset+j,offset+(j+1)%5,offset+(j+1)%5+5,offset+j+5],col,metal);face(m,[offset+4,offset+3,offset+2,offset+1,offset],col,metal);face(m,[offset+5,offset+6,offset+7,offset+8,offset+9],col,metal);}
  function gem(m,x,y,z,r,c,part){rings(m,x,y,z,[[-r,.1,.1],[0,r,r*.65],[r*.9,.1,.1]],c,part,6,true);}
  function eye(m,x,y,z){ball(m,x,y,z,.82,1.25,.55,'#252736','head',6);ball(m,x-.17,y+.42,z+.42,.25,.3,.17,'#fff6db','head',4);}
  function hat(m,kind,hair,cloth){var g='head';
    if(kind==='helm'){rings(m,0,41,0,[[0,10.2,7.7],[5,9.6,7.4],[9,5.4,4.8],[10,.8,1]],'#82949f',g,8,true);box(m,0,42,7,19,2,2,'#d5c7a6',g,true);}
    else if(kind==='acorn'){rings(m,0,42,0,[[0,10.6,7.4],[4,10,7],[8,5,4],[9,.3,.3]],'#9a6847',g,8);rod(m,[0,50,0],[2,54,-1],1,'#58412e',g);}
    else if(kind==='sunhat'){rings(m,0,43,0,[[-1,14,10],[1,14,10],[2,8,6],[7,7,5],[8,3,2]],'#d9bd70',g,10);rings(m,0,45,0,[[0,8.2,6.2],[1.8,8.2,6.2]],'#cf6153',g,10);}
    else if(kind==='horns'){rings(m,0,42,0,[[0,10,7],[5,9,6],[8,3,3]],'#606f7c',g,8,true);[-1,1].forEach(function(s){rod(m,[s*7,47,0],[s*12,51,0],2,'#d6cbb1',g);rod(m,[s*12,51,0],[s*11,56,-1],1.2,'#eee2c4',g);});}
    else if(kind==='beanie'){rings(m,0,42,0,[[0,10,7],[6,8.5,6],[9,3.5,3],[10,.4,.4]],cloth,g,8);rings(m,0,42,0,[[-1,10.5,7.4],[1.5,10.5,7.4]],'#c4b19b',g,8);ball(m,0,53,0,2.1,2.1,2.1,'#ebdfc2',g,6);}
    else if(kind==='bandana'){rings(m,0,40,0,[[0,10,7.5],[3,10,7.4],[7,7,5],[8,.5,.5]],'#bc5c4d',g,8);solid(m,[[-9,42,0],[-17,38,0],[-15,43,1],[-9,44,1]],[[0,1,2],[0,2,3]],'#bc5c4d',g);}
    else if(kind==='ribbon'){[-1,1].forEach(function(s){ball(m,s*3,49,3,3.3,3,1.3,'#df82a4',g,6);});ball(m,0,49,4,1.5,1.6,1.2,'#f5b4c5',g,6);}
    else if(kind==='feather'||kind==='tail'){rings(m,0,42,0,[[0,10,7],[2,10,7]],cloth,g,8);rod(m,[5,44,0],[10,56,-1],.7,'#d9d3af',g);solid(m,[[6,44,0],[6,53,0],[10,58,0],[12,51,0],[6,44,1],[6,53,1],[10,58,1],[12,51,1]],[[0,1,2,3],[7,6,5,4],[1,5,6,2]],kind==='tail'?'#8ebca6':'#f4e9c9',g);}
    else if(kind==='antenna'){[-1,1].forEach(function(s){rod(m,[s*4,46,0],[s*7,54,0],.6,'#5b523b',g);gem(m,s*7,55,0,1.9,'#e4e495',g);});}
    else if(kind==='cloud'||kind==='moss'||kind==='rock'){[-1,0,1].forEach(function(s){ball(m,s*5,46+((s===0)?2:0),0,kind==='rock'?5:4.5,kind==='rock'?5:3.4,4.5,kind==='cloud'?'#dce8e9':kind==='rock'?'#999c91':'#82a76c',g,6);});}
    else if(kind==='leaf'){solid(m,[[0,46,0],[-3,52,0],[1,59,0],[5,53,0],[0,46,1],[-3,52,1],[1,59,1],[5,53,1]],[[0,1,2,3],[4,7,6,5],[1,5,6,2]],'#8db67a',g);}
    else if(kind==='crest'){rings(m,0,42,0,[[0,10,7],[4,8.7,6.8],[7,4,4]],'#c59862',g,8,true);solid(m,[[-1,48,-5],[-1,57,0],[-1,52,7],[1,48,-5],[1,57,0],[1,52,7]],[[0,1,2],[5,4,3],[0,3,4,1],[1,4,5,2]],'#d86249',g);}
    else {rings(m,0,42,0,[[0,10,7],[2,10,7]],cloth,g,8);gem(m,0,kind==='comet'?52:49,5,kind==='pearl'?3:3.7,kind==='drop'?'#86d9ed':kind==='shell'?'#e9b99e':kind==='pearl'?'#e9f0dd':'#e5ce8a',g);}
  }
  function heroModel(def,style){var m=make(),role=def.role,cloth=style.cloth||def.c[1],trim=style.trim||'#d3b889',skin='#edc6a4',hair=def.c[0],lv=style.look||0;
    group(m,'body');group(m,'head',[0,32,0]);group(m,'armL',[-9,26,0]);group(m,'armR',[9,26,0]);group(m,'legL',[-4,10,0]);group(m,'legR',[4,10,0]);
    [-1,1].forEach(function(s){var p=s<0?'legL':'legR';box(m,s*4,6,0,5,10,5,'#4d5261',p);box(m,s*4,1.5,1.5,6,4,8,'#59473d',p);});
    rings(m,0,10,0,[[0,8,5.5],[7,8.4,5.4],[17,7.7,5.7],[20,5.5,4.5]],cloth,'body',8);
    rings(m,0,12,0,[[0,8.2,5.7],[2,8.3,5.7]],'#665046','body',8);box(m,0,13,6,2.7,2.6,1.3,trim,'body',true);
    if(role==='mage'||role==='healer'||role==='ranger'){rings(m,0,9,-2,[[0,10,5],[17,8.7,4.5],[20,4.4,2.8]],cloth,'body',8);}
    if(role==='tank'){box(m,0,22,4,14,14,5,'#879ba6','body',true);box(m,0,25,7.1,8,3,.8,'#c3d0c8','body',true);[-1,1].forEach(function(s){ball(m,s*10,27,0,5.5,4,5.3,'#92a2ad','body',6);});}
    else{rod(m,[-6,27,5],[6,16,5],1.2,'#ad855e','body');box(m,-4,18,6,2.5,3,1,trim,'body',true);}
    [-1,1].forEach(function(s){var p=s<0?'armL':'armR';rod(m,[s*9,26,0],[s*11,18,1],2.6,cloth,p);rod(m,[s*11,18,1],[s*11,13,4],2.2,skin,p);ball(m,s*11,13,4,2.4,2.5,2.3,skin,p,6);});
    ball(m,0,36,0,9,10,7,skin,'head',10);ball(m,-8.4,35,0,1.7,2.5,2,skin,'head',6);ball(m,8.4,35,0,1.7,2.5,2,skin,'head',6);
    rings(m,0,39,-.3,[[0,9.2,7.1],[4,8.4,6.7],[7,5.6,4.8],[8,1,1]],hair,'head',10);box(m,-7.5,37,1,2.5,8,5,hair,'head');
    eye(m,-3.4,36,6.6);eye(m,3.2,36,6.6);ball(m,.4,33.6,7.1,1.1,1.3,1.1,'#e5ad89','head',6);box(m,.5,30.5,6.1,3.5,.55,.6,'#936555','head');
    hat(m,def.hat,hair,cloth);
    if(role==='warrior'){rod(m,[11,13,4],[12,18,5],1.3,'#77553c','armR');box(m,12,18.5,5,8,1.9,2.3,trim,'armR',true);solid(m,[[10.5,19,4.5],[13.5,19,4.5],[21,33,4.5],[23,40,4.5],[18,34,4.5],[12,19,6.7],[21,35,6.7]],[[0,1,2,3,4],[0,5,6,3,4],[5,1,2,3,6]],'#c7d8db','armR',true);}
    else if(role==='tank'){rings(m,12,20,8,[[-9,.4,.6],[-5,5,1.5],[5,7,2],[9,4.5,1.5]],'#68849a','armR',6,true);box(m,12,21,10.2,2,13,1,trim,'armR',true);box(m,12,23,10.4,8,2,1,trim,'armR',true);}
    else if(role==='ranger'){var pts=[];for(var i=0;i<=5;i++){var a=-PI/2+i*PI/5;pts.push([13+Math.cos(a)*5,22+Math.sin(a)*12,5]);if(i)rod(m,pts[i-1],pts[i],.9,'#b48d5f','armR');}rod(m,pts[0],pts[5],.2,'#eee2c5','armR');box(m,-6,23,-6,4,16,4,'#795342','body');[-1,1].forEach(function(s){rod(m,[-6+s,25,-6],[-6+s,35,-6],.3,'#e4d4ac','body');});}
    else if(role==='mage'||role==='healer'){rod(m,[11,4,5],[11,41,5],1,'#9c7b53','armR');gem(m,11,44,5,4,role==='mage'?'#c8a0e2':'#afdfb9','armR');if(role==='mage')rings(m,0,44,-1,[[0,11,8],[4,7,6],[16,1.1,1]],cloth,'head',8);}
    else{ball(m,11,18,7,5.8,8,2.8,'#b98a50','armR',8);rod(m,[11,23,7],[11,37,7],1.4,'#70503c','armR');ball(m,11,18,9.6,2,2.2,.3,'#433a34','armR',6);for(var st=-1;st<=1;st++)rod(m,[11+st*.6,13,10],[11+st*.6,35,8],.1,'#e7d0a2','armR');}
    if(lv>=1)rings(m,0,28,0,[[0,8.4,5.9],[3,8.4,5.9]],style.scarf||'#cda772','body',8);
    if(lv>=2)gem(m,0,23,8.6,1.8,'#edcc82','body');
    if(lv>=3)solid(m,[[-8,28,-5],[8,28,-5],[12,7,-8],[-12,7,-8],[-8,28,-6],[8,28,-6],[12,7,-9],[-12,7,-9]],[[0,1,2,3],[7,6,5,4],[0,4,5,1],[2,6,7,3]],style.cape||'#765777','body');
    if(lv>=4)rings(m,0,52,0,[[0,6,5],[3,6,5],[4,5,4]],'#d8b45c','head',8,true);
    // Tall headpieces remain inside the existing 108px portrait and HP-bar envelope.
    m.v.forEach(function(v){if(v[1]>46)v[1]=46+(v[1]-46)*.68;});
    return m;
  }
  function foeModel(shape,color){var m=make();group(m,'body');group(m,'head');if(shape==='flyer'){group(m,'wingL',[-4,26,0]);group(m,'wingR',[4,26,0]);}
    var c=color,ivory='#dfd6b0',dark='#5c675d';
    if(shape==='blob'){rings(m,0,1,0,[[0,12,8],[5,13,9],[12,10,7],[20,3,3]],c,'body',10);eye(m,-4,10,8.5);eye(m,3,10,8.5);ball(m,-5,16,5,2,1,1,'#d1e9bd','body',6);}
    else if(shape==='shroom'){rings(m,0,0,0,[[0,8,5],[6,5,4],[15,6,4]],ivory,'body',8);rings(m,0,14,0,[[0,15,11],[4,13,9],[10,5,4],[11,.5,.5]],c,'body',10);ball(m,-6,19,6,2.4,1.1,1.5,'#f2dfb9','body',6);ball(m,6,21,4,2.3,1,1.5,'#f2dfb9','body',6);eye(m,-2.7,7,4);eye(m,2.7,7,4);}
    else if(shape==='flyer'){ball(m,0,27,0,7.7,8,5.8,c,'body',8);[-1,1].forEach(function(v){solid(m,[[v*4,29,0],[v*10,39,-1],[v*23,32,-2],[v*18,24,-1],[v*7,24,1],[v*4,29,2],[v*10,39,1],[v*23,32,0],[v*18,24,1],[v*7,24,3]],[[0,1,2,3,4],[9,8,7,6,5],[0,5,6,1],[1,6,7,2],[2,7,8,3],[3,8,9,4]],c,v<0?'wingL':'wingR');});eye(m,-2.8,28,5);eye(m,2.8,28,5);}
    else if(shape==='biped'){[-1,1].forEach(function(v){box(m,v*4,5,0,5,10,5,dark,'body');box(m,v*10,18,0,4,14,5,c,'body');});rings(m,0,10,0,[[0,8,5],[15,9,5],[17,4,3]],c,'body',8);ball(m,0,35,0,9,8,6,c,'head',8);eye(m,-3.3,35,5.5);eye(m,3.3,35,5.5);rod(m,[-12,10,3],[-12,31,3],1.7,'#877865','body');gem(m,-12,33,3,3,'#a9ad9f','body');}
    else if(shape==='beast'){ball(m,0,12,0,15,8,7,c,'body',8);ball(m,-11,20,0,8,7,6,c,'head',8);[-1,1].forEach(function(v){box(m,v*10,4,0,4,8,5,dark,'body');rings(m,-11+v*5,23,0,[[0,3.3,3],[8,.1,.1]],c,'head',5);});eye(m,-14,20,4.8);eye(m,-8,20,4.8);}
    else if(shape==='crab'){ball(m,0,11,0,14,7,9,c,'body',10);[-1,1].forEach(function(v){for(var j=0;j<3;j++)rod(m,[v*8,7,j*4-4],[v*(16+j*2),1,j*4-4],1.1,c,'body');rod(m,[v*10,14,2],[v*18,21,2],1.5,c,'body');ball(m,v*18,23,2,5.5,5,3,c,'body',6);});rod(m,[-4,16,4],[-5,23,4],1,ivory,'body');rod(m,[4,16,4],[5,23,4],1,ivory,'body');eye(m,-5,23,4);eye(m,5,23,4);}
    else{ball(m,0,28,0,12,11,8,c,'body',10);ball(m,0,29,7,6,6,2,'#f4efda','body',10);ball(m,-1.5,29,9,3,4,1,'#313849','body',8);rings(m,0,9,0,[[0,.1,.1],[7,7,4],[12,7,4]],c,'body',6);}
    return m;
  }
  // Near-field furnishings use the same solid projection as the party. Only
  // foreground objects are modeled; the authored scenic paintings are unchanged.
  function propModel(kind,step){
    var m=make();group(m,'body');
    if(kind==='lantern'){
      box(m,0,1,0,14,2,11,'#594438');
      box(m,0,3,0,11,2,9,'#a67543','body',true);
      rings(m,0,4,0,[[0,4,3],[2,4,3],[8,2.7,2.4],[10,.7,.65]],'#ffd283','body',8,'emissive');
      [-1,1].forEach(function(x){[-1,1].forEach(function(z){rod(m,[x*4,4,z*3],[x*3.1,14,z*2.5],.48,'#624d3b','body',true);});});
      rings(m,0,13,0,[[0,5.5,4.5],[2,5.2,4.2],[4,2.5,2.1]],'#b58e5f','body',6,true);
    }else if(kind==='chest'){
      box(m,0,6,0,24,12,15,'#9c5f3b');
      for(var n=-1;n<=1;n++)box(m,0,5+n*3,7.6,22,.27,.35,'#623e37');
      box(m,0,10,0,25,2,16,'#ab8454','body',true);
      box(m,0,1.5,0,24.5,1.7,15.5,'#765a42','body',true);
      [-1,1].forEach(function(sign){box(m,sign*8,6,7.9,1.5,11,.8,'#c6985c','body',true);});
      // The solid lid opens on a rear hinge, never changing the loot event.
      var lid=make();box(lid,0,1.9,6.5,25,3.8,14,'#ad744a');
      box(lid,0,3.9,6.5,25,1.2,14,'#c7955d');
      [-1,1].forEach(function(sign){box(lid,sign*8,4.5,6.5,1.5,.7,14,'#e1bd7a','body',true);});
      var a=step*.055,cc=Math.cos(a),ss=Math.sin(a),start=m.v.length;
      lid.v.forEach(function(v){vertex(m,v[0],12+v[1]*cc+v[2]*ss,-7+v[2]*cc-v[1]*ss);});
      lid.f.forEach(function(f){m.f.push({v:f.v.map(function(q){return q+start;}),c:f.c});});
      box(m,0,10,8.2,4,5,1.2,'#e1b46a','body',true);box(m,0,9.5,8.9,.9,1.4,.25,'#65493b');
    }else if(kind==='campfire'){
      for(var j=0;j<10;j++){
        var t=j*2*PI/10;
        ball(m,Math.cos(t)*14,1.5,Math.sin(t)*10,3.9,2.4,3,j%2?'#aa9780':'#7d7060','body',6);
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
  function prop(kind,step){var max=kind==='chest'?8:kind==='campfire'?3:0;
    step=Math.max(0,Math.min(max,Math.round(step)||0));
    var key='prop:'+kind+':'+step;
    // Small, finite set of geometry poses; projected frames share the atlas cap.
    return models[key]||keep(key,propModel(kind,step));
  }
  function transform(v,m,t,pose,calm,yaw){var x=v[0],y=v[1],z=v[2],part=v[3],pivot=m.groups[part].pivot,angle=0;
    if(!calm){if(part==='legL'||part==='legR')angle=pose.walk==null?0:Math.sin(pose.walk)*(part==='legL'?1:-1)*.38;else if(part==='armR')angle=-(pose.swing||0)*.8;else if(part==='armL')angle=(pose.swing||0)*.12;else if(part==='head')angle=0;else if(part==='wingL'||part==='wingR')angle=Math.sin(t*7)*.32;}
    if(angle){var py=y-pivot[1],pz=z-pivot[2],c=Math.cos(angle),s=Math.sin(angle);y=pivot[1]+py*c-pz*s;z=pivot[2]+py*s+pz*c;}
    var yy=yaw,co=Math.cos(yy),si=Math.sin(yy),x1=x*co+z*si,z1=-x*si+z*co,c=Math.cos(cameraPitch),s=Math.sin(cameraPitch);
    return [x1,y*c-z1*s,y*s+z1*c];
  }
  function paintRaw(g,m,opts){var t=opts.time||0,pose=opts.pose||{},vs=m.v.map(function(v){return transform(v,m,t,pose,opts.calm,opts.yaw==null?cameraYaw:opts.yaw);}),polys=[];
    m.f.forEach(function(f){var a=vs[f.v[0]],b=vs[f.v[1]],c=vs[f.v[2]],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,nl=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;nx/=nl;ny/=nl;nz/=nl;if(nz<=.00001)return;var key=Math.max(0,nx*LIGHT[0]+ny*LIGHT[1]+nz*LIGHT[2]),rim=Math.pow(Math.max(0,-nx*.8+nz*.2),3),illum=(f.c.emissive ? .88 : .48)+(f.c.emissive ? .12 : .52)*key;var cc=f.c.rgb,lit=cc.map(function(v,i){return Math.max(0,Math.min(255,Math.round(v*illum+(i===2?9:5)*rim+(f.c.metal?22*Math.pow(key,6):0))));});polys.push({f:f,z:f.v.reduce(function(s,i){return s+vs[i][2];},0)/f.v.length,c:'rgb('+lit.join(',')+')'});});
    polys.sort(function(a,b){return a.z-b.z;});
    polys.forEach(function(p){g.beginPath();p.f.v.forEach(function(i,j){var v=vs[i],k=220/(220-v[2]),x=v[0]*k,y=-v[1]*k;if(j)g.lineTo(x,y);else g.moveTo(x,y);});g.closePath();g.fillStyle=p.c;g.fill();});
    return polys.length;
  }
  // A bounded local 3x atlas stores poses generated from the actual XYZ meshes.
  // World movement, strike contacts and canvas dimensions remain unchanged. Idle
  // figures reuse their solid render; articulated limbs use discrete model poses.
  // Unsupported OffscreenCanvas still draws the same geometry, never a flat fallback.
  function paint(g,m,opts){
    if(typeof root.OffscreenCanvas!=='function')return paintRaw(g,m,opts);
    var calm=!!opts.calm,pose=opts.pose||{},walk=calm||pose.walk==null?null:Math.round(pose.walk/(2*PI)*12)%12,
      swing=calm||walk!=null?0:Math.round((pose.swing||0)*10)/10,phase=calm?0:Math.round(((opts.time||0)%(2*PI/7))*7/(2*PI)*12)%12,
      hasWings=!!m.groups.wingL, yaw=opts.yaw==null?cameraYaw:opts.yaw;
    var key=m.id+':'+yaw+':'+walk+':'+swing+':'+(hasWings?phase:0),entry=imageFrames[key];
    if(!entry){
      var c=new root.OffscreenCanvas(192,228),ctx=c.getContext('2d');if(!ctx)return paintRaw(g,m,opts);
      ctx.setTransform(3,0,0,3,96,204);
      var count=paintRaw(ctx,m,{calm:calm,time:hasWings?phase*2*PI/(12*7):0,yaw:yaw,pose:{walk:walk==null?null:walk*2*PI/12,swing:swing}});
      entry={canvas:c,faces:count};imageFrames[key]=entry;imageOrder.push(key);
      if(imageOrder.length>128)delete imageFrames[imageOrder.shift()];
    }
    g.drawImage(entry.canvas,-32,-68,64,76);return entry.faces;
  }
  function keep(key,m){models[key]=m;cacheOrder.push(key);if(cacheOrder.length>192)delete models[cacheOrder.shift()];return m;}
  function model(def,style){style=Object.assign({},style||{});style.look=Math.min(4,Math.max(0,style.look||0));var key=[def.id,def.role,def.hat,style.cloth,style.trim,style.look,style.scarf,style.cape].join(':');if(!models[key])keep(key,heroModel(def,style));return models[key];}
  root.IAFigures={prop:function(g,kind,opts){
    opts=opts||{};if(kind!=='lantern'&&kind!=='chest'&&kind!=='campfire')return 0;
    return paint(g,prop(kind,opts.step),{calm:true,yaw:opts.yaw});
  },propMesh:prop,foe:function(g,shape,color,opts){var key='foe:'+shape+':'+color;if(!models[key])keep(key,foeModel(shape,color));return paint(g,models[key],opts||{});},hero:function(g,def,style,opts){return paint(g,model(def,style),opts||{});}, model:model,project:function(point,yaw){return transform([point[0],point[1],point[2],'body'],{groups:{body:{pivot:[0,0,0]}}},0,{},true,yaw==null?cameraYaw:yaw);}, stats:function(def,style){var m=model(def,style);return {vertices:m.v.length,faces:m.f.length,depth:Math.max.apply(null,m.v.map(function(v){return v[2];}))-Math.min.apply(null,m.v.map(function(v){return v[2];})),groups:Object.keys(m.groups)};},cacheSize:function(){return Object.keys(models).length;},frameCacheSize:function(){return imageOrder.length;}};
})(typeof window!=='undefined'?window:globalThis);
