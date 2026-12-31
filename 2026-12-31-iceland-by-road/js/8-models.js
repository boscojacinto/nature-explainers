'use strict';
// Modelled things: one mesh each, with a material number and baked soft shading per point.
GL.partV = GL.common + `in float mat, ao; out vec3 vP, vN, vL, vS; flat out int vM; out float vA; uniform float uBig;
void main(){ vL = position; vA = ao; vM = int(mat + .5); vec4 p = modelMatrix*vec4(position*uBig, 1.); vP = p.xyz; vN = mat3(modelMatrix)*normal; vS = normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position*uBig, 1.); }`;
GL.partF = GL.common + `in vec3 vP, vN, vL, vS; flat in int vM; in float vA; out vec4 o; uniform vec3 uCol, uCol2, uRoof, uDirt, uGrd; uniform float uShade, uSpat, uHd, uTl, uBr, uBr2, uTyre;
// colour, then roughness, metal, clear coat
void look(int m, out vec3 c, out vec3 k){
  c = uCol; k = vec3(.42, 0., 1.);
  if(m == 1){ c = uRoof; k = vec3(.40, 0., .8); } else if(m == 2){ c = vec3(.021, .022, .024); k = vec3(.55, 0., 0.); } else if(m == 3){ c = vec3(.018, .018, .019); k = vec3(.82, 0., 0.); }
  else if(m == 4){ c = vec3(.42, .43, .44); k = vec3(.34, .85, 0.); } else if(m == 5){ c = vec3(.006, .008, .009); k = vec3(.04, 0., 1.6); } else if(m == 6){ c = vec3(.55, .56, .58); k = vec3(.08, .6, 1.); } else if(m == 7){ c = vec3(.30, .008, .006); k = vec3(.10, 0., 1.); }
  else if(m == 8){ c = vec3(.62, .20, .01); k = vec3(.10, 0., 1.); } else if(m == 9){ c = vec3(.24, .006, .005); k = vec3(.10, 0., 1.); } else if(m == 10){ c = vec3(.55, .56, .57); k = vec3(.10, .5, 1.); } else if(m == 11){ c = vec3(.66, .66, .64); k = vec3(.45, 0., .3); }
  else if(m == 12){ c = vec3(.56, .10, .012); k = vec3(.45, 0., .2); } else if(m == 13){ c = vec3(.050, .052, .056); k = vec3(.46, .35, 0.); } else if(m == 14){ c = vec3(.007); k = vec3(.9, 0., 0.); } else if(m == 15){ c = vec3(.70, .71, .72); k = vec3(.10, 1., 0.); }
  else if(m == 16){ c = vec3(.50, .33, .02); k = vec3(.40, 0., .4); } else if(m == 17){ c = vec3(.050, .062, .040); k = vec3(.95, 0., 0.); } else if(m == 18){ c = vec3(.6); k = vec3(.2, 0., .5); } else if(m == 19){ c = uCol2; k = vec3(.50, .3, 0.); }
}
void main(){
  vec3 c, k; look(vM, c, k); vec3 n = normalize(vN), V = normalize(uCam - vP); float rough = k.x, metal = k.y, clear = k.z;
  // road film: heavy low down and behind the wheels, thin on top
  float n1 = texture(tN, vL.zy*vec2(.55, .9) + vL.x*.31).b, n2 = texture(tN, vec2(vL.z*2.7 + vL.x, vL.y*3.1)).r; float low = smoothstep(1.30, .45, vL.y + (n1 - .5)*.7), film = sat(low*.95 + .07 + (n2 - .5)*.35*low)*uSpat; film *= vM == 5 ? .10 : vM > 5 && vM < 11 ? .25 : vM == 3 ? .45 : 1.; if(uTyre > .5) film = uSpat*sat(.25 + n2*.6);
  c = mix(c, uDirt, film*.82); rough = mix(rough, .92, film); clear *= 1. - film; metal *= 1. - film;
  if(uWin > .01 && uTyre < .5){ float cap = smoothstep(.55, .86, n.y + (n1 - .5)*.5)*smoothstep(1.35, 1.5, vL.y)*(vM == 5 ? 0. : 1.)*uWin*.92; cap *= smoothstep(.25, .6, vA + n2*.3); c = mix(c, vec3(.80, .84, .90), cap); rough = mix(rough, .95, cap); clear *= 1. - cap; metal *= 1. - cap; }
  float nv = max(dot(n, V), .001), nl = max(dot(n, uSun), 0.), sh = nl > 0. ? uShade*cloudShade(vP.xz + uSun.xz/max(uSun.y, .12)*900.)*sunSh(vP, n) : 0., ao = vA*vA*.55 + vA*.45;
  vec3 f0 = mix(vec3(.04), c, metal), df = c*(1. - metal); vec3 up = uAmb*(.42 + .58*n.y) + uGrd*(uAmb*.8 + uSunC*max(uSun.y, .05)*uShade*.7)*(.5 - .5*n.y);
  vec3 L = df*(uSunC*nl*sh + up*ao + lamps(vP, n)*.5);
  vec3 R = reflect(-V, n), H = normalize(V + uSun); float nh = max(dot(n, H), 0.), a = rough*rough, a2 = a*a, d = nh*nh*(a2 - 1.) + 1.; float D = a2/(3.1416*d*d), G = .25/mix(nl*nv + .02, nl + nv, a + .15);
  vec3 F = f0 + (max(vec3(1. - rough), f0) - f0)*pow(1. - nv, 5.); float hz = smoothstep(-.16 - rough*.4, .05 + rough*.4, R.y), occ = sat(ao*1.25);
  vec3 grd = uGrd*(uAmb*.75 + uSunC*max(uSun.y, .05)*uShade*.8); vec3 sk = skyL(normalize(vec3(R.x, max(R.y, .015), R.z)), 1. + rough*6.) + aurora(R)*.7; float hills = smoothstep(.17, .10, R.y + (texture(tN, R.xz*.21).r - .5)*.10); vec3 env = mix(grd, mix(sk, grd*.8 + sk*.18, hills*.75), hz);
  L += env*F*occ*(1. - rough*.45) + uSunC*sh*nl*min(D*G, 6.)*F;
  if(clear > 0.){ float fc = (.04 + .96*pow(1. - nv, 5.))*min(clear, 1.)*(clear > 1.3 ? 1.35 : 1.); vec3 s0 = skyL(normalize(vec3(R.x, max(R.y, .015), R.z)), vM == 5 ? 1.6 : .6) + aurora(R); if(vM == 5) s0 = s0/(1. + max(s0.r, s0.g)*.45); vec3 e0 = mix(grd*.8, mix(s0, grd*.7 + s0*.12, hills*.85), smoothstep(-.03, .02, R.y)); L = L*(1. - fc) + e0*fc*occ + uSunC*sh*pow(nh, 900.)*7.*min(clear, 1.)*step(.001, nl); }
  if(vM == 6) L += vec3(1., .93, .80)*uHd*(.6 + 2.4*pow(max(dot(n, V), 0.), 4.)); else if(vM == 18) L += vec3(.85, .93, 1.)*(.5 + uHd*1.1); else if(vM == 7) L += vec3(1., .035, .02)*(uTl*.55 + uBr*2.2); else if(vM == 9) L += vec3(1., .05, .03)*uBr*3.; else if(vM == 10) L += vec3(1., .90, .70)*uBr2*3.;
  if(vM == 11){ vec2 q = vL.xy*vec2(1., 1.); float z = step(vS.z, 0.); L *= .97; }
  float mx = max(L.r, max(L.g, L.b)); if(mx > .85) L *= (.85 + (mx - .85)*.42)/mx; // keep paint its own colour in strong low sun
  o = vec4(finish(haze(L, vP)), 1.);
}`;
const MODEL = {};
async function loadModel(name, src){ // packed: x y z, normal, material, shade, then steps between corners
  const b = await inflate(src.d), v = src.v, m = src.i, g = new THREE.BufferGeometry(), u16 = o => b[o] | b[o + 1] << 8, P = new Float32Array(v*3), N = new Float32Array(v*3), A = new Float32Array(v), K = new Float32Array(v); let o = 0;
  for(let a = 0; a < 3; a++) for(let i = 0; i < v; i++, o += 2) P[i*3 + a] = (u16(o) << 16 >> 16)/4000; for(let a = 0; a < 3; a++) for(let i = 0; i < v; i++, o++) N[i*3 + a] = (b[o] << 24 >> 24)/127; for(let i = 0; i < v; i++, o++) K[i] = b[o]; for(let i = 0; i < v; i++, o++) A[i] = b[o]/255;
  const I = new Uint32Array(m); let k = 0; const h = o + m*2; for(let i = 0; i < m; i++){ const d = u16(o + i*2) | b[h + i] << 16; k += d << 8 >> 8; I[i] = k; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('mat', new THREE.BufferAttribute(K, 1)); g.setAttribute('ao', new THREE.BufferAttribute(A, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); return MODEL[name] = g;
}
function partMat(W, col, o = {}){ const S = W.site, v3 = a => new THREE.Vector3(...a), gr = S.gravel, rd = S.sand && S.sandK; return new THREE.ShaderMaterial({glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: Object.assign({}, W.U, W.car, {uCol: {value: v3(col)}, uCol2: {value: v3(o.col2 || [.034, .036, .040])}, uRoof: {value: v3(o.roof || [.60, .60, .58])}, uSpat: {value: o.dirt ?? (gr ? .85 : .5)}, uTyre: {value: o.tyre || 0}, uBig: {value: 1}, uHd: {value: 1}, uTl: {value: 1}, uBr: {value: 0}, uBr2: {value: 0}, uShade: {value: 1}}), vertexShader: GL.partV, fragmentShader: GL.partF}); }
// the plain copy that only the sun sees
let castMat = null; function castOnly(name){ castMat = castMat || new THREE.ShaderMaterial({glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: `void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`, fragmentShader: `out vec4 o; void main(){ o = vec4(1.); }`}); const m = new THREE.Mesh(MODEL[name], castMat); m.layers.set(1); m.frustumCulled = false; m.userData.cast = 1; return m; }
