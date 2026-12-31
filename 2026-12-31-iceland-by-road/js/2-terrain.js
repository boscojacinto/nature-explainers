'use strict';
// Real ground: nested height grids (16 and 64 km wide, plus a fine 2.4 km survey where there is one), cut and filled to carry the road.
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a)*t, smooth = (a, b, x) => { x = clamp((x - a)/(b - a), 0, 1); return x*x*(3 - 2*x); };
function rng(s){ return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; }; }
// a tiling noise tile for the CPU side
const NT = 256, noiseA = new Float32Array(NT*NT), noiseR = new Float32Array(NT*NT);
{
  const r = rng(11), oct = (p, amp, out, ridge) => { const g = new Float32Array(p*p); for(let i = 0; i < g.length; i++) g[i] = r()*2 - 1;
    for(let y = 0; y < NT; y++) for(let x = 0; x < NT; x++){ const u = x*p/NT, v = y*p/NT, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a*a*(3 - 2*a); b = b*b*(3 - 2*b); const i1 = (i + 1)%p, j1 = (j + 1)%p;
      let n = lerp(lerp(g[j*p + i], g[j*p + i1], a), lerp(g[j1*p + i], g[j1*p + i1], a), b); if(ridge) n = 1 - 2*Math.abs(n); out[y*NT + x] += n*amp; } };
  for(let o = 0, a = .5; o < 5; o++, a *= .52) oct(8 << o, a, noiseA, false);
  for(let o = 0, a = .5; o < 5; o++, a *= .5) oct(8 << o, a, noiseR, true);
}
function tile(t, x, y){ x = x - Math.floor(x/NT)*NT; y = y - Math.floor(y/NT)*NT; const i = x | 0, j = y | 0, a = x - i, b = y - j, i1 = (i + 1) & 255, j1 = (j + 1) & 255, m = i & 255, n = j & 255; return lerp(lerp(t[n*NT + m], t[n*NT + i1], a), lerp(t[j1*NT + m], t[j1*NT + i1], a), b); }

async function inflate(b64){ const s = atob(b64), a = new Uint8Array(s.length); for(let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
async function decode(g){
  const b = await inflate(g.d), n = g.n, N = n*n, q = new Uint16Array(N), H = new Float32Array(N);
  for(let i = 0; i < N; i++) q[i] = b[i] << 8 | b[N + i];
  for(let y = 1; y < n; y++) q[y*n] += q[(y - 1)*n];
  for(let y = 0; y < n; y++) for(let x = 1; x < n; x++) q[y*n + x] += q[y*n + x - 1];
  for(let i = 0; i < N; i++) H[i] = g.lo + q[i]*g.step;
  return {n, size: g.size, ox: g.ox, oz: g.oz, h: H};
}
function bilin(f, x, z){ const n = f.n; let u = ((x - f.ox)/f.size + .5)*n - .5, v = ((z - f.oz)/f.size + .5)*n - .5; u = clamp(u, 0, n - 1.001); v = clamp(v, 0, n - 1.001); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j*n + i, h = f.h; return (h[k]*(1 - a) + h[k + 1]*a)*(1 - b) + (h[k + n]*(1 - a) + h[k + n + 1]*a)*b; }
function edgeW(f, x, z){ return 1 - smooth(.88, .985, Math.max(Math.abs(x - f.ox), Math.abs(z - f.oz))/f.size*2); }
function refine(f){ // Catmull-Rom to twice the density
  const n = f.n, m = n*2, T = new Float32Array(m*n), O = new Float32Array(m*m), W = [[], []];
  [.75, .25].forEach((t, k) => { W[k] = [(-t + 2*t*t - t*t*t)/2, (2 - 5*t*t + 3*t*t*t)/2, (t + 4*t*t - 3*t*t*t)/2, (-t*t + t*t*t)/2]; });
  const c = i => i < 0 ? 0 : i > n - 1 ? n - 1 : i;
  for(let x = 0; x < m; x++){ const b = ((x + 1) >> 1) - 1, w = W[x & 1], i0 = c(b - 1), i1 = c(b), i2 = c(b + 1), i3 = c(b + 2); for(let y = 0; y < n; y++){ const r = y*n; T[y*m + x] = f.h[r + i0]*w[0] + f.h[r + i1]*w[1] + f.h[r + i2]*w[2] + f.h[r + i3]*w[3]; } }
  for(let y = 0; y < m; y++){ const b = ((y + 1) >> 1) - 1, w = W[y & 1], a0 = c(b - 1)*m, a1 = c(b)*m, a2 = c(b + 1)*m, a3 = c(b + 2)*m, r = y*m; for(let x = 0; x < m; x++) O[r + x] = T[a0 + x]*w[0] + T[a1 + x]*w[1] + T[a2 + x]*w[2] + T[a3 + x]*w[3]; }
  return {n: m, size: f.size, ox: f.ox, oz: f.oz, h: O};
}
// What a 4 m survey cannot see: ledges, gullies and hummocks. Added to the real shape, never in place of it.
function roughen(f, site, rivers){
  const n = f.n, h = f.h, px = f.size/n, keep = new Uint8Array(n*n), out = h.slice(), S = site.rough || {};
  for(const r of rivers) for(let i = 0; i < r.length - 1; i++) for(let t = 0; t < 1; t += .25){ const x = lerp(r[i][0], r[i + 1][0], t), z = lerp(r[i][1], r[i + 1][1], t), u = ((x - f.ox)/f.size + .5)*n | 0, v = ((z - f.oz)/f.size + .5)*n | 0, R = Math.ceil(9/px); for(let b = -R; b <= R; b++) for(let a = -R; a <= R; a++) if(a*a + b*b <= R*R){ const p = u + a, q = v + b; if(p >= 0 && q >= 0 && p < n && q < n) keep[q*n + p] = 1; } }
  const st = S.step || 9, te = S.terrace ?? .3, amp = S.amp ?? 1, hum = S.hum ?? .5;
  for(let y = 1; y < n - 1; y++) for(let x = 1; x < n - 1; x++){
    const k = y*n + x; let H = h[k]; if(keep[k] || H < .6) continue; const gx = (h[k + 1] - h[k - 1])/(2*px), gz = (h[k + n] - h[k - n])/(2*px), s = Math.hypot(gx, gz), rk = smooth(.5, 1.05, s), wx = f.ox + (x/n - .5)*f.size, wz = f.oz + (y/n - .5)*f.size;
    if(rk > .01){ const w = tile(noiseA, wx*1.1, wz*1.1); if(te > 0){ const q = (H + w*9)/st, fl = Math.floor(q), fr = q - fl; H += ((fl + smooth(.3, .7, fr)) - q)*st*te*rk; } H += rk*amp*((tile(noiseR, wx*1.6, wz*1.6) - .35)*3.4 + (tile(noiseR, wx*4.1 + 40, wz*4.1) - .35)*1.5); }
    if(H < 700) H += (1 - rk)*smooth(1, 5, H)*hum*(tile(noiseA, wx*3.6, wz*3.6)*1.1 + tile(noiseA, wx*.7, wz*.7)*.8);
    out[k] = H;
  }
  f.h = out;
}
// surface direction, shadow and sky openness, packed in one picture per grid
function shadeGrid(f, sun, parent, soft){
  const n = f.n, h = f.h, px = f.size/n, N = n*n, T = new Float32Array(N), D = new Uint8Array(N*4), sx = sun.x, sz = sun.z, l = Math.hypot(sx, sz), tan = sun.y/Math.max(l, 1e-4), ax = Math.abs(sx) >= Math.abs(sz), dm = (ax ? sz/Math.abs(sx) : sx/Math.abs(sz)) || 0, drop = px*Math.hypot(1, dm)*tan, dir = (ax ? sx : sz) > 0 ? 1 : -1, at = ax ? (i, j) => j*n + i : (i, j) => i*n + j;
  for(let s = 0; s < n; s++){ const i = dir > 0 ? n - 1 - s : s;
    for(let j = 0; j < n; j++){ const k = at(i, j); let t = -1e4;
      if(s > 0){ const q = j + dm, a = Math.floor(q), b = q - a; if(a >= 0 && a < n - 1){ const p = i + dir; t = T[at(p, a)]*(1 - b) + T[at(p, a + 1)]*b - drop; } else if(parent) t = parentTop(parent, f, ax ? i : j, ax ? j : i); }
      else if(parent) t = parentTop(parent, f, ax ? i : j, ax ? j : i);
      T[k] = t > h[k] ? t : h[k]; } }
  const blur = r => { const A = new Float32Array(N), B = new Float32Array(N), w = 1/(2*r + 1); for(let y = 0; y < n; y++){ let s = 0; const o = y*n; for(let x = -r; x <= r; x++) s += h[o + clamp(x, 0, n - 1)]; for(let x = 0; x < n; x++){ A[o + x] = s*w; s += h[o + Math.min(n - 1, x + r + 1)] - h[o + Math.max(0, x - r)]; } } for(let x = 0; x < n; x++){ let s = 0; for(let y = -r; y <= r; y++) s += A[clamp(y, 0, n - 1)*n + x]; for(let y = 0; y < n; y++){ B[y*n + x] = s*w; s += A[Math.min(n - 1, y + r + 1)*n + x] - A[Math.max(0, y - r)*n + x]; } } return B; };
  const b1 = blur(4), b2 = blur(18), k1 = .9/(4*px), k2 = 1.1/(18*px);
  for(let y = 0; y < n; y++) for(let x = 0; x < n; x++){ const k = y*n + x, a = h[k - (x > 0 ? 1 : 0)], b = h[k + (x < n - 1 ? 1 : 0)], c = h[k - (y > 0 ? n : 0)], d = h[k + (y < n - 1 ? n : 0)], gx = (a - b)/(2*px), gz = (c - d)/(2*px), q = 1/Math.sqrt(1 + gx*gx + gz*gz), o = k*4;
    D[o] = (gx*q*.5 + .5)*255; D[o + 1] = (gz*q*.5 + .5)*255; D[o + 2] = 255*(1 - smooth(0, soft, T[k] - h[k])); D[o + 3] = 255*clamp(1 - Math.max(0, b1[k] - h[k])*k1 - Math.max(0, b2[k] - h[k])*k2, .18, 1); }
  f.top = T; return D;
}
function parentTop(p, f, i, j){ const x = f.ox + ((i + .5)/f.n - .5)*f.size, z = f.oz + ((j + .5)/f.n - .5)*f.size; return bilin({n: p.n, size: p.size, ox: p.ox, oz: p.oz, h: p.top}, x, z); }

class Terrain {
  constructor(U, site, data, tex){
    this.site = site; this.U = U; this.tex = tex; this.data = data;
  }
  async build(step){
    const d = this.data, S = this.site, T = this.tex, v3 = a => new THREE.Vector3(...a); this.f2 = await decode(d.l2); this.f1 = refine(await decode(d.l1)); await step(.42); this.rivers = d.rivers || []; this.near = d.near;
    if(d.l0){ const f0 = refine(await decode(d.l0)); roughen(f0, S, this.rivers); if(S.sculpt) S.sculpt(f0); this.f0 = f0; } else this.f0 = {n: 2, size: 1, ox: 1e6, oz: 1e6, h: new Float32Array(4)};
    { const im = T.lake.image, c = document.createElement('canvas'); c.width = c.height = this.lw = im.width; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0); const q = x.getImageData(0, 0, im.width, im.width).data; this.lakeA = new Uint8Array(im.width*im.width); for(let i = 0; i < this.lakeA.length; i++) this.lakeA[i] = q[i*4]; if(d.rivs && d.rivs.length){ this.rivA = new Uint8Array(im.width*im.width); for(let i = 0; i < this.rivA.length; i++) this.rivA[i] = q[i*4 + 1]; } }
    this.road = new Road(d.road, S, this); this.cliffs(); this.stair(); this.road.bake(this.f1, 7, 34); if(d.l0) this.road.bake(this.f0, 3, 15); await step(.56);
    const FT = f => { const t = new THREE.DataTexture(f.h, f.n, f.n, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    const RT = f => { const t = new THREE.DataTexture(new Uint8Array(f.n*f.n*4), f.n, f.n, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; return t; };
    const V = f => new THREE.Vector4(f.ox, f.oz, f.size, f.n), half = THREE.DataUtils.toHalfFloat, m = 512, hf = new Uint16Array(m*m); for(let y = 0; y < m; y++) for(let x = 0; x < m; x++) hf[y*m + x] = half(this.base((x + .5)/m*16000 - 8000, (y + .5)/m*16000 - 8000));
    const HT = (a, n, f, w) => { const t = new THREE.DataTexture(a, n, n, f, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; if(w) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }; const nh = new Uint16Array(NT*NT); for(let i = 0; i < nh.length; i++) nh[i] = half(noiseA[i]);
    this.WN = 512; this.WS = 1024; this.win = new Uint16Array(this.WN*this.WN*2); this.h60 = half(60); for(let i = 0; i < this.win.length; i += 2) this.win[i] = this.h60; this.touched = []; const rW = HT(this.win, this.WN, THREE.RGFormat);
    const one = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); one.needsUpdate = true; this.hum = S.hum ?? .8;
    this.shadeTex = [RT(this.f0), RT(this.f1), RT(this.f2)];
    this.uniforms = Object.assign({}, this.U, {h0: {value: FT(this.f0)}, h1: {value: FT(this.f1)}, h2: {value: FT(this.f2)}, L0: {value: V(this.f0)}, L1: {value: V(this.f1)}, L2: {value: V(this.f2)}, uN: {value: 32}, uR0: {value: 150}, rW: {value: rW}, uW: {value: new THREE.Vector4(1e6, 1e6, this.WS, this.road.hw)}, tD: {value: HT(nh, NT, THREE.RedFormat, 1)}, uHum: {value: this.hum}, uRiv: {value: this.rivA ? 1 : 0}, uKeep: {value: S.keep || 0}, lakeT: {value: T.lake},
      n0: {value: this.shadeTex[0]}, n1: {value: this.shadeTex[1]}, n2: {value: this.shadeTex[2]}, near: {value: T.near}, wide: {value: T.wide}, mask: {value: T.mask || one}, flowT: {value: T.flow || one}, tM: {value: T.stack}, tR: {value: T.rock}, tW: {value: T.water}, hR: {value: HT(hf, m, THREE.RedFormat)},
      uRock: {value: v3(S.rock)}, uRoad: {value: v3([.1, .1, .1])}, uDeep: {value: v3(S.deep)}, uShal: {value: v3(S.shallow)}, uMoss: {value: S.moss ?? .5}, uStrata: {value: S.strata ?? .4}, uSandC: {value: v3(S.sand || [.05, .048, .046])}, uSandK: {value: S.sandK || 0}, uCalm: {value: v3(S.calm || [0, 0, 0])}, uChop: {value: S.chop ?? 1}, uSnow: {value: 1}, uRef: {value: 1}, uSea: {value: S.sea ? 1 : 0}, uWetS: {value: S.wet || 0}});
    this.mat = new THREE.ShaderMaterial({glslVersion: THREE.GLSL3, uniforms: this.uniforms, vertexShader: GL.terrainV, fragmentShader: GL.terrainF});
    this.setGrid(32); await step(.72);
  }
  // waterfalls beside the road: a shelf of higher land with a steep front edge, joined to the hill behind it
  cliffs(){ const R = this.road, f = this.f1, px = this.cp = f.size/f.n; for(const c of this.site.foss || []){ let [x, z] = c.at, b = 0, m = 1e18; for(let i = 0; i < R.n; i++){ const q = (R.x[i] - x)**2 + (R.z[i] - z)**2; if(q < m){ m = q; b = i; } } const l = Math.sqrt(m), d = [(R.x[b] - x)/l, (R.z[b] - z)/l], sd = [-d[1], d[0]], W = c.w*4.6; if(l < 62){ x -= d[0]*(62 - l); z -= d[1]*(62 - l); c.at = [x, z]; }
      c.d = d; c.sd = sd; c.W = W; c.edge = u => -Math.min(1.6, (u/(W*.9))**2)*11 + tile(noiseA, u*1.7 + c.h*9, 3)*7; const n = f.n, cx = (x - f.ox)/f.size*n + n/2, cz = (z - f.oz)/f.size*n + n/2, r = Math.ceil(300/px);
      for(let j = Math.max(1, cz - r | 0); j < Math.min(n - 1, cz + r); j++) for(let i = Math.max(1, cx - r | 0); i < Math.min(n - 1, cx + r); i++){ const wx = f.ox + ((i + .5)/n - .5)*f.size, wz = f.oz + ((j + .5)/n - .5)*f.size, t = -((wx - x)*d[0] + (wz - z)*d[1]), u = (wx - x)*sd[0] + (wz - z)*sd[1], e = c.edge(u), side = 1 - smooth(W*.45, W*1.9, Math.abs(u)); if(side <= 0 || t < e - 30 || t > 280) continue; let q = 1e18; for(let k = 0; k < R.n; k += 2){ const g = (R.x[k] - wx)**2 + (R.z[k] - wz)**2; if(g < q) q = g; } f.h[j*n + i] += (c.h*smooth(e, e + px, t)*(1 - smooth(60, 260, t))*side - 2.2*Math.exp(-(((t - e + 9)/10)**2) - (u/(W*.4))**2))*smooth(20, 46, Math.sqrt(q)); } } }
  // the great fall at Dynjandi: the survey smears a 100 m drop into a slope, so stand it up again
  stair(){ const o = this.site.tower; if(o && o.pad) each(this.f1, o.at[0], o.at[1], 90, (x, z, h) => { const d = Math.hypot(x - o.at[0], z - o.at[1]); return Math.max(h, lerp(o.pad, h, smooth(26, 80, d))); }); const r = (this.data.rivs || []).find(r => r.falls), q = this.site.veil; if(!r || !q) return; const f = this.f1, n = f.n, px = f.size/n, P = r.p, L = [0]; for(let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const old = P.map(p => bilin(f, p[0], p[1])), at = (A, t) => { let i = 0; while(i < L.length - 2 && L[i + 1] < t) i++; return lerp(A[i], A[i + 1], clamp((t - L[i])/(L[i + 1] - L[i]), 0, 1)); };
    const [t0, t1] = q.range, y0 = at(old, t0), y1 = at(old, t1), want = t => t < q.lip ? lerp(y0, q.top, smooth(t0, q.lip, t)) : t < q.foot ? lerp(q.top, y1 + 3, (t - q.lip)/(q.foot - q.lip)) : lerp(y1 + 3, y1, smooth(q.foot, t1, t)); r.L = L; r.at = t => { let i = 0; while(i < L.length - 2 && L[i + 1] < t) i++; const u = clamp((t - L[i])/(L[i + 1] - L[i]), 0, 1); return P[i].map((v, k) => lerp(v, P[i + 1][k], u)); };
    const a = r.at(t0), b = r.at(t1), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx/l, uz = dz/l, mx = (a[0] + b[0])/2, mz = (a[1] + b[1])/2; q.d = [ux, uz];
    each(f, mx, mz, 260, (x, z, h) => { const s = (x - a[0])*ux + (z - a[1])*uz, u = -(x - a[0])*uz + (z - a[1])*ux, t = t0 + s/l*(t1 - t0); if(t < t0 || t > t1) return h; const o = at(old, t) + (Math.abs(u) > 30 ? 0 : 0); return h + (want(t) - o)*(1 - smooth(75, 175, Math.abs(u))); }); }
  // a fine strip of road heights that follows the car
  window(cx, cz){
    const w = this.uniforms.uW.value, far = Math.hypot(cx - w.x, cz - w.y); if(far > 300){ this.job = null; const g = this.strip(cx, cz); let r; do r = g.next(); while(!r.done); this.fit(r.value); return; }
    if(!this.job && far > 80) this.job = this.strip(cx, cz); if(this.job){ const t = performance.now(); let r; do r = this.job.next(); while(!r.done && performance.now() - t < .8); if(r.done){ this.job = null; this.fit(r.value); } }
  }
  *strip(cx, cz){
    const N = this.WN, px = this.WS/N, X = Math.round(cx/px)*px, Z = Math.round(cz/px)*px, half = THREE.DataUtils.toHalfFloat, R = this.road, x0 = X - this.WS/2, z0 = Z - this.WS/2, D = new Float32Array(N*N).fill(60), H = new Float32Array(N*N), T = [], rad = 22, rc = Math.ceil(rad/px);
    for(let i = 0, q = 0; i < R.n - 1; i++){ const ax = R.x[i], az = R.z[i]; if(ax < x0 - rad || az < z0 - rad || ax > x0 + this.WS + rad || az > z0 + this.WS + rad || R.isBridge(i*4 + 2)) continue; if(++q % 6 === 0) yield; const dx = R.x[i + 1] - ax, dz = R.z[i + 1] - az, l2 = dx*dx + dz*dz, cu = (ax + dx/2 - x0)/px - .5 | 0, cv = (az + dz/2 - z0)/px - .5 | 0;
      for(let v = Math.max(0, cv - rc); v <= Math.min(N - 1, cv + rc); v++) for(let u = Math.max(0, cu - rc); u <= Math.min(N - 1, cu + rc); u++){ const x = x0 + (u + .5)*px, z = z0 + (v + .5)*px, t = clamp(((x - ax)*dx + (z - az)*dz)/l2, 0, 1), ex = x - ax - dx*t, ez = z - az - dz*t, d = Math.sqrt(ex*ex + ez*ez), k = v*N + u; if(d < D[k]){ if(D[k] === 60) T.push(k); D[k] = d; H[k] = R.y[i] + (R.y[i + 1] - R.y[i])*t; } } }
    const V = new Uint16Array(T.length*2); for(let j = 0; j < T.length; j++){ if(j % 700 === 699) yield; const k = T[j], u = k % N, v = (k/N) | 0; V[j*2] = half(D[k]); V[j*2 + 1] = half(H[k] - this.base(x0 + (u + .5)*px, z0 + (v + .5)*px)); } return {X, Z, T, V};
  }
  fit(r){ const A = this.win, w = this.uniforms.uW.value; for(const k of this.touched){ A[k*2] = this.h60; A[k*2 + 1] = 0; } for(let j = 0; j < r.T.length; j++){ const k = r.T[j]; A[k*2] = r.V[j*2]; A[k*2 + 1] = r.V[j*2 + 1]; } this.touched = r.T; w.x = r.X; w.y = r.Z; this.uniforms.rW.value.needsUpdate = true; }
  setGrid(N){
    const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for(let y = 0; y <= N; y++) for(let x = 0; x <= N; x++) P.push(x/N, y/N, 0); for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){ const a = y*(N + 1) + x, b = a + 1, c = a + N + 1, d = c + 1; if((x + y) & 1) I.push(a, c, b, b, c, d); else I.push(a, c, d, a, d, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.inst = new THREE.InstancedBufferAttribute(new Float32Array(4*700), 4); this.inst.setUsage(THREE.DynamicDrawUsage); g.setAttribute('inst', this.inst); g.instanceCount = 0;
    if(this.mesh){ this.mesh.geometry.dispose(); this.mesh.geometry = g; } else { this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; } this.uniforms.uN.value = N;
  }
  relight(sun){ const a = shadeGrid(this.f2, sun, null, 30), b = shadeGrid(this.f1, sun, this.f2, 6), c = this.f0.n > 2 ? shadeGrid(this.f0, sun, this.f1, 1.6) : new Uint8Array(16).fill(128); this.road.light(this); [c, b, a].forEach((D, i) => { this.shadeTex[i].image.data = D; this.shadeTex[i].needsUpdate = true; }); }
  base(x, z){ const e0 = edgeW(this.f0, x, z); if(e0 >= 1) return bilin(this.f0, x, z); const e1 = edgeW(this.f1, x, z); let h = 0; if(e1 < 1) h = bilin(this.f2, x, z); if(e1 > 0) h = lerp(h, bilin(this.f1, x, z), e1); if(e0 > 0) h = lerp(h, bilin(this.f0, x, z), e0); return h; }
  riv(x, z){ if(!this.rivA) return 0; const n = this.lw, A = this.rivA, u = ((x - this.near[0])/this.near[2] + .5)*n - .5, v = ((z - this.near[1])/this.near[2] + .5)*n - .5; if(u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return 0; const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j*n + i; return ((A[k]*(1 - a) + A[k + 1]*a)*(1 - b) + (A[k + n]*(1 - a) + A[k + n + 1]*a)*b)/255; }
  lake(x, z){ return this.rivA ? Math.max(this.lake0(x, z), this.riv(x, z)) : this.lake0(x, z); }
  lake0(x, z){ const n = this.lw, u = ((x - this.near[0])/this.near[2] + .5)*n | 0, v = ((z - this.near[1])/this.near[2] + .5)*n | 0; return u < 0 || v < 0 || u >= n || v >= n ? 0 : this.lakeA[v*n + u]/255; }
  height(x, z){ let h = this.base(x, z); const e0 = edgeW(this.f0, x, z), r = this.road.near(x, z), hw = this.road.hw, w = r ? 1 - smooth(hw + 5, hw + 17, r.a) : 0; let b = (tile(noiseA, x/70*NT, z/70*NT)*2.2 + tile(noiseA, x/19*NT, z/19*NT)*.75)*this.hum*(1 - e0)*smooth(1.2, 5, h)*(1 - this.lake0(x, z)); if(this.rivA){ const q = this.riv(x, z); if(q > 0) b = b*(1 - q) - q*.95; } return r ? lerp(h + b, r.h - .34 - clamp(r.a - hw - .6, 0, 4.2)*.24, w) : h + b; }
  floor(x, z){ const r = this.road.near(x, z); return r && r.a < r.w + .3 && !this.road.isBridge(r.s) ? r.h - r.b*r.d : this.height(x, z); }
  surface(x, z){ return Math.max(this.height(x, z), 0); }
  normal(x, z, e = 3){ const a = this.height(x - e, z) - this.height(x + e, z), b = this.height(x, z - e) - this.height(x, z + e), l = 1/Math.hypot(a, 2*e, b); return [a*l, 2*e*l, b*l]; }
  lit(x, z, y){ const f = edgeW(this.f0, x, z) > .5 ? this.f0 : this.f1, q = this._q || (this._q = {}); q.n = f.n; q.size = f.size; q.ox = f.ox; q.oz = f.oz; q.h = f.top; return 1 - smooth(0, 3, bilin(q, x, z) - y); }
  update(cam, fr){
    const A = this.inst.array, R0 = this.uniforms.uR0.value, cx = cam.position.x, cz = cam.position.z, sp = this._s || (this._s = new THREE.Sphere()); let k = 0; const self = this, L = this._l || (this._l = []);
    (function go(x, z, s, l){
      const dx = Math.max(x - cx, 0, cx - x - s), dz = Math.max(z - cz, 0, cz - z - s), d = Math.hypot(dx, dz);
      if(s < 9000){ const y = self.surface(x + s/2, z + s/2); sp.center.set(x + s/2, y, z + s/2); sp.radius = s*.75 + Math.min(760, s*.6 + 40); if(!fr.intersectsSphere(sp)) return; }
      if(l > 0 && d < R0*Math.pow(2, l - 1)){ const q = s/2; go(x, z, q, l - 1); go(x + q, z, q, l - 1); go(x, z + q, q, l - 1); go(x + q, z + q, q, l - 1); return; }
      if(k < 700){ const q = L[k] || (L[k] = [0, 0, 0, 0, 0]); q[0] = d; q[1] = x; q[2] = z; q[3] = s; q[4] = l; k++; }
    })(-32768, -32768, 65536, 10);
    // nearest first, so that hills hide what is behind them before it is drawn
    const O = this._o || (this._o = []); O.length = k; for(let i = 0; i < k; i++) O[i] = L[i]; O.sort((a, b) => a[0] - b[0]); for(let i = 0; i < k; i++){ const q = O[i]; A[i*4] = q[1]; A[i*4 + 1] = q[2]; A[i*4 + 2] = q[3]; A[i*4 + 3] = q[4]; }
    this.mesh.geometry.instanceCount = k; this.inst.needsUpdate = true; this.count = k;
  }
  dispose(){ this.mesh.geometry.dispose(); this.mat.dispose(); ['h0', 'h1', 'h2', 'hR', 'n0', 'n1', 'n2', 'near', 'wide', 'mask', 'flowT', 'lakeT', 'rW', 'tD'].forEach(k => this.uniforms[k].value.dispose()); }
}
