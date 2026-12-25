/* 작은 게임 상자 3D — the shared WebGL kernel of the games under /games/ (and of Dice Dungeon).
 * Everything drawn with it is made from code: no downloaded models, textures or fonts.
 *   G3D.make(fn)            build a model: fn(b) adds parts to the builder b, all merged into one mesh
 *   new G3D.Stage(opts)     renderer + lights + camera rig + effect quads; one per page
 *   stage.pool(geo, max)    many copies of one model in one draw call, filled again every frame
 * three.js (MIT, see LICENSE-three.txt) is bundled into g3d.js by tools/build.js. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Vector3, Matrix4, Quaternion, Euler, Vector2, Vector4, Raycaster, Plane,
  BufferGeometry, BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Mesh, Group,
  MeshStandardMaterial, ShaderMaterial, DirectionalLight, HemisphereLight, PointLight, Fog, DataTexture, PMREMGenerator,
  BoxGeometry, CylinderGeometry, SphereGeometry, IcosahedronGeometry, TorusGeometry, LatheGeometry, PlaneGeometry, ExtrudeGeometry, TubeGeometry,
  CatmullRomCurve3, Shape, DynamicDrawUsage, FloatType, RGBAFormat, RedFormat, UnsignedByteType, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter,
  EquirectangularReflectionMapping, LinearSRGBColorSpace, NeutralToneMapping, PCFShadowMap, BackSide, DoubleSide, CustomBlending, CanvasTexture, MeshBasicMaterial, SRGBColorSpace, WebGLRenderTarget, HalfFloatType, DepthTexture, NoBlending, AdditiveBlending, Camera, OneFactor, OneMinusSrcAlphaFactor, AddEquation, MathUtils
} from 'three';

const TAU = Math.PI * 2, root = window;
const V = (x, y, z) => new Vector3(x, y, z);
const col = (() => { const memo = new Map(); return c => { if (c && c.isColor) return c; let v = memo.get(c); if (!v) { v = new Color(c); memo.set(c, v); } return v; }; })();
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------ models
// material shortcuts: [roughness, metalness, glow, sway]
const M = { matte: [.92, 0, 0, 0], clay: [.72, 0, 0, 0], satin: [.45, 0, 0, 0], glaze: [.2, .02, 0, 0], metal: [.34, .6, 0, 0], brass: [.27, .5, .05, 0], leaf: [.8, 0, 0, .5], glow: [.5, 0, 1, 0], soft: [.6, 0, .35, 0], glass: [.06, .1, .12, 0] };
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.stack = [new Matrix4()]; }
  // everything added inside fn is moved together
  at(x, y, z, fn, rx = 0, ry = 0, rz = 0, s = 1) {
    const t = new Matrix4().compose(V(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s));
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(t)); fn(this); this.stack.pop(); return this;
  }
  // o: at, rot, s (scale), c (colour), c2 (colour at the top), m (material), flat, jit (stone-like bumps), seed, ao (darker foot)
  add(g, o = {}) {
    if (o.jit) {
      const a = g.attributes.position, s = o.seed || 1, h = (x, y, z) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s * 4.137) * 43758.5453; return v - Math.floor(v); };
      for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), r = v => Math.round(v * 200) / 200; const k = 1 + (h(r(x), r(y), r(z)) - .5) * o.jit; a.setXYZ(i, x * k, y * k, z * k); }
      if (!o.flat) g.computeVertexNormals();
    }
    if (o.warp) { const a = g.attributes.position, v = V(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); o.warp(v); a.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); }
    if (o.flat && g.index) { g = g.toNonIndexed(); g.computeVertexNormals(); }
    const s = o.s == null ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s], at = o.at || [0, 0, 0], rot = o.rot || [0, 0, 0];
    const mat = this.stack[this.stack.length - 1].clone().multiply(new Matrix4().compose(V(...at), new Quaternion().setFromEuler(new Euler(...rot)), V(...s)));
    const nm = mat.clone().invert().transpose(), pos = g.attributes.position, nor = g.attributes.normal, base = this.p.length / 3, v = V();
    const c = col(o.c || '#ffffff'), c2 = o.c2 ? col(o.c2) : null, m = o.m || M.clay;
    let lo = Infinity, hi = -Infinity;
    if (c2 || o.ao) for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; }
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); const u = hi > lo ? (v.y - lo) / (hi - lo) : 0; v.applyMatrix4(mat); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).transformDirection(nm); this.n.push(v.x, v.y, v.z);
      let r = c.r, gg = c.g, b = c.b; if (c2) { r += (c2.r - r) * u; gg += (c2.g - gg) * u; b += (c2.b - b) * u; }
      const k = o.ao ? 1 - o.ao * (1 - u) * (1 - u) : 1; this.c.push(r * k, gg * k, b * k);
      this.m.push(m[0], m[1], m[2], m[3] ? m[3] * (o.swayAll ? 1 : u) : 0);
    }
    const flip = mat.determinant() < 0;
    if (g.index) for (let i = 0; i < g.index.count; i += 3) { const a = g.index.getX(i), b = g.index.getX(i + 1), d = g.index.getX(i + 2); flip ? this.i.push(base + a, base + d, base + b) : this.i.push(base + a, base + b, base + d); }
    else for (let i = 0; i < pos.count; i += 3) flip ? this.i.push(base + i, base + i + 2, base + i + 1) : this.i.push(base + i, base + i + 1, base + i + 2);
    g.dispose(); return this;
  }
  box(w, h, d, o = {}) { const r = Math.min(o.r == null ? Math.min(w, h, d) * .16 : o.r, w / 2, h / 2, d / 2); return this.add(r > .001 ? bevelBox(w, h, d, r) : new BoxGeometry(w, h, d), o); }
  cyl(r1, r2, h, o = {}) { return this.add(new CylinderGeometry(r1, r2, h, o.seg || 14, 1, !!o.open), o); }
  cone(r, h, o = {}) { return this.add(new CylinderGeometry(o.tip || .001, r, h, o.seg || 12, 1), o); }
  ball(r, o = {}) { return this.add(new SphereGeometry(r, o.seg || 14, o.rings || Math.max(6, Math.round((o.seg || 14) * .7)), 0, TAU, o.t0 || 0, o.t1 || Math.PI), o); }
  rock(r, o = {}) { return this.add(new IcosahedronGeometry(r, o.detail || 1), Object.assign({ jit: .3, flat: true }, o)); }
  ring(r, w, o = {}) { return this.add(new TorusGeometry(r, w, o.sides || 6, o.seg || 20, o.arc || TAU), o); }
  lathe(pts, o = {}) { return this.add(new LatheGeometry(pts.map(p => new Vector2(Math.max(p[0], .0005), p[1])), o.seg || 16), o); }
  tube(pts, r, o = {}) { return this.add(new TubeGeometry(new CatmullRomCurve3(pts.map(p => V(...p)), !!o.closed), o.seg || pts.length * 4, r, o.sides || 6, !!o.closed), o); }
  // flat outline [[x,y]...] (or a Shape) with thickness d and a small bevel
  plate(pts, d, o = {}) {
    let s = pts; if (Array.isArray(pts)) { s = new Shape(); pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); s.closePath(); }
    const bv = o.bevel == null ? d * .25 : o.bevel;
    const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: bv > 0, bevelSize: bv, bevelThickness: bv, bevelSegments: 1, curveSegments: o.seg || 8 }); g.translate(0, 0, -d / 2); g.deleteAttribute('uv');
    return this.add(g, o);
  }
  star(n, r1, r2, d, o = {}) { const p = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU + Math.PI / 2, r = i % 2 ? r2 : r1; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return this.plate(p, d, o); }
  gem(r, h, o = {}) { const k = o.seg || 6; this.add(new CylinderGeometry(.001, r, h * .62, k, 1, true), Object.assign({ flat: true }, o, { at: add3(o.at, [0, h * .31, 0], o.rot) })); return this.add(new CylinderGeometry(r, .001, h * .38, k, 1, true), Object.assign({ flat: true }, o, { at: add3(o.at, [0, -h * .19, 0], o.rot) })); }
  eyes(x, y, z, r, o = {}) { for (const s of [-1, 1]) { this.ball(r, { at: [x * s, y, z], s: [1, o.tall || 1.15, .6], c: o.c || '#1a1220', m: o.m || M.glaze, seg: 10 }); if (!o.plain) this.ball(r * .36, { at: [x * s + r * .3, y + r * .45, z + r * .5], c: '#ffffff', m: M.glow, seg: 6 }); } return this; }
  done() {
    const g = new BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new BufferAttribute(a, k, a instanceof Uint8Array)); set('position', new Float32Array(this.p), 3); set('normal', new Float32Array(this.n), 3);
    set('color', new Float32Array(this.c), 3); set('aMat', Uint8Array.from(this.m, v => Math.round(Math.max(0, Math.min(1, v)) * 255)), 4);
    g.setIndex(this.p.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.i), 1) : new BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}
function add3(a, d, rot) { const v = V(...d); if (rot) v.applyEuler(new Euler(...rot)); a = a || [0, 0, 0]; return [a[0] + v.x, a[1] + v.y, a[2] + v.z]; }
// a chamfered box: 24 points carry the face normals, so light rolls over the edges; 44 triangles
function bevelBox(w, h, d, r) {
  const H = [w / 2, h / 2, d / 2], p = [], n = [], ix = [], id = {};
  for (let f = 0; f < 3; f++) for (const s of [-1, 1]) for (const a of [-1, 1]) for (const b of [-1, 1]) { const u = (f + 1) % 3, v = (f + 2) % 3, q = [0, 0, 0], m = [0, 0, 0], sg = [0, 0, 0]; q[f] = s * H[f]; q[u] = a * (H[u] - r); q[v] = b * (H[v] - r); m[f] = s; sg[f] = s; sg[u] = a; sg[v] = b; id[f + ':' + sg] = p.length / 3; p.push(...q); n.push(...m); }
  const P = i => V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), tri = (a, b, c) => { const A = P(a), k = P(b).sub(A).cross(P(c).sub(A)), o = P(a).add(P(b)).add(P(c)); k.dot(o) < 0 ? ix.push(a, c, b) : ix.push(a, b, c); };
  for (let f = 0; f < 3; f++) {
    const u = (f + 1) % 3, v = (f + 2) % 3, at = (k, sf, su, sv) => { const g = [0, 0, 0]; g[f] = sf; g[u] = su; g[v] = sv; return id[k + ':' + g]; };
    for (const s of [-1, 1]) { tri(at(f, s, -1, -1), at(f, s, 1, -1), at(f, s, 1, 1)); tri(at(f, s, -1, -1), at(f, s, 1, 1), at(f, s, -1, 1)); for (const t of [-1, 1]) { tri(at(f, s, t, -1), at(f, s, t, 1), at(u, s, t, 1)); tri(at(f, s, t, -1), at(u, s, t, 1), at(u, s, t, -1)); } }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id['0:' + [x, y, z]], id['1:' + [x, y, z]], id['2:' + [x, y, z]]);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(ix); return g;
}
export function make(fn) { const b = new Builder(); fn(b); return b.done(); }

// ------------------------------------------------------------ the one material
let noiseTex = null;
function noise() {
  if (noiseTex) return noiseTex; const N = 128, d = new Uint8Array(N * N), R = rng(77), f = new Float32Array(N * N); let amp = 1, tot = 0;
  for (const cell of [32, 16, 8, 4, 2]) { const k = N / cell, g = Float32Array.from({ length: k * k }, R); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const gx = x / cell, gy = y / cell, x0 = gx | 0, y0 = gy | 0, u = gx - x0, v = gy - y0, s = t => t * t * (3 - 2 * t), a = (i, j) => g[(j % k) * k + i % k]; f[y * N + x] += amp * MathUtils.lerp(MathUtils.lerp(a(x0, y0), a(x0 + 1, y0), s(u)), MathUtils.lerp(a(x0, y0 + 1), a(x0 + 1, y0 + 1), s(u)), s(v)); } tot += amp; amp *= .62; }
  for (let i = 0; i < f.length; i++) d[i] = Math.max(0, Math.min(255, (f[i] / tot - .5) * 1.9 * 255 + 127)); noiseTex = new DataTexture(d, N, N, RedFormat, UnsignedByteType);
  noiseTex.wrapS = noiseTex.wrapT = RepeatWrapping; noiseTex.magFilter = LinearFilter; noiseTex.minFilter = LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.unpackAlignment = 1; noiseTex.needsUpdate = true; return noiseTex;
}
// instance attribute iFx: x white flash, y frost, z extra glow, w visible part (1 = whole)
function toyMaterial(shared, o = {}) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: o.env == null ? 1 : o.env, side: o.double ? DoubleSide : 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat;attribute vec4 iFx;varying vec4 vMat;varying vec4 vFx;varying vec3 vObj;uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMat=aMat;vFx=iFx;vObj=position;
        if(aMat.w>0.){vec2 sw=position.xz;
        #ifdef USE_INSTANCING
          sw+=instanceMatrix[3].xz;
        #endif
        transformed.x+=sin(uTime*1.4+sw.x*.9+sw.y*.6)*aMat.w*.09;transformed.z+=cos(uTime*1.1+sw.y*.8)*aMat.w*.05;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMat;varying vec4 vFx;varying vec3 vObj;uniform sampler2D uNoise;uniform vec3 uRim;uniform float uGrain;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if(vFx.w<.995){float dth=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(dth>vFx.w)discard;}
        vec2 nuv=vObj.xz*.55+vObj.yy*vec2(.37,.61);nuv=nuv*mat2(.8,.6,-.6,.8)+(texture2D(uNoise,nuv*.13).rg-.5)*vec2(.6,-.5);float grain=texture2D(uNoise,nuv).r;float fine=texture2D(uNoise,nuv*3.7).r;
        float rough0=vMat.x;diffuseColor.rgb*=1.+uGrain*rough0*((grain-.5)*.55+(fine-.5)*.3);
        vec3 baseCol=diffuseColor.rgb;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.86,1.),vFx.y*.7);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {float relief=(grain*.75*(1.-smoothstep(.04,.14,fwidth(grain)))+fine*.25*(1.-smoothstep(.04,.14,fwidth(fine))))*uGrain*smoothstep(.12,.7,rough0)*.055;vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
        vec3 gr=sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2);vec3 nn=abs(det)*normal+gr;float nl=dot(nn,nn);if(nl>1e-28)normal=nn*inversesqrt(nl);if(!(dot(normal,normal)>.5))normal=normalize(vViewPosition);}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {float thr=saturate(.25-dot(normal,directionalLights[0].direction));reflectedLight.directDiffuse+=baseCol*directionalLights[0].color*thr*(vMat.w>0.?.16:.035);}
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMat.x+(fine-.5)*.22*uGrain,.05,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMat.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=baseCol*vMat.z*(2.3+vFx.z*3.)+baseCol*vFx.z*.35+vec3(1.)*max(vFx.x,0.)*.9;')
      .replace('#include <opaque_fragment>', `float rimv=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.6);outgoingLight+=uRim*rimv*(.35+.65*saturate(normal.y))*(.25+baseCol)*(1.-min(1.,vMat.z*2.5));
        if(vMat.y>.97)outgoingLight=baseCol*(.7+.45*saturate(dot(normalize(vViewPosition),normal)))*(1.+vFx.z)+vec3(max(vFx.x,0.)*.6);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'toy'; return m;
}

// ------------------------------------------------------------ effect quads: glows, rings, beams, ground marks, particles in one draw call
// kind: 0 soft glow, 1 ring, 2 dashed ring, 3 rounded square outline, 4 disc, 5 beam, 6 spark star, 7 shade (dark blob), 8 dashed square, 9 arrow, 10 bar, 11 smoke, 12 square fill, 13 dashed beam
const FX_VERT = `attribute vec3 iC;attribute vec3 iU;attribute vec3 iW;attribute vec4 iCol;attribute vec3 iK;varying vec2 vP;varying vec4 vC;varying vec3 vK;
void main(){vP=position.xy;vC=iCol;vK=iK;gl_Position=projectionMatrix*viewMatrix*vec4(iC+iU*position.x+iW*position.y,1.);}`;
const FX_FRAG = `varying vec2 vP;varying vec4 vC;varying vec3 vK;uniform float uTime;
float box(vec2 p,float r){vec2 q=abs(p)-.94+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){float r=length(vP),a=0.;float k=vK.x,w=vK.y;vec3 c=vC.rgb;float fw=fwidth(r)*1.2;
if(k<.5){float g=max(0.,1.-r);a=g*g*(1.+.8*g);}
else if(k<2.5){float d=abs(r-(.96-w*.5));a=smoothstep(w*.5+fw,w*.5,d)+(k>1.5?0.:.35*max(0.,1.-abs(r-.9)*6.)*step(r,1.));if(k>1.5){float an=atan(vP.y,vP.x)*w*0.+atan(vP.y,vP.x);a*=smoothstep(.0,.25,sin(an*24.+uTime*2.));}}
else if(k<3.5||(k>7.5&&k<8.5)){float d=box(vP,.22),f=fwidth(d);a=smoothstep(f,-f,abs(d+w*.5)-w*.5);if(k>7.5)a*=step(0.,sin((vP.x+vP.y)*16.+uTime*4.));}
else if(k<4.5)a=smoothstep(1.,1.-max(fw,.04),r);
else if(k<5.5){float y=abs(vP.y);a=pow(max(0.,1.-y),2.)*smoothstep(1.,.9,abs(vP.x));c=mix(c,vec3(1.),smoothstep(.35,0.,y)*w);}
else if(k<6.5){vec2 q=abs(vP);a=max(0.,1.-r)*.6+smoothstep(.12,0.,q.x*q.y*6.+max(q.x,q.y)*.02)*max(0.,1.-r);}
else if(k<7.5)a=smoothstep(1.,.15,r);
else if(k<9.5){vec2 q=vec2(abs(vP.x),vP.y);float d=abs(q.y+q.x*.9-.35)-.17;a=smoothstep(.05,-.05,d)*step(q.x,.78);}
else if(k<10.5){float f=vK.y;vec2 q=abs(vP);a=step(q.x,1.)*step(q.y,1.);bool inn=q.y<.62&&q.x<1.-.38*vK.z;c=inn?((vP.x*.5+.5)<f?c*(1.+.35*vP.y):vec3(.05,.05,.09)):vec3(.02,.015,.03);if(!inn)a*=.85;}
else if(k<11.5)a=smoothstep(1.,.2,r)*.8;
else if(k<12.5){float d=box(vP,.22),f=fwidth(d);a=smoothstep(f,-f,d);}
else{float y=abs(vP.y);a=smoothstep(1.,.5,y)*step(0.,sin(vP.x*w-uTime*6.));}
a=clamp(a,0.,1.)*vC.a;if(a<.003)discard;
float add=k<9.5&&k!=7.||k>12.5?vK.z:0.;
#ifdef LINEAR
float lum=dot(c,vec3(.3,.6,.1));a=mix(mix(1.-pow(1.-a,1.9),a,smoothstep(0.,.35,lum)),pow(a,1.45)*(k<.5?.46:.9),add);
#endif
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-add));}`;
class Quads {
  constructor(max) {
    this.max = max; this.n = 0; const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = (n, k) => { const a = new InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.C = A('iC', 3); this.U = A('iU', 3); this.W = A('iW', 3); this.L = A('iCol', 4); this.K = A('iK', 3);
    this.mesh = new Mesh(g, new ShaderMaterial({ vertexShader: FX_VERT, fragmentShader: FX_FRAG, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: DoubleSide, toneMapped: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.right = V(1, 0, 0); this.up = V(0, 1, 0); this.eye = V();
  }
  raw(x, y, z, ux, uy, uz, wx, wy, wz, c, a, kind, p, add) {
    if (this.n >= this.max || a <= 0) return; const i = this.n++, j = i * 3; c = col(c);
    const C = this.C.array, U = this.U.array, W = this.W.array, L = this.L.array, K = this.K.array;
    C[j] = x; C[j + 1] = y; C[j + 2] = z; U[j] = ux; U[j + 1] = uy; U[j + 2] = uz; W[j] = wx; W[j + 1] = wy; W[j + 2] = wz; L[i * 4] = c.r; L[i * 4 + 1] = c.g; L[i * 4 + 2] = c.b; L[i * 4 + 3] = a; K[j] = kind; K[j + 1] = p; K[j + 2] = add;
  }
  // facing the camera
  face(kind, x, y, z, s, c, a = 1, p = .1, add = 1, sy = s, rot = 0) { const r = this.right, u = this.up, k = Math.cos(rot), q = Math.sin(rot); this.raw(x, y, z, (r.x * k + u.x * q) * s, (r.y * k + u.y * q) * s, (r.z * k + u.z * q) * s, (u.x * k - r.x * q) * sy, (u.y * k - r.y * q) * sy, (u.z * k - r.z * q) * sy, c, a, kind, p, add); }
  glow(x, y, z, s, c, a = 1) { this.face(0, x, y, z, s, c, a); }
  // lying on the ground
  flat(kind, x, y, z, s, c, a = 1, p = .1, add = 1, sz = s, rot = 0) { const k = Math.cos(rot), q = Math.sin(rot); this.raw(x, y, z, k * s, 0, q * s, q * sz, 0, -k * sz, c, a, kind, p, add); }
  beam(x1, y1, z1, x2, y2, z2, w, c, a = 1, core = 1, kind = 5) {
    const dx = (x2 - x1) / 2, dy = (y2 - y1) / 2, dz = (z2 - z1) / 2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, mz = (z1 + z2) / 2, e = this.eye;
    let vx = e.x - mx, vy = e.y - my, vz = e.z - mz, wx = dy * vz - dz * vy, wy = dz * vx - dx * vz, wz = dx * vy - dy * vx; const l = w / (Math.hypot(wx, wy, wz) || 1);
    this.raw(mx, my, mz, dx, dy, dz, wx * l, wy * l, wz * l, c, a, kind, kind === 13 ? core : core, 1);
  }
  flush() { this.mesh.geometry.instanceCount = this.n; for (const a of [this.C, this.U, this.W, this.L, this.K]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } this.last = this.n; this.n = 0; }
}

// ------------------------------------------------------------ many copies of one model
const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _p = V(), _s = V();
class Pool {
  constructor(geo, max, mat, shadow) {
    const g = new BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index);
    this.fx = new InstancedBufferAttribute(new Float32Array(max * 4), 4); this.fx.setUsage(DynamicDrawUsage); g.setAttribute('iFx', this.fx);
    this.mesh = new InstancedMesh(g, mat, max); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow !== false; this.mesh.receiveShadow = true; this.max = max; this.n = 0; this.mesh.count = 0; this.mesh.visible = false;
  }
  put(x, y, z, ry = 0, s = 1, o) {
    if (this.n >= this.max) return; const i = this.n++; o = o || Pool.none;
    _q.setFromEuler(_e.set(o.rx || 0, ry, o.rz || 0, 'YXZ')); _p.set(x, y, z); _s.set(s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || o.sx || 1)); this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    if (o.color || this.tinted) { this.tinted = true; this.mesh.setColorAt(i, col(o.color || '#ffffff')); }
    const f = this.fx.array, j = i * 4; f[j] = o.flash || 0; f[j + 1] = o.frost || 0; f[j + 2] = o.glow || 0; f[j + 3] = o.alpha == null ? 1 : o.alpha;
  }
  // the same with a ready matrix, for jointed figures
  putM(mat, o) {
    if (this.n >= this.max) return; const i = this.n++; o = o || Pool.none; this.mesh.setMatrixAt(i, mat); if (o.color || this.tinted) { this.tinted = true; this.mesh.setColorAt(i, col(o.color || '#ffffff')); }
    const f = this.fx.array, j = i * 4; f[j] = o.flash || 0; f[j + 1] = o.frost || 0; f[j + 2] = o.glow || 0; f[j + 3] = o.alpha == null ? 1 : o.alpha;
  }
  flush() {
    const m = this.mesh, up = (a, k) => { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; }; m.count = this.n; m.visible = this.n > 0;
    if (this.n) { up(m.instanceMatrix, 16); up(this.fx, 4); if (m.instanceColor) up(m.instanceColor, 3); } this.n = 0;
  }
}
Pool.none = {};

// ------------------------------------------------------------ is 3D possible here?
let ask = null;
export function supported() {
  if (ask !== null) return ask; ask = false;
  try {
    const q = root.location ? root.location.search + root.location.hash : ''; if (/[?&#]flat\b/.test(q) || root.localStorage && root.localStorage.getItem('gamebox:flat') === '1') return ask;
    const force = /[?&]3d=(1|try)\b/.test(q) || root.G3D_FORCE; if (!force && root.sessionStorage && root.sessionStorage.getItem('gamebox:slow3d')) return ask;
    const c = document.createElement('canvas'), g = c.getContext('webgl2', { failIfMajorPerformanceCaveat: !force }), info = g && g.getExtension('WEBGL_debug_renderer_info'); ask = !!g;
    if (g && !force && info && /swiftshader|llvmpipe|softpipe|basic render|software/i.test(g.getParameter(info.UNMASKED_RENDERER_WEBGL))) ask = false;   // no graphics chip: the drawn picture runs far better
    const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
  } catch (e) { ask = false; } return ask;
}
// can this device draw into buffers with room above white? asked once, before the renderer exists
let hdr = null;
function HDR() { if (hdr === null) { hdr = false; try { const g = document.createElement('canvas').getContext('webgl2'); hdr = !!(g && (g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float'))); const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { /* the plain way then */ } } return hdr; }
const still = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

// ------------------------------------------------------------ the finish: contact shade, bloom, depth of field, colour
/* The scene is drawn in linear light into a buffer with room above white; small buffers then collect shade and light, and one last
 * pass puts everything together. look.post = { ao, aoR (size in units), bloom, dof: [near, far, amount] from the camera, vig, sat, con, warm }.
 * post.wet = { y, k, dry } makes the flat ground at height y mirror what stands on it, as after rain; dry: how much of it stays dull.
 * Light spreads into the dark around a lamp, not over the lamp itself, and a very bright thing keeps its colour: nothing turns into a white patch.
 * A slow device loses the shade first, then the bloom (setTier); without float buffers the scene goes straight to the canvas as before. */
const FULL = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const POST = { ao: 1, aoR: .6, bloom: 1, dof: null, vig: .22, sat: 1.05, con: .16, warm: .5, wet: null };
class Finish {
  constructor(stage) {
    this.s = stage; this.ok = !!(stage.renderer.extensions.has('EXT_color_buffer_float') || stage.renderer.extensions.has('EXT_color_buffer_half_float')); if (!this.ok) return;
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.scene = new Scene(); this.cam = new Camera(); this.quad = new Mesh(g, null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mat = (f, u, o) => new ShaderMaterial(Object.assign({ vertexShader: FULL, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: NoBlending }, o));
    this.shade = mat(`varying vec2 u;uniform sampler2D dep;uniform mat4 inv,prj;uniform float rad;uniform vec2 px;
      vec3 at(vec2 q){q=(floor(q/px+.01)+.5)*px;vec4 p=inv*vec4(q*2.-1.,texture2D(dep,q).r*2.-1.,1.);return p.xyz/p.w;}
      void main(){float d=texture2D(dep,u).r;if(d>.99999){gl_FragColor=vec4(1.);return;}vec3 p=at(u),ex=at(u+vec2(px.x,0.))-p,e2=p-at(u-vec2(px.x,0.)),ey=at(u+vec2(0.,px.y))-p,f2=p-at(u-vec2(0.,px.y));
      vec3 n=normalize(cross(abs(ex.z)<abs(e2.z)?ex:e2,abs(ey.z)<abs(f2.z)?ey:f2));vec4 c0=prj*vec4(p,1.),c1=prj*vec4(p+vec3(rad,0.,0.),1.);float R=min(.12,abs(c1.x/c1.w-c0.x/c0.w)*.5),near=smoothstep(3.,9.,R/px.x);if(near<=0.){gl_FragColor=vec4(1.);return;}float bias=.02*rad-p.z*.0012;vec2 asp=vec2(1.,px.y/px.x);
      vec2 m=mod(floor(gl_FragCoord.xy),4.);float a0=fract((m.x*4.+m.y)*.4375+.031)*6.283,sum=0.;for(int i=0;i<TAPS;i++){float k=(float(i)+.5+fract(a0*3.7)*.5)/float(TAPS),a=a0+float(i)*2.4;vec3 v=at(u+vec2(cos(a),sin(a))*asp*R*k)-p;float l=dot(v,v);sum+=max(0.,dot(v,n)-bias)*step(l,rad*rad*6.)/(l+.02*rad*rad);}
      gl_FragColor=vec4(vec3(clamp(1.-near*sum*rad*1.5/float(TAPS),0.,1.)),1.);}`, { dep: { value: null }, inv: { value: new Matrix4() }, prj: { value: new Matrix4() }, rad: { value: 1 }, px: { value: new Vector2() } }, { defines: { TAPS: stage.phone ? 7 : 11 } });
    this.down = mat(`varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float hot;vec4 g(vec2 q){vec4 v=texture2D(t,q);return v.r+v.g+v.b<1e4?v:vec4(0.,0.,0.,1.);}void main(){vec4 c=(g(u+px)+g(u-px)+g(u+vec2(px.x,-px.y))+g(u+vec2(-px.x,px.y)))*.25;c=min(c,vec4(hot>0.?3.:12.));if(hot>0.){float l=max(c.r,max(c.g,c.b));c.rgb*=smoothstep(.72,2.,l);}gl_FragColor=c;}`, { t: { value: null }, px: { value: new Vector2() }, hot: { value: 0 } });
    this.up = mat(`varying vec2 u;uniform sampler2D t;uniform vec2 px;void main(){gl_FragColor=(texture2D(t,u)*4.+(texture2D(t,u+vec2(px.x,0.))+texture2D(t,u-vec2(px.x,0.))+texture2D(t,u+vec2(0.,px.y))+texture2D(t,u-vec2(0.,px.y)))*2.+texture2D(t,u+px)+texture2D(t,u-px)+texture2D(t,u+vec2(px.x,-px.y))+texture2D(t,u+vec2(-px.x,px.y)))/16.*.8;}`, { t: { value: null }, px: { value: new Vector2() } }, { blending: AdditiveBlending, transparent: true });
    this.rain = mat(`varying vec2 u;uniform sampler2D dep,b0;uniform vec2 bpx;
      uniform mat4 inv,prj,wld;uniform vec4 wet;uniform vec3 upv;
      float hs(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}
      vec3 vp(vec2 q,float d){vec4 p=inv*vec4(q*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
      vec4 mirror(vec2 q){float d=texture2D(dep,q).r;if(d>.99999)return vec4(0.);vec3 p=vp(q,d);float h=dot(p,upv)-wet.x;if(abs(h)>wet.w)return vec4(0.);vec2 w=(wld*vec4(p,1.)).xz;
      float m=smoothstep(wet.z-.32,wet.z+.32,ns(w*.55)*.7+ns(w*1.7+9.)*.3);vec3 v=normalize(p),n=normalize(upv+vec3(ns(w*3.)-.5,0.,ns(w*3.+7.)-.5)*.035),r=reflect(v,n);float f=.35+.65*pow(1.-max(0.,-dot(v,upv)),2.);
      vec3 hit=vec3(0.);float a=0.,s=.22;for(int i=0;i<STEPS;i++){vec3 x=p+upv*.05+r*s;vec4 k=prj*vec4(x,1.);vec2 g=k.xy/k.w*.5+.5;if(g.x<0.||g.x>1.||g.y<0.||g.y>1.)break;float z=vp(g,texture2D(dep,g).r).z,gap=z-x.z;if(gap>0.&&gap<.35+s*.4){vec2 e=min(g,1.-g);a=smoothstep(0.,.08,min(e.x,e.y));{vec2 o=bpx*(.6+min(s,4.)*.5);hit=min((texture2D(b0,g+o).rgb+texture2D(b0,g-o).rgb+texture2D(b0,g+vec2(o.x,-o.y)).rgb+texture2D(b0,g+vec2(-o.x,o.y)).rgb)*.25,vec3(2.5));}break;}s*=GROW;}
      a*=wet.y*m;return vec4(hit*f*1.5*a,1.-mix(1.-.28*m,.55,a));}
      void main(){gl_FragColor=mirror(u);}`,
      { dep: { value: null }, b0: { value: null }, bpx: { value: new Vector2() }, inv: { value: new Matrix4() }, prj: { value: new Matrix4() }, wld: { value: new Matrix4() }, wet: { value: new Vector4() }, upv: { value: V(0, 1, 0) } }, { defines: { STEPS: stage.phone ? 12 : 18, GROW: stage.phone ? '1.32' : '1.21' } });
    this.last = mat(`varying vec2 u;uniform float wetK;uniform sampler2D wt,t,dep,ao,b0,b1;uniform vec2 cut,apx,bpx,hpx;uniform float expo,aoK,blK,vig,sat,con,warm,uTime;uniform vec3 dof;uniform vec2 nf;
      vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(.41666))-.055,step(.0031308,c));}
      vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,q=1.-d*d/(p+d-.76);c*=q/p;float g=1.-1./(.07*(p-q)+1.);return mix(c,vec3(q),g);}
      void main(){vec2 q=u*cut;vec4 s=texture2D(t,q);vec3 c=s.r+s.g+s.b<1e4?s.rgb:vec3(0.);
      if(wetK>0.){vec2 o=apx*.8;vec4 m=(texture2D(wt,q+o)+texture2D(wt,q-o)+texture2D(wt,q+vec2(o.x,-o.y))+texture2D(wt,q+vec2(-o.x,o.y)))*.25;c=c*(1.-m.a)+m.rgb;}
      if(dof.z>0.){float z=texture2D(dep,q).r*2.-1.;z=2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));float k=smoothstep(dof.x,dof.y,z)*dof.z;vec3 b=(texture2D(b0,q+bpx*.7).rgb+texture2D(b0,q-bpx*.7).rgb+texture2D(b0,q+vec2(bpx.x,-bpx.y)*.7).rgb+texture2D(b0,q+vec2(-bpx.x,bpx.y)*.7).rgb)*.25;c=mix(c,b,k);}
      if(aoK>0.){float a=(texture2D(ao,q+apx).r+texture2D(ao,q-apx).r+texture2D(ao,q+vec2(apx.x,-apx.y)).r+texture2D(ao,q+vec2(-apx.x,apx.y)).r)*.25;float l=max(c.r,max(c.g,c.b));a=mix(1.,a,aoK*(1.-smoothstep(.7,1.6,l)));c*=mix(vec3(.2,.14,.24),vec3(1.),a)*mix(1.,a,.25);}
      if(blK>0.){vec2 o=hpx*.9;c+=(texture2D(b1,q+o).rgb+texture2D(b1,q-o).rgb+texture2D(b1,q+vec2(o.x,-o.y)).rgb+texture2D(b1,q+vec2(-o.x,o.y)).rgb)*.25*blK/(1.+max(c.r,max(c.g,c.b)));}
      c=tone(c*expo);float a=s.a;if(a>.02&&a<.999)c/=a;c=enc(clamp(c,0.,1.));
      float l=dot(c,vec3(.3,.59,.11)),mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));c=mix(vec3(l),c,1.+(sat-1.)*(1.4-(mx-mn)));c=mix(c,c*c*(3.-2.*c),con);
      c+=warm*(vec3(.022,.006,-.02)*smoothstep(.35,.95,l)+vec3(-.012,-.002,.022)*smoothstep(.5,.0,l)*smoothstep(0.,.12,l));
      vec2 v=(u-.5)*1.15;c*=1.-vig*a*smoothstep(.12,.72,dot(v,v)*1.5);
      c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/200.;if(a>.02&&a<.999)c*=a;gl_FragColor=vec4(max(c,0.),a);}`,
      { t: { value: null }, dep: { value: null }, ao: { value: null }, b0: { value: null }, b1: { value: null }, cut: { value: new Vector2(1, 1) }, apx: { value: new Vector2() }, bpx: { value: new Vector2() }, hpx: { value: new Vector2() }, expo: { value: 1 }, aoK: { value: 1 }, blK: { value: 1 }, vig: { value: 0 }, sat: { value: 1 }, con: { value: 0 }, warm: { value: 0 }, dof: { value: V(0, 0, 0) }, nf: { value: new Vector2() }, wt: { value: null }, wetK: { value: 0 } });
    stage.quads.mesh.material.defines = { LINEAR: 1 };
  }
  size(w, h) {
    const m = this.s.tier >= 3 ? 0 : this.s.phone || (root.devicePixelRatio || 1) > 1.4 ? 2 : 4; if (this.w === w && this.h === h && this.m === m) return; this.w = w; this.h = h; this.m = m; this.drop(); const o = { type: HalfFloatType, depthBuffer: false }, S = k => [Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k))];
    this.rt = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: m, depthTexture: new DepthTexture(w, h) }); this.ao = new WebGLRenderTarget(...S(2), { depthBuffer: false }); this.b = [4, 8, 16, 32, 64].map(k => new WebGLRenderTarget(...S(k), o));
  }
  drop() { if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); this.ao.dispose(); this.b.forEach(t => t.dispose()); if (this.wt) { this.wt.dispose(); this.wt = null; } this.rt = null; } }
  pass(m, to) { const r = this.s.renderer; this.quad.material = m; r.setRenderTarget(to); r.render(this.scene, this.cam); }
  warm() { const T = new Scene(); [this.shade, this.down, this.up].concat(this.s.look.post && this.s.look.post.wet ? this.rain : []).forEach(m => { const q = new Mesh(this.quad.geometry, m); q.frustumCulled = false; T.add(q); }); const r = this.s.renderer; r.setRenderTarget(this.b[0]); const a = r.compileAsync(T, this.cam); r.setRenderTarget(null); this.quad.material = this.last; return Promise.all([a, r.compileAsync(this.scene, this.cam)]); }
  // cam: the camera that looked at the scene; n: only the lower left n x n pixels, for icons (no shade, no bloom there)
  draw(scene, cam, n) {
    const r = this.s.renderer, L = this.last.uniforms, k = Object.assign({}, POST, this.s.look.post), t = this.s.tier, auto = r.autoClear; let ao = n || t >= 1 ? 0 : k.ao; const bl = n || t >= 3 ? 0 : k.bloom, dof = n || t >= 3 ? null : k.dof;
    this.rt.viewport.set(0, 0, n || this.w, n || this.h); this.rt.scissor.copy(this.rt.viewport); this.rt.scissorTest = !!n; r.setRenderTarget(this.rt); r.render(scene, cam); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (ao) { const A = this.shade.uniforms; A.dep.value = this.rt.depthTexture; A.inv.value.copy(cam.projectionMatrixInverse); A.prj.value.copy(cam.projectionMatrix); A.rad.value = k.aoR; A.px.value.set(1 / this.w, 1 / this.h); this.pass(this.shade, this.ao); }
    const wet = n || t >= 2 ? null : k.wet; if (bl || dof || wet) { const D = this.down.uniforms, B = this.b; let src = this.rt, w = this.w, h = this.h; B.forEach((b, i) => { D.t.value = src.texture; D.px.value.set(1 / w, 1 / h); D.hot.value = i === 1 ? 1 : 0; this.pass(this.down, b); src = b; w = b.width * 2; h = b.height * 2; });
      r.autoClear = false; for (let i = B.length - 1; i > 1; i--) { this.up.uniforms.t.value = B[i].texture; this.up.uniforms.px.value.set(1 / B[i].width, 1 / B[i].height); this.pass(this.up, B[i - 1]); } r.autoClear = auto; }
    if (wet) { const W = this.rain.uniforms; if (!this.wt) this.wt = new WebGLRenderTarget(this.ao.width, this.ao.height, { type: HalfFloatType, depthBuffer: false }); W.dep.value = this.rt.depthTexture; W.b0.value = this.b[0].texture; W.bpx.value.set(1 / this.b[0].width, 1 / this.b[0].height); W.inv.value.copy(cam.projectionMatrixInverse); W.prj.value.copy(cam.projectionMatrix); W.wld.value.copy(cam.matrixWorld); const e = cam.matrixWorldInverse.elements; W.upv.value.set(e[4], e[5], e[6]); W.wet.value.set(wet.y + W.upv.value.dot(V(e[12], e[13], e[14])), wet.k, wet.dry == null ? .45 : wet.dry, wet.h || .12); this.pass(this.rain, this.wt); L.wt.value = this.wt.texture; } L.wetK.value = wet ? 1 : 0;
    L.t.value = this.rt.texture; L.dep.value = this.rt.depthTexture; L.ao.value = this.ao.texture; L.b0.value = this.b[0].texture; L.b1.value = this.b[1].texture; L.cut.value.set(n ? n / this.w : 1, n ? n / this.h : 1); L.apx.value.set(2 / this.w, 2 / this.h); L.bpx.value.set(1 / this.b[0].width, 1 / this.b[0].height);
    L.hpx.value.set(1 / this.b[1].width, 1 / this.b[1].height); L.expo.value = r.toneMappingExposure; L.aoK.value = ao; L.blK.value = bl * .4; L.vig.value = n ? 0 : k.vig; L.sat.value = k.sat; L.con.value = k.con; L.warm.value = n ? 0 : k.warm; L.dof.value.set(...(dof || [0, 0, 0])); L.nf.value.set(cam.near, cam.far); this.pass(this.last, null); r.shadowMap.autoUpdate = sh;
  }
}

// ------------------------------------------------------------ stage
/* opts: sky [top, horizon, ground], sun {color, power, dir, }, hemi, fog {color, near, far}, rim, exposure, shadow (half size of the lit area), quads */
export class Stage {
  constructor(o = {}) {
    this.o = o; const phone = Math.min(screen.width, screen.height) < 700; this.phone = phone;
    this.dprMax = Math.min(root.devicePixelRatio || 1, phone ? 2 : 1.75); this.tier = 0; this.scale = 1;
    const r = this.renderer = new WebGLRenderer({ antialias: !HDR(), alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep });
    this.canvas = r.domElement; this.canvas.className = 'g3d'; this.canvas.setAttribute('aria-hidden', 'true');
    r.toneMapping = NeutralToneMapping; r.toneMappingExposure = o.exposure || 1; r.shadowMap.enabled = o.shadow !== 0; r.shadowMap.type = PCFShadowMap; r.info.autoReset = false;
    this.scene = new Scene(); this.camera = new PerspectiveCamera(o.fov || 24, 1, .5, 400);
    this.shared = { uTime: { value: 0 }, uNoise: { value: noise() }, uRim: { value: new Color(o.rim || '#4a6a9a') }, uGrain: { value: o.grain == null ? 1 : o.grain } };
    this.mat = toyMaterial(this.shared, o); this.matDouble = toyMaterial(this.shared, Object.assign({}, o, { double: true }));
    this.hemi = new HemisphereLight('#ffffff', '#333333', 1); this.sun = new DirectionalLight('#ffffff', 2); this.scene.add(this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = o.shadow !== 0; const sh = this.sun.shadow; sh.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); sh.radius = 3; sh.bias = -.0006; sh.normalBias = .03;
    this.quads = new Quads(o.quads || 1600); this.scene.add(this.quads.mesh); this.pools = []; this.parts = []; this.time = 0; this.w = this.h = 1;
    this.rig = { pos: V(0, 10, 10), look: V(0, 0, 0), wantPos: V(0, 10, 10), wantLook: V(0, 0, 0), set: false, ease: 4 }; this.lost = false; this.slow = 0; this.frames = 0;
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; if (o.onLost) o.onLost(); });
    this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.light(this.look); });
    this.finish = new Finish(this); this.light(o); this._ray = new Raycaster(); this._plane = new Plane(V(0, 1, 0), 0);
  }
  // mood of the scene; may be called again when a world changes
  light(o) {
    this.look = o = Object.assign({}, this.look, o, { post: Object.assign({}, this.look && this.look.post, o.post) }); const sky = o.sky || ['#22314f', '#4a5f7a', '#1b2a2a'], T = this.scene, [a, b, c] = sky.map(col);
    const N = 64, d = new Float32Array(N * 32 * 4), sun = V(...(o.sunDir || [-.5, .8, .35])).normalize(), sc = col(o.sunColor || '#dfe8ff'), v = V();
    for (let y = 0; y < 32; y++) for (let x = 0; x < N; x++) {
      const th = (y + .5) / 32 * Math.PI, ph = (x + .5) / N * TAU; v.set(-Math.cos(ph) * Math.sin(th), -Math.cos(th), Math.sin(ph) * Math.sin(th)); const u = v.y, i = (y * N + x) * 4, k = u > 0 ? Math.pow(u, .6) : Math.min(1, -u * 3), t = u > 0 ? a : c;
      const hot = Math.pow(Math.max(0, v.dot(sun)), 30) * 9 + Math.pow(Math.max(0, v.x * .7 + v.y * .3 + v.z * .65), 10) * 1.8 + Math.pow(Math.max(0, v.y), 6) * .7; for (let q = 0; q < 3; q++) { const f = 'rgb'[q]; d[i + q] = b[f] + (t[f] - b[f]) * k + sc[f] * hot; } d[i + 3] = 1;
    }
    const tex = new DataTexture(d, N, 32, RGBAFormat, FloatType); tex.mapping = EquirectangularReflectionMapping; tex.colorSpace = LinearSRGBColorSpace; tex.needsUpdate = true; const gen = new PMREMGenerator(this.renderer), rt = gen.fromEquirectangular(tex);
    if (this.envRT) this.envRT.dispose(); this.envRT = rt; T.environment = rt.texture; T.environmentIntensity = o.envPower == null ? .7 : o.envPower; tex.dispose(); gen.dispose();
    this.hemi.color.copy(a).lerp(col('#ffffff'), .25); this.hemi.groundColor.copy(c); this.hemi.intensity = o.hemi == null ? 1.1 : o.hemi;
    this.sun.color.copy(sc); this.sun.intensity = o.sunPower == null ? 2.4 : o.sunPower; this.sunDir = sun; this.aim(this.focus || V(0, 0, 0), o.shadow || 12);
    T.fog = o.fog ? new Fog(o.fog[0], o.fog[1], o.fog[2]) : null; T.background = o.back === null ? null : new Color(o.back || (o.fog ? o.fog[0] : sky[1])); this.shared.uRim.value.set(o.rim || '#4a6a9a'); this.renderer.toneMappingExposure = o.exposure || 1;
  }
  // where the shadows are sharp
  aim(p, half) { this.focus = p; const s = this.sun, c = s.shadow.camera; s.target.position.copy(p); s.position.copy(p).addScaledVector(this.sunDir, half * 2.5); if (this.half !== half) { this.half = half; c.left = c.bottom = -half; c.right = c.top = half; c.near = .5; c.far = half * 6; c.updateProjectionMatrix(); } }
  pool(geo, max, o = {}) { const p = new Pool(geo, max, o.double ? this.matDouble : this.mat, o.shadow); p.mesh.layers.mask = 1; (o.parent || this.scene).add(p.mesh); this.pools.push(p); return p; }
  mesh(geo, o = {}) { const m = new Mesh(geo, o.double ? this.matDouble : this.mat); m.castShadow = o.cast !== false; m.receiveShadow = o.receive !== false; if (o.at) m.position.set(...o.at); if (!o.loose) (o.parent || this.scene).add(m); return m; }
  unpool(p) { const i = this.pools.indexOf(p); if (i >= 0) this.pools.splice(i, 1); p.mesh.removeFromParent(); p.mesh.geometry.dispose(); p.mesh.dispose(); }
  drop(m) { if (!m) return; m.removeFromParent(); if (m.geometry) m.geometry.dispose(); }
  point(color, power, dist, x, y, z) { const l = new PointLight(color, power, dist, 1.6); l.position.set(x, y, z); this.scene.add(l); return l; }
  size(w, h) { this.w = Math.max(1, w); this.h = Math.max(1, h); this.renderer.setPixelRatio(Math.max(.75, this.dprMax * this.scale)); this.renderer.setSize(this.w, this.h, false); if (this.finish.ok) this.finish.size(this.canvas.width, this.canvas.height); this.canvas.style.width = this.w + 'px'; this.canvas.style.height = this.h + 'px'; this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix(); }
  // the camera only ever glides: first call places it, later calls move the goal
  cam(pos, look, now) { const r = this.rig; r.wantPos.copy(pos); r.wantLook.copy(look); if (!r.set || now) { r.pos.copy(pos); r.look.copy(look); r.set = true; this.place(0); } }
  place(dt) {
    const r = this.rig, k = 1 - Math.exp(-r.ease * dt), c = this.camera; r.pos.lerp(r.wantPos, k); r.look.lerp(r.wantLook, k); c.position.copy(r.pos); c.lookAt(r.look);
    c.updateMatrixWorld(); const e = c.matrixWorld.elements, Q = this.quads; Q.right.set(e[0], e[1], e[2]); Q.up.set(e[4], e[5], e[6]); Q.eye.copy(c.position);
  }
  // camera direction dir, far enough that all pts fit the view with the given px margins {l,r,t,b}
  frame(pts, dir, pad = {}, now) {
    const c = this.camera, d = V(...dir).normalize(), W = this.w, H = this.h, l = pad.l || 0, r = pad.r || 0, t = pad.t || 0, b = pad.b || 0, tan = Math.tan(c.fov * Math.PI / 360);
    let look = V(0, 0, 0); pts.forEach(p => look.add(p)); look.multiplyScalar(1 / pts.length); const z = d.clone(), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); let dist = 10; const q = V();
    for (let n = 0; n < 24; n++) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const eye = look.clone().addScaledVector(d, dist);
      for (const p of pts) { q.copy(p).sub(eye); const dz = -q.dot(z), px = q.dot(x) / dz / tan * H / W, py = q.dot(y) / dz / tan; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
      const wantX = 2 * (W - l - r) / W, wantY = 2 * (H - t - b) / H, k = Math.max((x1 - x0) / wantX, (y1 - y0) / wantY), cx = (x0 + x1) / 2 - (l - r) / W, cy = (y0 + y1) / 2 - (b - t) / H;
      look.addScaledVector(x, cx * tan * dist * W / H).addScaledVector(y, cy * tan * dist); dist *= k;
    }
    this.cam(look.clone().addScaledVector(d, dist), look, now); return dist;
  }
  // haze starts behind the things you play with, whatever the camera distance
  haze(near, far) { if (this.scene.fog) { this.scene.fog.near = this.look.fog[1] = near; this.scene.fog.far = this.look.fog[2] = far; } }
  project(x, y, z, out = {}) { _p.set(x, y, z).project(this.camera); out.x = (_p.x + 1) / 2 * this.w; out.y = (1 - _p.y) / 2 * this.h; out.z = _p.z; return out; }
  // px in the canvas -> point on the plane y = h
  ground(px, py, h = 0) { this._ray.setFromCamera(new Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.camera); this._plane.constant = -h; const v = V(); return this._ray.ray.intersectPlane(this._plane, v) ? v : null; }
  // ---- particles
  burst(x, y, z, n, c, spd = 2, size = .06, life = .6, o = {}) {
    if (still()) n = Math.min(n, 2); if (this.tier > 1) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) { if (this.parts.length > 700) this.parts.shift(); const a = Math.random() * TAU, u = o.up == null ? Math.random() * 1.1 : o.up * (.5 + Math.random()), v = spd * (.4 + Math.random() * .8); this.parts.push({ x, y, z, vx: Math.cos(a) * v, vy: u * spd, vz: Math.sin(a) * v, l: life * (.6 + Math.random() * .6), m: life, c, s: size, g: o.g == null ? 5 : o.g, k: o.kind || 0, add: o.add == null ? 1 : o.add, floor: o.floor == null ? 0 : o.floor }); }
  }
  ringOut(x, y, z, r, c, life = .5, w = .1, face) { this.parts.push({ ring: 1, x, y, z, r, c, l: life, m: life, w, face }); if (this.parts.length > 760) this.parts.shift(); }
  sparks(dt) {
    const Q = this.quads; let n = 0;
    for (const p of this.parts) {
      p.l -= dt; if (p.l <= 0) continue; this.parts[n++] = p; const f = Math.min(1, p.l / p.m);
      if (p.ring) { const u = 1 - f, r = p.r * (1 - (1 - u) * (1 - u) * (1 - u)); (p.face ? Q.face(1, p.x, p.y, p.z, r + .01, p.c, f, Math.min(.9, p.w / (r + .05)), 1) : Q.flat(1, p.x, p.y, p.z, r + .01, p.c, f, Math.min(.9, p.w / (r + .05)), 1)); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= p.g * dt; const k = Math.pow(.2, dt); p.vx *= k; p.vz *= k; if (p.y < p.floor && p.vy < 0) { p.y = p.floor; p.vy *= -.35; }
      const s = p.s * (.5 + f * .5) * (p.k === 11 ? 2.6 - f * 1.6 : 2); Q.face(p.k, p.x, p.y, p.z, s, p.c, Math.min(1, f * 1.8) * (p.k === 11 ? .4 : 1), .1, p.add);
    }
    this.parts.length = n;
  }
  // ---- one frame. dt 0 = paused picture
  begin(dt) { this.time += still() ? 0 : dt; this.shared.uTime.value = this.quads.mesh.material.uniforms.uTime.value = this.time; this.place(dt); }
  end(dt) {
    if (this.lost) return false; this.sparks(dt); this.pools.forEach(p => p.flush()); this.quads.flush(); const i = this.renderer.info; i.reset(); this.paint(); this.frames++; this.pace(); return true;
  }
  paint() { if (this.finish.ok) { if (!this.finish.rt) this.finish.size(this.canvas.width, this.canvas.height); this.finish.draw(this.scene, this.camera); } else this.renderer.render(this.scene, this.camera); }
  // slow phone: first a smaller picture, then softer shadows, then none. Never back up during a visit, so it cannot flicker between looks
  pace() {
    const t = performance.now(), d = t - (this.prev || t); this.prev = t; if (d <= 0) return; const free = this.o.pace === false || root.G3D_FORCE || /3d=1/.test(root.location.search), idle = this.idle;
    // did the page itself come round twice without a new picture? Then a long gap was a still screen; if not, the machine was busy with that picture all along
    if (!free) { this.idle = false; const n = this.frames, raf = root.requestAnimationFrame; raf(() => raf(() => { if (this.frames === n) this.idle = true; })); }
    const late = d > 110 && (d < 2000 || !idle); if (d > 5000 && !late) return; const e = Math.min(d, 250); this.ms = this.ms ? this.ms * .94 + e * .06 : e; if (free) return;
    // hopeless from the start: eight pictures in a row over 110 ms each and four seconds gone. The first four may still be compiling, and a still screen is not a slow one.
    // Judged by the clock: when one picture takes a second, counting thirty and then twenty-five more would take a minute
    this.bad = late && this.frames > 4 ? (this.bad || 0) + 1 : 0; if (!this.bad) this.badAt = t;
    // four of them, and a second gone: drop everything that costs at once, so a slow device either plays on with a plain picture or is told apart quickly
    if (this.bad > 3 && t - this.badAt > 1000 && this.tier < 4) { this.slow = 0; this.setTier(4); }
    if (this.bad > 7 && t - this.badAt > 4000) return this.quit(); if (this.frames < 30) return;
    this.slow = this.ms > 23 ? this.slow + 1 : Math.max(0, this.slow - 2); if (this.slow > 70 && this.tier < 4) { this.tier = Math.min(4, this.tier + (this.ms > 42 ? 2 : 1)); this.slow = 0; this.ms = 16; this.setTier(this.tier); }
    // still far too slow with the smallest picture, or slow without a break: hand the game back to its drawn picture, for this visit
    if (this.ms > 110 ? this.slow > 25 : this.tier === 4 && this.ms > 45 && this.slow > 60) this.quit();
  }
  quit() { try { root.sessionStorage.setItem('gamebox:slow3d', '1'); } catch (e) { /* only for this page then */ } this.lost = true; if (this.o.onLost) this.o.onLost(); setTimeout(() => this.renderer.dispose(), 0); }
  setTier(n) { this.tier = n; this.scale = [1, .8, .65, .55, .5][n]; const s = n >= 2 ? 512 : this.phone ? 1024 : 2048, sh = this.sun.shadow; if (n >= 3) this.sun.castShadow = false; if (sh.mapSize.x !== s) { sh.mapSize.set(s, s); if (sh.map) { sh.map.dispose(); sh.map = null; } } this.size(this.w, this.h); }
  // compile everything without stopping the page, then resolve
  warm() { this.pools.forEach(p => { p.mesh.visible = true; }); const F = this.finish; if (F.ok) { if (!F.rt) F.size(this.canvas.width, this.canvas.height); this.renderer.setRenderTarget(F.rt); } let r = this.renderer.compileAsync(this.scene, this.camera); if (F.ok) { this.renderer.setRenderTarget(null); r = Promise.all([r, F.warm()]); } return r.then(() => { this.ready = true; }, () => { this.ready = true; }); }
  // small picture of a model on a transparent ground, for cards and buttons. Uses its own scene, so the game picture is never disturbed
  icon(geos, px, o = {}) {
    if (this.lost) return null; const T = this.scene, at = 500, c = this.boothCam || (this.boothCam = new PerspectiveCamera(20, 1, .1, 60));
    // the same lights and fog as the game, so no new shader has to be compiled; only the camera layer differs
    c.layers.set(1); [this.hemi, this.sun].forEach(l => l.layers.enable(1)); T.traverse(l => { if (l.isPointLight) l.layers.enable(1); });
    const g = new Group(), list = Array.isArray(geos) ? geos : [geos]; let hi = -1e9, lo = 1e9, wide = 0;
    list.forEach(q => { const geo = q.geo || q, m = new Mesh(geo, this.mat); m.layers.set(1); m.receiveShadow = true; m.frustumCulled = false; if (q.mat) { m.matrixAutoUpdate = false; m.matrix.copy(q.mat); } if (q.at) m.position.set(...q.at); if (q.s) m.scale.setScalar(q.s); if (q.ry) m.rotation.y = q.ry; if (q.rx) m.rotation.x = q.rx; g.add(m); geo.computeBoundingBox(); const b = geo.boundingBox, k = q.s || 1, y = q.at ? q.at[1] : 0; hi = Math.max(hi, b.max.y * k + y); lo = Math.min(lo, b.min.y * k + y); wide = Math.max(wide, b.max.x * k, -b.min.x * k, Math.abs(b.max.z) * k * .8); });
    g.rotation.y = o.ry == null ? .45 : o.ry; g.position.y = at; T.add(g); const half = o.half || Math.max((hi - lo) / 2, wide) * (o.pad || 1.12), d = half / Math.tan(Math.PI / 18), my = (o.half ? o.mid : (hi + lo) / 2) + at; c.position.set(0, my + d * (o.tilt == null ? .3 : o.tilt), d); c.near = d * .2; c.far = d * 3; c.updateProjectionMatrix(); c.lookAt(0, my, 0); c.updateMatrixWorld();
    const r = this.renderer, pr = r.getPixelRatio(), n = Math.floor(Math.min(px, this.canvas.width, this.canvas.height)), out = document.createElement('canvas'), bg = T.background, fog = T.fog, ex = r.toneMappingExposure; out.width = out.height = n;
    T.background = null; if (fog) { fog.near = 1e5; fog.far = 1e6; } r.toneMappingExposure = ex * (o.light || 1.35); r.setViewport(0, 0, n / pr, n / pr); r.setScissor(0, 0, n / pr, n / pr); r.setScissorTest(true); r.setClearColor(0, 0); r.shadowMap.autoUpdate = false; r.clear(); if (this.finish.ok) this.finish.draw(T, c, n); else r.render(T, c); out.getContext('2d').drawImage(this.canvas, 0, this.canvas.height - n, n, n, 0, 0, n, n);
    r.shadowMap.autoUpdate = true; r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); r.toneMappingExposure = ex; T.background = bg; if (fog) { fog.near = this.look.fog[1]; fog.far = this.look.fog[2]; } T.remove(g); if (this.frames) this.paint(); return out;
  }
  stats() { const i = this.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, geo: i.memory.geometries, tex: i.memory.textures, quads: this.quads.last, tier: this.tier, ms: this.ms && +this.ms.toFixed(1), px: this.canvas.width + 'x' + this.canvas.height }; }
}
// a flat board with drawn words or a picture: draw(g, w, h) paints it once. Not lit, so it stays readable at night
export function board(stage, w, h, px, draw) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); draw(c.getContext('2d'), c.width, c.height); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.renderOrder = 2; stage.scene.add(m); return m;
}
// sky dome with a gradient, optional stars and moon; drawn behind everything
export function dome(stage, o) {
  const m = new Mesh(new SphereGeometry(180, 24, 16), new ShaderMaterial({ side: BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false, uniforms: { a: { value: col(o.top) }, b: { value: col(o.mid) }, c: { value: col(o.low) }, m: { value: V(...(o.moon || [0, -1, 0])).normalize() }, mc: { value: col(o.moonColor || '#fff3d0') }, ms: { value: o.moonSize || .035 }, rise: { value: o.rise || 1.7 }, halo: { value: o.halo == null ? 1 : o.halo }, st: { value: o.stars || 0 }, uTime: stage.shared.uTime },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.9999;}',
    fragmentShader: `varying vec3 d;uniform vec3 a,b,c,m,mc;uniform float ms,st,uTime,rise,halo;float h(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
    void main(){vec3 n=normalize(d);float y=n.y;vec3 k=y>0.?mix(b,a,pow(min(1.,y*rise),.7)):mix(b,c,min(1.,-y*4.));float q=distance(n,m);k+=mc*(smoothstep(ms,ms*.93,q)*.95+(.22*exp(-q*7.)+.25*exp(-q*22.))*halo);
    if(st>0.&&y>-.02){vec3 g=n*70.,i=floor(g);float r=h(i);if(r>.985){vec3 f=fract(g)-.5;k+=vec3(1.,.95,.85)*st*smoothstep(.22,0.,length(f))*(.6+.4*sin(uTime*2.+r*900.));}}
    gl_FragColor=vec4(k,1.);
    #include <colorspace_fragment>
    }` }));
  m.renderOrder = -10; m.frustumCulled = false; stage.scene.add(m); return m;
}
// a still water surface: moving glints, darker at the rim
export function water(stage, geo, o = {}) {
  const m = new Mesh(geo, new ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime: stage.shared.uTime, uNoise: stage.shared.uNoise, a: { value: col(o.deep || '#12384c') }, b: { value: col(o.light || '#6fc6d8') }, k: { value: o.scale || .16 }, al: { value: o.alpha || .94 } },
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform float uTime,k,al;uniform sampler2D uNoise;uniform vec3 a,b;void main(){vec2 u=w.xz*k;float n=texture2D(uNoise,u+vec2(uTime*.012,uTime*.008)).r+texture2D(uNoise,u*1.7-vec2(uTime*.015,-uTime*.01)).r;float g=smoothstep(.06,.0,abs(n-1.))*.55+smoothstep(1.2,1.55,n)*.35;vec3 v=normalize(cameraPosition-w);gl_FragColor=vec4(mix(a,b,clamp(g+pow(1.-abs(v.y),3.)*.5,0.,1.)),al);
    #include <colorspace_fragment>
    }` })); m.renderOrder = 1; (o.parent || stage.scene).add(m); return m;
}
const ease = { out: t => 1 - Math.pow(1 - t, 3), back: t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2), inout: t => t * t * (3 - 2 * t) };
export const G3D = { version: 1, make, M, Stage, Builder, supported, still, rng, dome, water, board, ease, V, col, TAU, T: { Vector3, Color, Group, Mesh, PlaneGeometry, BufferGeometry, BufferAttribute, Shape, Matrix4, CylinderGeometry, Object3D: Group } };
root.G3D = G3D; try { root.dispatchEvent(new Event('g3dready')); } catch (e) { /* no events here: nobody is waiting */ }
