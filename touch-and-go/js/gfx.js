// Renderer, film-style post processing, materials, sky, rocks and asteroid meshes.
import * as T from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
export const touch = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
export const Q = Object.assign({ dpr: Math.min(devicePixelRatio || 1, touch ? 1.6 : 2), scale: 1, shadow: touch ? 1536 : 2048, rocks: touch ? .6 : 1, msaa: touch ? 2 : 4 }, window.__Q || {});
const fsTri = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
fsTri.boundingSphere = new T.Sphere(new T.Vector3(), 1e9);
const fsVert = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const quad = new T.Mesh(fsTri), fsCam = new T.Camera(); quad.frustumCulled = false;

export const NOISE = `
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+11.7;a*=.5;}return s;}`;

let R0 = null, milky = null;
function milkyWay() { // baked once: a noise band is too costly to evaluate for every sky pixel
  if (milky) return milky; const t = new T.WebGLRenderTarget(1024, 512, { depthBuffer: false, minFilter: T.LinearFilter, type: T.HalfFloatType }), m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: fsVert, fragmentShader: NOISE + `varying vec2 vUv;void main(){float a=(vUv.x-.5)*6.2831853,e=(vUv.y-.5)*3.1415927;vec3 n=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));float b=dot(n,normalize(vec3(.2,.45,.87)));float w=exp(-b*b*22.);float f=fbm(n*5.)*fbm(n*13.+4.);float dust=smoothstep(.28,.6,fbm(n*7.+9.)+abs(b)*1.6);gl_FragColor=vec4(vec3(.9,.86,1.)*w*f*.05*dust,1.);}` }); const o = R0.getRenderTarget(); quad.material = m; R0.setRenderTarget(t); R0.render(quad, fsCam); R0.setRenderTarget(o); m.dispose(); t.texture.wrapS = T.RepeatWrapping; return milky = t.texture;
}
export class Stage {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__test });
    r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = true; R0 = r;
    this.cam = new T.PerspectiveCamera(40, 1, .1, 1e5); this.exposure = 1; this.bloom = .09; this.fade = 1; this.shift = this.shiftX = 0; this.grain = .035; this.haze = new T.Vector3(); this.t = 0;
    const H = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    this.rt = new T.WebGLRenderTarget(4, 4, { ...H, depthBuffer: true, samples: Q.msaa }); this.mips = []; for (let i = 0; i < 6; i++) this.mips.push(new T.WebGLRenderTarget(4, 4, H));
    const M = (f, u) => new T.ShaderMaterial({ vertexShader: fsVert, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.down = M(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec3 c=texture2D(t,vUv).rgb*4.;vec2 h=px;c+=texture2D(t,vUv+h).rgb+texture2D(t,vUv-h).rgb+texture2D(t,vUv+vec2(h.x,-h.y)).rgb+texture2D(t,vUv-vec2(h.x,-h.y)).rgb;c/=8.;if(first>.5){c=min(c,vec3(60.));}gl_FragColor=vec4(max(c,vec3(0.)),1.);}`, { t: { value: null }, px: { value: new T.Vector2 }, first: { value: 0 } });
    this.up = M(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec2 h=px;vec3 c=vec3(0.);c+=texture2D(t,vUv+vec2(-h.x*2.,0.)).rgb+texture2D(t,vUv+vec2(h.x*2.,0.)).rgb+texture2D(t,vUv+vec2(0.,h.y*2.)).rgb+texture2D(t,vUv+vec2(0.,-h.y*2.)).rgb;c+=2.*(texture2D(t,vUv+h).rgb+texture2D(t,vUv-h).rgb+texture2D(t,vUv+vec2(h.x,-h.y)).rgb+texture2D(t,vUv-vec2(h.x,-h.y)).rgb);gl_FragColor=vec4(c/12.*k,1.);}`, { t: { value: null }, px: { value: new T.Vector2 }, k: { value: 1 } });
    this.up.blending = T.AdditiveBlending; this.up.transparent = true;
    this.fin = M(`varying vec2 vUv;uniform sampler2D t,b;uniform float bloom,fade,grain,time,asp,sunV;uniform vec2 sun;uniform vec3 haze;
      #include <tonemapping_pars_fragment>
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec2 c=vUv-.5;vec3 col=texture2D(t,vUv).rgb;vec3 bl=texture2D(b,vUv).rgb;col=mix(col,bl,bloom);
        if(sunV>0.){vec2 d=(vUv-sun)*vec2(asp,1.);float r=length(d),a=atan(d.y,d.x);float st=pow(abs(cos(a*3.+.3)),90.)+.5*pow(abs(cos(a*3.+1.35)),160.);col+=sunV*vec3(1.,.95,.88)*(.012/(r*r*22.+.006)*.35+st*.055/(r*9.+.06));
          vec2 g=(.5-sun)*vec2(1.);for(int i=0;i<4;i++){float k=float(i)*.55+.45;vec2 q=(vUv-(sun+g*k*1.6))*vec2(asp,1.);float s=.02+.022*float(i);col+=sunV*.006*mix(vec3(.5,.8,1.),vec3(1.,.6,.35),float(i)/3.)*smoothstep(s,s*.82,length(q));}}
        col=AgXToneMapping(max(col,0.));
        float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,1.16);col=pow(max(col,0.),vec3(1.12))*1.06;
        col*=1.-dot(c,c)*.55;col+=haze;col=mix(vec3(0.),col,fade);
        col=mix(col*12.92,1.055*pow(max(col,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,col));
        float g=h(gl_FragCoord.xy+fract(time)*vec2(917.,431.))-.5;col+=g*grain*(1.-.6*l);gl_FragColor=vec4(col,1.);}`,
      { t: { value: null }, b: { value: null }, bloom: { value: .1 }, fade: { value: 1 }, grain: { value: .03 }, time: { value: 0 }, asp: { value: 1 }, sunV: { value: 0 }, sun: { value: new T.Vector2 }, haze: { value: this.haze }, toneMappingExposure: { value: 1 } });
    this.resize();
  }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight); this.w = w; this.h = h; const k = Q.dpr * Q.scale;
    this.r.setPixelRatio(k); this.r.setSize(w, h, false); const W = Math.round(w * k), H = Math.round(h * k); this.rt.setSize(W, H); this.mips.forEach((m, i) => m.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
  }
  pass(m, rt) { quad.material = m; this.r.setRenderTarget(rt); this.r.render(quad, fsCam); }
  render(scene, dt, sun) {
    const { r, cam, w, h } = this, portrait = w < h; this.t += dt; cam.aspect = w / h;
    const f = cam.userData.fov || 38; cam.fov = portrait ? 2 * Math.atan(Math.tan(f * Math.PI / 360) * Math.min(1.75, Math.pow(h / w, .72))) * 180 / Math.PI : f;
    if (this.shift || this.shiftX) cam.setViewOffset(w, h, -this.shiftX * w, this.shift * h, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    r.setRenderTarget(this.rt); r.autoClear = true; r.render(scene, cam); r.autoClear = false;
    let src = this.rt; this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const a = this.mips[i], b = this.mips[i - 1]; this.up.uniforms.t.value = a.texture; this.up.uniforms.px.value.set(.5 / a.width, .5 / a.height); this.up.uniforms.k.value = .85; this.pass(this.up, b); }
    const u = this.fin.uniforms; u.t.value = this.rt.texture; u.b.value = this.mips[0].texture; u.bloom.value = this.bloom / 3; u.fade.value = this.fade; u.grain.value = this.grain; u.time.value = this.t; u.asp.value = w / h; u.toneMappingExposure.value = this.exposure;
    let v = 0; if (sun && sun.vis > 0) { const p = sun.dir.clone().multiplyScalar(1e4).add(cam.position).project(cam); if (p.z < 1 && Math.abs(p.x) < 1.25 && Math.abs(p.y) < 1.25) { u.sun.value.set(p.x * .5 + .5, p.y * .5 + .5); v = sun.vis; } } u.sunV.value += (v - u.sunV.value) * .3;
    this.pass(this.fin, null); r.autoClear = true;
  }
}

// ---------- textures ----------
export const tex = {};
export function setupTex(t, o = {}) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.colorSpace = o.srgb ? T.SRGBColorSpace : T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }

// ---------- surface shader shared by asteroids, terrain and rocks ----------
// Triplanar photographic-scale detail plus a Lommel-Seeliger term, which is what gives airless bodies their flat, limb-bright look.
const AX = `
#ifdef USE_INSTANCING
 mat3 dm=mat3(modelViewMatrix)*mat3(instanceMatrix);vDp=position*uDet*length(instanceMatrix[0].xyz)+instanceMatrix[3].xyz*7.31;
#else
 mat3 dm=mat3(modelViewMatrix);vDp=position*uDet;
#endif
 vDx=normalize(dm[0]);vDy=normalize(dm[1]);vDz=normalize(dm[2]);vDn=normal;vOp=position;`;
const AXV = 'uniform float uDet;varying vec3 vDp,vDn,vOp;flat varying vec3 vDx,vDy,vDz;\n';
const AXF = `varying vec3 vDp,vDn,vOp;flat varying vec3 vDx,vDy,vDz;
vec4 tri(sampler2D t,vec3 p,vec3 w){vec3 a=texture2D(t,p.zy).xyz,b=texture2D(t,p.xz+.37).xyz,c=texture2D(t,p.xy+.71).xyz;a.xy=a.xy*2.-1.;b.xy=b.xy*2.-1.;c.xy=c.xy*2.-1.;return vec4(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z,a.z*w.x+b.z*w.y+c.z*w.z);}
vec3 dn(vec3 n,vec3 d,float s){d=vDx*d.x+vDy*d.y+vDz*d.z;d-=n*dot(d,n);return normalize(n+d*s);}`;
export function regolith(o) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff, shadowSide: T.DoubleSide });
  const u = m.userData.u = { uDet: { value: 1 }, tR: { value: tex.rubble }, tF: { value: tex.fines }, uK: { value: new T.Vector4(...(o.k || [1, .2, .6, .15])) }, uA: { value: new T.Color(o.a).multiplyScalar(o.gain ?? 2) }, uB: { value: new T.Color(o.b).multiplyScalar(o.gain ?? 2) }, uM: { value: new T.Vector3(...(o.m || [.3, .7, .02])) }, uLow: { value: new T.Vector2(...(o.low || [0, 0])) }, uLens: { value: 0 }, uN: { value: o.n ?? 1.1 }, uUp: { value: o.up ?? 0 }, uScan: { value: 2 }, uFade: { value: o.fade || 0 } };
  if (o.det) u.uDet.value = o.det;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = AXV + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + AX);
    s.fragmentShader = AXF + NOISE + `uniform sampler2D tR,tF;uniform vec4 uK;uniform vec3 uA,uB,uM;uniform vec2 uLow;uniform float uLens,uN,uUp,uScan,uFade;float gM,gV;\n` + s.fragmentShader
      .replace('#include <normal_fragment_maps>', `
        vec3 w=pow(abs(vDn),vec3(5.));w/=w.x+w.y+w.z;
        float big=vn(vDp*uM.z),mid=vn(vDp*uM.z*5.3+3.7);gM=smoothstep(uM.x,uM.y,big*.65+mid*.35);
        if(uLow.y>0.)gM=max(gM,smoothstep(uLow.y,uLow.x,length(vOp)+(mid-.5)*(uLow.y-uLow.x)*.7));
        gV=vn(vDp*uM.z*1.7+21.);
        vec4 A=tri(tR,vDp*uK.x,w),B=tri(tR,vDp.yzx*uK.y+.3,w.yzx),C=tri(tF,vDp*uK.z,w),D=tri(tF,vDp*uK.w+.5,w);B.xyz=B.zxy;
        vec3 dd=mix(A.xyz+B.xyz*.9,C.xyz*.9+D.xyz*.5,gM);float tone=mix(A.w*B.w*2.15,C.w*D.w*2.3+.03,gM);
        normal=dn(normal,dd,uN);
        diffuseColor.rgb*=mix(uA,uB,clamp(gV*1.3-.2+(tone-.45)*.6,0.,1.))*(tone*1.9+.06)*(.86+.28*mid);if(uFade>0.)diffuseColor.a*=1.-smoothstep(uFade*.35,uFade,length(vOp.xz));`)
      .replace('#include <lights_lambert_pars_fragment>', T.ShaderChunk.lights_lambert_pars_fragment.replace(/reflectedLight\.directDiffuse \+= irradiance \* BRDF_Lambert\( material\.diffuseColor \);/, `
        float nv=saturate(dot(geometryNormal,geometryViewDir)),ca=dot(directLight.direction,geometryViewDir),al=acos(clamp(ca,-1.,1.));
        float ls=mix(1.,1.7/max(dotNL+nv,.16),.62)*(1.+.45*exp(-al/.11))*(1.08-.16*al);reflectedLight.directDiffuse+=irradiance*ls*BRDF_Lambert(material.diffuseColor);`))
      .replace('#include <opaque_fragment>', `if(uLens>.5){float g=dot(outgoingLight,vec3(.33));float q=uLens<1.5?clamp(gV*1.5-.25+(1.-gM)*.18,0.,1.):clamp(1.-dot(normalize(vDn),normalize(vOp))*1.0,0.,1.)*3.2;
        vec3 c=uLens<1.5?mix(vec3(.02,.07,.28),vec3(.35,.9,1.25),smoothstep(.15,.85,q)):mix(vec3(.1,.5,.3),mix(vec3(.95,.8,.2),vec3(.85,.12,.1),smoothstep(.45,.9,q)),smoothstep(.1,.45,q));
        float on=smoothstep(uScan-.02,uScan,normalize(vOp).y)>.5?0.:1.;outgoingLight=mix(outgoingLight,c*(.05+g*1.9+.03),.82*on);}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'rego'; return m;
}
export function foilMat(o) { // crinkled multilayer insulation and painted metal without UVs
  const m = new T.MeshStandardMaterial({ color: o.c, metalness: o.m ?? 1, roughness: o.r ?? .34, envMapIntensity: o.e ?? 1, side: o.side || T.FrontSide });
  if (o.n) { m.onBeforeCompile = s => { Object.assign(s.uniforms, { uDet: { value: o.s || 1 }, tR: { value: tex.foil }, uN: { value: o.n } }); s.vertexShader = AXV + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + AX); s.fragmentShader = AXF + 'uniform sampler2D tR;uniform float uN;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', 'vec3 w=pow(abs(vDn),vec3(6.));w/=w.x+w.y+w.z;normal=dn(normal,tri(tR,vDp,w).xyz,uN);'); }; m.customProgramCacheKey = () => 'foil'; }
  return m;
}
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function rockGeo(seed, det) { // convex block cut by random planes, then roughened
  const R = rng(seed), g = new T.IcosahedronGeometry(1, det), p = g.attributes.position, pl = [], v = new T.Vector3(), k = 10 + (R() * 9 | 0), sx = .85 + R() * .5, sz = .8 + R() * .6, sy = .6 + R() * .4;
  for (let i = 0; i < k; i++) { const a = new T.Vector3(R() - .5, R() - .5, R() - .5).normalize(); pl.push([a, .5 + R() * .4]); }
  const f1 = R() * 9, f2 = 3 + R() * 4;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1.02; for (const [a, d] of pl) { const c = v.dot(a); if (c > .05) { const q = d / c; r = Math.min(r, q + .0); } } r += .035 * Math.sin(v.x * f2 * 2 + f1) * Math.sin(v.y * f2 * 1.7 + f1 * 2) + .02 * Math.sin(v.z * f2 * 4.3 + v.x * 7); p.setXYZ(i, v.x * r * sx, v.y * r * sy, v.z * r * sz); }
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); return toCreasedNormals(g, .52);
}
const M4 = new T.Matrix4(), QT = new T.Quaternion(), V1 = new T.Vector3(), V2 = new T.Vector3(), E1 = new T.Euler();
export function scatter(mat, list, det, seed = 1, shadow = true) { // list: {p:Vector3, n:Vector3, s:number, t:tone}
  const G = new T.Group(), K = 6, R = rng(seed), b = Array.from({ length: K }, () => []); list.forEach(o => b[R() * K | 0].push(o));
  b.forEach((L, k) => { if (!L.length) return; const m = new T.InstancedMesh(rockGeo(seed * 31 + k, det), mat, L.length), c = new T.Color();
    L.forEach((o, i) => { QT.setFromUnitVectors(V1.set(0, 1, 0), o.n).multiply(new T.Quaternion().setFromEuler(E1.set((R() - .5) * .9, R() * 6.28, (R() - .5) * .9))); M4.compose(V2.copy(o.p).addScaledVector(o.n, o.s * (o.b ?? .05)), QT, V1.set(o.s, o.s * (o.f ?? (.75 + R() * .5)), o.s)); m.setMatrixAt(i, M4); const t = o.t ?? (.72 + R() * .42 + (R() < .04 ? .5 : 0)); m.setColorAt(i, c.setRGB(t, t * (o.w ?? 1), t * (o.w2 ?? 1))); });
    m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); G.add(m); });
  return G;
}

// ---------- asteroid ----------
export function parseBody(buf) {
  const dv = new DataView(buf), nv = dv.getUint32(0, true), nt = dv.getUint32(4, true), s = dv.getFloat32(8, true), q = new Uint16Array(buf, 12, nv * 3), ix = new Uint16Array(buf, 12 + nv * 6 + (nv % 2 ? 2 : 0), nt * 3), p = new Float32Array(nv * 3);
  for (let i = 0; i < p.length; i++) p[i] = (q[i] / 32767.5 - 1) * s;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeVertexNormals(); g.computeBoundingSphere(); g.userData.r = s; return g;
}
export function surfaceAt(g, lat, lon) { // vertex nearest a direction; lon is east-positive
  const a = lat * Math.PI / 180, o = lon * Math.PI / 180, d = new T.Vector3(Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)), p = g.attributes.position, n = g.attributes.normal; let b = -2, k = 0;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = (x * d.x + y * d.y + z * d.z) / Math.hypot(x, y, z); if (c > b) { b = c; k = i; } }
  const N = new T.Vector3(); for (let j = Math.max(0, k - 2); j <= Math.min(p.count - 1, k + 2); j++) N.add(V1.fromBufferAttribute(n, j)); return { p: new T.Vector3().fromBufferAttribute(p, k), n: N.normalize() };
}
export function asteroid(body, geo) {
  const L = body.look, g = new T.Group(), m = regolith(L), mesh = new T.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  const R = rng(body.num | 0), p = geo.attributes.position, n = geo.attributes.normal, list = [], N = L.boulders * Q.rocks | 0, lo = L.low?.[1] || 0;
  for (let i = 0, t = 0; i < N && t < N * 6; t++) { const k = R() * p.count | 0, r = Math.hypot(p.getX(k), p.getY(k), p.getZ(k)); if (lo && r < lo * 1.02 && R() < .93) continue; const s = Math.min(L.bmax, L.bmin * (1 - R() * .9995) ** (-1 / L.bpow)); list.push({ p: new T.Vector3().fromBufferAttribute(p, k), n: new T.Vector3().fromBufferAttribute(n, k), s: s / 2, b: -.05 + R() * .2 }); i++; }
  const rm = regolith({ ...L, k: [L.k[0] * 1.3, L.k[1] * 1.6, L.k[2], L.k[3]], m: [.75, .98, L.m[2] * 6], low: [0, 0], n: .8 }); g.add(scatter(rm, list, touch ? 2 : 3, body.num | 0)); g.userData = { mesh, mats: [m, rm] }; return g;
}

// ---------- sky ----------
export function starfield(r) {
  const R = rng(99), N = 5200, p = new Float32Array(N * 3), c = new Float32Array(N * 3), s = new Float32Array(N), v = new T.Vector3(), gp = new T.Vector3(.2, .45, .87).normalize();
  for (let i = 0; i < N; i++) { do v.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < .01); v.normalize(); if (i % 2) { v.addScaledVector(gp, -v.dot(gp) * (.55 + R() * .4)).normalize(); } v.toArray(p, i * 3); const m = Math.pow(R(), 5.5), t = R(); s[i] = 1 + m * 2.2; const b = .05 + m * 1.5; c[i * 3] = b * (t < .3 ? 1.1 : .82); c[i * 3 + 1] = b * .93; c[i * 3 + 2] = b * (t < .3 ? .75 : 1.15); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('s', new T.BufferAttribute(s, 1));
  const m = new T.ShaderMaterial({ uniforms: { k: { value: 1 }, px: { value: Q.dpr } }, vertexShader: 'attribute float s;attribute vec3 color;varying vec3 c;uniform float px;void main(){c=color;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;gl_PointSize=s*px*1.25;}', fragmentShader: 'varying vec3 c;uniform float k;void main(){vec2 d=gl_PointCoord-.5;gl_FragColor=vec4(c*k*smoothstep(.5,.05,length(d)),1.);}', blending: T.AdditiveBlending, transparent: true, depthWrite: false });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = -5;
  const mw = new T.Mesh(new T.SphereGeometry(1, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, transparent: true, blending: T.AdditiveBlending, uniforms: { k: m.uniforms.k, t: { value: milkyWay() } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;uniform float k;uniform sampler2D t;void main(){vec3 n=normalize(d);gl_FragColor=vec4(texture2D(t,vec2(atan(n.z,n.x)/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.1415927+.5)).rgb*k,1.);}` })); mw.frustumCulled = false; mw.renderOrder = -6;
  const G = new T.Group(); G.add(mw, o); G.userData.k = m.uniforms.k; return G;
}
export function sunDisc(dir, ang = .0047) { // true angular size seen from about 1 AU
  const m = new T.Mesh(new T.CircleGeometry(1, 40), new T.ShaderMaterial({ depthWrite: false, uniforms: { d: { value: dir }, a: { value: ang * 1.25 } }, vertexShader: 'uniform vec3 d;uniform float a;varying vec2 q;void main(){q=position.xy;vec3 u=normalize(cross(vec3(.01,1.,.02),d)),v=cross(d,u);vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(d+(u*position.x+v*position.y)*a,1.);gl_Position=p.xyww;}', fragmentShader: 'varying vec2 q;void main(){float r=length(q);gl_FragColor=vec4(vec3(1.,.96,.9)*900.*(1.-.5*r*r),1.);}' })); m.frustumCulled = false; m.renderOrder = -4; return m;
}
export function envFrom(stage, o) { // reflection environment: one hard Sun, one bounce-lit hemisphere
  const s = new T.Scene(), sky = new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { s: { value: o.sun }, g: { value: new T.Color(...o.ground) }, z: { value: new T.Color(...(o.zenith || [.004, .005, .008])) }, k: { value: o.k ?? 60 }, up: { value: o.up || new T.Vector3(0, 1, 0) } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 s,g,z,up;uniform float k;void main(){vec3 n=normalize(d);float h=dot(n,up);vec3 c=mix(z,g*(.35+.65*max(dot(normalize(s-up*dot(s,up)*.5),vec3(0.)+s),0.)),smoothstep(.06,-.28,h));c+=vec3(1.,.96,.9)*k*smoothstep(.985,.998,dot(n,s));c+=vec3(.9,.95,1.)*.02*smoothstep(.2,1.,dot(n,s));gl_FragColor=vec4(c,1.);}' }));
  s.add(sky); const pm = new T.PMREMGenerator(stage.r), t = pm.fromScene(s, .01).texture; pm.dispose(); return t;
}
export function sunLight(dir, I, span, res = Q.shadow) {
  const l = new T.DirectionalLight(0xfff6ea, I), c = l.shadow.camera; l.castShadow = true; l.shadow.mapSize.set(res, res); c.left = c.bottom = -span; c.right = c.top = span; c.near = span * .1; c.far = span * 6; l.shadow.normalBias = span / res * .9; l.shadow.bias = -.0007; l.position.copy(dir).multiplyScalar(span * 3); l.userData.dir = dir; l.userData.span = span;
  l.userData.aim = p => { l.target.position.copy(p); l.position.copy(p).addScaledVector(dir, span * 3); l.target.updateMatrixWorld(); l.updateMatrixWorld(); }; return l;
}
export const glow = (c0 = '#fff') => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, c0); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(.6, 'rgba(255,255,255,.09)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); };
