'use strict';
// Shared GLSL: light, sky, haze and tone. Every material on the page uses these, so everything sits in the same air.
const GL = {};
GL.common = `
#define PV(q) (projectionMatrix*vec4(mat3(viewMatrix)*((q) - cameraPosition), 1.))
uniform vec3 uSun, uSunC, uZen, uHor, uGlow, uAmb, uGnd, uCam;
uniform vec3 uAir; uniform vec2 uAim; uniform float uNearK, uShD, uShW; uniform float uT, uFog, uExp, uNight, uCloud, uAur, uWin, uHI, uPink, uDrift;
uniform vec3 uHL, uHD, uNr; uniform float uLift;
uniform vec2 uWind;
uniform sampler2D tN, tSky; uniform vec4 uSk; uniform vec3 uSkT;
uniform highp sampler2DShadow tSh; uniform mat4 uSM; uniform float uShOn;
float sat(float x){ return clamp(x, 0., 1.); }
vec3 lin(vec3 c){ return c*c*(c*.305306 + .682171) + c*.012522; }
// satellite colour, graded down to what the ground really reflects
vec3 albedo(vec3 t){ vec3 c = lin(t); float l = dot(c, vec3(.3, .55, .15)), w = smoothstep(.30, .50, min(c.r, min(c.g, c.b))); c = mix(vec3(l), c, .82); return mix(vec3(l), c, mix(1., .30, uLift - 1.))*uLift*mix(.80/(1. + l*3.2), 1., w); }
// the sky picture was already developed like a photo, so undo that before lighting anything with it
vec3 skyPic(vec3 d, float lod){
  float e = asin(clamp(d.y, 0., 1.))*.63662; vec2 u = vec2(atan(d.x, -d.z)*.159155 + uSk.x, 1. - pow(max(e, .0001), uSk.y));
  vec3 t = textureLod(tSky, vec2(u.x, min(u.y, 1. - .0009765*exp2(lod)*.5)), lod).rgb*mix(vec3(1.), uSkT, 1. - .55*sat(e*2.2)); t = min(t*t*(t*.26 + .74), vec3(.985)); vec3 A = 2.51 - 2.43*t, B = .03 - .59*t, c = (-B + sqrt(B*B + .56*A*t))/(2.*A); if(lod > .3){ float m = max(t.r, max(t.g, t.b)), h = m - max(m - .72, 0.)*.45, a = 2.51 - 2.43*h, b = .03 - .59*h; c = t*((-b + sqrt(b*b + .56*a*h))/(2.*a)/max(m, .001)); } return c*(uSk.w/uExp);
}
float sunSh(vec3 p, vec3 n){
  if(uShOn < .5) return 1.; vec3 q = (uSM*vec4(p + n*.05*uShW, 1.)).xyz; vec2 a = abs(q.xy - .5); float m = max(a.x, a.y); if(m > .495 || q.z > 1.) return 1.;
  q.z -= .0007; const float t = 1.15/1024.; float s = texture(tSh, q)*2. + texture(tSh, q + vec3(t, t*.4, 0.)) + texture(tSh, q + vec3(-t*.4, t, 0.)) + texture(tSh, q + vec3(-t, -t*.4, 0.)) + texture(tSh, q + vec3(t*.4, -t, 0.));
  return mix(1., s/6., smoothstep(.495, mix(.42, .30, step(1.5, uShW)), m));
}
vec3 skyBase(vec3 d);
vec3 skyL(vec3 d, float lod){ return uSk.z > .5 ? skyPic(d, lod) : skyBase(d); }
vec3 skyBase(vec3 d){
  if(uSk.z > .5) return skyPic(d, 4.6);
  float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(uHor, uZen, 1. - pow(1. - min(y, 1.), 3.2));
  float s2 = s*s, s8 = s2*s2*s2*s2;
  c += uGlow*(s8*.35*(1. - y*.6) + pow(s, 60.)*.6);
  return c;
}
// curtains of light: bands of stretched noise, stacked upwards and coloured by height
vec3 aurora(vec3 d){
  if(uAur < .01 || d.y < .02) return vec3(0.);
  vec3 c = vec3(0.); float fall = smoothstep(.02, .2, d.y), jt = fract(sin(dot(d.xz*(1. + d.y), vec2(1269.98, 7823.3)))*43758.5);
  for(int i = 0; i < 22; i++){
    float f = (float(i) + .25 + jt*.5)/22.; vec2 p = d.xz/(d.y + .28)*(1. + f*.55);
    float w = texture(tN, p*.045 + vec2(uT*.0011, 0.)).r;
    float b = texture(tN, vec2(p.x*.16 + w*.55, p.y*.05 - uT*.0016)).g;
    float ray = .55 + .45*texture(tN, vec2(p.x*1.5 + w*2., .3 + uT*.004)).r;
    float v = smoothstep(.6, .98, b)*ray;
    vec3 k = mix(vec3(.10, 1., .42), mix(vec3(.12,.55,.75), vec3(.75, .16, .62), sat(f*1.7 - .7)), smoothstep(.15, .75, f));
    c += k*v*exp(-f*2.4);
  }
  return c*fall*.124*uAur;
}
vec3 stars(vec3 d){
  vec3 q = floor(d*190.); float h = fract(sin(dot(q, vec3(12.99, 78.23, 37.72)))*43758.55);
  vec3 r = fract(d*190.) - .5; return vec3(.8, .88, 1.)*smoothstep(.9972, 1., h)*smoothstep(.4, .05, length(r))*sat(d.y*5.);
}
float cloudAt(vec2 p){ vec2 u = p/9500. + uWind*uT*.0000022; return texture(tN, u).r*.62 + texture(tN, u*3.3 + .2).b*.27 + texture(tN, u*9.7).b*.11; }
float cloudShade(vec2 p){ vec2 u = p/9500. + uWind*uT*.0000022; float n = textureLod(tN, u, 2.5).r*.68 + textureLod(tN, u*3.3 + .2, 3.5).b*.32; n += (textureLod(tN, u*8.1 + .5, 3.).r - .5)*.22; return 1. - .66*smoothstep(.98 - uCloud, 1.17 - uCloud, n)*step(.02, uCloud); }
vec3 haze(vec3 c, vec3 wp){
  vec3 v = wp - uCam; float d = length(v); vec3 r = v/d; const float b = 1./800.;
  float e0 = exp(-max(uCam.y, 0.)*b), k = r.y*b; float od = abs(k*d) < .002 ? e0*d : e0*(1. - exp(-k*d))/k;
  vec3 f = 1. - exp(-uFog*od*uAir);
  return mix(c, uSk.z > .5 ? skyPic(normalize(vec3(r.x, max(r.y, 0.)*.5 + .045, r.z)), 6.) : skyBase(normalize(vec3(r.x, max(r.y, 0.)*.5 + .02, r.z))), f);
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
uniform sampler2D rW, tD, lakeT; uniform vec4 uW; uniform float uHum, uRiv;
vec2 rwin(vec2 p){ vec2 u = (p - uW.xy)/uW.z + .5; if(min(u.x, u.y) < .003 || max(u.x, u.y) > .997) return vec2(60., 0.); return textureLod(rW, u, 0.).rg; }
float gB = 0.;
float bank(float d){ return .34 + clamp(d - .6, 0., 4.2)*.24; } // how far the ground lies under the road, going out from its edge
float ground(vec2 p){
  float e0 = edge(p, L0), e1 = edge(p, L1), h = 0.;
  if(e1 < 1.) h = hs(h2, L2, p);
  if(e1 > 0.) h = mix(h, hs(h1, L1, p), e1);
  if(e0 > 0.) h = mix(h, hs(h0, L0, p), e0);
  if(e1 <= 0.) return h;
  vec2 r = rwin(p); float w = 1. - smoothstep(uW.w + 5., uW.w + 17., r.x), rv; vec2 lq = textureLod(lakeT, (p - uNr.xy)/uNr.z + .5, 0.).rg; float lk = lq.r; rv = uRiv*lq.g;
  float b = (textureLod(tD, p/70. + .5/256., 0.).r*2.2 + textureLod(tD, p/19. + .5/256., 0.).r*.75)*uHum*(1. - e0)*smoothstep(1.2, 5., h)*(1. - lk); if(rv > 0.) b = b*(1. - rv) - rv*.95; // a river bed
  gB = b*(1. - w) - w*.35*smoothstep(uW.w + 3., uW.w + 6., r.x); return h + b*(1. - w) + w*(r.y - bank(r.x - uW.w));
}`;
GL.terrainV = GL.common + GL.heights + `
in vec4 inst; uniform float uN, uR0; out vec3 vP, vNn; out float vH, vRd, vB;
void main(){
  vec2 g = position.xy, w = inst.xy + g*inst.z; float R = uR0*exp2(inst.w), d = distance(w, uCam.xz), m = clamp((d - R*.7)/(R*.27), 0., 1.);
  g -= fract(g*uN*.5)*2./uN*m; w = inst.xy + g*inst.z;
  float h = ground(w); vB = gB; vH = h; vP = vec3(w.x, max(h, 0.), w.y); vRd = rwin(w).x; vNn = vec3(0.); if(inst.w < 2.5){ const float e = 1.6; vNn = normalize(vec3(h - ground(w + vec2(e, 0.)), e, h - ground(w + vec2(0., e))))*(1. - smoothstep(180., 420., d)); }
  gl_Position = PV(vP);
}`;
GL.water = `
uniform sampler2D tW, near, wide; uniform highp sampler2D hR; uniform vec3 uDeep, uShal; uniform float uRef, uSea, uChop;
vec2 gK = vec2(0.); float gUp = .4; // place along and across the river; above 1: soft reflections
// what the water mirrors: sky first, then the hills found by walking the reflected ray over the height map
vec3 mirror(vec3 p, vec3 r){
  vec3 c = skyL(r, 2.2) + aurora(r);
  if(uSk.z < .5){ float n = cloudAt(p.xz + r.xz/max(r.y, .06)*1500.); c = mix(c, uSunC*.13 + uAmb*.75, .5*smoothstep(1.02 - uCloud, 1.3 - uCloud, n)*step(.02, uCloud)); }
  if(gUp > 1.) return mix(c*.30 + uAmb*vec3(.050, .052, .046), c, smoothstep(.05, .38, r.y)); // a river lies low: hillsides below, sky above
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
  if(riv > .5){ vec2 q = riv > 1.5 ? gK : vec2(dot(p.xz, flow), dot(p.xz, vec2(-flow.y, flow.x))); a = texture(tW, vec2(q.x*.021 - uT*.055, q.y*.09)).xy; b = texture(tW, vec2(q.x*.055 - uT*.12, q.y*.21 + .3)).xy; c2 = b; vec2 s = (a + b - 1.); s = flow*s.x + vec2(-flow.y, flow.x)*s.y; a = s*.5 + .5; b = a; }
  else { a = texture(tW, p.xz*.013 + uWind*uT*.0045).xy; b = texture(tW, p.zx*.047 - uWind.yx*uT*.013).xy; c2 = texture(tW, p.xz*.21 + uWind*uT*.05).xy; }
  float far = exp(-dist/900.), calm = mix(.32, uChop, uSea)*(.45 + 1.1*texture(tN, p.xz/760. + uWind*uT*.0006).r);
  vec2 s = ((a - .5)*1.1 + (b - .5)*.9 + (c2 - .5)*.5*exp(-dist/90.))*calm*mix(.35, 1., far)*(riv > .5 ? .55 : .62);
  if(riv > 1.5) s *= mix(.16, 1., smoothstep(.03, .42, V.y));
  vec3 N = normalize(vec3(s.x, 1., s.y)); vec3 R = reflect(-V, N); R.y = abs(R.y) + (riv > 1.5 ? .05 : .003); R = normalize(R);
  float nv = max(dot(N, V), 0.), F = .02 + .98*pow(1. - nv, 5.); F = min(F, .92);
  vec3 body = mix(uShal, uDeep, 1. - exp(-depth*.28)); body *= (uAmb*1.15 + uSunC*.42*max(uSun.y, .05)*shade);
  body = mix(body, bed*(uAmb + uSunC*uSun.y*shade*.8)*.55, exp(-depth*(riv > .5 ? 1.5 : .95)));
  vec3 c = mix(body, mirror(p, R), F);
  vec3 H = normalize(V + uSun); float sp = pow(max(dot(N, H), 0.), mix(260., 900., far)); c += uSunC*sp*shade*mix(2.2, 5., far)*step(.0, uSun.y);
  return c;
}`;
GL.terrainF = GL.common + GL.water + `
in vec3 vP, vNn; in float vH, vRd, vB; out vec4 o;
uniform highp sampler2DArray tM; vec3 TX(vec2 u, float l){ return texture(tM, vec3(u, l)).rgb; } vec3 TR(vec2 p, float l){ vec3 t = TX(vec2(.8*p.x - .6*p.y, .6*p.x + .8*p.y), l); vec2 q = t.gb - .5; t.gb = vec2(.8*q.x + .6*q.y, .8*q.y - .6*q.x) + .5; return t; }
uniform sampler2D lakeT, n0, n1, n2, mask, flowT; uniform vec4 L0, uW; uniform vec3 uRock, uRoad; uniform float uMoss, uStrata, uSnow, uWetS; uniform vec3 uSandC, uCalm; uniform float uSandK, uRiv, uKeep;
float edge0(vec2 p){ vec2 q = abs(p - L0.xy)/L0.z*2.; return 1. - smoothstep(.88, .985, max(q.x, q.y)); }
void main(){
  if(vRd < uW.w - 1.5){ o = vec4(.09, .09, .09, 1.); return; } // the road lies on top here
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
  float rockW = smoothstep(.20, .40, 1. - n.y + (texture(tN, p/90.).r - .5)*.16 + (texture(tN, vec2(p.x + p.y, vP.y*1.6)/330.).b - .5)*.22);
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
    float rv = uRiv > .5 && en > 0. ? texture(lakeT, (p - uNr.xy)/uNr.z + .5).g : 0.; g *= 1. - smoothstep(.05, .40, rv + (texture(tN, p/19.).r - .5)*.2);
    sa = mix(sa, vec3(dot(sa, vec3(.34, .45, .21))), .34*(1. - uKeep)*(1. - g)*smoothstep(7., 14., vH));
    float nd = exp(-dist/260.), md = exp(-dist/1700.), fd = exp(-dist/6500.);
    if(uSea > .5){ float b = smoothstep(9., 3., vH)*(1. - g); if(uSandK > 0.) b *= max(smoothstep(.004, -.03, gd), smoothstep(.11, .20, lum)); sa = mix(sa, uSandC*(.8 + .5*texture(tN, p/55.).b)*mix(1., clamp(dot(sa, vec3(.3, .5, .2))*3.4, .34, 1.35), uSandK), b*.88); }
    vec3 dg = vec3(.5), ds = vec3(.5), ds2 = vec3(.5), dg2 = TR(p/17. + .37, 7.); bool open_ = rockW < .99 && uWin < .5; if(open_ && g > .01 && dist < 700.) dg = mix(TX(p/2.4, 0.), TR(p/5.1 + .3, 7.), smoothstep(.42, .60, texture(tN, p/33.).g)); if(open_ && g < .99){ ds2 = TR(p/29., 2.); if(dist < 700.) ds = mix(TX(p/3.3, 2.), TR(p/2.1, 3.), smoothstep(.60, .74, texture(tN, p/47. + .3).b)*.8); }
    // triplanar rock on anything steep
    vec3 rk = vec3(.5), rk2 = vec3(.5), bump = vec3(0.); if(rockW > .008){ vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vP/7.5; vec3 rx = TX(vec2(q.z, -q.y), 1.), rz = TX(vec2(q.x, -q.y), 1.), ry = TX(q.xz, 1.); rk = rx*w.x + rz*w.z + ry*w.y;
    vec3 q2 = vP/53.; vec3 rx2 = TX(vec2(q2.z, -q2.y), 1.), rz2 = TX(vec2(q2.x, -q2.y) + .4, 1.), ry2 = TX(q2.xz, 1.), dm = vec3(0.); rk2 = rx2*w.x + rz2*w.z + ry2*w.y; bump = vec3(0., .5 - rx.b, rx.g - .5)*w.x + vec3(rz.g - .5, .5 - rz.b, 0.)*w.z + vec3(ry.g - .5, 0., ry.b - .5)*w.y; vec3 bump2 = vec3(0., .5 - rx2.b, rx2.g - .5)*w.x + vec3(rz2.g - .5, .5 - rz2.b, 0.)*w.z + vec3(ry2.g - .5, 0., ry2.b - .5)*w.y; bump = bump*1.7*mix(.3, 1., nd) + bump2*1.5*md; }
    vec2 dn = vec2(0.); float dl;
    vec3 grass = sa*mix(vec3(1.), vec3(1.05, 1.08, .8), g); float gl = mix(.5, dg.r, nd)*.62 + dg2.r*.62; grass *= (.34 + gl*1.18)*mix(vec3(1.), mix(vec3(.66, .80, .58), vec3(1.34, 1.20, .86), dg.r), nd*.75);
    vec3 dg3 = TX(p/71. + .11, 7.), dr3 = TX(p/190. + .4, 1.); float br = texture(tN, p/270. + .3).b; grass *= .66 + dg3.r*.68; grass = mix(grass, grass*vec3(1.22, .90, .66), smoothstep(.45, .8, br)*.55); grass = mix(grass, uRock*(.6 + dg2.r*.9), smoothstep(.60, .30, dr3.r + n.y*.12)*.42*smoothstep(.02, .14, 1. - n.y));
    vec3 sand = sa*(.52 + (mix(.5, ds.r, nd)*.55 + ds2.r*.5)*.95);
    vec3 base = mix(sand, grass, g); dn = mix((ds.gb - .5)*.8*nd + (ds2.gb - .5)*.5*md, (dg.gb - .5)*1.15*nd + (dg2.gb - .5)*.95*md, g); dn += ((dg3.gb - .5)*.85 + (dr3.gb - .5)*.75)*fd*smoothstep(.0, .12, 1. - n.y);
    float bands = texture(tN, vec2(vP.y/46., .13) + p/2600.).r; vec3 rock = mix(uRock*(.75 + bands*.55), sa*.9, .42); rock *= .26 + (rk.r*.62 + rk2.r*.72)*1.12;
    { float t = smoothstep(-.85, .75, vB); ao *= mix(.60, 1.08, mix(t, .75, smoothstep(300., 900., dist))); }
    float mossy = smoothstep(5., 18., vH)*smoothstep(.40, .70, rk2.r*.55 + n.y*.62 + (texture(tN, p/140. + vP.y/90.).b - .5)*.5)*uMoss; rock = mix(rock, vec3(.062, .082, .026)*(.55 + dg2.r*.95), mossy);
    rock *= 1. - led*.62; base *= 1. + .22*smoothstep(.93, .99, lf)*smoothstep(.12, .25, 1. - n.y)*uStrata;
    // bare slopes are scree, not smooth sand: stones at two sizes, greyer than the satellite says
    float scree = (1. - g)*smoothstep(.015, .10, 1. - n.y)*smoothstep(5., 14., vH)*(1. - rockW); if(scree > .01){ vec3 k1 = TX(p/4.6, 3.), k2 = TR(p/23., 3.); vec3 sr = mix(vec3(dot(sa, vec3(.34, .45, .21))), sa, mix(.45, 1.25, uKeep)); vec2 fw = pow(abs(N.xy*2. - 1.) + .01, vec2(5.)); fw /= fw.x + fw.y; float gul = texture(tN, vec2(p.y/43., vP.y/310.)).b*fw.x + texture(tN, vec2(p.x/43. + .5, vP.y/310.)).b*fw.y, gu2 = texture(tN, vec2(p.y/27. + gul*.2, vP.y/240.)).r*fw.x + texture(tN, vec2(p.x/27. + gul*.2, vP.y/240.)).r*fw.y; sr = mix(sr, uRock, mix(.30, .12, uKeep))*(.30 + mix(.5, k1.r, nd)*.72 + k2.r*.66)*(.74 + smoothstep(.28, .72, gul)*.30 + smoothstep(.25, .75, gu2)*.12)*(.66 + dr3.r*.62); base = mix(base, sr, scree*.88); dn = mix(dn, (k1.gb - .5)*1.25*nd + (k2.gb - .5)*.95*md, scree*.88); }
    if(rv > .04){ vec3 k1 = TX(p/2.9, 3.), k2 = TR(p/13., 3.); float q = smoothstep(.08, .42, rv)*smoothstep(.34, .12, 1. - n.y); base = mix(base, mix(uRock*1.15, sa, .4)*(.35 + mix(.5, k1.r, nd)*.75 + k2.r*.6), q*.9); dn = mix(dn, (k1.gb - .5)*1.3*nd + (k2.gb - .5)*.8*md, q*.8); rockW *= 1. - q; }
    base = mix(base, rock, rockW); dn *= 1. - rockW;
    if(false){ float t = smoothstep(.25, .7, M.g); vec3 rd = uRoad*(.8 + ds.r*.4); base = mix(base, rd, t); dn *= 1. - t*.7; }
    float wet = (e0 > 0. && uSea > .5) ? smoothstep(1.5, .15, vH) : 0.; wet = max(wet, max(smoothstep(.02, .5, M.r)*.8, smoothstep(.22, .48, rv)*.85)); base *= 1. - wet*.55; base = mix(base, vec3(.78, .84, .9)*(.86 + dg2.r*.2), snow*(1. - rockW*.45));
    float win = 0.;
    if(uWin > .01){
      float drift = texture(tN, p/74.).r, drift2 = texture(tN, p/13.).r; float dny = 1./sqrt(1. + dot(dn, dn)*1.6);
      win = smoothstep(.60, .80, n.y*dny + (drift - .5)*.42 + (drift2 - .5)*.20)*(uSea > .5 ? smoothstep(.9, 2.4, vH + drift2*1.4) : 1.); win *= 1. - .55*smoothstep(.25, .7, M.g); win *= 1. - smoothstep(.02, .3, M.r); win *= mix(1., .55 + .45*smoothstep(.3, .62, drift + dg2.r*.25), g*.8); win *= uWin;
      vec3 sw = TX(p/3.7, 6.), sw2 = TR(p/23., 6.); vec3 sc = vec3(.80, .84, .90)*(.90 + sw2.r*.12 + (sw.r - .5)*.14*nd); base = mix(base*mix(1., .72, uWin), sc, win); dn = mix(dn, (sw2.gb - .5)*.42*md + (sw.gb - .5)*.34*nd, win); wet *= 1. - win;
    }
    n = normalize(n + (vec3(dn.x, 0., dn.y) + bump*rockW*(1. - win*.8))*(1. - snow*.7)*.95); if(dist < uShD) shade *= sunSh(vP, n);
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
  vec3 d = normalize(vD);
  if(uSk.z > .5){ vec3 h = skyPic(normalize(vec3(d.x, max(d.y, 0.) + .045, d.z)), 6.); vec3 c = mix(h, skyPic(d, 0.), smoothstep(-.004, .05, d.y)); float s = max(dot(d, uSun), 0.); c += uSunC*uDisc*(pow(s, 9000.)*7. + pow(s, 900.)*.8 + pow(s, 60.)*.06); o = vec4(finish(c), 1.); return; }
  vec3 c = skyBase(d);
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
  p = modelMatrix*p; vP = p.xyz; vN = normalize(mat3(modelMatrix)*n); gl_Position = PV(p.xyz);
}`;
GL.solidF = GL.common + `in vec3 vP, vN, vC, vL; out vec4 o; uniform sampler2D tR; uniform vec3 uCol; uniform float uRocky, uGloss, uEmit, uShade, uCap; float gLit = 0.;
void main(){
  vec3 n = normalize(vN), V = normalize(uCam - vP); vec3 b = uCol*vC; float ao = 1.;
  if(uRocky > 0.){
    vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vP/uRocky; vec3 r = texture(tR, q.zy).rgb*w.x + texture(tR, q.xy).rgb*w.z + texture(tR, q.xz).rgb*w.y; vec3 q2 = q*.17; vec3 r2 = texture(tR, q2.zy).rgb*w.x + texture(tR, q2.xy).rgb*w.z + texture(tR, q2.xz).rgb*w.y;
    b *= .3 + (r.r*.6 + r2.r*.8)*1.05; n = normalize(n + vec3(r.g - .5 + (r2.g - .5), (r.b - .5)*.7, r.b - .5 + (r2.b - .5))*1.1);
    float wet = smoothstep(7., .5, vP.y); b *= 1. - wet*.45; float top = smoothstep(.62, .85, n.y)*smoothstep(8., 26., vP.y); b = mix(b, vec3(.10, .13, .04), top*.55); 
    #ifndef PLAIN
    float guano = smoothstep(.62, .8, texture(tN, vP.xz/26. + vP.y/40.).r)*smoothstep(12., 30., vP.y); b = mix(b, vec3(.42, .42, .38), guano*.35);
    #endif
  }
  if(uWin > .01){ float w = smoothstep(.42, .78, n.y + (texture(tN, vP.xz/6. + vP.y/11.).r - .5)*.5)*uWin*uCap*smoothstep(2., 6., vP.y); b = mix(b, vec3(.80, .84, .90), w); }
  float nl = max(dot(n, uSun), 0.), sh = uShade*cloudShade(vP.xz + uSun.xz/max(uSun.y, .12)*900.); if(distance(vP, uCam) < uShD) sh *= sunSh(vP, n);
  #ifdef HOUSE
  { vec2 q = abs(vL.z) > .499 ? vec2(vL.x*4.2, vL.y) : vec2(vL.z*2.6 + .5, vL.y); float w = step(abs(fract(q.x) - .5), .21)*step(abs(q.y - .54), .17)*step(abs(vL.y - .5), .49), id = fract(sin(dot(floor(vec2(q.x, vC.r*91.)), vec2(12.9, 78.2)))*4375.5); b = mix(b*(.92 + .08*step(.5, fract(vL.y*22.))), vec3(.03, .04, .05), w); gLit = w*step(.35, id)*max(uNight, uPink*.8); }
  #endif
  vec3 c = b*(lamps(vP, n) + uSunC*nl*sh + uAmb*(.45 + .55*n.y)*ao + uGnd*(.5 - .5*n.y)) + vec3(1., .62, .26)*gLit*(uNight > .5 ? .55 : 1.1);
  if(uGloss > 0.){ vec3 R = reflect(-V, n); R.y = max(R.y, .02); float F = .04 + .5*pow(1. - max(dot(n, V), 0.), 5.); c += skyL(normalize(R), 3.)*F*uGloss + uSunC*pow(max(dot(normalize(V + uSun), n), 0.), 60.)*uGloss*.6*sh; }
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
GL.fallV = GL.common + `out vec3 vP; out vec2 vU; void main(){ vU = uv; vec4 p = modelMatrix*vec4(position, 1.); vP = p.xyz; gl_Position = PV(p.xyz); }`;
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

GL.roadV = GL.common + `in vec2 ruv; in vec3 rn; in vec2 rk; out vec2 vU, vK; out vec3 vP, vN; void main(){ vU = ruv; vK = rk; vN = rn; vec3 p = position; float d = distance(p, uCam); p.y += min(d*.0019, 3.2); vP = position; gl_Position = PV(p); }`;
GL.roadF = GL.common + `in vec2 vU, vK; in vec3 vP, vN; out vec4 o; uniform float uGravel, uWetR; uniform vec3 uVerge, uGrv;
uniform highp sampler2DArray tM; vec3 TX(vec2 u, float l){ return texture(tM, vec3(u, l)).rgb; } vec3 TR(vec2 p, float l){ vec3 t = TX(vec2(.8*p.x - .6*p.y, .6*p.x + .8*p.y), l); vec2 q = t.gb - .5; t.gb = vec2(.8*q.x + .6*q.y, .8*q.y - .6*q.x) + .5; return t; }
float hash(float x){ return fract(sin(x*91.17)*4375.5); }
float band(float d, float h, float f){ return sat((h - d)/max(f, .004) + .5)*min(1., 2.*h/max(f, .004)); } // a painted line, thinned out evenly once it is narrower than a pixel
void main(){
  float x = vU.x, s = vU.y, hw = vK.x, a = abs(x), dist = length(uCam - vP), nd = exp(-dist/60.), md = exp(-dist/420.); vec2 p = vP.xz, ru = vec2(x, s); vec3 V = normalize(uCam - vP), n = normalize(vN);
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); float det = ux.x*uy.y - uy.x*ux.y; det = abs(det) < 1e-9 ? 1e-9 : det; vec3 B = normalize((dx*uy.y - dy*ux.y)/det), T = normalize((dy*ux.x - dx*uy.x)/det);
  float side = x > 0. ? 1. : -1., wob = (texture(tN, vec2(s*.0019, .3)).r - .5)*.5, lane = a - hw*.5 + wob*side; vec3 st = TX(ru/1.05, 3.), sv = TR(p/1.7, 3.);
  float on = smoothstep(hw + .12, hw - .06, a + (texture(tN, vec2(s*.07, side*.3)).r - .5)*mix(.34, .8, uGravel) + (st.r - .5)*.12);
  float tr = exp(-pow((abs(lane) - .80)*2.6, 2.)), big = texture(tN, vec2(x*.012, s*.0042)).r, st1 = texture(tN, vec2(x*.33 + 7., s*.0105)).b, st2 = texture(tN, vec2(x*.95, s*.021 + .4)).r;
  // sealed road: chippings, a crack here and there, darker polished wheel paths, old repairs
  vec3 a1 = TX(vec2(x/3.4 + .13, s/3.4), 5.), a2 = TX(vec2(-x/2.7 + .62, s/2.7 + .5), 5.); float pk = smoothstep(.47, .53, texture(tN, vec2(s*.0093, x*.03 + .2)).g); vec3 as = mix(a1, a2, pk); as.r = mix(max(as.r, .30 + .25*as.g), as.r, smoothstep(.50, .60, texture(tN, vec2(s*.0067 + .3, x*.011)).r));
  vec3 asp = mix(vec3(.030, .030, .032), vec3(.130, .129, .126), as.r)*(.80 + big*.42); asp = mix(asp, asp*vec3(.74, .75, .78), tr*.62); asp *= .90 + .2*st1; float cell = floor(s/53.), hh = hash(cell), px = (hash(cell + .3) > .5 ? 1. : -1.)*x, ps = fract(s/53.)*53.; float pat = hh > .62 ? smoothstep(.0, .03, px - .10)*smoothstep(.0, .03, hw*.93 - px)*smoothstep(.0, .05, ps - 9.)*smoothstep(.0, .05, 9. + hh*17. - ps) : 0.; pat *= 1. - uWin; asp = mix(asp, vec3(.036, .037, .040)*(.55 + as.r*.9), pat*.8);
  float wear = smoothstep(.12, .50, as.r*.75 + texture(tN, vec2(x*.6, s*.045)).b*.6 - .18), fa = fwidth(x), fs = fwidth(s), dash = mix(sat((4.32 - fract(s/12.)*12.)/max(fs, .02) + .5), .36, smoothstep(3., 9., fs)), cl = band(a, .0675, fa)*dash, el = band(abs(a - hw + .28), .0475, fa); float ln = max(cl, el*.8)*step(3., hw)*wear; asp = mix(asp, vec3(.52, .52, .49), ln*.92);
  // gravel road: packed fines in the ruts, loose stones between them
  vec3 g1 = TX(ru/2.3, 4.), g2 = TR(ru/7.7 + .3, 4.); float loose = smoothstep(.28, .82, 1. - tr*1.05 + (big - .5)*.7 + (st1 - .5)*.7), hole = smoothstep(.66, .80, texture(tN, vec2(x*.13 + s*.0047, s*.0373)).b)*on*smoothstep(.40, .62, texture(tN, vec2(s*.0057, .7)).g);
  vec3 grv = uGrv*(.34 + g1.r*.78 + g2.r*.55), chip = mix(uGrv*.36, mix(uGrv, vec3(.15, .15, .148), .5)*1.42, st.r); grv = mix(grv, chip, loose*.72); grv *= 1. - hole*.42;
  vec3 b = mix(asp, grv, uGravel); vec2 dn = mix((as.gb - .5)*(1. - pat*.5)*.75, mix((g1.gb - .5)*.8, (st.gb - .5)*1.35, loose)*.9 + vec2(0., sin(s*8.6 + st2*5.)*.10*tr), uGravel)*mix(.10, 1., exp(-dist/90.)); float gloss = uWetR*(1. - uGravel*.45)*smoothstep(.40, .60, big + tr*.14 + hole*.5*uGravel + (.5 - mix(as.r, g1.r, uGravel))*.25), icy = 0.;
  // verge: loose stones, then whatever grows beside the road
  vec3 vg = mix(uVerge*.40, mix(uVerge, vec3(.16), .35)*1.85, sv.r); vg = mix(vg, uVerge*(.5 + g1.r), .30); b = mix(vg, b, on); dn = mix((sv.gb - .5)*1.35*mix(.2, 1., md), dn, on); float rough = 1.;
  if(uWin > .01){
    vec3 sn = TX(p/2.9, 6.), s3 = TR(p/11., 6.); float str = st1*.62 + st2*.38, dirt = texture(tN, vec2(x*.21, s*.013 + .7)).r;
    float bare = tr*1.05 + exp(-pow(x*1.05, 2.))*.55 + (str - .5)*1.25 + (big - .5)*.8 + (.5 - as.r)*.18; float cover = 1. - smoothstep(.42, .80, bare)*(1. - uGravel*.35); cover = mix(1., cover, on); cover = max(cover, smoothstep(.55, .72, texture(tN, vec2(s*.0031, x*.02 + s*.006)).b)*.9*on);
    vec3 pack = mix(vec3(.47, .455, .43), vec3(.70, .71, .73), smoothstep(.30, .68, dirt + (str - .5)*.5)); pack = mix(vec3(.80, .84, .90), pack, on*(.92 - smoothstep(hw*.62, hw, a)*.45)); pack *= .80 + .22*sn.r + .12*s3.r;
    b = mix(b*.55, pack, cover*uWin); dn = mix(dn*.7, (sn.gb - .5)*.62*mix(.25, 1., md) + (s3.gb - .5)*.35 + vec2(sin(x*34. + st1*3.)*.05*tr, 0.), cover); icy = (1. - cover)*on*uWin; gloss = max(gloss, icy*.52); rough = 1. - cover; }
  float dv = drifting(p); b = mix(b, vec3(.80, .84, .90), dv*.85*uWin); n = normalize(n + B*dn.x + T*dn.y);
  float sh = cloudShade(p + uSun.xz/max(uSun.y, .12)*900.)*vK.y; if(dist < uShD) sh *= sunSh(vP, n); float nl = max(dot(n, uSun), 0.); b *= mix(1., .55, sat(gloss*.8*(1. - icy))); vec3 c = b*(lamps(vP, n) + uSunC*nl*sh + uAmb*(.5 + .5*n.y)); vec3 R = reflect(-V, n); R.y = abs(R.y) + .01; c += (uSunC*sh*pow(max(dot(normalize(R), uSun), 0.), 9.)*.045 + skyL(normalize(R), 5.)*.10*pow(1. - max(dot(vN, V), 0.), 4.))*rough*on*(1. - uGravel*.6);
  if(gloss > .01){ R = reflect(-V, normalize(mix(n, normalize(vN), .82))); R.y = abs(R.y) + .01; R = normalize(R); float F = .03 + .85*pow(1. - max(dot(n, V), 0.), 5.); c = mix(c, skyL(R, 2.6) + aurora(R)*.8, F*gloss); c += uSunC*pow(max(dot(R, uSun), 0.), 240.)*gloss*1.5*sh; }
  float al = smoothstep(hw + 4.4, hw + 1.7, a + (texture(tN, p/5.).r - .5)*2.2 + (sv.r - .5)*1.3); if(al < .02) discard;
  o = vec4(finish(haze(c, vP)), al);
}`;
// camera finish: a little glow, a dark edge, film grain, and a hint of blur at the sides when moving fast
GL.quadV = `out vec2 q; void main(){ q = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
GL.brightF = `in vec2 q; out vec4 o; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for(int i = 0; i < 4; i++) c += texture(t, q + px*vec2(i % 2 == 0 ? -1. : 1., i < 2 ? -1. : 1.)).rgb; c *= .25; float l = max(c.r, max(c.g, c.b)); o = vec4(c*smoothstep(.80, 1., l), 1.); }`;
GL.blurF = `in vec2 q; out vec4 o; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture(t, q).rgb*.227; vec2 a = px*1.385, b = px*3.231; c += (texture(t, q + a).rgb + texture(t, q - a).rgb)*.316 + (texture(t, q + b).rgb + texture(t, q - b).rgb)*.0703; o = vec4(c, 1.); }`;
GL.lastF = `in vec2 q; out vec4 o; uniform sampler2D t, g; uniform vec2 px; uniform float uMb, uSeed, uHz;
// enlarge the drawn picture to the screen with a sharp curve instead of a smear, without halos
vec3 enlarge(vec2 q){
  vec2 p = q/px - .5, f = fract(p), i = floor(p) + .5; vec2 w0 = f*(-.5 + f*(1. - .5*f)), w1 = 1. + f*f*(-2.5 + 1.5*f), w2 = f*(.5 + f*(2. - 1.5*f)), w3 = f*f*(-.5 + .5*f), w = w1 + w2, a = (i - 1.)*px, b = (i + w2/w)*px, c = (i + 2.)*px;
  vec3 m = texture(t, b).rgb, u = texture(t, vec2(b.x, a.y)).rgb, d = texture(t, vec2(b.x, c.y)).rgb, l = texture(t, vec2(a.x, b.y)).rgb, r = texture(t, vec2(c.x, b.y)).rgb; vec4 k = vec4(w.x*w0.y, w.x*w3.y, w0.x*w.y, w3.x*w.y); float n = w.x*w.y;
  vec3 s = (m*n + u*k.x + d*k.y + l*k.z + r*k.w)/(n + k.x + k.y + k.z + k.w); s += (m*4. - u - d - l - r)*.035; return clamp(s, min(m, min(min(u, d), min(l, r))), max(m, max(max(u, d), max(l, r))));
}
void main(){
  vec3 c = enlarge(q);
  #ifndef LITE
  vec2 d = q - vec2(.5, uHz); float m = uMb*smoothstep(.30, .75, length(d*vec2(px.y/px.x < 1. ? 1. : .8, 1.))); if(m > .0008){ vec3 s = c; for(int i = 1; i < 6; i++) s += texture(t, q - d*m*float(i)*.2).rgb; c = mix(c, s/6., smoothstep(.0008, .005, m)); }
  c = 1. - (1. - c)*(1. - texture(g, q).rgb*.34);
  #endif
  float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.05); c = mix(c, c*c*(3. - 2.*c), .16); vec2 v = q - .5; c *= 1. - dot(v, v)*.34; c += (fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233)))*43758.5453) - .5)*.008; o = vec4(c, 1.); }`;

// rivers: a sheet of water laid along the stream, with rapids where it falls and a wake round the jeep
GL.riverV = GL.common + `in vec4 ra; in vec3 rf; out vec3 vP; out vec4 vR; out vec3 vF;
void main(){ vP = position; vR = ra; vF = rf; vec3 e = uCam - position; float d = length(e); gl_Position = PV(position + e/d*min(d*.013, 9.)); }`;
GL.riverF = GL.common + GL.water + `
in vec3 vP; in vec4 vR; in vec3 vF; out vec4 o; uniform vec3 uBed; uniform vec4 uJp; uniform vec2 uJq; uniform float uMilk;
void main(){
  vec2 fl = normalize(vF.xy), p = vP.xz; float dist = length(uCam - vP), st = vR.z, hw = vF.z, nr = exp(-dist/90.), sp = 1. + st*3.;
  float d = vR.y + (texture(tN, p/5.3).r - .5)*.20, a = smoothstep(.0, .12, d)*smoothstep(1., .80, abs(vR.x) + (texture(tN, p/11.).b - .5)*.16); if(a < .012) discard;
  float sh = cloudShade(p + uSun.xz/max(uSun.y, .12)*900.); if(dist < uShD) sh *= sunSh(vP, vec3(0., 1., 0.));
  vec2 k = vec2(vR.w, vR.x*hw); gK = k; gUp = 4.; float dp = mix(d*1.1, d*4.5 + .4, uMilk);
  vec3 c = waterCol(vP, dp, fl, 2., uBed*1.5, sh);
  float n1 = texture(tN, vec2(k.x*.012 - uT*.040*sp, k.y*.075)).b, n2 = texture(tN, vec2(k.x*.045 - uT*.105*sp, k.y*.21 + .3)).b, n3 = texture(tN, vec2(k.x*.16 - uT*.26*sp, k.y*.55)).r, fr = n1*.45 + n2*.35 + n3*.20*nr + .10*(1. - nr);
  c *= mix(1., .62 + .76*smoothstep(.30, .70, n1*.5 + n2*.35 + n3*.15), .35 + .45*uMilk); // currents and boils
  float sh0 = smoothstep(.32, .06, d), fo = smoothstep(.66 - uMilk*.055 - st*.85 - sh0*.09, .90 - st*.75, fr + sh0*.10)*(.30 + min(st*2.4, .65));
  // round the wheels and downstream of the jeep
  if(uJq.x > .1){ vec2 e = p - uJp.xy; float f = e.x*uJp.z - e.y*uJp.w, r = e.x*uJp.w + e.y*uJp.z; vec2 q = abs(vec2(r, f + .1)) - vec2(.92, 2.2); float bd = length(max(q, 0.)), tb = -f - 1.9, tw = .95 + tb*.17, n = texture(tN, p/1.7 - fl*uT*.35).r, m = texture(tN, p/.62 - fl*uT*.7).b;
    float w = smoothstep(1.25, .05, bd)*(.55 + .7*smoothstep(-1., 2.6, f)) + smoothstep(0., .8, tb)*smoothstep(11., .5, tb)*smoothstep(tw + .7, tw - .3, abs(r))*(.22 + .55*smoothstep(tw - 1.0, tw, abs(r))); fo = max(fo, sat(w*uJq.x*(.18 + 1.15*smoothstep(.36, .70, n*.55 + m*.45)))*.88); }
  c = mix(c, vec3(.80, .86, .89)*(uAmb*1.02 + uSunC*.50*max(uSun.y, .1)*sh), sat(fo));
  o = vec4(finish(haze(c, vP)), a*sat(mix(.66, .95, max(uMilk, 1. - exp(-d*2.6))) + fo*.5));
}`;
// a tall fall spreading over ledges
GL.veilF = GL.common + `in vec3 vP; in vec4 vR; in vec3 vF; out vec4 o; uniform float uGo;
void main(){
  float st = vR.z, x = vR.x*vF.z, dist = length(uCam - vP), sp = .55 + st*.9, fall = smoothstep(.18, .75, st);
  float led = vP.y/11.5 + texture(tN, vec2(x*.018, .31)).r*.9, lf = fract(led), t = uT*sp;
  float a = texture(tN, vec2(x*.031 + .3, vR.w*.010 - t*.12)).b, b = texture(tN, vec2(x*.11 + .7, vR.w*.024 - t*.21)).b, c0 = texture(tN, vec2(x*.37, vR.w*.050 - t*.36)).b, h = texture(tN, vec2(x*1.1, vR.w*.11 - t*.7)).r;
  float s = a*.32 + b*.32 + c0*.22 + h*.14, e = smoothstep(1., .80, abs(vR.x) + (b - .5)*.22), lip = smoothstep(.0, .10, lf)*smoothstep(.34, .10, lf);
  float al = mix(smoothstep(.40, .62, s)*.55 + .35, smoothstep(.27, .50, s + lip*.16), fall)*e;
  float sh = cloudShade(vP.xz); vec3 col = mix(vec3(.26, .34, .37), vec3(.84, .88, .90), smoothstep(.36, .60, s + lip*.14 - (1. - fall)*.10)); col *= mix(1., .80 + .42*lip, fall);
  o = vec4(finish(haze(col*(uAmb*.95 + uSunC*sh*(.14 + .26*max(uSun.y, 0.))), vP)), al*.97);
}`;
