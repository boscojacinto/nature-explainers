{
const $=i=>document.getElementById(i),THREE=window.THREE,V3=THREE.Vector3;
const DATA='data/',SEG=[[0,1026]];
const STOPS=[['Zisler',0],['Pinch',270],['Scree',482],['Ledge',594],['Shelf',664],['Äscher',958]];
// the track under the picture: stops evenly spaced, distance shared out between them
const PX=STOPS.map(x=>x[1]).concat(1026),prog=s=>{let i=0;while(i<PX.length-2&&s>=PX[i+1])i++;return(i+clamp((s-PX[i])/(PX[i+1]-PX[i]),0,1))/(PX.length-1)};
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
let steady=reduced;try{const v=localStorage.getItem('steady');if(v!=null)steady=v==='1'}catch{}
// ---------- load
const FILES={meta:['meta.json','j',62e3],models:['models.json','j',400],near:['near64.json','x',11210476],farA:['farA64.json','x',308272],treesA:['treesA64.json','x',365980],veg:['veg.json','j',265672],chamois:['chamois.json','j',469100],leaf:['leaf.jpg','i',543e3],lime:['lime.jpg','i',536885],body:['boot64.json','x',724852],farn:['farn.jpg','i',1640e3],farm:['farm.jpg','i',1008e3],rock:['rock.jpg','i',423e3],grass:['grass.jpg','i',402e3],grassn:['grassn.jpg','i',417e3],path:['path.jpg','i',196e3],pathn:['pathn.jpg','i',369e3],noise:['noise.jpg','i',65e3]};
const KIT=g=>({hiker:[`hiker_${g}.json`,'j',g==='m'?3465369:3807180],skin:[`skin_${g}.jpg`,'i',100e3]});
const LOOK={who:'m',tone:'2',jac:'red'};try{Object.assign(LOOK,JSON.parse(localStorage.getItem('look')||'{}'))}catch{}if(!'mf'.includes(LOOK.who))LOOK.who='m';if(!TONES[LOOK.tone])LOOK.tone='2';if(!JACKETS[LOOK.jac])LOOK.jac='red';Object.assign(FILES,KIT(LOOK.who));
const total=Object.values(FILES).reduce((a,f)=>a+f[2],0);let got=0;
async function get([f,k],quiet){const r=await fetch(DATA+f);if(!r.ok)throw new Error(f+' '+r.status);const rd=r.body.getReader(),cs=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;cs.push(value);n+=value.length;if(quiet)continue;got+=value.length;$('bar').style.transform=`scaleX(${Math.min(1,got/total)})`;$('pct').textContent=Math.min(99,Math.round(got/total*100))+'%'}
  const u=new Uint8Array(n);let o=0;for(const c of cs){u.set(c,o);o+=c.length}
  if(k==='j')return JSON.parse(new TextDecoder().decode(u));if(k==='x'){const b=atob(new TextDecoder().decode(u.subarray(2,n-2))),o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b.charCodeAt(i);return o.buffer}
  const url=URL.createObjectURL(new Blob([u],{type:'image/jpeg'})),im=new Image();im.src=url;await im.decode();return im}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// ---------- light over the morning: sun height in radians -> palette
const KEY=[ // el, sun, zenith, horizon at sun, horizon away, ambient sky, ambient ground, exposure, night
 [.260,[3.70,3.02,2.18],[.088,.205,.450],[.92,.84,.70],[.46,.58,.72],[.250,.330,.470],[.115,.108,.086],.80,0],
 [.190,[3.70,2.84,1.86],[.090,.200,.430],[1.00,.83,.60],[.44,.54,.68],[.245,.318,.450],[.114,.100,.078],.82,0],
 [.110,[3.60,2.42,1.40],[.090,.186,.405],[1.08,.74,.46],[.42,.47,.60],[.235,.292,.425],[.110,.088,.068],.90,0],
 [.050,[3.40,1.90,.90],[.082,.158,.370],[1.14,.62,.37],[.42,.41,.52],[.222,.258,.398],[.106,.080,.064],1.00,.04],
 [.014,[2.70,1.10,.42],[.070,.128,.325],[1.10,.49,.27],[.38,.345,.46],[.196,.214,.360],[.090,.064,.058],1.10,.15],
 [-.030,[.0,.0,.0],[.052,.092,.255],[.82,.34,.22],[.25,.245,.37],[.138,.156,.300],[.060,.047,.052],1.30,.5]];
function palette(el,U){let i=0;while(i<KEY.length-2&&el<KEY[i+1][0])i++;const a=KEY[i],b=KEY[i+1],f=clamp((a[0]-el)/(a[0]-b[0]),0,1),m=(k)=>a[k].map((v,j)=>mix(v,b[k][j],f));
  U.uSunC.value.set(...m(1));U.uZen.value.set(...m(2));U.uHorS.value.set(...m(3));U.uHorA.value.set(...m(4));U.uAmbS.value.set(...m(5));U.uAmbG.value.set(...m(6));U.uNight.value=mix(a[8],b[8],f);return mix(a[7],b[7],f)}
async function boot(){
  const D={};await Promise.all(Object.entries(FILES).map(async([k,f])=>{D[k]=await get(f)}));$('pct').textContent='Shaping the mountain';await sleep(30);
  try{await Promise.race([document.fonts.load('600 40px Hind'),sleep(1500)])}catch{}
  const cvs=$('view'),ren=new THREE.WebGLRenderer({canvas:cvs,antialias:false,powerPreference:'high-performance',alpha:false,stencil:false});ren.autoClear=false;ren.sortObjects=true;
  const v3=()=>({value:new V3()}),U={uSun:v3(),uSunC:v3(),uZen:v3(),uHorS:v3(),uHorA:v3(),uAmbS:v3(),uAmbG:v3(),uEl:{value:.2},uT:{value:0},uWhite:{value:0},uDeck:{value:-462},uNight:{value:0},uNoi:{value:null},tSh:{value:null},uShM:{value:new THREE.Matrix4},uShOn:{value:0},uGeo:{value:new THREE.Vector4(1,0,0,0)},uPt:{value:new THREE.Vector4(0,-999,0,0)},uLamp:{value:0},uLampD:v3()};
  const W=makeWorld(THREE,D,U),scene=W.scene,cam=new THREE.PerspectiveCamera(70,1,.05,16000);scene.add(cam);W.setStage(0);
  // ---------- body
  const HK=makeHiker(THREE,W,U);await HK.load(LOOK.who,D.hiker,D.skin);HK.use(LOOK.who);HK.look(LOOK.tone,LOOK.jac);
  const boots=[0,1].map(i=>{const g=new THREE.Group,m=new THREE.Mesh(W.part('boot'),W.bodyMat);if(i)m.scale.x=-1;m.rotation.y=i?-.10:.10;g.add(m);scene.add(g);W.cast(m).frustumCulled=false;return g});
  const dark=W.prop({c:[.020,.021,.023],spec:.35}),glass=W.prop({c:[.10,.13,.17],spec:.8}),red=W.prop({c:[.5,.05,.03]}),light=W.prop({c:[.30,.31,.33],spec:.4});
  const pad=new THREE.Group;W.mesh(new THREE.BoxGeometry(.155,.030,.085),dark,null,pad);{const ph=W.mesh(new THREE.BoxGeometry(.150,.006,.074),dark,new V3(0,.050,-.040),pad);ph.rotation.x=.95;for(const e of[-1,1]){W.rod(new V3(e*.05,.012,.012),new V3(e*.05,.030,.012),.005,light,pad);W.rod(new V3(e*.055,.0,-.04),new V3(e*.06,.055,-.085),.005,dark,pad)}}pad.visible=false;scene.add(pad);
  const quad=new THREE.Group,props=[];{const b=W.mesh(new THREE.SphereGeometry(1,18,12),light,null,quad);b.scale.set(.062,.032,.105);W.mesh(new THREE.SphereGeometry(.018,12,10),glass,new V3(0,-.018,-.098),quad);for(const[x,z]of[[-1,-1],[1,-1],[-1,1],[1,1]]){W.rod(new V3(x*.03,.004,z*.05),new V3(x*.135,.014,z*.125),.0075,light,quad);W.rod(new V3(x*.135,-.02,z*.125),new V3(x*.135,.026,z*.125),.011,dark,quad);const pr=new THREE.Mesh(new THREE.CircleGeometry(.088,24),new THREE.MeshBasicMaterial({color:0x222222,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}));pr.rotation.x=-Math.PI/2;pr.position.set(x*.135,.029,z*.125);pr.renderOrder=10;quad.add(pr);props.push(pr)}W.mesh(new THREE.BoxGeometry(.01,.006,.004),red,new V3(0,.0,.105),quad)}quad.visible=false;scene.add(quad);
  // ---------- choughs and a paraglider
  const bm=W.prop({c:[.014,.014,.017],spec:.25,side:THREE.DoubleSide}),yb=W.prop({c:[.75,.50,.05]}),r=W.rng(77),birds=[];
  for(let i=0;i<9;i++){const g=new THREE.Group,b=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),bm);b.scale.set(.045,.042,.16);g.add(b);const t=new THREE.Mesh(new THREE.ConeGeometry(.055,.19,4),bm);t.scale.y=1;t.scale.z=.2;t.rotation.x=-Math.PI/2;t.position.z=.22;g.add(t);const k=new THREE.Mesh(new THREE.ConeGeometry(.012,.05,6),yb);k.rotation.x=-Math.PI/2;k.position.z=-.18;g.add(k);
    const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.07, 0,0,.08, .20,.01,-.09, .22,.01,.07, .38,.0,-.02, .39,0,.05, .30,0,.10],3));wg.setIndex([0,1,2,2,1,3,2,3,4,4,3,5,3,6,5]);wg.computeVertexNormals();wg.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(14),2));
    const a=new THREE.Mesh(wg,bm),c=new THREE.Mesh(wg,bm);c.scale.x=-1;g.add(a,c);scene.add(g);birds.push({g,a,c,ph:r()*6.3,R:9+r()*26,sp:(.28+.2*r())*(r()<.5?-1:1),dy:-16+r()*24,ox:(r()-.4)*34,oz:-14-r()*40,f:0})}
  const pg=new THREE.Group;{const P=[],I=[],N=18;for(let i=0;i<=N;i++){const a=(i/N-.5)*2.1,w=1.35*Math.sqrt(1-Math.pow(i/N*2-1,4)*.75);for(const[z,y]of[[-w*.55,0],[-w*.15,.24],[w*1.1,0]])P.push(Math.sin(a)*5.4,Math.cos(a)*5.4+y+1.5,z);if(i<N){const o=i*3;I.push(o,o+1,o+3,o+3,o+1,o+4,o+1,o+2,o+4,o+4,o+2,o+5)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(P.length/3*2),2));g.setIndex(I);g.computeVertexNormals();pg.add(new THREE.Mesh(g,W.prop({c:[.78,.20,.04],side:THREE.DoubleSide})));
    for(let i=-4;i<=4;i++){const a=i/4*1.0;W.rod(new V3(i<0?-.2:.2,.5,0),new V3(Math.sin(a)*5.3,Math.cos(a)*5.3+1.5,0),.012,bm,pg,4)}const pl=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),bm);pl.scale.set(.28,.42,.7);pg.add(pl);scene.add(pg)}
  const bats=[],bt=W.prop({c:[.016,.013,.012],spec:0,hz:1.5,ao:.35,side:THREE.DoubleSide});for(let i=0;i<16;i++){const g=new THREE.Group,b=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),bt);b.scale.set(.018,.018,.045);g.add(b);const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.03,0,0,.04,.10,.015,-.07,.095,0,.06,.215,0,-.02,.17,0,.075],3));wg.setIndex([0,1,2,2,1,3,2,3,5,2,5,4]);wg.computeVertexNormals();wg.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(12),2));const a=new THREE.Mesh(wg,bt),c=new THREE.Mesh(wg,bt);c.scale.x=-1;g.add(a,c);g.visible=false;scene.add(g);bats.push({g,a,c,d:i*.085+r()*.12,x:(r()-.5)*1.7,y:1.15+r()*1.0,w:r()*6.3})}
  // ---------- falling stones
  const stones=[],sg=new THREE.IcosahedronGeometry(1,0),sm=W.prop({c:[.34,.325,.30]});const rg=[0,1,2,3].map(()=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,cut=[];for(let c=0;c<9;c++)cut.push([new V3(r()-.5,r()-.5,r()-.5).normalize(),.42+.34*r()]);const v=new V3;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);for(const[n,d]of cut){const e=v.dot(n)-d;if(e>0)v.addScaledVector(n,-e)}p.setXYZ(i,v.x*1.25,v.y,v.z*.95)}g.computeVertexNormals();return g});for(let i=0;i<40;i++){const m=new THREE.Mesh(rg[i%4],sm);m.visible=false;scene.add(m);stones.push({m,v:new V3,w:new V3,life:0})}
  const spill=(s,sd,n)=>{let c=0;for(const o of stones){if(o.life>0||c>=n)continue;c++;o.life=7;const x=W.pathT(s)+sd*(.28+r()*.2);o.m.position.set(x,W.pathY(s)+.05,-s-.3*r());o.m.scale.set(.03+r()*.05,.02+r()*.04,.03+r()*.05);o.v.set(sd*(1.1+r()*1.3),.6+r()*.9,(r()-.6)*.8);o.w.set(r()*9,r()*9,r()*9);o.m.visible=true}};
  const rock=(s,z)=>{const o=stones.find(o=>o.life<=0);if(!o)return;o.life=6;const x=W.pathT(s);o.m.position.set(x-2.1-1.6*r(),W.pathY(s)+17+5*r(),-s);o.m.scale.set(z*(.8+.6*r()),z*(.6+.5*r()),z*(.8+.6*r()));o.v.set(1.5+1.6*r(),-4-5*r(),(r()-.5)*1.6);o.w.set(r()*14-7,r()*14-7,r()*14-7);o.m.visible=true};
  const ground0=(x,s)=>{const i=W.row(s),P=W.pos,J=D.meta.J,K=D.meta.K;let a=i*J+K;const sd=x>P[a*3]?1:-1;for(let j=0;j<K-1;j++){const b=a+sd;if((P[b*3]-x)*sd>=0){const f=clamp((x-P[a*3])/((P[b*3]-P[a*3])||1e-6),0,1);return mix(P[a*3+1],P[b*3+1],f)}a=b}return -400},ground=(x,s)=>W.bridge&&s>W.bridge[0]-.3&&s<W.bridge[1]+.3&&Math.abs(x-W.pathT(s))<.9?W.pathY(s)+.006:ground0(x,s);
  // the rock face beside the path: how far left a drone may go at this height
  const face=(s,y)=>{const i=W.row(s),P=W.pos,J=D.meta.J,K=D.meta.K;let m=-1e9;for(const q of[-4,0,4])for(let j=K-1;j>2;j--){const k=(clamp(i+q*3,0,D.meta.R-1)*J+j)*3,dy=Math.abs(P[k+1]-P[k-2]),dx=Math.abs(P[k]-P[k-3]);if(dy>dx*.6&&Math.min(Math.abs(P[k+1]-y),Math.abs(P[k-2]-y))<2)m=Math.max(m,P[k],P[k-3])}return m};
  // ---------- post
  const H=THREE.HalfFloatType,rt=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:H,format:THREE.RGBAFormat,depthBuffer:false,generateMipmaps:false,...o});
  let R0,R1,R2,R3,R4;const fsG=new THREE.PlaneGeometry(2,2),fsC=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsM=new THREE.Mesh(fsG),fsS=new THREE.Scene;fsM.frustumCulled=false;fsS.add(fsM);
  const pm=(f,u)=>new THREE.ShaderMaterial({vertexShader:GL.fsV,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false});
  const V2=()=>({value:new THREE.Vector2}),F=x=>({value:x}),mD=pm(GL.down,{t:F(null),px:V2(),th:F(.9)}),mB=pm(GL.blur,{t:F(null),px:V2()}),mR=pm(GL.rays,{t:F(null),sp:V2(),st:F(.8)}),mC=pm(GL.comp,{t:F(null),tB:F(null),tC:F(null),tR:F(null),uRay:F(0),uRayC:v3(),uExp:F(1),uVig:F(1),uTm:F(0),uFear:F(0),uFade:F(0),uAsp:F(1)});
  const pass=(m,to)=>{fsM.material=m;ren.setRenderTarget(to);ren.render(fsS,fsC)};
  let q=1,L=0,pw=0,ph=0;const resize=(w,h)=>{pw=Math.max(2,w);ph=Math.max(2,h);ren.setPixelRatio(1);ren.setSize(pw,ph,false);for(const t of[R0,R1,R2,R3,R4])t&&t.dispose();
    R0=rt(pw,ph,{depthBuffer:true,samples:L>1?2:4});const a=Math.max(2,pw>>2),b=Math.max(2,ph>>2);R1=rt(a,b);R2=rt(a,b);R3=rt(Math.max(2,a>>2),Math.max(2,b>>2));R4=rt(Math.max(2,a>>2),Math.max(2,b>>2));W.uPx.value=ph/Math.max(1,innerHeight)};
  const size=()=>{const w=innerWidth,h=innerHeight,pr=Math.min(devicePixelRatio||1,1.7)*q;resize(Math.round(w*pr),Math.round(h*pr));cam.aspect=w/h;mC.uniforms.uAsp.value=w/h};size();addEventListener('resize',size);
  // ---------- sun shadows around the walker
  const SN=1536,shR=new THREE.WebGLRenderTarget(SN,SN,{depthBuffer:true,generateMipmaps:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});shR.depthTexture=new THREE.DepthTexture(SN,SN,THREE.UnsignedIntType);shR.depthTexture.minFilter=shR.depthTexture.magFilter=THREE.NearestFilter;
  const SH=19,sc=new THREE.OrthographicCamera(-SH,SH,SH,-SH,1,190),sq=new THREE.Quaternion,bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);U.tSh.value=shR.depthTexture;
  let shN=0;const shadows=()=>{if(L>0&&P.mode==='walk'&&P.pitch>-.55&&(shN++&1)&&U.uShOn.value)return;const on=P.el>.004&&P.white<.1&&!(P.s>2009&&P.s<2047);U.uShOn.value=on?1:0;if(!on)return;const c=P.mode==='walk'?new V3(Math.sin(P.hd)*8,-.5,-Math.cos(P.hd)*8).add(cam.position):new V3(W.pathT(P.s),W.pathY(P.s)+.6,-P.s),sun=U.uSun.value;sc.position.copy(sun).multiplyScalar(95);sc.up.set(0,1,0);sc.lookAt(0,0,0);sc.updateMatrixWorld();
    sq.copy(sc.quaternion).invert();const l=c.clone().applyQuaternion(sq),t=2*SH/SN;l.x=Math.round(l.x/t)*t;l.y=Math.round(l.y/t)*t;l.z=Math.round(l.z*4)/4;l.applyQuaternion(sc.quaternion);sc.position.add(l);sc.updateMatrixWorld();sc.matrixWorldInverse.copy(sc.matrixWorld).invert();
    U.uShM.value.copy(bias).multiply(sc.projectionMatrix).multiply(sc.matrixWorldInverse);
    for(const m of W.chunks)if(m.userData.c)m.userData.c.visible=Math.abs(m.userData.s-P.s)-m.userData.h<(L>0?20:30);for(const q of W.leaves)q.c.visible=q.st===P.st&&q.sp.center.distanceTo(c)<q.sp.radius+14;
    U.uShOn.value=0;const tx=U.tSh.value;U.tSh.value=null;ren.setRenderTarget(shR);ren.clear();ren.render(W.sh,sc);U.tSh.value=tx;U.uShOn.value=1};
  // ---------- state
  const P={turn:0,dir:1,hold:false,face:1,tg:0,F:null,sm:0,grace:0,mode:'walk',s:0,st:0,v:0,walk:false,go:false,yaw:.10,pitch:-.05,ty:.10,tp:-.05,last:-9,ph:0,foot:[-.2,.1],stepN:0,done:0,slip:0,slipped:false,el:-.014,dark:-1,darkDone:false,bat:-1,batDone:false,crack:false,lamp:0,ad:1,hop:0,t:0,fear:0,heart:0,bph:0,gust:0,gT:-1,gV:0,white:0,cap:'',fade:0,ffrom:0,endT:0,auto:0,lag:0};
  let handS=-99,handK=0;const A=makeAudio();window.__walk={P,W,cam,U,ren,A,tick:null,jump:null};
  const GUSTS=[168,437,655,902],S0=()=>SEG[P.st][0],S1=()=>SEG[P.st][1],fired=new Set;
  const CAPS=[[2,12,'No signs. No paint. Just a line in the grass.'],[40,52,'Eighty-six metres of wall on your left.'],[88,99,'The light is coming down the rock to you.'],[141,151,'Do not move.'],[268,278,'It gets thin here. Left hand on the rock.'],[306,314,'Look right. Slowly.'],[420,430,'Round the corner.'],[474,484,'Nobody built a way across this.'],[506,516,'Cloud coming up the gully.'],[592,601,'The ledge. Forty metres down to the grass.'],[622,631,'Breathe out. Keep the hand moving.'],[664,674,'Grass. You are through.'],[712,724,'The whole valley, and nobody in it.'],[862,871,'The wall is back.'],[912,921,'One hundred and seventeen metres, leaning over you.'],[932,941,'Rain that never touches the rock.'],[974,983,'Coffee. You can smell it.'],[1005,1014,'Äscher, 1,454 metres. In by the back way.']];
  let capT=0;const cap=t=>{if(P.cap===t)return;P.cap=t;const e=$('cap');e.classList.remove('on');clearTimeout(capT);capT=setTimeout(()=>{if(t){e.textContent=t;e.classList.add('on')}},e.textContent?380:20)};
  const bump=(a,b,c,d,s)=>sstep(a,b,s)*sstep(d,c,s);
  const speed=s=>{let v=1.62;v=mix(v,.74,bump(276,284,332,342,s));v=mix(v,1.1,bump(424,432,448,458,s));v=mix(v,.98,bump(478,490,588,596,s));v=mix(v,.60,bump(596,604,652,660,s));v=mix(v,1.05,bump(872,877,884,890,s));v=mix(v,1.25,bump(908,920,955,965,s));return mix(v,1.05,sstep(1000,1006,s))*(1-sstep(S1()-3,S1(),s)*.75)};
  const expo=s=>clamp(.16+.72*bump(272,284,334,344,s)+.40*bump(420,430,450,462,s)+.30*bump(480,495,585,596,s)+.84*bump(594,604,654,662,s)+.30*bump(868,876,886,892,s)+.22*bump(900,915,960,975,s)-.06*sstep(1002,1008,s),0,1);
  const jump=s=>{P.rk=-1;P.rkDone=s>236;P.gt=-1;P.gtDone=s>150;P.ad=1;P.cr=0;P.warn=s>905;P.fade=0;P.s=s;P.ph=0;P.stepN=0;P.slip=0;P.slipped=s>540;P.endT=0;P.white=0;P.gT=-1;P.gV=0;fired.clear();GUSTS.forEach(g=>{if(g<s)fired.add(g)});P.dir=1;P.hold=false;P.tg=0;P.F=null;P.v=0;P.sm=s;P.ty=P.yaw=P.turn=0;P.tp=P.pitch=-.06;handK=0;P.lc=null;P.el=elAt(s);cap('');setMode('walk');ui()};window.__walk.jump=jump;
  const elAt=s=>mix(.040,.205,Math.pow(clamp(s/1026,0,1),.86));
  // ---------- input
  let drag=null;cvs.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,id:e.pointerId};try{cvs.setPointerCapture(e.pointerId)}catch{}});
  cvs.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id||!P.go)return;if(P.mode==='selfie'||P.mode==='drone'){const k=.0052*(innerHeight<innerWidth?1:1.15),dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(P.mode==='selfie'){SF.hd-=dx*k;SF.el=clamp(SF.el+dy*k*.8,-.45,1.12)}else{DR.auto=null;orbB();DR.yaw-=dx*k*.8;DR.pit=clamp(DR.pit+dy*k*.8,-1.5,.45)}drag.x=e.clientX;drag.y=e.clientY;return}const k=(cam.fov/innerHeight)*Math.PI/180*1.35;P.ty+=(drag.x-e.clientX)*k;P.tp-=(drag.y-e.clientY)*k;P.tp=clamp(P.tp,-1.38,1.1);drag.x=e.clientX;drag.y=e.clientY;P.last=P.t;$('hint').classList.add('gone')});
  const up=()=>{drag=null};cvs.addEventListener('pointerup',up);cvs.addEventListener('pointercancel',up);
  const keys={};addEventListener('keydown',e=>{if(!P.go){return}const k=e.key;if(P.mode!=='walk'){if(k==='Escape')setMode('walk');else if(k===' '&&e.target.tagName!=='BUTTON'){shoot();e.preventDefault()}keys[k]=1;return}if((k===' '||k==='w'||k==='ArrowUp')&&!e.repeat){if(k===' '&&e.target.tagName==='BUTTON')return;toggle();e.preventDefault()}keys[k]=1});addEventListener('keyup',e=>{keys[e.key]=0});
  const wr=a=>Math.atan2(Math.sin(a),Math.cos(a)),still=()=>!P.walk||P.hold,canBack=()=>P.face<0&&P.s>S0()+1;
  const toggle=()=>{if(P.mode!=='walk'||P.slip>0)return;A.start();if(!still()){P.walk=false;ui();return}
    if(canBack()){P.dir=-1;P.endT=0}else if(P.endT>0)jump(0);else P.dir=1;
    // set off the way you are facing: eyes come round to the path first, then the feet
    const o=wr(P.ty-(P.dir>0?0:Math.PI));if(Math.abs(o)>.9)P.ty-=o;P.walk=true;P.hold=false;P.grace=P.t+1;P.last=P.t;ui()};
  const ui=()=>{const b=$('walk');b.querySelector('span').textContent=!still()?'Stand still':canBack()?'Walk back':P.endT>0?'Walk it again':'Walk on';b.setAttribute('aria-pressed',!still());document.body.dataset.mode=P.mode;document.body.classList.toggle('still',P.go&&still()&&P.slip<=0)};
  $('walk').onclick=toggle;
  $('start').onclick=()=>{A.start();document.body.classList.add('go');P.go=true;P.walk=true;P.last=P.t;ui();setTimeout(()=>$('hint').classList.remove('gone'),10500);setTimeout(()=>$('hint').classList.add('gone'),18500)};
  $('snd').onclick=e=>{const m=!A.muted;A.mute(m);e.currentTarget.setAttribute('aria-pressed',!m);e.currentTarget.textContent=m?'Sound off':'Sound on'};
  const stB=$('steady'),stU=()=>{stB.textContent=steady?'Steady camera':'Full sway';stB.setAttribute('aria-pressed',steady)};stU();stB.onclick=()=>{steady=!steady;try{localStorage.setItem('steady',steady?'1':'0')}catch{}stU()};
  const nav=$('stops');STOPS.forEach(([n,s])=>{const b=document.createElement('button');b.type='button';b.innerHTML='<i></i>';const t=document.createElement('span');t.textContent=n;b.append(t);b.style.left=prog(s)*100+'%';b.setAttribute('aria-label','Go to '+n);b.onclick=()=>{$('veil').classList.add('on');setTimeout(()=>{jump(s);P.walk=true;ui();$('veil').classList.remove('on')},420)};nav.append(b)});
  // ---------- selfie and drone
  const SF={hd:0,el:.18,wide:false,pose:0},DR={p:new V3,v:new V3,yaw:0,pit:-.15,t:0,auto:null,orb:false,L:[0,0],R:[0,0],hum:0},POSES=['Arm down','Peace sign','Thumbs up','Point at the view'];
  const orbB=()=>{DR.orb=false;$('orbit').setAttribute('aria-pressed',false)};
  const setMode=m=>{if(P.mode===m)return;const was=P.mode;P.mode=m;P.walk=false;P.hold=false;pad.visible=m==='launch'||m==='drone';quad.visible=m==='launch';HK.view(m==='walk'||m==='launch');HK.gy=HK.gp=0;$('look').classList.remove('on');$('limit').classList.remove('on');
    if(m==='selfie'){P.F=null;SF.hd=(P.hd||0)+Math.PI-.12;SF.el=.50;SF.pose=0;SF.ox=.045;SF.wide=false;poseB()}
    if(m==='launch'){DR.t=0;P.ty=P.turn;P.tp=-.05}
    if(m==='drone'){DR.t=0;DR.auto={t:0};DR.v.set(0,0,0);orbB();$('limit').textContent='Only in here. Drones are banned in the real Alpstein, to protect wildlife.';$('limit').classList.add('on');setTimeout(()=>$('limit').classList.remove('on'),6500)}
    if(was==='drone'||was==='selfie'){P.F=null;P.ty=P.yaw=P.turn=P.dir>0?0:Math.PI;P.tp=P.pitch=-.06}A.drone&&A.drone(m==='launch'||m==='drone'?.5:0);ui()};
  const poseB=()=>{$('pose').textContent=POSES[SF.pose];$('wide').textContent=SF.wide?'0.5×':'1×'};
  const veil=(f)=>{$('veil').classList.add('on');setTimeout(()=>{f();$('veil').classList.remove('on')},380)};
  $('bSelfie').onclick=()=>{A.start();veil(()=>setMode('selfie'))};$('bDrone').onclick=()=>{A.start();setMode('launch')};
  for(const b of document.querySelectorAll('.back'))b.onclick=()=>veil(()=>setMode('walk'));
  $('pose').onclick=()=>{SF.pose=(SF.pose+1)%POSES.length;poseB()};$('wide').onclick=()=>{SF.wide=!SF.wide;poseB()};
  $('orbit').onclick=()=>{DR.auto=null;DR.orb=!DR.orb;$('orbit').setAttribute('aria-pressed',DR.orb);if(DR.orb){const c=hikerC();DR.r=Math.max(3.2,Math.hypot(DR.p.x-c.x,DR.p.z-c.z));DR.h=DR.p.y-c.y;DR.a=Math.atan2(DR.p.x-c.x,-(DR.p.z-c.z))}};
  const hikerC=()=>new V3(W.pathT(P.s),W.pathY(P.s)+1.35,-P.s);
  document.querySelectorAll('.stick').forEach(el=>{let id=null;const k=el.id==='stL'?'L':'R',kn=el.firstElementChild;const mv=e=>{const r=el.getBoundingClientRect(),m=r.width/2;let x=(e.clientX-r.left-m)/(m*.78),y=(e.clientY-r.top-m)/(m*.78);const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}DR[k][0]=x;DR[k][1]=y;kn.style.transform=`translate(${x*m*.62}px,${y*m*.62}px)`;if(l>.15){DR.auto=null;orbB()}};
    const off=e=>{if(e.pointerId!==id)return;id=null;DR[k][0]=DR[k][1]=0;kn.style.transform=''};el.addEventListener('pointerdown',e=>{id=e.pointerId;el.setPointerCapture(id);mv(e);e.preventDefault()});el.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e)});el.addEventListener('pointerup',off);el.addEventListener('pointercancel',off)});
  // look panel
  const LK=$('look'),save=()=>{try{localStorage.setItem('look',JSON.stringify(LOOK))}catch{}};const lkU=()=>{for(const b of LK.querySelectorAll('[data-k]'))b.setAttribute('aria-pressed',LOOK[b.dataset.k]===b.dataset.v)};
  const srgb=a=>'rgb('+a.map(v=>Math.round(255*Math.pow(v,1/2.2))).join()+')';const sw=(row,k,o,names)=>{for(const v in o){const b=document.createElement('button');b.type='button';b.dataset.k=k;b.dataset.v=v;b.style.background=srgb(o[v]);b.setAttribute('aria-label',names(v));row.append(b)}};
  sw($('tones'),'tone',TONES,v=>'Skin tone '+v);sw($('jacks'),'jac',JACKETS,v=>v+' jacket');lkU();
  LK.addEventListener('click',async e=>{const b=e.target.closest('[data-k]');if(!b)return;const k=b.dataset.k,v=b.dataset.v;if(k==='who'&&v!==LOOK.who){if(!HK.data[v]){b.textContent='Loading';try{const f=KIT(v),[j,im]=await Promise.all([get(f.hiker,true),get(f.skin,true)]);await HK.load(v,j,im)}catch(err){b.textContent='Try again';return}b.textContent=v==='m'?'Him':'Her'}LOOK.who=v;HK.use(v);HK.view(false)}else LOOK[k]=v;HK.look(LOOK.tone,LOOK.jac);save();lkU()});
  $('bLook').onclick=()=>LK.classList.toggle('on');
  // photos
  let dl=null,shot=null;
  // on an ordinary web page the browser can save the file itself; inside Claude the page has to ask
  if(!window.claude){dl={save:async({filename,data})=>{const u=URL.createObjectURL(data),l=document.createElement('a');l.href=u;l.download=filename;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),9000)}};$('keep').hidden=false;$('hold').hidden=true}
  else try{window.claude.use?.('downloads').then(d=>{dl=d;$('keep').hidden=!d;$('hold').hidden=!!d})}catch{}
  const shoot=()=>{if(!/selfie|drone/.test(P.mode)||$('album').classList.contains('on'))return;A.shutter&&A.shutter();const pw0=pw,ph0=ph,k=1800/Math.max(innerWidth,innerHeight);resize(Math.round(innerWidth*k),Math.round(innerHeight*k));const f=P.fear;mC.uniforms.uFear.value=0;draw();cvs.toBlob(b=>{if(!b)return;shot=b;const im=$('snap');if(im.src)URL.revokeObjectURL(im.src);im.src=URL.createObjectURL(b);$('said').textContent='';setTimeout(()=>$('album').classList.add('on'),260)},'image/jpeg',.93);resize(pw0,ph0);draw();const fl=$('flash');fl.classList.remove('on');void fl.offsetWidth;fl.classList.add('on')};
  for(const b of document.querySelectorAll('.shut'))b.onclick=shoot;$('more').onclick=()=>$('album').classList.remove('on');
  $('keep').onclick=async()=>{if(!dl||!shot)return;try{await dl.save({filename:`zisler-aescher-${P.mode}-${Date.now()%100000}.jpg`,data:shot});$('said').textContent='Saved.'}catch(e){$('said').textContent='Not saved. Press and hold the photo to keep it.'}};
  const buzz=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch{}};
  // ---------- frame
  const eye=new V3,fwd=new V3;
  function tick(dt){
    P.t+=dt;const t=P.t,s0=P.s;
    if(P.go&&P.fade<1)P.fade=Math.min(1,P.fade+dt*.9);if(!P.go)P.fade=Math.min(1,P.fade+dt*.7);
    // walking
    const base0=P.dir>0?0:Math.PI,lined=Math.abs(wr(P.turn-base0))<.45,want=P.walk&&!P.hold&&lined&&P.slip<=0&&P.endT<=0?speed(P.s)*(P.dark>=.25&&P.dark<2.9?0:1):0,v0=P.v;P.v+=(want-P.v)*(1-Math.exp(-dt*(want?2.2:P.hold?10:6)));if(!want&&P.v<.02)P.v=0;if(v0<=.06&&P.v>.06)P.ph=Math.ceil(P.ph);const cl_=1/Math.hypot(1,(W.pathT(P.s+.8)-W.pathT(P.s-.8))/1.6);P.s=clamp(P.s+P.dir*P.v*dt*cl_,S0(),S1());const s=P.s;P.sm=Math.max(P.sm,s);
    if(P.dir<0&&P.walk&&s<=S0()+.01){P.walk=false;ui()}
    if(s>=S1()-.02&&P.dir>0&&P.endT<=0&&P.go&&P.mode==='walk'){P.endT=.01;P.walk=false;cap('Nobody saw which way you came.');setTimeout(()=>cap(''),7000);ui()}
    // rock from above, across the line just ahead
    if(s>236&&!P.rkDone&&P.walk&&P.dir>0){P.rkDone=true;P.rk=0;A.crackHigh();A.gasp();setTimeout(()=>{if(P.rk>=0)cap('Above you.')},350);setTimeout(()=>{A.fall(.2);buzz([60,30,90,40,160])},900);setTimeout(()=>cap(''),4300);P.rx=s+5.2}
    if(P.rk>=0){const b=P.rk;P.rk+=dt;for(let i=0;i<22;i++){const t0=.95+i*.085+(i%3)*.05;if(b<t0&&P.rk>=t0)rock(P.rx+(r()-.5)*3.4,i<3?.19:.045+.10*Math.pow(r(),1.6))}if(P.rk>6)P.rk=-1}
    // the chamois and her kid
    if(P.gt<0&&!P.gtDone&&s>134&&P.dir>0){P.gt=0;P.gs=158.5}
    if(P.gt>=0){P.gt+=dt;if(!P.run&&(s>P.gs-7.2||P.gt>26)){P.run=.001;A.whistle();P.gtDone=true}if(P.run){P.run+=dt;if(P.run>7){P.run=0;P.gt=-1}}}
    if(P.endT>0)P.endT+=dt;
    const STR=.74,pb=P.ph;P.ph+=P.v*dt/STR;if(Math.floor(P.ph)>Math.floor(pb)){const n=Math.floor(P.ph),sd=n&1?1:-1;if(s>482&&s<600){A.scree(sd);if(Math.random()<.5)spill(s,1,2)}else A.step(.75+.35*Math.random(),sd);if(expo(s)>.6&&Math.random()<.16){spill(s,1,1);A.knock(.12,1700,Math.random()<.5?-.6:.6,.4,.4);A.knock(.07,1500,.5,.6,.95)}}
    // gusts
    for(const g of GUSTS)if(s>g&&!fired.has(g)){fired.add(g);P.gT=0;buzz([40,60,90])}
    let gt=0;if(P.gT>=0){P.gT+=dt;gt=sstep(0,1.1,P.gT)*sstep(5.2,2.6,P.gT);if(P.gT>5.5)P.gT=-1}P.gust+=(gt-P.gust)*(1-Math.exp(-dt*5));
    // cloud over the ridge
    const wt=.078*bump(506,538,596,616,s);P.white+=(wt-P.white)*(1-Math.exp(-dt*.9));if(P.white<.0008)P.white=0;
    // the slip
    if(s>537&&!P.slipped&&P.walk){P.slipped=true;P.slip=6.2;P.slipT=0;A.scrape(.5);A.gasp();A.fall(.65);spill(s+.3,1,14);buzz([120,30,60,30,200]);cap('');setTimeout(()=>cap('The whole slope moves.'),1300);setTimeout(()=>cap(''),6200)}
    let sl=0,slo=0;if(P.slip>0){P.slip-=dt;if(P.slip<=0)setTimeout(ui,0);P.slipT+=dt;sl=sstep(0,.16,P.slipT)*(1-sstep(1.1,3.4,P.slipT));slo=sstep(.1,.7,P.slipT)*(1-sstep(3.6,6.0,P.slipT))}
    if(steady){sl*=.25;slo*=.35}
    // fear
    const look=sstep(-.35,-1.0,P.pitch),ex=expo(s);P.fear+=(clamp(ex*(.45+.5*look)+P.gust*.3+(P.slip>0?.7:0)+(P.rk>=0&&P.rk<4?.85:0),0,1)*(P.endT>0?.25:1)-P.fear)*(1-Math.exp(-dt*1.6));
    P.heart+=dt*(1.05+1.15*P.fear);if(P.heart>1){P.heart-=1;if(P.go&&P.fear>.3){A.beat((P.fear-.2)*.75);if(P.fear>.72)buzz(18)}}
    P.bph+=dt*(1.7+2.6*P.fear+P.v*.5);A.breath(P.go?.5+1.3*P.fear:0,P.bph);const gl=bump(470,490,590,604,s),shf=bump(664,690,850,880,s);A.wind(.13+.30*ex+.10*gl+(P.endT>0?-.08:0)-.03*shf,P.gust,t);
    A.swell(.50*bump(84,96,126,146,s)+.72*bump(604,612,640,660,s)*(P.white<.03?1:.3)+.66*bump(664,672,716,742,s)+.45*bump(996,1006,1016,1026,s)+(P.endT>2?.5*sstep(2,9,P.endT)*sstep(70,48,P.endT):0),1.5);
    if(Math.random()<dt*.15)A.chough(.05+.07*Math.random(),Math.random()*1.6-.8);if(Math.random()<dt*(.35+.6*shf))A.bell(.035*Math.random(),.6);if(Math.random()<dt*(.08+.2*shf))A.tit(.02+.02*Math.random(),Math.random()*1.8-.9);if(s>905&&s<975&&Math.random()<dt*9*bump(905,925,955,975,s))A.drop(Math.random()*.9-.2);if(s>455&&s<600&&Math.random()<dt*.35)A.knock(.05+.08*Math.random(),1200+900*Math.random(),-.5,.8);
    // captions
    if(P.go&&P.slip<=0&&P.endT<=0){let c='';for(const[a,b,x]of CAPS)if(s>=a&&s<b)c=x;if(c||!/whole slope|Above you|Nobody saw/.test(P.cap))cap(c)}
    // look
    if(P.mode!=='walk'){}else if(keys.ArrowLeft||keys.a){P.ty-=dt*1.2;P.last=t}if(P.mode==='walk'&&(keys.ArrowRight||keys.d)){P.ty+=dt*1.2;P.last=t}if(keys.PageDown){P.tp-=dt;P.last=t}if(keys.PageUp){P.tp+=dt;P.last=t}P.tp=clamp(P.tp,-1.45,1.1);
    if(P.mode==='walk'&&P.walk&&!P.hold&&!drag&&t-P.last>4.5){const k=1-Math.exp(-dt*.55),w=Math.round((P.ty-base0)/6.283185)*6.283185;P.ty-=w;P.yaw-=w;P.turn-=w;P.ty+=(base0-P.ty)*k;P.tp+=(-.10-P.tp)*k}
    const lk=1-Math.exp(-dt*14);P.yaw+=(P.ty-P.yaw)*lk;P.pitch+=(P.tp-P.pitch)*lk;
    // legs follow the walk, eyes follow you: glance and keep going, turn further and you stop and face it
    if(P.mode==='walk'||P.mode==='launch'){const rel=Math.abs(wr(P.yaw-base0)),f=Math.abs(wr(P.yaw))>1.9?-1:1;
      if(P.mode==='walk'&&P.walk&&P.go&&P.slip<=0&&t>P.grace){if(!P.hold&&rel>1.38){P.hold=true;ui()}else if(P.hold&&rel<.95){P.hold=false;ui()}}
      if(f!==P.face){P.face=f;ui()}
      P.turn+=Math.round((P.yaw-P.turn)/6.283185)*6.283185;const rr=Math.abs(P.yaw-P.turn),going=P.walk&&!P.hold||P.v>.08;if(rr>.72)P.tg=1;if(rr<.14)P.tg=0;
      const tgt=going?P.turn+wr(base0-P.turn):P.tg?P.yaw:P.turn;P.turn+=clamp((tgt-P.turn)*(1-Math.exp(-dt*6)),-3.8*dt,3.8*dt);P.yaw=clamp(P.yaw,P.turn-1.45,P.turn+1.45)}
    // sun
    P.el=elAt(P.st?Math.max(P.sm,1990):P.sm)+(P.endT>0?Math.min(.03,P.endT*.0004):0);const SAZ=D.meta.saz[P.st];const ex0=palette(P.el,U);U.uEl.value=P.el;const ce=Math.cos(P.el);U.uSun.value.set(Math.sin(SAZ)*ce,Math.sin(P.el),-Math.cos(SAZ)*ce).normalize();
    U.uSunC.value.multiplyScalar(1-.86*Math.min(1,P.white*4.5));U.uT.value=t;U.uWhite.value=P.white;W.uStar.value=0;W.lamp.value=.06;U.uDeck.value=mix(-262,-575,sstep(0,860,P.sm));U.uLamp.value=0;
    W.uT2.value=t;W.uGust.value=P.gust;
    // path frame
    const px=W.pathT(s),sA=W.pathT(s+1.6)-W.pathT(s-1.2),hd=Math.atan2(sA,2.8),py=W.pathY(s);P.hd=P.hd==null?hd:P.hd+(hd-P.hd)*(1-Math.exp(-dt*3));
    fwd.set(Math.sin(P.hd),0,-Math.cos(P.hd));const rx=Math.cos(P.hd),rz=Math.sin(P.hd),am=steady?.15:1,mv=clamp(P.v/.9,0,1),c1=Math.sin(P.ph*Math.PI),c2=Math.abs(Math.cos(P.ph*Math.PI));
    const sway=(Math.sin(t*.83)*.010+Math.sin(t*1.37+1)*.007)*(1+2.2*P.fear)*am,gp=P.gust*am;
    const lat=c1*.022*mv*am+sway+gp*.10*(1+.3*Math.sin(t*9))+sl*.16,vert=-c2*.034*mv*am+Math.sin(P.bph)*.004*(1+P.fear*2)*am-sl*.30-P.gust*.05*am;
    const ck=handK*(P.lc?P.lc.sd:0)*.10,r2=P.yaw-P.turn,lkd=sstep(-.25,-1.1,P.pitch),sep=.100+.190*lkd,hipH=P.hd+P.turn,sdc=sep*Math.sin(r2);eye.set(px+rx*(lat+ck)+Math.cos(hipH)*sdc,py+1.63+vert,-s+rz*(lat+ck)+Math.sin(hipH)*sdc);cam.position.copy(eye);
    const yaw=P.hd+P.yaw+slo*.95+(Math.sin(t*.61)*.006+Math.sin(t*1.9)*.002)*am*(1+P.fear),pit=clamp(P.pitch-slo*.95*(1+P.pitch*.5)+c2*.006*mv*am+Math.sin(t*.74)*.004*am-P.gust*.05*am,-1.5,1.2);
    cam.rotation.order='YXZ';cam.rotation.set(pit,-yaw,-(c1*.006*mv*am)-gp*.055*(1+.25*Math.sin(t*7.3))-sl*.17+sway*.3);
    const asp=cam.aspect,bfov=asp<1?mix(74,64,clamp((asp-.45)/.55,0,1)):58;cam.fov=bfov+(steady?0:1)*(10*look*ex+6*sl+3*P.gust);cam.updateProjectionMatrix();cam.updateMatrixWorld();cam.getWorldDirection(U.uLampD.value);
    // body
    const Lt=W.light(s);for(const m of[W.bodyMat,pad.children[0].material,light,glass]){m.uniforms.uHz.value=Lt.hz;m.uniforms.uAo.value=Math.min(1,.02+1.25*Lt.ao)}sm.uniforms.uHz.value=Lt.hz;HK.uni.uHz.value=Lt.hz-.03;HK.uni.uAo.value=Math.min(1,.02+1.3*Lt.ao);
    const fpv=P.mode==='walk'||P.mode==='launch',bh=P.mode==='selfie'?SF.hd:P.hd+P.turn,tws=fpv?clamp(r2*.55,-.65,.65):0,bf=new V3(Math.sin(bh),0,-Math.cos(bh)),br=new V3(Math.cos(bh),0,Math.sin(bh)),sh=P.ph-Math.floor(P.ph),nx=(Math.floor(P.ph)+1)&1,feet={},bsc=HK.sex==='f'?.93:1;
    // feet stay where they were put down; they only move by stepping
    const mov=fpv&&P.v>.06,thd=P.hd+base0,tr=[Math.cos(thd),Math.sin(thd)],rest=i=>{const sd=i?1:-1,w=sd*(fpv?Math.min(.105,W.pathW(s)*.35+.05):.115),f=.03+sd*.025;return[px+rx*ck*.5+br.x*w+bf.x*f,-s+rz*ck*.5+br.z*w+bf.z*f]};
    if(!P.F||P.F.some(f=>Math.hypot(f.x-px,f.z+s)>1.5))P.F=[0,1].map(i=>{const[x,z]=rest(i);return{x,z,h:bh,k:-1,sw:null,L:0}});
    for(let i=0;i<2;i++){const sd=i?1:-1,f=P.F[i],g=boots[i];let lift=0,rot=0,splay=.14;
      if(mov){splay=.05;f.k=-1;if(i===nx){const n=Math.floor(P.ph);if(f.sw!==n){f.sw=n;f.fx=f.x;f.fz=f.z;f.fh=f.h}const k=sstep(.10,.94,sh),ts=s+P.dir*STR*.52*cl_,off=sd*Math.min(.105,W.pathW(ts)*.35+.045);f.x=mix(f.fx,W.pathT(ts)+tr[0]*off+rx*ck*.5,k);f.z=mix(f.fz,-ts+tr[1]*off,k);f.h=f.fh+wr(thd-f.fh)*k;lift=Math.sin(k*Math.PI)*.11*Math.min(1,P.v/.5);rot=Math.sin(k*Math.PI*2)*-.34}f.L=lift}
      else{f.sw=null;const[x,z]=rest(i),e=Math.hypot(x-f.x,z-f.z),a=Math.abs(wr(bh-f.h)),o=P.F[1-i];if(f.k<0&&o.k<0&&P.slip<=0&&(e>.085||a>.30)){const[ox,oz]=rest(1-i),eo=Math.hypot(ox-o.x,oz-o.z)+Math.abs(wr(bh-o.h))*.3;if(e+a*.3>=eo||i===1){f.k=0;f.fx=f.x;f.fz=f.z;f.fh=f.h}}
        if(f.k>=0){f.k=Math.min(1,f.k+dt/.27);const k=sstep(0,1,f.k);f.x=mix(f.fx,x,k);f.z=mix(f.fz,z,k);f.h=f.fh+wr(bh-f.fh)*k;lift=Math.sin(k*Math.PI)*.055;rot=-Math.sin(k*Math.PI)*.10;if(f.k>=1){f.k=-1;if(P.go&&P.fade>.6)A.step(.28,sd)}}f.L=Math.max(lift,f.L*Math.exp(-dt*14));lift=f.L}
      const x=f.x+(i?br.x*sl*.14:0),z=f.z+(i?br.z*sl*.14:0);g.position.set(x,ground(x,-z)+lift+.004-(i?sl*.16:0),z);g.rotation.set(rot-(i?sl*.3:0),-f.h-sd*splay,i?-sl*.35:0,'YXZ');
      g.scale.setScalar(bsc);g.updateMatrixWorld();feet[i?'R':'L']={p:g.localToWorld(new V3(0,.100/bsc,.050)),q:g.quaternion.clone()}}
    W.uFeet.value.set(px,py+.1,-s);
    const gy=Math.min(feet.L.p.y,feet.R.p.y)-.104,S={x:px,y:Math.max(gy,fpv?py-.25:gy),z:-s,hd:bh,breath:Math.sin(P.bph)*(.6+P.fear),feet,hands:{},drop:.012,fwd:0,side:0,turn:tws};
    const ah=bh+tws*.85,af=new V3(Math.sin(ah),0,-Math.cos(ah)),ar=new V3(Math.cos(ah),0,Math.sin(ah));
    const at=(o,r,u,f)=>new V3(o.x+ar.x*r+af.x*f,o.y+u,o.z+ar.z*r+af.z*f),vec=(r,u,f)=>new V3(ar.x*r+af.x*f,u,ar.z*r+af.z*f).normalize(),base={x:S.x,y:S.y,z:S.z};
    const sw0=Math.cos(P.ph*Math.PI)*mv,idle=(sg,out=0)=>({p:at(base,sg*(.265+out),.945+.012*Math.sin(P.bph+sg),.035),pole:vec(sg*.45,-.1,-1),fd:vec(sg*.02,-1,.16),pn:vec(-sg,-.05,.10),curl:'rest'});
    if(fpv){const lk=lkd,bk=Math.max(.03,sep*Math.cos(r2));S.x=px+rx*(lat*.7+ck)-bf.x*bk;S.z=-s+rz*(lat*.7+ck)-bf.z*bk;S.gaze=cam.position.clone().add(cam.getWorldDirection(new V3).multiplyScalar(4));S.drop=.030-vert*.8+sl*.22;S.twist=sw0*.16;S.sway=c1*.018*mv;S.lean=(.03+.05*mv)*(1-lk);base.x=S.x;base.z=S.z;base.y-=S.drop-.03;
      for(const k of'LR'){const sg=k==='L'?-1:1,w=sw0*sg;S.hands[k]={p:at(base,sg*(.255-.03*Math.abs(w)),.965+.05*Math.abs(w)+.02*mv+sl*.25,.07+.17*w+.05*mv),pole:vec(sg*.35,-.2,-1),fd:vec(-sg*.06,-1+.35*Math.max(0,w),.25+.35*w),pn:vec(-sg,-.05,.15),curl:'rest'}}
      // hand on the cable
      const dr=P.dir;let C=null;for(const k of W.cables)if(dr>0?s+.35>k.s0&&s+.55<k.s1:s-.35<k.s1&&s-.55>k.s0)C=k;if(P.mode==='launch'||Math.abs(wr(P.turn-base0))>.5)C=null;handK+=((C?1:0)-handK)*(1-Math.exp(-dt*(C?3.5:7)));if(C)P.lc=C;
      if(handK>.02&&P.lc){const Cb=P.lc,sg=Cb.sd*dr,K0=sg<0?'L':'R';let hd_=(handS-s)*dr;if(hd_<-.25||hd_>.8)handS=s+dr*(hd_=.42);if(hd_<.10&&P.v>.01)P.hm=1;if(P.hm){handS+=dr*dt*(P.v+1.5);if(hd_>.52)P.hm=0}
        const c=Cb.at(clamp(handS,Cb.s0,Cb.s1));c.y+=P.hm?.045:0;const hp=S.hands[K0],g={p:c.clone().addScaledVector(br,-sg*.052).addScaledVector(bf,-.030).add(new V3(0,.052,0)),fd:vec(sg*.62,-.34,.42),pn:vec(sg*.30,-.92,-.05),pole:vec(sg*.55,-.75,-.5)};if(Cb.rock){const w=c.clone().addScaledVector(br,-sg*.045);g.p=w;g.fd=vec(sg*.18,.74,.60);g.pn=vec(sg,.06,-.05);g.pole=vec(sg*.35,-.9,-.45)}hp.p.lerp(g.p,handK);hp.fd.lerp(g.fd,handK).normalize();hp.pn.lerp(g.pn,handK).normalize();hp.pole.lerp(g.pole,handK).normalize();hp.curl=Cb.rock?'rest':P.hm?'hold':'grip';hp.ext=1}
      if(P.mode==='launch'){for(const k of'LR'){const sg=k==='L'?-1:1;S.hands[k]={p:at(base,sg*.100,1.10,.26),pole:vec(sg*.7,-.8,-.3),fd:vec(-sg*.28,.05,1),pn:vec(-sg*.75,.55,-.1),curl:'pad'}}}}
    else if(P.mode==='selfie'){const ce=Math.cos(SF.el),se=Math.sin(SF.el);S.arch=.03+Math.max(0,SF.el)*.05;S.tilt=.05;S.twist=-.10;
      const shd=at(base,.175,1.435,.02),dir=vec(.36*ce,se,ce),wr=shd.clone().addScaledVector(dir,HK.len.up+HK.len.lo-.010);SF.ph=wr.clone().addScaledVector(dir,.090).add(new V3(0,.060,0)).addScaledVector(br,-.155);
      S.hands.R={p:wr,pole:vec(.5,-.8,-.1),fd:vec(-.25,se+.30,ce),pn:vec(-.75,-.15,-.55),curl:'hold',reach:.12,shrug:.08*se};
      const o=SF.pose,idL=idle(-1,.02),wp=o===1?at(base,-.150,1.420,.165):at(base,-.205,1.385,.185),tv=SF.ph.clone().sub(wp).normalize(),upv=new V3(0,1,0).addScaledVector(br,-.12).addScaledVector(tv,-(tv.y-.12*tv.dot(br))).normalize();S.hands.L=o===1?{p:wp,pole:vec(-.6,-1,.0),fd:upv,pn:tv,curl:'peace'}:o===2?{p:wp,pole:vec(-.7,-1,-.1),fd:new V3().crossVectors(tv,upv).multiplyScalar(Math.sign(new V3().crossVectors(tv,upv).dot(br))||1),pn:tv.clone().negate(),curl:'thumb'}:o===3?{p:at(base,-.640,1.560,-.120),pole:vec(-.1,-1,-.2),fd:vec(-.9,.28,-.25),pn:vec(.1,-.95,.25),curl:'point'}:idL;
      S.gaze=SF.ph.clone();S.sway=.012*Math.sin(t*.5)}
    else{const d=DR.p;S.gaze=d.clone();for(const k of'LR'){const sg=k==='L'?-1:1;S.hands[k]={p:at(base,sg*.100,1.085,.255),pole:vec(sg*.7,-.8,-.3),fd:vec(-sg*.28,.05,1),pn:vec(-sg*.75,.55,-.1),curl:'pad'}}S.sway=.014*Math.sin(t*.43);S.lean=-.02}
    HK.pose(S,dt);
    if(pad.visible){const a=HK.at('hand.L'),b=HK.at('hand.R');pad.position.copy(a).add(b).multiplyScalar(.5).addScaledVector(bf,.085).add(new V3(0,.030,0));pad.rotation.set(.30,-bh,0,'YXZ')}
    // the camera leaves the body
    if(P.mode==='launch'){DR.t+=dt;const u=DR.t,k=sstep(.3,2.0,u);quad.position.set(px+bf.x*mix(.85,3.0,k),py+mix(.95,2.25,k)+.02*Math.sin(t*6),-s+bf.z*mix(.85,3.0,k));quad.rotation.set(.10*k*(1-k)*4,-bh+Math.PI*k,.03*Math.sin(t*5),'YXZ');A.drone&&A.drone(.35+.5*k);if(u>2.15){DR.p.copy(quad.position);DR.yaw=bh+Math.PI;DR.pit=-.12;setMode('drone')}}
    if(P.mode==='selfie'){const hp=HK.headPos,c=SF.ph,tg=hp.clone().addScaledVector(br,SF.ox+=((SF.pose===1||SF.pose===2?-.078:cam.aspect<1?.045:.12)-SF.ox)*(1-Math.exp(-dt*3))).add(new V3(0,cam.aspect<1?.035:.01,0));cam.position.copy(c).add(new V3(Math.sin(t*1.9),Math.sin(t*2.6+1),Math.cos(t*2.1)).multiplyScalar(.0022*am));cam.up.set(0,1,0);cam.lookAt(tg);cam.rotateZ(.03+.008*Math.sin(t*.7));cam.fov=SF.wide?(cam.aspect<1?104:88):(cam.aspect<1?76:58);cam.updateProjectionMatrix();cam.updateMatrixWorld()}
    if(P.mode==='drone'){DR.t+=dt;const d=DR,c=hikerC();
      if(d.auto){d.auto.t+=dt;const k=sstep(0,7.5,d.auto.t),a=bh+mix(0,Math.PI*.72,k),rr=mix(3.0,7.5,sstep(0,6,d.auto.t)),y=c.y+mix(.9,2.6,k);d.p.set(c.x+Math.sin(a)*rr,y,c.z-Math.cos(a)*rr);d.yaw=a+Math.PI;d.pit=Math.atan2(c.y+.1-y,rr);if(d.auto.t>7.5)d.auto=null}
      else if(d.orb){if(1){d.op=(d.op||0)+dt*.17;d.a+=wr(Math.PI*.5+1.05*Math.sin(d.op)-d.a)*(1-Math.exp(-dt*.9))}else d.a+=dt*.22*Math.min(1,7/d.r+.25);const y=c.y+d.h;d.p.set(c.x+Math.sin(d.a)*d.r,y,c.z-Math.cos(d.a)*d.r);const ya=d.a+Math.PI;d.yaw+=Math.atan2(Math.sin(ya-d.yaw),Math.cos(ya-d.yaw))*(1-Math.exp(-dt*3));d.pit+=(Math.atan2(-d.h,d.r)-d.pit)*(1-Math.exp(-dt*3));d.v.set(0,0,0)}
      else{const kx=(keys.d?1:0)-(keys.a?1:0),ky=(keys.s?1:0)-(keys.w?1:0),tx=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0),ty=(keys.ArrowDown?1:0)-(keys.ArrowUp?1:0),e=v=>Math.sign(v)*v*v*.75+v*.25,mx=e(d.R[0]+kx),my=e(d.R[1]+ky),th=e(d.L[1]+ty);d.yaw+=e(d.L[0]+tx)*1.35*dt;const far=d.p.distanceTo(c),sp=mix(5,15,sstep(6,60,far)),sy=Math.sin(d.yaw),cy=Math.cos(d.yaw),w=new V3(cy*mx*sp-sy*my*sp,-th*sp*.55,sy*mx*sp+cy*my*sp);d.v.lerp(w,1-Math.exp(-dt*1.9));d.v.x+=Math.sin(t*.9)*.05*P.gust;d.p.addScaledVector(d.v,dt);
        if(far>420){d.p.sub(c).setLength(420).add(c);$('limit').textContent='Edge of signal range';$('limit').classList.add('on');d.edge=1}else if(d.edge&&far<405){d.edge=0;$('limit').classList.remove('on')}
        const o=d.p.clone().sub(c);o.y+=.35;if(o.length()<1.5)d.p.addScaledVector(o.normalize(),1.5-o.length()+.02)}
      {const ds0=-d.p.z;if(ds0>-215&&ds0<1400&&d.p.x<W.pathT(ds0)+4&&d.p.y<W.topY(ds0,d.p.x)-.5&&!(d.auto&&d.auto.t<2)){const fx=face(-d.p.z,d.p.y)+1.7;if(fx>-1e8&&d.p.x<fx){d.p.x+=(fx-d.p.x)*Math.min(1,dt*10);d.v.x=Math.max(d.v.x,0)}}}
      const ds=-d.p.z,gr=Math.abs(d.p.x)<398&&ds>-220&&ds<1410?ground(d.p.x,ds):W.groundFar(ds,d.p.x),lo=gr+.7;if(d.p.y<lo)d.p.y+=(lo-d.p.y)*Math.min(1,dt*12);d.p.y=Math.min(d.p.y,c.y+260);
      const sy=Math.sin(d.yaw),cy=Math.cos(d.yaw),side=d.v.x*cy+d.v.z*sy;cam.position.copy(d.p);cam.position.y+=.015*Math.sin(t*1.7)*am;cam.rotation.set(d.pit,-d.yaw,-side*.006*am+.004*Math.sin(t*1.1)*am,'YXZ');cam.fov=cam.aspect<1?74:54;cam.updateProjectionMatrix();cam.updateMatrixWorld();
      A.drone&&A.drone(.5+.05*d.v.length());$('drop').textContent=`${Math.round(Math.hypot(d.p.x-c.x,d.p.y-c.y,d.p.z-c.z))} m from you, ${Math.max(0,Math.round(d.p.y-gr))} m above ground`}
    // stones
    for(const o of stones)if(o.life>0){o.life-=dt;o.v.y-=9.8*dt;const p=o.m.position;p.addScaledVector(o.v,dt);const gy=ground(p.x,-p.z);if(p.y<gy+.03){if(o.v.y<-5&&o.m.scale.x>.07){A.knock(.55*Math.min(1,o.m.scale.x*5),700+900*r(),.1,.5);P.dust=1;P.dz=p.z;P.dx=p.x;P.dy=gy}p.y=gy+.03;if(o.v.y<-.4)o.v.y*=-.42;else o.v.y=0;o.v.x=o.v.x*.86+Math.sign(p.x-W.pathT(-p.z))*.9*dt*20*.3}o.m.rotation.x+=o.w.x*dt;o.m.rotation.y+=o.w.y*dt;if(o.life<=0)o.m.visible=false}
    // birds
    birds.forEach((b,i)=>{b.ph+=dt*b.sp;const cx=px+b.ox,cz=-s+b.oz,a=b.ph,x=cx+Math.cos(a)*b.R,z=cz+Math.sin(a)*b.R*.8,y=py+b.dy+Math.sin(a*1.7+i)*3.5+2,g=b.g.position,hx=-Math.sin(a)*b.sp,hz=Math.cos(a)*b.sp;g.set(x,y,z);b.g.rotation.order='YXZ';b.g.rotation.set(0,Math.atan2(-hx,-hz),Math.sign(b.sp)*-.45);b.f+=dt*(Math.sin(t*.7+i*2)>.1?15:1.2);const fl=Math.sin(b.f)*(Math.sin(t*.7+i*2)>.1?.65:.06)+.12;b.a.rotation.z=fl;b.c.rotation.z=-fl;b.g.visible=P.white<.12&&true});
    if(P.bat>=0||P.batV){P.batV=P.bat>=0;const fx=Math.sin(P.hd),fz=-Math.cos(P.hd);bats.forEach((b,i)=>{const u=(P.bat-b.d)/1.5;b.g.visible=u>0&&u<1&&P.bat>=0;if(!b.g.visible)return;const f=mix(9.5,-3.5,u),w=Math.sin(u*9+b.w)*.28;b.g.position.set(W.pathT(s+f)+b.x*.62+w,W.pathY(s+f)+b.y+Math.sin(u*13+b.w)*.22,-s-f);b.g.rotation.set(.75,Math.PI-P.hd,w*.9,'YXZ');const fl=Math.sin(P.bat*34+b.w)*.95;b.a.rotation.z=fl;b.c.rotation.z=-fl})}
    for(const q of W.cabins)if(q.st===P.st){const f=(t*.006+(q.e>0?0:1))%2,k=sstep(.02,.98,f>1?2-f:f);q.c.position.copy(q.at(k,q.e))}
    {const a=t*.055+.9;pg.visible=s>640;pg.position.set(210+Math.cos(a)*110,-70+Math.sin(t*.1)*14,-900-Math.sin(a)*150);pg.rotation.set(0,a+Math.PI,.16,'YXZ');pg.scale.setScalar(1.15)}
    {const a=W.flag.geometry.attributes.position,b=W.flagBase;for(let i=0;i<a.count;i++){const k=(b[i*3]+.85)/1.7;a.setZ(i,Math.sin(k*7-t*9)*.14*k);a.setY(i,b[i*3+1]-k*k*.12)}a.needsUpdate=true}
    // cloud scraps
    {const a=W.iW.array,v=W.iV.array,n=W.wispN;for(let i=0;i<n;i++){a[i*4]+=dt*(.9+.3*Math.sin(i));if(a[i*4]>360)a[i*4]=60}
      for(let i=n;i<a.length/4;i++){const k=i-n,f=((t*.16+k*.071*7)%1);a[i*4]=px+mix(-38,38,f);a[i*4+1]=py-4+((k*37)%11)-2+f*3;a[i*4+2]=-s-9-((k*53)%34);v[i*4]=Math.min(.34,P.white*5)*Math.sin(f*Math.PI);a[i*4+3]=14}
      if(P.dust>0){P.dust-=dt*.42;for(let i=n;i<n+7;i++){const k=i-n,u=1-P.dust;a[i*4]=P.dx+(k-3)*.5+u*1.8;a[i*4+1]=P.dy+.4+u*(1.0+k*.16);a[i*4+2]=P.dz+Math.sin(k*2.1)*1.1;a[i*4+3]=1.4+u*3.4;v[i*4]=.62*Math.max(0,P.dust)*sstep(0,.08,u)}}W.iW.needsUpdate=W.iV.needsUpdate=true}
    // chamois: still, then gone in great bounds down the slope
    {const on=P.gt>=0,run=P.run||0,S0_=P.gs||167;W.goats.forEach((q,i)=>{q.g.visible=on;if(!on)return;const d=Math.max(0,run-.18-i*.22),sp=7.6,fr=d*sp,hop=fr/2.5,ph=hop%1,s1=S0_+i*1.35-.3+fr*.34,x1=W.pathT(s1)+(i?2.5:1.25)+fr*.86,gy=ground(x1,s1),air=d>0?Math.sin(ph*Math.PI)*.62:0,hd0=i?-.95:-.62,hd=d>0?1.15:hd0;
      q.hd=q.hd==null||d<=0?hd0:q.hd+wr(hd-q.hd)*(1-Math.exp(-dt*9));q.g.position.set(x1,gy-.02+air,-s1);const sl2=d>0?clamp((ground(x1+.5,s1)-ground(x1-.5,s1)),-1,1)*.55:0;q.g.rotation.set((d>0?Math.cos(ph*Math.PI)*.34:0)+sl2,-q.hd,0,'YXZ');
      q.legs.forEach((l,k)=>{const fw=k<2;l.rotation.x=d>0?(fw?1:-1)*(-.95*Math.cos(ph*Math.PI))+(fw?.15:-.1):0});q.m.uniforms.uHz.value=W.light(s1).hz-.03})}
    // level of detail
    const cs=P.mode==='drone'?-cam.position.z:s;for(const m of W.chunks){if(m.userData.st!==P.st)continue;const d=Math.max(0,Math.abs(m.userData.s-cs)-m.userData.h);const D=[70,46,30][L];m.geometry=d<D?m.userData.hi:d<D*4.5?m.userData.lo:m.userData.xl;if(m.userData.c)m.userData.c.geometry=m.geometry}
    {const ND=[[30,18],[24,14],[18,10]][L],F2=[85,70,52][L];W.leafLod.spruce[0].value.y=W.leafLod.spruce[1].value.x=ND[0];W.leafLod.spruce[1].value.y=W.leafLod.spruce[2].value.x=F2;W.leafLod.pine[0].value.y=W.leafLod.pine[1].value.x=ND[1];for(const q of W.leaves){const on=q.st===P.st&&!(s>2012&&s<2046&&P.mode!=='drone'),d=on?q.sp.center.distanceTo(cam.position)-q.sp.radius:1e9,k=q.k==='spruce'?0:1;q.hi.visible=on&&d<ND[k];const e=d+2*q.sp.radius;q.lo.visible=on&&e>ND[k]&&d<(k?[170,120,85][L]:F2);if(q.xl)q.xl.visible=on&&e>F2}}
    const GR=[36,27,19][L];W.uGR.value=GR;for(const m of W.tufts){const d=Math.abs(m.userData.s-cs);m.visible=d<GR+5&&P.fade>0;m.geometry.setDrawRange(0,d>GR*.5?54:108)}
    for(const o of W.small){const d=Math.abs(o.s-cs)-o.r;o.x.visible=d<[75,60,45][L];o.c.visible=Math.abs(o.s-s)<(o.r>0?48:24)}
    // hud
    const alt=Math.round(py+Y0);const al2=P.mode==='drone'?Math.round(DR.p.y+Y0):alt;$('alt').textContent=al2.toLocaleString('en-US')+' m';if(P.mode!=='drone')$('drop').textContent=`Wasserauen ${alt-868} m below`;$('here').style.left=prog(s)*100+'%';
    {const tg=1;P.ad+=(tg-P.ad)*(1-Math.exp(-dt*(tg>P.ad?1.3:.62)))}document.body.classList.toggle('cave',P.st===1&&s>1999&&s<2058);mC.uniforms.uExp.value=ex0*.92*P.ad*(P.st?.94:1);mC.uniforms.uFear.value=P.mode==='selfie'||P.mode==='drone'?.05:steady?P.fear*.3:P.fear;mC.uniforms.uTm.value=(t*7)%97;mC.uniforms.uFade.value=P.fade;
  }
  const sp=new V3;
  function draw(){
    scene.updateMatrixWorld();shadows();
    ren.setRenderTarget(R0);ren.clear();ren.render(scene,cam);
    const a=mD.uniforms;a.t.value=R0.texture;a.px.value.set(1/pw,1/ph);a.th.value=1.0;pass(mD,R1);
    mB.uniforms.t.value=R1.texture;mB.uniforms.px.value.set(1/R1.width,0);pass(mB,R2);mB.uniforms.t.value=R2.texture;mB.uniforms.px.value.set(0,1/R1.height);pass(mB,R1);
    a.t.value=R1.texture;a.px.value.set(.5/R1.width,.5/R1.height);a.th.value=0;pass(mD,R3);mB.uniforms.t.value=R3.texture;mB.uniforms.px.value.set(1/R3.width,0);pass(mB,R4);mB.uniforms.t.value=R4.texture;mB.uniforms.px.value.set(0,1/R3.height);pass(mB,R3);
    sp.copy(U.uSun.value).multiplyScalar(5000).add(cam.position);const fr=cam.getWorldDirection(new V3).dot(U.uSun.value);sp.project(cam);const on=fr>.05?sstep(2.0,.9,Math.max(Math.abs(sp.x),Math.abs(sp.y)))*sstep(.05,.3,fr):0;mC.uniforms.uRay.value=on*(P.s>40&&P.s<150?.42:.30);mC.uniforms.uRayC.value.set(1,.74,.48);
    if(on>0){mR.uniforms.t.value=R1.texture;mR.uniforms.sp.value.set(sp.x*.5+.5,sp.y*.5+.5);mR.uniforms.st.value=.75;pass(mR,R2)}
    const c=mC.uniforms;c.t.value=R0.texture;c.tB.value=R1.texture;c.tC.value=R3.texture;c.tR.value=R2.texture;pass(mC,null)}
  window.__walk.tick=(dt,n=1)=>{for(let i=0;i<n;i++)tick(dt)};window.__walk.draw=draw;window.__walk.size=size;
  HK.view(true);window.__walk.HK=HK;window.__walk.DR=DR;window.__walk.SF=SF;window.__walk.setMode=setMode;window.__walk.shoot=shoot;tick(.016);draw();document.body.classList.add('ready');$('start').disabled=false;
  // ---------- loop with adaptive resolution
  let last=performance.now(),acc=0,fr=0,warm=0,st=0,prev=0,tried=0;window.__walk.auto=true;
  // [sharpness, level of detail]: trim hidden work first, sharpness last
  let STEPS=[[1,0],[1,1],[.88,1],[.88,2],[.76,2],[.66,2],[.58,2]];try{st=clamp(+(localStorage.getItem('q3')||0)|0,0,4)}catch{}
  const level=n=>{st=n;q=STEPS[n][0];L=STEPS[n][1];size();try{localStorage.setItem('q3',Math.max(0,n-1))}catch{}};if(st)level(st);window.__walk.level=level;
  const loop=now=>{requestAnimationFrame(loop);if(!window.__walk.auto||document.hidden){last=now;return}const d=Math.max(0,(now-last)/1000);last=now;tick(Math.min(.05,d));draw();
    if(d<.4){acc+=d;fr++}if(acc>1.5){const f=fr/acc;acc=fr=0;if(warm++>1){
      // if softening the picture did not help, the limit is elsewhere: give the sharpness back
      if(tried&&prev&&f<prev*1.05){STEPS=STEPS.filter(x=>x[0]>=.88);level(Math.min(st-1,STEPS.length-1));tried=0;prev=0}
      else if(f<34&&st<STEPS.length-1){prev=f;tried=STEPS[st+1][0]<STEPS[st][0]?1:0;level(st+1)}
      else{tried=0;if(f>56&&st>0&&warm%8===0)level(st-1)}}}};requestAnimationFrame(loop);
  document.addEventListener('visibilitychange',()=>{if(A.c)document.hidden?A.c.suspend():A.c.resume()});
}
if(!THREE)$('pct').textContent='The 3D library did not load. Check your connection and reopen the page.';
else boot().catch(e=>{console.error(e);$('pct').textContent=/webgl|context/i.test(e.message)?'This device could not start 3D graphics. Try another browser.':'The walk did not finish loading. Reopen the page to try again.'});
}
