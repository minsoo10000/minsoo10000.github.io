import {test}from'node:test';import assert from'node:assert/strict';import{boardGeometry,cellAt}from'../render.mjs';
test('drawing and hit testing share current size, zoom and camera without waiting for a render frame',()=>{
 for(const [width,height]of[[304,238],[372,262],[814,574],[570,220]])for(const zoom of[1,1.25,2,3]){const offsetX=zoom>1?15:0,offsetY=zoom>1?-8:0,g=boardGeometry(width,height,zoom,offsetX,offsetY);for(const[x,y]of[[0,0],[10,8],[33,23]])assert.deepEqual(cellAt(g.ox+(x+.5)*g.tile,g.oy+(y+.5)*g.tile,g),{x,y});assert.equal(g.tile,Math.min(width/34,height/24)*zoom);}
 assert.deepEqual(cellAt(0,0,boardGeometry(0,0)),{x:-1,y:-1});
});
