'use strict';
// Shared GLSL: light, sky, haze and tone. Every material on the page uses these, so everything sits in the same air.
const GL = {};
GL.common = `
uniform vec3 uSun, uSunC, uZen, uHor, uGlow, uAmb, uGnd, uCam;
uniform float uT, uFog, uExp, uNight, uCloud, uAur, uWin, uHI, uPink, uDrift;
uniform vec3 uHL, uHD, uNr; uniform float uLift;
uniform vec2 uWind;
uniform sampler2D tN;
float sat(float x){ return clamp(x, 0., 1.); }
vec3 lin(vec3 c){ return c*c*(c*.305306 + .682171) + c*.012522; }
// satellite colour, graded down to what the ground really reflects
vec3 albedo(vec3 t){ vec3 c = lin(t); float l = dot(c, vec3(.3, .55, .15)), w = smoothstep(.30, .50, min(c.r, min(c.g, c.b))); c = mix(vec3(l), c, .82); return mix(vec3(l), c, mix(1., .30, uLift - 1.))*uLift*mix(.80/(1. + l*3.2), 1., w); }
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(uHor, uZen, 1. - pow(1. - min(y, 1.), 3.2));
  float s2 = s*s, s8 = s2*s2*s2*s2;
  c += uGlow*(s8*.35*(1. - y*.6) + pow(s, 60.)*.6);
  return c;
}
// curtains of light: bands of stretched noise, stacked upwards and coloured by height
vec3 aurora(vec3 d){
  if(uAur < .01 || d.y < .02) return vec3(0.);
  vec3 c = vec3(0.); float fall = smoothstep(.02, .2, d.y);
  for(int i = 0; i < 16; i++){
    float f = float(i)/16.; vec2 p = d.xz/(d.y + .28)*(1. + f*.55);
    float w = texture(tN, p*.045 + vec2(uT*.0011, 0.)).r;
    float b = texture(tN, vec2(p.x*.16 + w*.55, p.y*.05 - uT*.0016)).g;
    float ray = .55 + .45*texture(tN, vec2(p.x*1.5 + w*2., .3 + uT*.004)).r;
    float v = smoothstep(.6, .98, b)*ray;
    vec3 k = mix(vec3(.10, 1., .42), mix(vec3(.12,.55,.75), vec3(.75, .16, .62), sat(f*1.7 - .7)), smoothstep(.15, .75, f));
    c += k*v*exp(-f*2.4);
  }
  return c*fall*.17*uAur;
}
vec3 stars(vec3 d){
  vec3 q = floor(d*190.); float h = fract(sin(dot(q, vec3(12.99, 78.23, 37.72)))*43758.55);
  vec3 r = fract(d*190.) - .5; return vec3(.8, .88, 1.)*smoothstep(.9972, 1., h)*smoothstep(.4, .05, length(r))*sat(d.y*5.);
}
float cloudAt(vec2 p){ vec2 u = p/9500. + uWind*uT*.0000022; return texture(tN, u).r*.62 + texture(tN, u*3.3 + .2).b*.27 + texture(tN, u*9.7).b*.11; }
float cloudShade(vec2 p){ float n = cloudAt(p); return 1. - .72*smoothstep(1. - uCloud, 1.22 - uCloud, n)*step(.02, uCloud); }
vec3 haze(vec3 c, vec3 wp){
  vec3 v = wp - uCam; float d = length(v); vec3 r = v/d; const float b = 1./1100.;
  float e0 = exp(-max(uCam.y, 0.)*b), k = r.y*b; float od = abs(k*d) < .002 ? e0*d : e0*(1. - exp(-k*d))/k;
  float f = 1. - exp(-uFog*od);
  return mix(c, skyBase(normalize(vec3(r.x, max(r.y, 0.)*.5 + .02, r.z))), f);
}
// two dipped headlamps, treated as one beam with a flat top edge
vec3 lamps(vec3 p, vec3 n){ if(uHI < .01) return vec3(0.); vec3 v = p - uHL; float d = length(v); v /= d; float c = dot(v, uHD); vec3 sd = normalize(vec3(-uHD.z, 0., uHD.x)); float sx = dot(v, sd), sy = v.y - uHD.y; float b = smoothstep(.60, .97, c)*smoothstep(.09, -.02, sy)*(.35 + .65*exp(-sx*sx*5.)); return vec3(1., .90, .74)*uHI*b*max(dot(n, -v)*.85 + .15, 0.)*22./(16. + d*d*.055); }
// loose snow blowing low over the ground
float drifting(vec2 p){ if(uDrift < .01) return 0.; vec2 w = normalize(uWind + 1e-4), q = vec2(dot(p, w), dot(p, vec2(-w.y, w.x))); float a = texture(tN, vec2(q.x*.009 - uT*.075, q.y*.055)).b, b = texture(tN, vec2(q.x*.021 - uT*.13, q.y*.13 + .4)).r, g = texture(tN, vec2(q.x*.0016 - uT*.012, q.y*.003)).r; return smoothstep(.50, .78, a*.55 + b*.45 + (g - .5)*.6)*uDrift; }
vec3 finish(vec3 c){ c *= uExp; c = (c*(2.51*c + .03))/(c*(2.43*c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1./2.2)); }
`;
GL.heights = `
uniform highp sampler2D h0, h1, h2; uniform vec4 L0, L1, L2;
float hs(highp sampler2D t, vec4 L, vec2 p){
  vec2 u = clamp(((p - L.xy)/L.z + .5)*L.w - .5, vec2(0.), vec2(L.w - 1.001)); ivec2 i = ivec2(u); vec2 f = u - vec2(i);
  return mix(mix(texelFetch(t, i, 0).r, texelFetch(t, i + ivec2(1,0), 0).r, f.x), mix(texelFetch(t, i + ivec2(0,1), 0).r, texelFetch(t, i + ivec2(1,1), 0).r, f.x), f.y);
}
float edge(vec2 p, vec4 L){ vec2 q = abs(p - L.xy)/L.z*2.; return 1. - smoothstep(.88, .985, max(q.x, q.y)); }
uniform sampler2D rW, tD, lakeT; uniform vec4 uW; uniform float uHum;
vec2 rwin(vec2 p){ vec2 u = (p - uW.xy)/uW.z + .5; if(min(u.x, u.y) < .003 || max(u.x, u.y) > .997) return vec2(60., 0.); return textureLod(rW, u, 0.).rg; }
float ground(vec2 p){
  float e0 = edge(p, L0), e1 = edge(p, L1), h = 0.;
  if(e1 < 1.) h = hs(h2, L2, p);
  if(e1 > 0.) h = mix(h, hs(h1, L1, p), e1);
  if(e0 > 0.) h = mix(h, hs(h0, L0, p), e0);
  if(e1 <= 0.) return h;
  vec2 r = rwin(p); float w = 1. - smoothstep(uW.w + 2.5, uW.w + 15., r.x), lk = textureLod(lakeT, (p - uNr.xy)/uNr.z + .5, 0.).r;
  float b = (textureLod(tD, p/70. + .5/256., 0.).r*2.2 + textureLod(tD, p/19. + .5/256., 0.).r*.75)*uHum*(1. - e0)*smoothstep(1.2, 5., h)*(1. - lk);
  return h + b*(1. - w) + w*r.y - .34*(1. - smoothstep(uW.w + 1., uW.w + 3.4, r.x));
}`;
GL.terrainV = GL.common + GL.heights + `
in vec4 inst; uniform float uN, uR0; out vec3 vP, vNn; out float vH, vRd;
void main(){
  vec2 g = position.xy, w = inst.xy + g*inst.z; float R = uR0*exp2(inst.w), d = distance(w, uCam.xz), m = clamp((d - R*.7)/(R*.27), 0., 1.);
  g -= fract(g*uN*.5)*2./uN*m; w = inst.xy + g*inst.z;
  float h = ground(w); vH = h; vP = vec3(w.x, max(h, 0.), w.y); vRd = rwin(w).x; vNn = vec3(0.); if(inst.w < 2.5){ const float e = 1.6; vNn = normalize(vec3(h - ground(w + vec2(e, 0.)), e, h - ground(w + vec2(0., e))))*(1. - smoothstep(180., 420., d)); }
  gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.);
}`;
GL.water = `
uniform sampler2D tW, near, wide; uniform highp sampler2D hR; uniform vec3 uDeep, uShal; uniform float uRef, uSea, uChop;
// what the water mirrors: sky first, then the hills found by walking the reflected ray over the height map
vec3 mirror(vec3 p, vec3 r){
  vec3 c = skyBase(r) + aurora(r);
  float n = cloudAt(p.xz + r.xz/max(r.y, .06)*1500.); c = mix(c, uSunC*.13 + uAmb*.75, .5*smoothstep(1.02 - uCloud, 1.3 - uCloud, n)*step(.02, uCloud));
  if(uRef > .5){
    float t = 14.;
    for(int i = 0; i < 15; i++){
      vec3 q = p + r*t; vec2 u = q.xz/16000. + .5; if(max(abs(q.x), abs(q.z)) > 7900.) break;
      float h = texture(hR, u).r;
      if(h > q.y + .4){ vec2 nu = (q.xz - uNr.xy)/uNr.z + .5; vec3 a = max(abs(nu.x - .5), abs(nu.y - .5)) < .49 ? texture(near, nu).rgb : texture(wide, q.xz/64000. + .5).rgb;
        float g = texture(hR, u + uSun.xz/512.).r - h; c = haze(mix(albedo(a), vec3(.62, .68, .76), uWin*.6)*(uAmb*.9 + uSunC*.42*sat(uSun.y*2. - g/31. + .35)), q); break; }
      t *= 1.42;
    }
  }
  return c;
}
vec3 waterCol(vec3 p, float depth, vec2 flow, float riv, vec3 bed, float shade){
  vec3 V = normalize(uCam - p); float dist = length(uCam - p); vec2 a, b, c2;
  if(riv > .5){ vec2 q = vec2(dot(p.xz, flow), dot(p.xz, vec2(-flow.y, flow.x))); a = texture(tW, vec2(q.x*.021 - uT*.055, q.y*.09)).xy; b = texture(tW, vec2(q.x*.055 - uT*.12, q.y*.21 + .3)).xy; c2 = b; vec2 s = (a + b - 1.); s = flow*s.x + vec2(-flow.y, flow.x)*s.y; a = s*.5 + .5; b = a; }
  else { a = texture(tW, p.xz*.013 + uWind*uT*.0045).xy; b = texture(tW, p.zx*.047 - uWind.yx*uT*.013).xy; c2 = texture(tW, p.xz*.21 + uWind*uT*.05).xy; }
  float far = exp(-dist/900.), calm = mix(.32, uChop, uSea)*(.45 + 1.1*texture(tN, p.xz/760. + uWind*uT*.0006).r);
  vec2 s = ((a - .5)*1.1 + (b - .5)*.9 + (c2 - .5)*.5*exp(-dist/90.))*calm*mix(.35, 1., far)*(riv > .5 ? .55 : .62);
  vec3 N = normalize(vec3(s.x, 1., s.y)); vec3 R = reflect(-V, N); R.y = abs(R.y) + .003; R = normalize(R);
  float nv = max(dot(N, V), 0.), F = .02 + .98*pow(1. - nv, 5.); F = min(F, .92);
  vec3 body = mix(uShal, uDeep, 1. - exp(-depth*.28)); body *= (uAmb*1.15 + uSunC*.42*max(uSun.y, .05)*shade);
  body = mix(body, bed*(uAmb + uSunC*uSun.y*shade*.8)*.55, exp(-depth*(riv > .5 ? 1.5 : .95)));
  vec3 c = mix(body, mirror(p, R), F);
  vec3 H = normalize(V + uSun); float sp = pow(max(dot(N, H), 0.), mix(260., 900., far)); c += uSunC*sp*shade*mix(2.2, 5., far)*step(.0, uSun.y);
  return c;
}`;
GL.terrainF = GL.common + GL.water + `
in vec3 vP, vNn; in float vH, vRd; out vec4 o;
uniform sampler2D lakeT, n0, n1, n2, mask, flowT, tG, tR, tS; uniform vec4 L0; uniform vec3 uRock, uRoad; uniform float uMoss, uStrata, uSnow, uWetS; uniform vec3 uSandC, uCalm; uniform float uSandK;
float edge0(vec2 p){ vec2 q = abs(p - L0.xy)/L0.z*2.; return 1. - smoothstep(.88, .985, max(q.x, q.y)); }
void main(){
  vec2 p = vP.xz; float dist = length(uCam - vP), e0 = edge0(p); vec2 q1 = abs(p)/8000.; float e1 = 1. - smoothstep(.9, .985, max(q1.x, q1.y)); vec2 qn = abs(p - uNr.xy)/(uNr.z*.5); float en = 1. - smoothstep(.86, .99, max(qn.x, qn.y));
  vec2 u0 = (p - L0.xy)/L0.z + .5;
  vec4 N = texture(n2, p/64000. + .5); if(e1 > 0.) N = mix(N, texture(n1, p/16000. + .5), e1); if(e0 > 0.) N = mix(N, texture(n0, u0), e0);
  vec3 n = vec3(N.x*2. - 1., 0., N.y*2. - 1.); n.y = sqrt(max(.02, 1. - dot(n.xz, n.xz))); { float k = length(vNn); if(k > .01) n = normalize(mix(n, vNn/k, k*(1. - e0*smoothstep(12., 24., vRd)))); } float shade = N.z, ao = N.w; shade *= cloudShade(p + uSun.xz/max(uSun.y, .12)*900.);
  vec3 sa = albedo(en > 0. ? mix(texture(wide, p/64000. + .5).rgb, texture(near, (p - uNr.xy)/uNr.z + .5).rgb, en) : texture(wide, p/64000. + .5).rgb);
  vec3 M = e0 > .5 ? texture(mask, u0).rgb : vec3(0.);
  // a swash that runs up the sand and drains back
  float swell = uSea > .5 ? .22 + .30*sin(uT*.55 + texture(tN, p/420.).r*9.) : .03;
  bool sea = vH < (e1 > .5 ? swell : 0.) && vRd > 9.;
  vec3 c;
  float rockW = smoothstep(.20, .40, 1. - n.y + (texture(tN, p/90.).r - .5)*.16);
  float lw = texture(tN, p/420.).r*1.7 + texture(tN, p/61.).r*.5, ly = vP.y/21. + lw, lf = fract(ly), lr = texture(tN, vec2(floor(ly)*.137, dot(p, vec2(.0016, .0012)))).b; float led = smoothstep(.55, .72, lf)*smoothstep(1., .90, lf)*smoothstep(.34, .52, lr)*smoothstep(.07, .22, 1. - n.y)*uStrata; rockW = max(rockW, led*.92);
  if(sea){
    float depth = max(swell - vH, 0.); c = waterCol(vP, depth*(uSea > .5 ? 1.6 : 1.1), vec2(1., 0.), 0., sa*.7 + .01, mix(1., shade, .75));
    if(uSea > .5){
      float z = smoothstep(6.5, .0, depth), nz = texture(tN, p/38. + uWind*uT*.012).b, nf = texture(tN, p/9. - uT*.01).b;
      float ph = depth*1.05 + uT*.62 + texture(tN, p/260.).r*7.; float br = pow(.5 + .5*sin(ph), 7.)*z; float fo = sat(br*1.7*smoothstep(.32, .62, nz) + smoothstep(.55, 0., depth)*(.55 + .6*nz)); fo *= smoothstep(.22, .55, nf + fo*.35); if(uCalm.z > 1.) fo *= smoothstep(.72, 1.1, length(p - uCalm.xy)/uCalm.z)*.92 + .08;
      c = mix(c, vec3(.80, .86, .89)*(uAmb*1.05 + uSunC*.55*max(uSun.y, .1)*shade), sat(fo)*.93);
    }
  } else {
    float g = sat((sa.g - max(sa.r*.93, sa.b*1.05))*42. + .25), lum = dot(sa, vec3(.3, .5, .2)), snow = smoothstep(.34, .52, min(sa.r, min(sa.g, sa.b)))*uSnow; float gd = sa.g - sa.r; if(uSandK > 0.) { float lo = smoothstep(14., 8., vH); g = mix(g, max(g*smoothstep(.0, .012, gd), smoothstep(.004, .03, gd)*.9)*mix(1., smoothstep(.20, .11, lum), smoothstep(7., 4., vH)), lo); }
    float nd = exp(-dist/260.), md = exp(-dist/1700.), fd = exp(-dist/6500.);
    if(uSea > .5){ float b = smoothstep(9., 3., vH)*(1. - g); if(uSandK > 0.) b *= max(smoothstep(.004, -.03, gd), smoothstep(.11, .20, lum)); sa = mix(sa, uSandC*(.8 + .5*texture(tN, p/55.).b)*mix(1., clamp(dot(sa, vec3(.3, .5, .2))*3.4, .34, 1.35), uSandK), b*.88); }
    vec3 dg = texture(tG, p/2.7).rgb, dg2 = texture(tG, p/19. + .37).rgb, ds = texture(tS, p/3.6).rgb, ds2 = texture(tS, p/31.).rgb;
    // triplanar rock on anything steep
    vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vP/11.; vec3 rx = texture(tR, q.zy).rgb, rz = texture(tR, q.xy).rgb, ry = texture(tR, q.xz).rgb; vec3 rk = rx*w.x + rz*w.z + ry*w.y;
    vec3 q2 = vP/67.; vec3 rk2 = texture(tR, q2.zy).rgb*w.x + texture(tR, q2.xy).rgb*w.z + texture(tR, q2.xz).rgb*w.y;
    vec2 dn = vec2(0.); float dl;
    vec3 grass = sa*mix(vec3(1.), vec3(1.05, 1.08, .8), g); float gl = mix(.5, dg.r, nd)*.62 + dg2.r*.62; grass *= .34 + gl*1.18;
    vec3 dg3 = texture(tG, p/83. + .11).rgb, dr3 = texture(tR, p/210. + .4).rgb; float br = texture(tN, p/270. + .3).b; grass *= .66 + dg3.r*.68; grass = mix(grass, grass*vec3(1.22, .90, .66), smoothstep(.45, .8, br)*.55); grass = mix(grass, uRock*(.6 + dg2.r*.9), smoothstep(.60, .30, dr3.r + n.y*.12)*.42*smoothstep(.02, .14, 1. - n.y));
    vec3 sand = sa*(.52 + (mix(.5, ds.r, nd)*.55 + ds2.r*.5)*.95);
    vec3 base = mix(sand, grass, g); dn = mix((ds.gb - .5)*.8*nd + (ds2.gb - .5)*.5*md, (dg.gb - .5)*1.15*nd + (dg2.gb - .5)*.95*md, g); dn += ((dg3.gb - .5)*.85 + (dr3.gb - .5)*.75)*fd*smoothstep(.0, .12, 1. - n.y);
    float bands = texture(tN, vec2(vP.y/46., .13) + p/2600.).r; vec3 rock = mix(uRock*(.75 + bands*.55), sa*.9, .42); rock *= .26 + (rk.r*.62 + rk2.r*.72)*1.12;
    float mossy = smoothstep(5., 18., vH)*smoothstep(.40, .70, rk2.r*.55 + n.y*.62 + (texture(tN, p/140. + vP.y/90.).b - .5)*.5)*uMoss; rock = mix(rock, vec3(.062, .082, .026)*(.55 + dg2.r*.95), mossy);
    rock *= 1. - led*.62; base *= 1. + .22*smoothstep(.93, .99, lf)*smoothstep(.12, .25, 1. - n.y)*uStrata;
    base = mix(base, rock, rockW); vec2 dr = (rk.gb - .5)*1.5*mix(.25, 1., nd) + (rk2.gb - .5)*1.5*md; dn = mix(dn, dr, rockW);
    if(false){ float t = smoothstep(.25, .7, M.g); vec3 rd = uRoad*(.8 + ds.r*.4); base = mix(base, rd, t); dn *= 1. - t*.7; }
    float wet = (e0 > 0. && uSea > .5) ? smoothstep(1.5, .15, vH) : 0.; wet = max(wet, smoothstep(.02, .5, M.r)*.8); base *= 1. - wet*.55; base = mix(base, vec3(.78, .84, .9)*(.86 + dg2.r*.2), snow*(1. - rockW*.45));
    float win = 0.;
    if(uWin > .01){
      float drift = texture(tN, p/74.).r, drift2 = texture(tN, p/13.).r; float dny = 1./sqrt(1. + dot(dn, dn)*1.6);
      win = smoothstep(.60, .80, n.y*dny + (drift - .5)*.42 + (drift2 - .5)*.20)*(uSea > .5 ? smoothstep(.9, 2.4, vH + drift2*1.4) : 1.); win *= 1. - .55*smoothstep(.25, .7, M.g); win *= 1. - smoothstep(.02, .3, M.r); win *= mix(1., .55 + .45*smoothstep(.3, .62, drift + dg2.r*.25), g*.8); win *= uWin;
      vec3 sc = vec3(.80, .84, .90)*(.90 + ds2.r*.10 + (ds.r - .5)*.10*nd); base = mix(base*mix(1., .72, uWin), sc, win); dn = mix(dn, (ds2.gb - .5)*.30*md + (ds.gb - .5)*.14*nd, win); wet *= 1. - win;
    }
    n = normalize(n + vec3(dn.x, 0., dn.y)*(1. - snow*.7)*.9);
    vec3 V = normalize(uCam - vP); float nl = max(dot(n, uSun), 0.);
    { float dv = drifting(p)*(.35 + .65*win); base = mix(base, vec3(.80, .84, .90), dv*.5); } c = base*(lamps(vP, n) + uSunC*nl*shade + uAmb*(.42 + .58*n.y)*ao + uGnd*(.5 - .5*n.y)*ao);
    // low light through grass and a sheen on wet sand
    c += uSunC*win*pow(max(dot(-V, uSun), 0.), 5.)*.10*shade; c += grass*g*(1. - win)*(1. - rockW)*uSunC*pow(max(dot(-V, uSun), 0.), 4.)*.35*shade;
    float sh = max(wet, uWetS*(1. - win)*(1. - g)*(1. - rockW)*smoothstep(.42, .7, texture(tN, p/310.).r)); if(sh > .02){ vec3 R = reflect(-V, normalize(mix(n, vec3(0., 1., 0.), .75))); R.y = abs(R.y); float F = .03 + .8*pow(1. - max(dot(n, V), 0.), 5.); c = mix(c, skyBase(R) + aurora(R)*.7 + uSunC*pow(max(dot(R, uSun), 0.), 90.)*.6*shade, F*sh*.75); }
    if(M.r > .3){
      vec2 fl = texture(flowT, u0).rg*2. - 1.; fl = length(fl) > .15 ? normalize(fl) : vec2(1., 0.);
      float ed = smoothstep(.3, .62, M.r + (texture(tN, p/7.).r - .5)*.3), dp = smoothstep(.45, 1., M.r)*1.1; vec3 wc = waterCol(vP + vec3(0., .1, 0.), dp, fl, 1., base*1.4, shade);
      vec2 k = vec2(dot(p, fl), dot(p, vec2(-fl.y, fl.x))); float fr = (texture(tN, vec2(k.x*.011 - uT*.034, k.y*.085)).b*.6 + texture(tN, vec2(k.x*.04 - uT*.085, k.y*.23)).b*.4), st = sat((1. - texture(n0, u0).a)*.35 + (1. - sqrt(max(0., 1. - dot(N.xy*2. - 1., N.xy*2. - 1.))))*9.); fr = mix(fr, texture(tN, p/4.6 + fl*-uT*.05).b, .35*exp(-dist/140.)); float fo = smoothstep(.62 - st*.3, .9 - st*.3, fr + (1. - ed)*.25);
      wc = mix(wc, vec3(.8, .87, .9)*(uAmb + uSunC*.5*max(uSun.y, .1)*shade), fo*(.34 + st*.4)); c = mix(c, wc, ed);
    }
  }
  float lk = en > 0. && !sea ? texture(lakeT, (p - uNr.xy)/uNr.z + .5).r*smoothstep(9., 14., vRd) : 0.;
  if(lk > .3){ float e = smoothstep(.38, .55, lk + (texture(tN, p/23.).r - .5)*.12); vec3 w = waterCol(vP, 3.*smoothstep(.45, .9, lk) + .1, vec2(1., 0.), 0., sa*.6, shade);
    if(uWin > .5){ vec3 V = normalize(uCam - vP), ic = mix(vec3(.16, .27, .33), vec3(.34, .46, .52), texture(tN, p/61.).b); ic += smoothstep(.47, .5, texture(tN, p/37.).g)*smoothstep(.53, .5, texture(tN, p/37.).g)*.25; float sn = smoothstep(.36, .60, texture(tN, p/150. + .2).r*.6 + texture(tN, p/33.).b*.4); ic = mix(ic, vec3(.78, .83, .89), sn); vec3 R = reflect(-V, vec3(0., 1., 0.)); R.y = abs(R.y) + .01; w = ic*(uAmb + uSunC*max(uSun.y, .05)*shade + lamps(vP, vec3(0., 1., 0.))); w = mix(w, skyBase(R) + aurora(R), (.05 + .75*pow(1. - max(V.y, 0.), 5.))*(1. - sn*.85)); }
    c = mix(c, w, e); }
  o = vec4(finish(haze(c, vP)), 1.);
}`;
GL.skyV = `out vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position*1000., 1.); gl_Position = p.xyww; }`;
GL.skyF = GL.common + `in vec3 vD; out vec4 o; uniform float uDisc;
void main(){
  vec3 d = normalize(vD); vec3 c = skyBase(d);
  if(uNight > .5) c += stars(d) + aurora(d);
  float s = dot(d, uSun); c += uSunC*uDisc*smoothstep(.99985, .99996, s)*(uNight > .5 ? 1.4 : 9.);
  if(d.y > .004){
    float k = 1500./max(d.y, .012); vec2 p = uCam.xz + d.xz*k; float cf = exp(-k/26000.);
    if(uCloud > .02){
      float n = cloudAt(p), a = smoothstep(1.02 - uCloud, 1.3 - uCloud, n); 
      float n2 = cloudAt(p + uSun.xz*520.), li = sat(.55 + (n - n2)*4.2); float edgeL = pow(max(s, 0.), 12.)*(1. - a)*1.6;
      vec3 cc = mix(uAmb*.62 + uHor*.18, uSunC*.42 + uAmb*.62, li) + uGlow*edgeL; c = mix(c, cc, a*cf*.94);
    }
    if(uPink > .01){ float az = abs(atan(d.x, d.z)), y = d.y; float w = texture(tN, vec2(az*.11, y*1.6)).r; float b1 = texture(tN, vec2(az*.055 + w*.05 + uT*.00006, y*2.3 + w*.12)).r, b2 = texture(tN, vec2(az*.13 + .3, y*6.5 + w*.2)).b; float b = smoothstep(.46, .70, b1*.68 + b2*.34)*smoothstep(.0, .05, y)*smoothstep(.80, .22, y); c = mix(c, uHor*vec3(1.0, .66, .74)*1.16, b*.78*uPink); float g = smoothstep(.62, .40, b1*.6 + b2*.42)*smoothstep(.02, .10, y)*smoothstep(.9, .3, y); c = mix(c, uZen*.92, g*.45*uPink); }
    vec2 h = d.xz*(7000./max(d.y, .05)); float ci = texture(tN, vec2(h.x + h.y*.4, h.y*3. - h.x*.6)/52000. + uWind*uT*.0000008).r*texture(tN, vec2(h.x*.5 + h.y, h.y - h.x*.3)/17000.).g; c = mix(c, uSunC*.22 + uAmb*.8, smoothstep(.22, .62, ci)*.42*smoothstep(.03, .3, d.y)*(1. - uNight*.8));
  }
  o = vec4(finish(c), 1.);
}`;
// lit solid things: rock, houses, people, drone
GL.solidV = GL.common + `
#ifdef USE_INSTANCING
in vec3 tint;
#endif
#ifdef VCOL
in vec3 vcol;
#endif
out vec3 vP, vN, vC, vL; uniform float uSpin;
void main(){
  vec4 p = vec4(position, 1.); vec3 n = normal; vC = vec3(1.);
  #ifdef VCOL
  vC = vcol;
  #endif
  vL = position;
  #ifdef USE_INSTANCING
  p = instanceMatrix*p; n = mat3(instanceMatrix)*n; vC *= tint;
  #endif
  p = modelMatrix*p; vP = p.xyz; vN = normalize(mat3(modelMatrix)*n); gl_Position = projectionMatrix*viewMatrix*p;
}`;
GL.solidF = GL.common + `in vec3 vP, vN, vC, vL; out vec4 o; uniform sampler2D tR; uniform vec3 uCol; uniform float uRocky, uGloss, uEmit, uShade, uCap; float gLit = 0.;
void main(){
  vec3 n = normalize(vN), V = normalize(uCam - vP); vec3 b = uCol*vC; float ao = 1.;
  if(uRocky > 0.){
    vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vP/uRocky; vec3 r = texture(tR, q.zy).rgb*w.x + texture(tR, q.xy).rgb*w.z + texture(tR, q.xz).rgb*w.y; vec3 q2 = q*.17; vec3 r2 = texture(tR, q2.zy).rgb*w.x + texture(tR, q2.xy).rgb*w.z + texture(tR, q2.xz).rgb*w.y;
    b *= .3 + (r.r*.6 + r2.r*.8)*1.05; n = normalize(n + vec3(r.g - .5 + (r2.g - .5), (r.b - .5)*.7, r.b - .5 + (r2.b - .5))*1.1);
    float wet = smoothstep(7., .5, vP.y); b *= 1. - wet*.45; float top = smoothstep(.62, .85, n.y)*smoothstep(8., 26., vP.y); b = mix(b, vec3(.10, .13, .04), top*.55); float guano = smoothstep(.62, .8, texture(tN, vP.xz/26. + vP.y/40.).r)*smoothstep(12., 30., vP.y); b = mix(b, vec3(.42, .42, .38), guano*.35);
  }
  if(uWin > .01){ float w = smoothstep(.42, .78, n.y + (texture(tN, vP.xz/6. + vP.y/11.).r - .5)*.5)*uWin*uCap*smoothstep(2., 6., vP.y); b = mix(b, vec3(.80, .84, .90), w); }
  float nl = max(dot(n, uSun), 0.), sh = uShade*cloudShade(vP.xz + uSun.xz/max(uSun.y, .12)*900.);
  #ifdef HOUSE
  { vec2 q = abs(vL.z) > .499 ? vec2(vL.x*4.2, vL.y) : vec2(vL.z*2.6 + .5, vL.y); float w = step(abs(fract(q.x) - .5), .21)*step(abs(q.y - .54), .17)*step(abs(vL.y - .5), .49), id = fract(sin(dot(floor(vec2(q.x, vC.r*91.)), vec2(12.9, 78.2)))*4375.5); b = mix(b*(.92 + .08*step(.5, fract(vL.y*22.))), vec3(.03, .04, .05), w); gLit = w*step(.35, id)*max(uNight, uPink*.8); }
  #endif
  vec3 c = b*(lamps(vP, n) + uSunC*nl*sh + uAmb*(.45 + .55*n.y)*ao + uGnd*(.5 - .5*n.y)) + vec3(1., .62, .26)*gLit*(uNight > .5 ? .55 : 1.1);
  if(uGloss > 0.){ vec3 R = reflect(-V, n); R.y = max(R.y, .02); float F = .04 + .5*pow(1. - max(dot(n, V), 0.), 5.); c += skyBase(normalize(R))*F*uGloss + uSunC*pow(max(dot(normalize(V + uSun), n), 0.), 60.)*uGloss*.6*sh; }
  c += b*uEmit;
  o = vec4(finish(haze(c, vP)), 1.);
}`;
GL.iceF = GL.common + `in vec3 vP, vN, vC, vL; out vec4 o; uniform sampler2D tR;
void main(){
  vec3 n = normalize(vN), V = normalize(uCam - vP); vec3 w = abs(n); w /= w.x + w.y + w.z; vec3 q = vL*1.3 + vC.r*7.; vec3 r = texture(tR, q.zy).rgb*w.x + texture(tR, q.xy).rgb*w.z + texture(tR, q.xz).rgb*w.y;
  n = normalize(n + vec3(r.g - .5, 0., r.b - .5)*.75);
  float up = smoothstep(.25, .8, n.y), wl = smoothstep(1.6, .1, vP.y), ash = smoothstep(.55, .72, texture(tN, vec2(vL.y*1.1 + vL.x*.5, vC.r)).r)*vC.g;
  vec3 deep = mix(vec3(.10, .42, .60), vec3(.30, .66, .78), r.r), white = vec3(.80, .87, .90); vec3 b = mix(deep, white, sat(up*.75 + r.r*.45 - .1)*(1. - vC.b*.75)); b = mix(b, vec3(.05, .06, .065), ash*.8); b = mix(b, vec3(.06, .33, .44), wl*.55);
  float sh = cloudShade(vP.xz + uSun.xz/max(uSun.y, .12)*900.), nl = max(dot(n, uSun), 0.);
  float tr = pow(max(dot(-V, uSun), 0.), 3.)*.8 + .25*sat(.5 - dot(n, uSun)*.5);
  vec3 c = b*(lamps(vP, n) + uSunC*(nl*.85 + tr*.35)*sh + uAmb*(.6 + .4*n.y)) + deep*uSunC*tr*.10;
  vec3 R = reflect(-V, n); R.y = abs(R.y); float F = .03 + .6*pow(1. - max(dot(n, V), 0.), 5.); c = mix(c, skyBase(R) + aurora(R)*.6, F); c += uSunC*pow(max(dot(normalize(V + uSun), n), 0.), 140.)*1.2*sh;
  o = vec4(finish(haze(c, vP)), 1.);
}`;
// falling water: long streaks that speed up as they drop
GL.fallV = GL.common + `out vec3 vP; out vec2 vU; void main(){ vU = uv; vec4 p = modelMatrix*vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }`;
GL.fallF = GL.common + `in vec3 vP; in vec2 vU; out vec4 o; uniform vec2 uDim; uniform float uLayer;
void main(){
  float y = 1. - vU.y, d = sqrt(y + .004), x = vU.x*uDim.x; float t = uT*.52;
  float a = texture(tN, vec2(x*.045 + uLayer*.37, d*uDim.y*.017 - t*.45)).b, b = texture(tN, vec2(x*.17 + uLayer*.71, d*uDim.y*.030 - t*.72)).b, f = texture(tN, vec2(x*.62, d*uDim.y*.045 - t*1.0)).b, h = texture(tN, vec2(x*1.7 + .3, d*uDim.y*.085 - t*1.6)).r, g = texture(tN, vec2(x*.021 + .2, .4)).r;
  float s = a*.30 + b*.30 + f*.26 + h*.20, rag = (texture(tN, vec2(y*uDim.y*.03 - t*.3, .7 + uLayer*.2)).r - .5)*.16, u = vU.x < .5 ? vU.x + rag : 1. - vU.x + rag; float e = smoothstep(0., .13 + .06*f, u);
  float al = smoothstep(.30 - .16*(1. - y) - (g - .5)*.45, .56, s + .05)*e; al = mix(al, e, smoothstep(.05, 0., y - (f - .5)*.05)*.85);
  vec3 col = mix(vec3(.20, .30, .35), vec3(.80, .85, .87), smoothstep(.40, .64, s)); float sh = cloudShade(vP.xz);
  vec3 c = col*(uAmb*.95 + uSunC*sh*(.12 + .17*max(uSun.y, 0.)));
  o = vec4(finish(haze(c, vP)), al*.96);
}`;
GL.mistV = GL.common + `in vec4 seed; uniform vec3 uBox, uAt, uDir; uniform float uSize, uPx; out float vA; out vec3 vP; out float vR;
void main(){
  float life = fract(seed.w + uT*(.035 + seed.x*.03)); vec3 p = uAt + vec3((seed.x - .5)*uBox.x, 0., (seed.z - .5)*uBox.x);
  p += uDir*life*uBox.z*(.4 + seed.y) + vec3(uWind.x, 0., uWind.y)*life*uBox.z*.055; p.y += uBox.y*(seed.y*.35 + .65*life*(1.4 - life))*(.35 + seed.z*.75);
  vP = p; vR = seed.y*6.28 + life*1.2; vA = smoothstep(0., .18, life)*smoothstep(1., .45, life); vec4 v = viewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*v; gl_PointSize = min(uSize*(.5 + life*1.6)*uPx/max(-v.z, 1.), 620.); vA *= smoothstep(1., 9., -v.z);
}`;
GL.mistF = GL.common + `in float vA, vR; in vec3 vP; out vec4 o; uniform float uDense, uBow;
void main(){
  vec2 q = gl_PointCoord - .5; float r = length(q); if(r > .5) discard; float c0 = cos(vR), s0 = sin(vR); q = mat2(c0, -s0, s0, c0)*q; float n = texture(tN, q*.55 + vR).b;
  float a = smoothstep(.5, .05, r)*vA*(.35 + n*.8)*uDense; vec3 c = vec3(.86, .91, .94)*(uAmb*.95 + uSunC*.17); vec3 D = normalize(vP - uCam); c = mix(c, uSunC*.5, pow(max(dot(D, uSun), 0.), 6.)*.35);
  // a rainbow stands 42 degrees from the point opposite the sun
  float an = degrees(acos(clamp(dot(D, -uSun), -1., 1.))); float k = (an - 40.2)/2.2; if(uBow > 0. && k > -.6 && k < 1.6){ vec3 rb = vec3(exp(-pow((k - 1.02)*3.2, 2.)), exp(-pow((k - .62)*3.4, 2.)), exp(-pow((k - .18)*3.4, 2.))); c += rb*uSunC*uBow*.75; a += dot(rb, vec3(.33))*vA*.10*uBow*smoothstep(.5, .2, r); }
  o = vec4(finish(haze(c, vP)), a);
}`;

GL.roadV = GL.common + `in vec2 ruv; in vec3 rn; in vec2 rk; out vec2 vU, vK; out vec3 vP, vN; void main(){ vU = ruv; vK = rk; vN = rn; vec3 p = position; float d = distance(p, uCam); p.y += min(d*.0019, 3.2); vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`;
GL.roadF = GL.common + `in vec2 vU, vK; in vec3 vP, vN; out vec4 o; uniform sampler2D tS, tR, tG; uniform float uGravel, uWetR; uniform vec3 uVerge;
void main(){
  float x = vU.x, s = vU.y, hw = vK.x, a = abs(x), dist = length(uCam - vP), nd = exp(-dist/70.), md = exp(-dist/420.); vec2 p = vP.xz; vec3 V = normalize(uCam - vP), n = normalize(vN);
  float side = x > 0. ? 1. : -1., lane = a - hw*.5, on = smoothstep(hw + .18, hw - .10, a + (texture(tN, vec2(s*.07, side*.3)).r - .5)*.5);
  float tr = exp(-pow((abs(lane) - .82)*2.7, 2.));                    // two wheel tracks in each lane
  vec3 g1 = texture(tS, vec2(x, s)*.42).rgb, g2 = texture(tS, vec2(x, s)*.09 + .3).rgb; float st = texture(tN, vec2(x*.33 + 7., s*.0105)).b, st2 = texture(tN, vec2(x*.95, s*.021 + .4)).r, big = texture(tN, vec2(x*.012, s*.0042)).r, fine = mix(.5, g1.r, nd);
  vec3 asp = vec3(.072, .073, .076)*(.72 + fine*.42 + big*.35) + .012*tr; asp *= .92 + .16*texture(tN, vec2(x*.05, s*.004 + .6)).b; float crack = smoothstep(.035, .0, abs(texture(tN, vec2(x*.09, s*.022)).g - .52))*step(.62, big)*nd; asp *= 1. - crack*.45;
  float wear = .55 + .45*smoothstep(.3, .55, texture(tN, vec2(x*.6, s*.045)).b);
  float cl = smoothstep(.085, .055, a)*step(fract(s/12.), .36), el = smoothstep(.06, .035, abs(a - hw + .28)); asp = mix(asp, vec3(.62, .62, .58), max(cl, el*.75)*wear*step(3., hw));
  vec3 grv = vec3(.135, .122, .106)*(.45 + fine*.62 + g2.r*.42)*(1. - tr*.20); grv = mix(grv, grv*vec3(1.12, .98, .86), big);
  vec3 b = mix(asp, grv, uGravel); vec2 dn = (g1.gb - .5)*nd*mix(.35, 1.25, uGravel) + (g2.gb - .5)*md*mix(.06, .7, uGravel); float gloss = uWetR*(1. - uGravel*.7)*smoothstep(.42, .62, big + tr*.12 + (fine - .5)*.2), icy = 0.;
  // verge: loose stones, then whatever grows beside the road
  vec3 vg = uVerge*(.5 + fine*.5 + g2.r*.45); b = mix(vg, b, on); if(uWin > .01){
    float str = st*.62 + st2*.38, dirt = texture(tN, vec2(x*.21, s*.013 + .7)).r;
    float bare = tr*1.05 + exp(-pow(x*1.05, 2.))*.55 + (str - .5)*1.25 + (big - .5)*.8; float cover = 1. - smoothstep(.42, .80, bare)*(1. - uGravel*.35); cover = mix(1., cover, on); cover = max(cover, smoothstep(.55, .72, texture(tN, vec2(s*.0031, x*.02 + s*.006)).b)*.9*on);
    vec3 pack = mix(vec3(.50, .475, .44), vec3(.70, .71, .73), smoothstep(.30, .68, dirt + (str - .5)*.5)); pack = mix(vec3(.80, .84, .90), pack, on*(.92 - smoothstep(hw*.62, hw, a)*.45)); pack *= .90 + .12*fine + .08*(str - .5);
    b = mix(b*.62, pack, cover*uWin); dn = mix(dn, (g2.gb - .5)*.35*md, cover); icy = (1. - cover)*on*uWin; gloss = max(gloss, icy*.75); }
  float dv = drifting(p); b = mix(b, vec3(.80, .84, .90), dv*.85*uWin); n = normalize(n + vec3(dn.x, 0., dn.y)*.8);
  float sh = cloudShade(p + uSun.xz/max(uSun.y, .12)*900.)*vK.y, nl = max(dot(n, uSun), 0.); vec3 c = b*(lamps(vP, n) + uSunC*nl*sh + uAmb*(.5 + .5*n.y));
  if(gloss > .01){ vec3 R = reflect(-V, normalize(mix(n, vec3(0., 1., 0.), .7))); R.y = abs(R.y) + .01; float F = .03 + .85*pow(1. - max(dot(n, V), 0.), 5.); c = mix(c, skyBase(normalize(R)) + aurora(R)*.8, F*gloss); c += uSunC*pow(max(dot(normalize(R), uSun), 0.), 240.)*gloss*1.5*sh; }
  float al = smoothstep(hw + 4.6, hw + 1.6, a + (texture(tN, p/5.).r - .5)*2.2); if(al < .02) discard;
  o = vec4(finish(haze(c, vP)), al);
}`;
