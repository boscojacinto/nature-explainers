// Shared light, haze and cloud model. World: x = right of the path, y = metres above 1500 m, -z = the way you walk. uGeo turns that into the shared mountain frame.
const GL={};
GL.common=`
precision highp float;
#ifndef SHN
#define SHN 6
#endif
uniform vec3 uSun,uSunC,uZen,uHorS,uHorA,uAmbS,uAmbG;
uniform float uEl,uT,uWhite,uDeck,uNight;
uniform sampler2D uNoi;
uniform vec4 uGeo,uPt;uniform float uLamp;uniform vec3 uLampD;
vec2 geoD(vec2 p){return vec2(uGeo.x*p.x-uGeo.y*p.y,uGeo.y*p.x+uGeo.x*p.y);}
vec2 geo(vec2 p){return geoD(p)+uGeo.zw;}
uniform highp sampler2D tSh;uniform mat4 uShM;uniform float uShOn;
float sat(float x){return clamp(x,0.,1.);}
vec3 lin(vec3 c){return c*c*(c*.305+.682)+c*.0125;}
vec3 skyBase(vec3 rd){
  float mu=sat(dot(rd,uSun)),az=dot(normalize(rd.xz+1e-5),normalize(uSun.xz));
  vec3 hor=mix(uHorA,uHorS,pow(sat(az*.5+.5),2.6));
  float y=max(rd.y,0.);
  vec3 c=mix(hor,uZen,1.-exp(-y*3.1));
  return c+uSunC*(.028*pow(mu,5.)+.05*pow(mu,28.)+.16*pow(mu,260.))*(1.-uNight);
}
vec3 haze(vec3 rd){vec3 r=normalize(vec3(rd.x,.015,rd.z));return skyBase(r)*.94;}
vec3 whiteCol(vec3 rd){float m=sat(dot(rd,uSun)*.5+.5);return mix(uHorA*.62+uAmbS*.3,uHorS*.9+uSunC*.05,pow(m,3.))*(.82+.3*rd.y);}
float deckN(vec2 p){vec2 q=p/3400.+vec2(uT*.0011,uT*.0004);return texture2D(uNoi,q).r*.62+texture2D(uNoi,q*2.7+.31).b*.30+texture2D(uNoi,q*7.3+.7).b*.08;}
float deckMask(vec2 p){float w=(texture2D(uNoi,p/5200.).r-.5);float n=dot(p,vec2(-0.813,-0.582));return max(max(smoothstep(900.,2300.,n+w*1900.),smoothstep(5600.,7600.,p.x+w*1500.)),smoothstep(330.,760.,p.x+w*420.)*smoothstep(3300.,2300.,p.x+w*900.));}
vec3 deckCol(vec2 p,vec3 rd,float n){
  vec2 s=normalize(geoD(uSun.xz))*110.;
  float l=sat(.60+(n-deckN(p+s))*3.4+(n-.5)*.7);l=.30+.70*l*l*(3.-2.*l);
  vec3 sh=uAmbS*.62+uHorA*.34+uHorS*.06,li=uSunC*(.19+.42*pow(sat(dot(rd,uSun)),3.))+uHorS*.34+uHorA*.16;
  return mix(sh,li,l);
}
vec3 air(vec3 c,vec3 wp){
  vec3 v=wp-cameraPosition;float d=length(v);vec3 rd=v/d;
  const float H=430.;float k=rd.y*d/H;
  float od=6.4e-5*exp(-cameraPosition.y/H)*d*(abs(k)<.001?1.:(1.-exp(-k))/k);
  c=mix(c,haze(rd),1.-exp(-min(od,6.)*vec3(.82,1.,1.22)));
  if(uWhite>.0005){
    vec3 q=cameraPosition+rd*min(d,11.);
    float n=texture2D(uNoi,q.xz/34.+vec2(uT*.055,q.y/40.)).r*.7+texture2D(uNoi,q.zy/21.-vec2(uT*.03,uT*.02)).b*.6;
    c=mix(c,whiteCol(rd),1.-exp(-max(0.,d-.8)*uWhite*(.25+1.3*n)));
  }
  return c;
}
float sunVis(float hz){return smoothstep(-.012,.030,uEl-hz);}
float shadow(vec3 p){
  if(uShOn<.5)return 1.;
  vec3 q=(uShM*vec4(p,1.)).xyz;vec2 e=abs(q.xy-.5)*2.;float f=smoothstep(1.,.82,max(e.x,e.y));
  if(f<=0.||q.z>.999)return 1.;
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;
  for(int i=0;i<SHN;i++){float k=float(i);vec2 o=vec2(cos(a+k*2.4),sin(a+k*2.4))*sqrt((k+.5)/float(SHN))*.00105;s+=step(q.z-.00022,texture2D(tSh,q.xy+o).r);}
  return mix(1.,s/float(SHN),f);
}
float dhz(float v){return v*v*1.75-.2;}
vec3 shade(vec3 alb,vec3 N,float ao,float vis,vec3 rd,float tr){
  float nl=max(dot(N,uSun),0.);
  float bk=tr*(.22+1.25*pow(sat(dot(rd,uSun)),4.));
  vec3 a=mix(uAmbG,uAmbS,N.y*.5+.5);
  a+=uHorS*.20*max(dot(N,normalize(vec3(uSun.x,.3,uSun.z))),0.);
  return alb*(uSunC*vis*(nl+bk)+a*ao);
}
// headlamp on the walker's forehead, and one warm flame
vec3 lampL(vec3 P,vec3 N){
  vec3 c=vec3(0.);
  if(uLamp>.001){vec3 L=cameraPosition+vec3(.03,.10,.0)-P;float d=length(L);L/=d;float k=dot(-L,uLampD);float sp=smoothstep(.70,.965,k)*.80+smoothstep(.10,.92,k)*.16+.025;
    c+=vec3(1.,.92,.78)*uLamp*sp*(max(dot(N,L),0.)*.92+.08)/(1.+d*d*.36)*mix(.10,1.,smoothstep(.6,2.4,d));}
  if(uPt.w>.001){vec3 L=uPt.xyz-P;float d=length(L);L/=d;c+=vec3(1.,.50,.17)*uPt.w*(max(dot(N,L),0.)*.8+.2)/(.25+d*d);}
  return c;
}`;
GL.nearV=`
attribute vec4 nrm;attribute vec4 mat;
varying vec3 vP,vN,vQ;varying vec4 vM;varying float vS;
void main(){vP=position;vQ=position-cameraPosition;vN=nrm.xyz;vS=nrm.w;vM=mat;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
GL.nearF=GL.common+`
varying vec3 vP,vN,vQ;varying vec4 vM;varying float vS;
uniform sampler2D tRock,tRockN,tGr,tGrN,tPa,tPaN,tLim;
void main(){
  vec3 N=normalize(vN);float d=distance(vP,cameraPosition);vec3 rd=(vP-cameraPosition)/d;
  float s=-vP.z,t=vP.x,y=vP.y;vec3 gx=dFdx(vQ),gy=dFdy(vQ);
  vec3 w=pow(min(abs(N)+1e-4,1.),vec3(5.));w/=w.x+w.y+w.z;
  vec4 n1=texture2D(uNoi,vec2(s,t)*.021+y*.004);
  float sv=sunVis(dhz(vM.y));if(sv>0.&&d<48.)sv*=shadow(vP+N*.045+uSun*.03);
  bool doR=vM.z<.95;
  vec3 alb=vec3(0.),Nn=N;float rl=.5,cv=1.;
  float cl2=smoothstep(560.,860.,s)*.85;if(doR){
    // massive limestone: wall, overhang and cave
    vec3 ng=cross(gx,gy);float nl_=dot(ng,ng);ng=nl_>1e-20?abs(ng)*inversesqrt(nl_):abs(N);w=pow(abs(N)*.3+ng*.7+1e-4,vec3(6.));w/=w.x+w.y+w.z;const float A=.23;vec3 q=vec3(0.),n3=vec3(0.);float lg=0.;float fk=smoothstep(35.,160.,d),B=mix(.052,.019,fk);
    if(w.x>.06){vec2 u=vec2(s,y),a=vec2(-gx.z,gx.y),b=vec2(-gy.z,gy.y);vec3 m=textureGrad(tLim,u*A,a*A,b*A).rgb,k=textureGrad(tLim,u*B+.3,a*B,b*B).rgb;vec2 g=(m.gb*2.-1.)+(k.gb*2.-1.)*mix(.55,1.3,fk);q+=vec3(m.r,k.r,0.)*w.x;n3+=vec3(0.,g.y,-g.x)*w.x;lg+=w.x;}
    if(w.z>.06){vec2 u=vec2(t,y)+7.3,a=gx.xy,b=gy.xy;vec3 m=textureGrad(tLim,u*A,a*A,b*A).rgb,k=textureGrad(tLim,u*B+.3,a*B,b*B).rgb;vec2 g=(m.gb*2.-1.)+(k.gb*2.-1.)*mix(.55,1.3,fk);q+=vec3(m.r,k.r,0.)*w.z;n3+=vec3(g.x,g.y,0.)*w.z;lg+=w.z;}
    if(w.y>.06){vec2 u=vec2(t,s)+3.1,a=vec2(gx.x,-gx.z),b=vec2(gy.x,-gy.z);vec3 m=textureGrad(tLim,u*A,a*A,b*A).rgb,k=textureGrad(tLim,u*B+.3,a*B,b*B).rgb;vec2 g=(m.gb*2.-1.)+(k.gb*2.-1.)*mix(.55,1.3,fk);q+=vec3(m.r,k.r,0.)*w.y;n3+=vec3(g.x,0.,-g.y)*w.y;lg+=w.y;}
    q/=lg;n3/=lg;
    if(d<9.){vec2 u=w.x>w.z?vec2(s,y):vec2(t,y);if(w.y>.6)u=vec2(t,s);vec3 m=texture2D(tLim,u*1.13+.41).rgb;float k=smoothstep(9.,2.5,d);q.x*=mix(1.,.45+m.r*1.0,k);n3.xy+=(m.gb*2.-1.)*.45*k;}
    rl=q.x;float lu=q.x*mix(1.,q.y*1.75,.55);vec3 rock=mix(vec3(.56,.555,.54),vec3(.52,.50,.465),cl2)*lu*lu*1.55;
    float st=texture2D(uNoi,vec2(s*.0193+t*.013+sin(y*.06)*.006,y*.0041+.3)).r,s2=texture2D(uNoi,vec2(s*.041+t*.027+sin(y*.11+s*.05)*.004,y*.0052)).b,wl=1.-w.y;
    rock=mix(rock,rock*vec3(1.42,1.06,.62),smoothstep(.43,.74,st+(n1.b-.5)*.35)*mix(.16,.80,cl2)*wl);
    rock=mix(rock,rock*vec3(.36,.36,.37),smoothstep(.55,.80,s2+(q.y-.55)*.3)*.66*wl);rock*=mix(.84,1.14,n1.r);
    alb=rock;Nn=normalize(N+n3*mix(1.25,1.0,fk));cv=smoothstep(.12,.55,q.x);
  }else if(false){
    // upright bedding: texture strata run down the wall
    bool sx=w.x>w.z;const float A=.27;float ws=1.-w.y;
    vec2 us=sx?vec2(y,s+y*.11):vec2(y,t+y*.06),a=sx?vec2(gx.y,-gx.z+gx.y*.11):vec2(gx.y,gx.x+gx.y*.06),b=sx?vec2(gy.y,-gy.z+gy.y*.11):vec2(gy.y,gy.x+gy.y*.06);
    float zn=max(smoothstep(.45,.62,texture2D(uNoi,vec2(s*.031+t*.02,y*.043)).r)*.85,1.-smoothstep(14.,50.,d));
    const mat2 R1=mat2(.82,-.57,.57,.82);
    vec3 r=vec3(0.),nq=vec3(0.,0.,1.);float ns=ws*(1.-zn);
    if(ns>.03){r+=textureGrad(tRock,us*A,a*A,b*A).rgb*ns;nq.xy+=(textureGrad(tRockN,us*A,a*A,b*A).xy*2.-1.)*ns;}else ns=0.;
    float nz=ws*zn;if(nz>.03){vec2 uq=R1*us.yx*.25+.53,qa=R1*a.yx*.25,qb=R1*b.yx*.25;vec3 k=textureGrad(tRock,uq,qa,qb).rgb;
      if(d<16.){float dt=dot(textureGrad(tRock,uq*4.7+.17,qa*4.7,qb*4.7).rgb,vec3(.333));k*=mix(1.,.34+dt*1.05,smoothstep(16.,4.,d));}
      r+=k*nz;vec2 m=textureGrad(tRockN,uq,qa,qb).xy*2.-1.;m=mat2(.82,.57,-.57,.82)*m;nq.xy+=m.yx*nz;}else nz=0.;
    vec2 nt=vec2(0.);float wy=w.y;if(wy>.03){vec2 uy=vec2(t,s+y*.11)*A+.61,ya=vec2(gx.x,-gx.z)*A,yb=vec2(gy.x,-gy.z)*A;r+=textureGrad(tRock,uy,ya,yb).rgb*wy;nt=(textureGrad(tRockN,uy,ya,yb).xy*2.-1.)*wy;}else wy=0.;
    r/=max(ns+nz+wy,.01);
    vec3 r2=textureGrad(tRock,us*.041+.2,a*.041,b*.041).rgb;float fk=smoothstep(90.,420.,d),bs=fk>.5?.016:.06;
    vec2 bn=(textureGrad(tRockN,us*bs+.4*fk,a*bs,b*bs).xy*2.-1.)*mix(1.,1.7,fk);
    float nk=mix(1.7,.8,sat(d/260.));vec2 m2=nq.xy*nk+bn*.75*ws;
    vec3 Nr=normalize(N+(sx?vec3(0.,m2.x,-m2.y):vec3(m2.y,m2.x,0.))+vec3(nt.x,0.,-nt.y)*nk);
    vec4 n2=texture2D(uNoi,vec2(s*.11+t*.05,y*.011));
    rl=dot(r,vec3(.333));
    vec3 rock=lin(r)*mix(vec3(1.),lin(r2)*2.5,.6)*.80;rock=mix(vec3(dot(rock,vec3(.33))),rock,.42)*vec3(.93,.98,1.04)*.86;
    rock*=mix(mix(.62,.86,zn),1.12,smoothstep(.25,.7,mix(n2.r,n1.r,zn*.7)));
    rock=mix(rock,rock*vec3(1.16,.86,.62),smoothstep(.62,.85,n1.b)*.6);
    rock=mix(rock,rock*vec3(.50,.52,.50),smoothstep(.55,.85,n2.b)*.55);
    alb=rock;Nn=Nr;cv=smoothstep(.1,.55,rl);
  }
  float gw=doR?smoothstep(.36,.62,vM.z+(.55-rl)*.5+(n1.b-.5)*.25):1.,gl=.42;
  if(vM.z>.06||vM.w>.03){
    float gs=smoothstep(.45,.75,abs(N.x)/(abs(N.x)+N.y+1e-3));bool gd=gs>.5;
    vec2 ug=gd?vec2(y,s)*.43+.3:vec2(t,s)*.43,ga=(gd?vec2(gx.y,-gx.z):vec2(gx.x,-gx.z))*.43,gb=(gd?vec2(gy.y,-gy.z):vec2(gy.x,-gy.z))*.43;
    vec3 g=textureGrad(tGr,ug,ga,gb).rgb,g2=textureGrad(tGr,ug*.19+.4,ga*.19,gb*.19).rgb;gl=dot(g,vec3(.45,.5,.05));
    vec3 gr=lin(g)*mix(1.,dot(lin(g2),vec3(.33))*7.5,.6)*.60;gr=mix(vec3(dot(gr,vec3(.33))),gr,.66);
    gr*=mix(vec3(.74,.80,.62),vec3(1.22,.92,.62),smoothstep(.3,.72,n1.r+(n1.g-.5)*.25));
    gr=mix(gr,vec3(.088,.092,.030)*mix(.65,1.35,n1.r)*mix(.8,1.15,n1.b),smoothstep(25.,110.,d)*.7);
    vec2 gn=d<40.?textureGrad(tGrN,ug,ga,gb).xy*2.-1.:vec2(0.);
    alb=mix(alb,gr,gw);Nn=normalize(mix(Nn,N+(gd?vec3(0.,gn.x,-gn.y):vec3(gn.x,0.,-gn.y))*.9,gw));
  }
  float pw=smoothstep(.32,.68,vM.w+(n1.r-.5)*.3+(.42-gl)*.9),sc=sat(vS*1.5)*(1.-gw);if(vM.w<.02)pw=0.;
  if(pw>.01||sc>.02){
    vec2 up=vec2(t,s)*.62+(n1.rg-.5)*.3,pa_=vec2(gx.x,-gx.z)*.62,pb_=vec2(gy.x,-gy.z)*.62;
    vec3 q=textureGrad(tPa,up*.31+.3,pa_*.31,pb_*.31).rgb;
    float lq=dot(lin(q),vec3(.333));alb=mix(alb,mix(lin(q)*1.5,vec3(.40,.395,.385)*(.18+lq*4.6),.74),sc*.94*(1.-pw));
    if(sc>.02&&d<60.){vec2 sn=textureGrad(tPaN,up,pa_,pb_).xy*2.-1.,s4=textureGrad(tPaN,up*.37+.2,pa_*.37,pb_*.37).xy*2.-1.;sn+=s4;Nn=normalize(mix(Nn,N+vec3(sn.x,0.,-sn.y)*1.15,sc*.95));cv=mix(cv,.75+.25*smoothstep(.1,.4,lq),sc);}
    if(pw>.01){vec3 pa=mix(lin(textureGrad(tPa,up,pa_,pb_).rgb),lin(q),.4)*mix(1.05,.74,n1.b);vec2 pn=textureGrad(tPaN,up,pa_,pb_).xy*2.-1.;
      alb=mix(alb,pa,pw);Nn=normalize(mix(Nn,N+vec3(pn.x,0.,-pn.y)*1.1,pw));}
  }
  float cav=mix(1.,cv,.55*(1.-gw)*(1.-pw));
  float ao=vM.x*mix(.55,1.,vM.x)*cav;
  vec3 c=shade(alb,Nn,ao*1.1,sv,rd,gw*.55);
  if(uLamp>.001||uPt.w>.001){float wt=smoothstep(.10,.02,vM.x)*(1.-gw);vec3 l=lampL(vP,Nn);c+=alb*mix(vec3(1.),vec3(.50,.45,.40),wt)*l*mix(.45,1.,cv);
    vec3 L=normalize(cameraPosition+vec3(.03,.16,0.)-vP);c+=wt*uLamp*.022*pow(sat(dot(reflect(rd,normalize(mix(Nn,N,.35))),L)),18.)*smoothstep(.70,.96,dot(-L,uLampD))/(.3+d*.35);}
  gl_FragColor=vec4(air(c,vP),1.);
}`;
GL.farV=`varying vec3 vP,vL;void main(){vL=position;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
GL.farF=GL.common+`
varying vec3 vP,vL;uniform sampler2D tN,tM,tRock;uniform vec4 uB;
void main(){
  float d=distance(vP,cameraPosition);vec3 rd=(vP-cameraPosition)/d;
  vec2 uv=vec2((vL.x-uB.z)/(uB.w-uB.z),(-vL.z-uB.x)/(uB.y-uB.x));
  vec3 a=texture2D(tN,uv).xyz,m=texture2D(tM,uv).xyz;
  vec3 N;N.z=-(a.x*2.-1.);N.x=a.y*2.-1.;N.y=sqrt(max(.02,1.-N.x*N.x-N.z*N.z));vec3 Nl=N;
  vec4 n=texture2D(uNoi,vL.xz*.0031),n2=texture2D(uNoi,vL.xz*.017+vL.y*.003);
  vec2 ur=abs(N.x)>abs(N.z)?vec2(vL.y,vL.z):vec2(vL.y,vL.x);
  vec3 r=lin(texture2D(tRock,ur*.013).rgb),r2=lin(texture2D(tRock,ur*.0037+.3).rgb);
  vec3 rock=mix(r,r2,.5)*.95*mix(.75,1.15,n.r);
  vec3 gr=mix(vec3(.060,.082,.018),vec3(.135,.118,.034),smoothstep(.3,.75,n.r*.6+n2.r*.4))*mix(.75,1.2,n2.b);
  gr=mix(gr,vec3(.066,.112,.020),smoothstep(-120.,-520.,vP.y)*.7);
  vec3 alb=mix(gr,rock,smoothstep(.35,.62,m.z+(n2.g-.5)*.3));
  float f=smoothstep(.35,.6,m.y+(n2.r-.5)*.5);
  alb=mix(alb,vec3(.016,.030,.012)*mix(.6,1.5,n2.b),f);
  N=normalize(N+vec3(n2.r-.5,0.,n2.b-.5)*mix(.35,.9,f));N=vec3(uGeo.x*N.x+uGeo.y*N.z,N.y,-uGeo.y*N.x+uGeo.x*N.z);
  vec3 c=shade(alb,N,a.z*mix(1.,.7,f),sunVis(dhz(m.x)),rd,.12);
  // valley lake rim
  float dk=deckMask(vL.xz);
  c=air(c,vP);
  if(dk>.001){
    float top=uDeck+(deckN(vL.xz)-.5)*230.;
    if(vP.y<top+20.){
      float tp=(uDeck-cameraPosition.y)/min(rd.y,-.004);tp=min(tp,d);
      vec3 q=cameraPosition+rd*tp;vec2 qg=geo(q.xz);float nn=deckN(qg);
      float al=(1.-exp(-max(0.,uDeck+(nn-.5)*230.-vP.y)/38.))*dk;
      c=mix(c,air(deckCol(qg,rd,nn),q),al);
    }
  }
  gl_FragColor=vec4(c,1.);
}`;
GL.skyV=`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position*8000.+cameraPosition,1.);gl_Position=p.xyww;}`;
GL.skyF=GL.common+`
varying vec3 vD;uniform float uStar;
float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float range(float a,float f,float o){float x=a*f+o;return texture2D(uNoi,vec2(x,.13+o)).g*.6+texture2D(uNoi,vec2(x*3.3,.57)).g*.28+texture2D(uNoi,vec2(x*11.,.83)).r*.12;}
void main(){
  vec3 rd=normalize(vD);vec3 c=skyBase(rd);float mu=sat(dot(rd,uSun));
  if(rd.y>0.){
    vec2 p=rd.xz/(rd.y+.10);
    vec2 q=mat2(.80,.60,-.60,.80)*p;
    float a=texture2D(uNoi,q*vec2(.045,.15)+vec2(uT*.0006,0.)).r,b=texture2D(uNoi,q*vec2(.13,.42)+.3+vec2(uT*.0009,0.)).b;
    float e=texture2D(uNoi,p*.021+.5).r;
    float cl=smoothstep(.56,1.06,a*.62+b*.30+e*.34)*smoothstep(.015,.16,rd.y);
    vec3 cc=mix(uHorA*.95+uSunC*.035,uHorS*1.1+uSunC*.14,pow(mu*.5+.5*sat(dot(normalize(rd.xz),normalize(uSun.xz))*.5+.5),2.));
    c=mix(c,cc,cl*.62*mix(1.,.45,smoothstep(.30,.75,rd.y)));
    vec3 g=floor(rd*260.);float st=h1(g);c+=uStar*smoothstep(.9975,1.,st)*vec3(.9,.95,1.1)*(1.-cl)*smoothstep(.05,.4,rd.y);
  }
  float disk=smoothstep(.99984,.99990,dot(rd,uSun));
  // distant ranges
  vec2 rg=geoD(rd.xz);float az=atan(rg.x,-rg.y);float el=rd.y;vec3 hz=haze(rd);float cov=0.;
  float left=smoothstep(-.35,.45,az)*smoothstep(3.1,2.5,az)*.80+.10;
  for(int i=0;i<3;i++){float f=float(i);
    float h=-.022+.005*f*-1.+range(az,.42+.17*f,.21*f)*(.060-.012*f)*left;
    float k=smoothstep(h+.0006,h-.0006,el);
    vec3 rc=mix(mix(uZen*.42+uAmbS*.16,hz,.50),hz,.70-.24*f+.12*smoothstep(h,h-.03,el));
    c=mix(c,rc,k);cov=max(cov,k);}
  c+=uSunC*disk*9.*(1.-cov);
  if(rd.y<-.012){
    float tp=(uDeck-cameraPosition.y)/rd.y;vec2 q=geo((cameraPosition+rd*tp).xz);
    float dk=deckMask(q)*smoothstep(-.012,-.02,rd.y);float nn=mix(.5,deckN(q),exp(-tp/26000.));
    c=mix(c,air(deckCol(q,rd,nn),cameraPosition+rd*tp),dk);
  }
  if(uWhite>.0005){float n=texture2D(uNoi,rd.xy*.6+vec2(uT*.02,0.)).r;c=mix(c,whiteCol(rd),1.-exp(-uWhite*(40.+80.*n)));}
  gl_FragColor=vec4(c,1.);
}`;
GL.grassV=`
attribute vec3 iP,iN;attribute vec4 iD,iL;
uniform float uT2,uGust,uGR;uniform vec3 uFeet;
varying vec3 vP,vN,vC;varying vec2 vL;varying float vH;
uniform sampler2D uNoiV;
void main(){
  float d=distance(iP,cameraPosition);float k=iD.y*(1.-smoothstep(uGR*.6,uGR,d))*mix(1.,1.25,smoothstep(8.,14.,d));
  float c=cos(iD.x),s=sin(iD.x);vec3 p=position;vH=p.y/.30;
  vec2 q=vec2(p.x*c-p.z*s,p.x*s+p.z*c)*k;
  vec3 up=normalize(iN*.45+vec3(0.,.8,0.));
  vec3 w=iP+vec3(q.x,0.,q.y)+up*p.y*k;
  w-=iN*dot(vec3(q.x,0.,q.y),iN)*.8;
  float n=texture2D(uNoiV,iP.xz*.035-vec2(uT2*.10,uT2*.045)).r;
  float b=(n-.38)*(.35+uGust*1.5)+sin(uT2*5.+iD.x*9.+n*8.)*.035*(1.+uGust*2.);
  w+=vec3(b*.9,-abs(b)*.35,b*.5)*vH*vH*.30*k*1.5;
  vec3 ft=w-uFeet;float fd=length(ft.xz);w+=normalize(vec3(ft.x,-.9,ft.z))*smoothstep(.30,.02,fd)*.12*vH;
  vec3 bl=normalize(vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c));
  vN=normalize(mix(bl,iN,.72));vP=w;vL=iL.xy;
  vec3 gA=mix(vec3(.078,.098,.034),vec3(.170,.142,.066),iD.z),gB=mix(vec3(.160,.182,.066),vec3(.390,.315,.165),iD.z);
  vC=mix(gA*.55,mix(gA,gB,vH),.2+.8*vH);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
GL.grassF=GL.common+`
varying vec3 vP,vN,vC;varying vec2 vL;varying float vH;
void main(){vec3 rd=normalize(vP-cameraPosition);vec3 N=normalize(vN);if(!gl_FrontFacing)N=normalize(N*vec3(-.4,1.,-.4));
 vec3 c=shade(vC,N,vL.x*mix(.35,1.05,vH),sunVis(dhz(vL.y))*shadow(vP+uSun*.09),rd,.95*vH);gl_FragColor=vec4(air(c,vP),1.);}`;
// props and body: vertex colour or canvas map
GL.propV=`
#ifdef VC
attribute vec3 color;
#endif
varying vec3 vP,vN,vC;varying vec2 vU;
void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vU=uv;
#ifdef VC
vC=color;
#else
vC=vec3(1.);
#endif
gl_Position=projectionMatrix*viewMatrix*w;}`;
GL.propF=GL.common+`
varying vec3 vP,vN,vC;varying vec2 vU;uniform vec3 uCol;uniform float uHz,uAo,uSpec,uMap,uGlow;uniform sampler2D tMap;
void main(){vec3 rd=normalize(vP-cameraPosition),N=normalize(vN);if(!gl_FrontFacing)N=-N;
 vec3 alb=vC*uCol;float gl=0.,gls=0.;if(uMap>.5){vec4 m=texture2D(tMap,vU);if(m.a<.4)discard;alb*=lin(m.rgb);float wn=step(.9,m.r)*step(m.b,.55)*step(.5,m.g);gl=wn*uGlow;gls=wn*(1.-uGlow);alb=mix(alb,mix(vec3(.010,.013,.016),alb,uGlow),wn);}
 float n=texture2D(uNoi,vU*3.+vP.xz*2.1+vP.y*1.7).r;alb*=.86+.28*n;
 float v=sunVis(uHz)*shadow(vP+N*.02+uSun*.02);vec3 c=shade(alb,N,uAo*(.55+.45*(N.y*.5+.5)),v,rd,.08);
 vec3 h=reflect(rd,N);c+=uSpec*(pow(sat(dot(h,uSun)),28.)*uSunC*v*.9+skyBase(h)*.25*uAo);
 float fr=pow(1.-sat(-dot(rd,N)),4.);c+=fr*.10*uHorS*uAo*alb*6.;
 c+=alb*gl*vec3(1.,.72,.36)*2.4+gls*(skyBase(vec3(h.x,abs(h.y),h.z))*.34+uSunC*v*pow(sat(dot(h,uSun)),90.)*.5);
 c+=alb*lampL(vP,N);
 gl_FragColor=vec4(air(c,vP),1.);}`;
GL.treeV=`attribute vec4 iT;varying vec3 vP,vN,vL;varying float vY;void main(){vec3 p=position*vec3(4.2,17.,4.2)*iT.w;vY=position.y;vL=iT.xyz;vP=(modelMatrix*vec4(iT.xyz+p,1.)).xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
GL.treeF=GL.common+`varying vec3 vP,vN,vL;varying float vY;uniform sampler2D tM;uniform vec4 uB;
void main(){vec3 rd=normalize(vP-cameraPosition);vec2 uv=vec2((vL.x-uB.z)/(uB.w-uB.z),(-vL.z-uB.x)/(uB.y-uB.x));
 float dk=deckMask(vL.xz);float al=dk*step(vP.y,uDeck+(deckN(vL.xz)-.5)*230.);if(al>.5)discard;
 float nz=texture2D(uNoi,vP.xy*.31+vP.zy*.23).r;
 vec3 c=shade(vec3(.018,.034,.014)*(.45+vY)*(.5+nz),normalize(vN+vec3(0.,.25,0.)),.35+.5*vY,sunVis(dhz(texture2D(tM,uv).x)-vY*.02),rd,.30);gl_FragColor=vec4(air(c,vP),1.);}`;
// foliage cards: spruce and dwarf pine, two levels of detail switched per tree
GL.leafV=`attribute vec4 iA,iB;attribute vec3 ax;uniform vec2 uLod;uniform float uT2,uGust;
varying vec3 vP,vN;varying vec2 vU;varying vec4 vI;
void main(){float h=iA.w,d=distance(iA.xyz,cameraPosition);float on=step(uLod.x,d)*step(d,uLod.y);
 float c=cos(iB.x),s=sin(iB.x);vec3 p=position*h;p=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);
 float w=ax.x*(.010+.030*uGust)*h*.35;p+=vec3(sin(uT2*1.7+iB.x*3.+position.y*3.),0.,cos(uT2*1.3+iB.x*5.+position.y*4.))*w+vec3(sin(uT2*4.3+position.x*40.+iB.x),sin(uT2*3.7+position.z*40.),0.)*w*.35;
 vP=iA.xyz+p*on;vN=normalize(vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c));vU=uv;vI=vec4(ax.y,ax.z,iB.y,iB.z);
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);if(on<.5)gl_Position=vec4(2.,2.,2.,1.);}`;
GL.leafA=`float leafAlpha(sampler2D t,vec2 u,out vec3 m){m=texture2D(t,u).rgb;vec2 q=u*1024.;float l=log2(max(1.,sqrt(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q))))));return m.g*(1.+l*.22);}`;
GL.leafF=GL.common+GL.leafA+`
varying vec3 vP,vN;varying vec2 vU;varying vec4 vI;uniform sampler2D tL;uniform vec3 uG0,uG1;
void main(){vec3 rd=normalize(vP-cameraPosition),N=normalize(vN);vec3 m;float a=1.;vec3 alb;
 if(vI.y>.5){float n=texture2D(uNoi,vec2(vU.x*2.,vU.y*9.)).r;alb=vec3(.085,.070,.056)*(.5+.9*n);}
 else{a=leafAlpha(tL,vU,m);float fw=max(fwidth(a),.0001);float e=sat((a-.42)/fw+.5);if(e<.06)discard;a=e;float n=texture2D(uNoi,vP.xz*.11+vP.y*.07).r;
  alb=mix(uG0,uG1,m.r*(.65+.7*n));alb=mix(alb,alb*vec3(1.55,1.02,.70),m.b*.55);}
 float ao=vI.x*mix(vI.z,1.,.25+.5*vI.x);float v=sunVis(dhz(sqrt(max(0.,(vI.w+.2)/1.75))))*shadow(vP+uSun*.10);
 vec3 c=shade(alb,N,ao,v*mix(.35,1.,vI.x),rd,vI.y>.5?0.:.62);c+=alb*lampL(vP,N);
 gl_FragColor=vec4(air(c,vP),a);}`;
GL.leafD=`precision highp float;
`+GL.leafA+`varying vec2 vU;varying vec4 vI;uniform sampler2D tL;void main(){vec3 m;if(vI.y<.5&&leafAlpha(tL,vU,m)<.42)discard;gl_FragColor=vec4(1.);}`;
GL.lakeF=GL.common+`varying vec3 vP;
void main(){vec3 v=vP-cameraPosition;float d=length(v);vec3 rd=v/d;
 vec3 n=texture2D(uNoi,vP.xz*.02+uT*.004).xyz-.5,m=texture2D(uNoi,vP.zx*.07-uT*.007).xyz-.5;
 vec3 N=normalize(vec3((n.x+m.x)*.05,1.,(n.y+m.y)*.05));vec3 r=reflect(rd,N);r.y=abs(r.y);
 float f=.03+.97*pow(1.-sat(dot(-rd,N)),5.);
 vec3 deep=vec3(.004,.022,.025)*(.6+uAmbS*2.);vec3 c=mix(deep,skyBase(r)*.50,sat(f*1.3+.03));
 gl_FragColor=vec4(air(c,vP),1.);}`;
GL.wispV=`attribute vec4 iW;attribute vec4 iV;varying vec2 vU;varying float vA,vR;varying vec3 vP;
void main(){vec3 c=iW.xyz;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vP=c+(r*position.x*1.7+u*position.y)*iW.w;vU=position.xy+.5;vA=iV.x;vR=iV.y;float d=distance(c,cameraPosition);vA*=smoothstep(iW.w*.35,iW.w*1.3,d);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
GL.wispF=GL.common+`varying vec2 vU;varying float vA,vR;varying vec3 vP;
void main(){vec2 q=vU*.42+vR+vec2(uT*.006,uT*.002);float n=texture2D(uNoi,q).r*.6+texture2D(uNoi,q*2.3+.2).b*.5;float r=length((vU-.5)*2.);
 float a=sat(n*1.5-.35-r*.55)*smoothstep(1.,.45,r)*vA;if(a<.004)discard;vec3 rd=normalize(vP-cameraPosition);
 vec3 c=mix(whiteCol(rd)*.9,uHorS*.8+uSunC*.12,sat(n-.35));gl_FragColor=vec4(air(c,vP),a);}`;
GL.ptV=`attribute float sz;attribute vec3 color;varying vec3 vC;uniform float uPx;void main(){vC=color;vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(1.4*uPx,sz*uPx*600./-p.z);}`;
GL.ptF=`precision highp float;varying vec3 vC;uniform float uOn;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*uOn*smoothstep(1.,0.,r),1.);}`;
GL.fsV=`varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`;
GL.down=`precision highp float;varying vec2 vU;uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 a=texture2D(t,vU+o*px).rgb;if(a.r>=0.&&a.g>=0.&&a.b>=0.)c+=min(a,vec3(12.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(th,th*2.2+.001,l+.0001),1.);}`;
GL.blur=`precision highp float;varying vec2 vU;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,vU).rgb*.227;c+=(texture2D(t,vU+px*1.385).rgb+texture2D(t,vU-px*1.385).rgb)*.316;c+=(texture2D(t,vU+px*3.231).rgb+texture2D(t,vU-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`;
GL.rays=`precision highp float;varying vec2 vU;uniform sampler2D t;uniform vec2 sp;uniform float st;void main(){vec2 d=(sp-vU)*st/14.;vec2 u=vU;vec3 c=vec3(0.);float w=1.;for(int i=0;i<14;i++){c+=texture2D(t,clamp(u,0.,1.)).rgb*w;w*=.93;u+=d;}gl_FragColor=vec4(c/9.,1.);}`;
GL.comp=`precision highp float;varying vec2 vU;uniform sampler2D t,tB,tC,tR;uniform float uRay,uExp,uVig,uTm,uFear,uFade,uAsp;uniform vec3 uRayC;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23))+uTm)*43758.5);}
void main(){vec2 q=vU-.5;float r=dot(q*vec2(min(uAsp,1.)*1.1,1.),q*vec2(min(uAsp,1.)*1.1,1.));vec2 ca=q*r*(.004+.012*uFear);
 vec3 c=vec3(texture2D(t,vU-ca).r,texture2D(t,vU).g,texture2D(t,vU+ca).b);
 c+=texture2D(tB,vU).rgb*.16+texture2D(tC,vU).rgb*.20;c+=texture2D(tR,vU).rgb*uRayC*uRay;
 if(!(c.r>=0.&&c.g>=0.&&c.b>=0.))c=texture2D(tC,vU).rgb;c*=uExp;c*=1.-r*(.75+.9*uFear)*uVig;c=aces(c);
 float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.97);c=mix(c,c*vec3(.96,1.,1.06),(1.-smoothstep(0.,.35,l))*.5);
 c=pow(c,vec3(1./2.2));c+=(h(vU*731.)-.5)*.022;gl_FragColor=vec4(c*uFade,1.);}`;

GL.depV=`void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`;
GL.depF=`void main(){gl_FragColor=vec4(1.);}`;
// ---- the hiker: bones in world space, rest position kept for stitched detail
GL.hikV=`
attribute vec3 nrm;attribute vec4 bi,bw;attribute float ao,aux;
uniform vec4 uB[NB];uniform float uT2;
varying vec3 vP,vN,vR,vRN,vQ;varying vec2 vU;varying float vA,vX;
void main(){
  ivec4 i=ivec4(bi+.5)*3;
  vec4 a=uB[i.x]*bw.x+uB[i.y]*bw.y+uB[i.z]*bw.z+uB[i.w]*bw.w,b=uB[i.x+1]*bw.x+uB[i.y+1]*bw.y+uB[i.z+1]*bw.z+uB[i.w+1]*bw.w,c=uB[i.x+2]*bw.x+uB[i.y+2]*bw.y+uB[i.z+2]*bw.z+uB[i.w+2]*bw.w;
  vec4 p=vec4(position,1.);vP=vec3(dot(a,p),dot(b,p),dot(c,p));vN=normalize(vec3(dot(a.xyz,nrm),dot(b.xyz,nrm),dot(c.xyz,nrm)));
#if KIND==8
  if(uv.y<4.){float k=smoothstep(.10,.36,uv.x);vP+=vec3(sin(uT2*2.1+uv.x*9.),0.,cos(uT2*1.7+uv.x*7.))*.006*k;}
#endif
  vQ=vP-cameraPosition;vR=position;vRN=nrm;vU=uv;vA=ao;vX=aux;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
GL.hikF=GL.common+`
varying vec3 vP,vN,vR,vRN,vQ;varying vec2 vU;varying float vA,vX;
uniform vec3 uTone,uJac,uHair,uHat;uniform float uHz,uAo,uFP;uniform sampler2D tS;
vec3 bump(vec3 N,float h){vec3 dx=dFdx(vQ),dy=dFdy(vQ);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float d=dot(dx,r1);vec3 g=sign(d)*(hx*r1+hy*r2);vec3 b=abs(d)*N-g;float l=dot(b,b);return l>1e-30?b*inversesqrt(l):N;}
float noi(vec2 p){return texture2D(uNoi,p).r;}
float hs(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);i+=200.;return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
  vec3 rd=normalize(vP-cameraPosition),N=normalize(vN);float back=gl_FrontFacing?0.:1.;if(back>.5)N=-N;
  float dist=distance(vP,cameraPosition),near=smoothstep(7.,1.5,dist);
  vec3 alb=vec3(.1);float h=0.,sp=.05,gl=24.,ao=vA,tr=.06,fz=.05;
#if KIND==0
  vec3 t=texture2D(tS,(vU*1016.+4.)/1024.).rgb;
  alb=uTone*(.60+.80*t.g);alb=mix(alb,alb*vec3(1.02,.56,.52),t.r*.74);alb=mix(alb,uHair,t.b*.92);
  float po=vn(vR*1100.);h=(po*.00011+vn(vR*480.)*.00016+t.b*.00035*vn(vR*1500.))*smoothstep(1.6,.5,dist);sp=.15*(1.-t.b*.7)*(.75+.5*po);gl=26.;tr=.06+.5*smoothstep(.071,.080,abs(vR.x))*t.r;fz=.04;
#elif KIND==1
  alb=vec3(.030,.031,.034)*(.75+.6*noi(vR.xy*19.+vR.z*7.));h=(vn(vR*70.)*.0016+vn(vR*210.)*.0006)*near;sp=.10;gl=18.;
#elif KIND==2
  float w1=noi(vec2(vU.x*2.2,vU.y*5.)+vR.x*.9),w2=noi(vec2(vU.x*6.+2.,vU.y*11.));
  alb=vec3(.046,.052,.060)*(.94+.12*w2);h=vn(vR*vec3(12.,15.,12.))*.0085+vn(vR*vec3(30.,34.,30.)+w1)*.0026+vn(vR*900.)*.00010*smoothstep(1.8,.8,dist);sp=.05;gl=12.;fz=.10;
#elif KIND==3
  float f=fract(vU.x),e=min(f,1.-f);float jm=fwidth(vU.x)/(length(dFdx(vQ))+length(dFdy(vQ))+1e-6);e=mix(e,.5,smoothstep(28.,42.,jm));float cr=noi(vec2(vU.x*1.3,(vR.x+vR.z)*7.)),c2=noi(vec2(vU.x*3.1+.3,(vR.x-vR.z)*13.+vR.y*3.));
  alb=uJac*(.93+.12*c2);h=(vn(vR*vec3(17.,11.,17.))*.0058+vn(vR*vec3(44.,27.,44.)+7.)*.0021)*smoothstep(0.,.22,e)+.0011*vn(vec3((vR.x*1.3+vR.z)*95.,vR.y*20.,1.))*exp(-e*6.);
  float seam=smoothstep(.035,.008,e);alb*=1.-.45*seam;sp=.13;gl=30.;tr=.10;fz=.14;
  float ft=step(vRN.z,-.25)*step(abs(vR.x),.30);
  float z1=smoothstep(.0072,.0062,abs(vR.x))*ft;if(z1>0.){alb=mix(alb,vec3(.028),z1);float tt=step(.5,fract(vR.y*330.))*smoothstep(.0026,.0020,abs(vR.x));alb=mix(alb,vec3(.30),tt*near);h+=tt*.0006;sp=mix(sp,.3,z1);}
  float sd=vX*.06,sm=smoothstep(.0012,-.0012,sd);if(sm>0.){float wv=sin(vR.y*1900.)*.5+sin(vR.x*1900.)*.5;alb=mix(alb,vec3(.026,.029,.031)*(1.+.18*wv*near),sm);float st=smoothstep(.0011,.0005,abs(sd+.0045))*step(.45,fract(vR.y*190.));alb=mix(alb,vec3(.13),st*near);h=mix(h,wv*.00012*near,sm);sp=mix(sp,.06,sm);}
  if(back>.5){alb*=.45;ao*=.6;}
  if(uFP>.5&&vR.y>1.405&&abs(vR.x)<.16)discard;
#elif KIND==4
  float cf=step(1.5,vU.y),hv=vU.y-2.*cf;float a=fract(vU.x*84.)-.5,s=fract(hv/.0052+abs(a)*1.1);float rib=cos(a*6.2832)*.5+.5,st=1.-abs(s-.5)*2.;
  h=(rib*.0019+st*.0007)*near;alb=uHat*(.55+.50*rib*mix(1.,.75+.4*st,near))*(.85+.3*noi(vU*vec2(3.,9.)));sp=.015;gl=8.;fz=.28;tr=.12;
  float du=vU.x-step(.5,vU.x);if(cf>.5&&abs(du+.060)<.022&&abs(hv-.029)<.0135){vec2 q=vec2((du+.060)*.60,hv-.029);alb=vec3(.42,.022,.018);if((abs(q.x)<.0024&&abs(q.y)<.0078)||(abs(q.y)<.0024&&abs(q.x)<.0078))alb=vec3(.62);h=.0005;sp=.05;fz=.05;}
#elif KIND==6
  alb=vec3(.018);sp=.55;gl=60.;
#elif KIND==7
  float id=floor(vX*8.+.5);alb=id<.5?vec3(.030,.078,.088):id<1.5?vec3(.036,.090,.100):id<2.5?vec3(.027,.068,.078):id<3.5?vec3(.020,.022,.024):id<4.5?vec3(.020,.021,.022):id<5.5?vec3(.42,.43,.44):vec3(.02);
  if(id<3.5){float rp=step(.93,fract(vR.x*190.))+step(.93,fract(vR.y*190.))+step(.93,fract(vR.z*190.));alb*=1.+.35*min(rp,1.)*near;h=vn(vR*15.)*.0062+vn(vR*37.+5.)*.0021;sp=.09;gl=20.;}else if(id>4.5&&id<5.5){sp=1.1;gl=70.;}
#elif KIND==8
  bool br=vU.y<4.;float ln=br?texture2D(uNoi,vec2(vU.y*1.9,vU.x*2.2)).r:texture2D(uNoi,vec2(vU.x*17.,vU.y*1.5)).r;float l2=br?texture2D(uNoi,vec2(vU.y*5.3,vU.x*3.)).b:texture2D(uNoi,vec2(vU.x*43.,vU.y*2.)).b;
  h=(ln*.0016+l2*.0009)*near;alb=uHair*(.45+1.1*ln*l2+.35*l2);if(br&&vU.x>.329&&vU.x<.339){alb=vec3(.02);}sp=0.;tr=.25;
  vec2 k=br?vec2(dFdx(vU.y),dFdy(vU.y)):vec2(dFdx(vU.x),dFdy(vU.x));vec3 T=dFdx(vQ)*k.y-dFdy(vQ)*k.x;float Tl=dot(T,T);T=Tl>1e-30?T*inversesqrt(Tl):vec3(0.,1.,0.);
#endif
  float v=sunVis(uHz)*shadow(vP+N*.022+uSun*.03);
  vec3 c;
#if KIND==5
  vec3 r=reflect(rd,N);float fl=pow(1.-sat(-dot(rd,N)),3.);
  vec3 env=r.y>0.?skyBase(r):mix(haze(r),vec3(.045,.050,.030)*(uAmbS*3.+uSunC*.14),smoothstep(0.,-.16,r.y));
  float rg=texture2D(uNoi,vec2(atan(r.x,-r.z)*.35,.3)).g*.16-.02;env=mix(env,uAmbS*.35+uHorA*.10,smoothstep(rg+.012,rg-.012,r.y)*step(-.14,r.y));
  vec3 tint=mix(vec3(1.05,.46,.14),vec3(.30,.55,.85),sat(vU.y*.5+.5+.25*vU.x));
  c=env*mix(tint*.95,vec3(1.),fl)+vec3(.010,.006,.004);c+=uSunC*v*pow(sat(dot(r,uSun)),420.)*5.;
  float ed=smoothstep(.86,1.,abs(vU.y));c*=1.-.35*ed;
#else
  N=bump(N,h);
  float cav=mix(.30,1.,ao);
#if KIND==0
  float nl=dot(N,uSun);vec3 wr=vec3(.42,.20,.13);vec3 df=clamp((nl+wr)/(1.+wr),0.,1.);df=mix(df,vec3(max(nl,0.)),.35);
  vec3 am=mix(uAmbG,uAmbS,N.y*.5+.5)+uHorS*.22*max(dot(N,normalize(vec3(uSun.x,.3,uSun.z))),0.);
  c=alb*(uSunC*(df*v+tr*v*pow(sat(dot(rd,uSun)),3.)*vec3(1.4,.35,.2))*mix(.45,1.,ao)+am*mix(cav*vec3(1.,.88,.82),vec3(1.05,1.,.97),ao)*mix(.35,1.,ao)*uAo*1.45);
#else
  c=shade(alb,N,ao*uAo*1.1,v*mix(.55,1.,ao),rd,tr);
#endif
  c+=alb*lampL(vP,N)*mix(.35,1.,ao);
  vec3 H=normalize(uSun-rd);float nh=sat(dot(N,H)),fr=pow(1.-sat(-dot(rd,N)),5.);
#if KIND==8
  float th=dot(T,H),sn=sqrt(max(0.,1.-th*th));c+=(uHair*1.6*pow(sn,26.)+vec3(.05)*pow(sn,110.))*uSunC*v*.75*ao+uHair*uHorS*fr*.8;
#endif
  c+=sp*(pow(nh,gl)*(gl*.05+.3))*uSunC*v*(.25+.75*ao)*step(0.,dot(N,uSun));
  vec3 rf=reflect(rd,N);c+=(sp*.12+fr*min(sp*1.5,.5))*skyBase(vec3(rf.x,abs(rf.y),rf.z))*ao*uAo;
  c+=fz*pow(1.-sat(-dot(rd,N)),3.)*alb*(uHorS*2.2*ao*uAo+uSunC*v*pow(sat(dot(rd,uSun)*.5+.5),4.)*1.6);
#endif
  gl_FragColor=vec4(air(c,vP),1.);
}`;

GL.drV=`attribute vec3 q;uniform float uT;varying float vA;void main(){float T=sqrt(2.*q.y/9.8),c=T+q.x*1.6,t=mod(uT+q.x*17.,c);float u=max(0.,t-q.z*.022);vec3 p=position;p.y-=4.9*u*u;vA=t<T&&t>.05?1.:0.;if(vA<.5)p.y=-500.;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
GL.drF=`precision highp float;uniform vec3 uSunC,uAmbS;varying float vA;void main(){gl_FragColor=vec4(uSunC*.34+uAmbS*1.1,.62*vA);}`;
