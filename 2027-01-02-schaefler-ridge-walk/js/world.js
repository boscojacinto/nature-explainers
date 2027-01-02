// Builds everything that stands still: ridge mesh, far mountains, grass, stones, cable, signs, hut, trees, lake.
const Y0=1800;
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const WIND={};
function makeWorld(THREE,D,U){
  const V3=THREE.Vector3,scene=new THREE.Scene(),M=D.meta,{R,J,K}=M,W={scene};
  const mat=(v,f,u={},o={})=>new THREE.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:{...U,...u},...o});
  const tex=(im,srgb,rep=true)=>{const t=new THREE.Texture(im);t.flipY=false;t.wrapS=t.wrapT=rep?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.colorSpace=THREE.NoColorSpace;t.anisotropy=6;t.needsUpdate=true;return t};
  const T={};for(const k of['rock','rockn','grass','grassn','path','pathn','noise'])T[k]=tex(D[k]);T.farn=tex(D.farn,0,false);T.farm=tex(D.farm,0,false);
  U.uNoi.value=T.noise;
  const path=(arr,s)=>{const r=M.rows;let a=0,b=R-1;while(b-a>1){const m=a+b>>1;r[m]<=s?a=m:b=m}const f=clamp((s-r[a])/(r[b]-r[a]),0,1);return arr[a]+(arr[b]-arr[a])*f};
  W.pathT=s=>path(M.pt,s);W.pathY=s=>path(M.yp,s)-Y0;W.pathW=s=>path(M.w,s);W.crestT=s=>path(M.ct,s);W.crestY=s=>path(M.yc,s)-Y0;
  // ---- decode ridge
  const n=R*J,buf=D.near,dv=i=>new Int16Array(buf,i*n*2,n),sS=dv(0),sT=dv(1),sY=dv(2),b8=i=>new Uint8Array(buf,n*(6+i),n);
  const nr=new Int8Array(buf,n*6,n*3),ao=b8(3),hz=b8(4),gr=b8(5),pa=b8(6),sc=b8(7);
  const pos=new Float32Array(n*3),nrm=new Int8Array(n*4),mt=new Uint8Array(n*4),q=(v,m)=>{const x=v/32767;return Math.sign(x)*x*x*m};
  for(let i=0;i<R;i++)for(let j=0;j<J;j++){const k=i*J+j;
    pos[k*3]=M.pt[i]+q(sT[k],480);pos[k*3+1]=M.yp[i]+q(sY[k],800)-Y0;pos[k*3+2]=-(M.rows[i]+q(sS[k],40));
    nrm[k*4]=nr[k*3+2];nrm[k*4+1]=nr[k*3+1];nrm[k*4+2]=-nr[k*3];nrm[k*4+3]=sc[k]>>1;
    mt[k*4]=ao[k];mt[k*4+1]=hz[k];mt[k*4+2]=gr[k];mt[k*4+3]=pa[k]}
  W.pos=pos;W.hz=hz;W.ao=ao;
  const aP=new THREE.BufferAttribute(pos,3),aN=new THREE.BufferAttribute(nrm,4,true),aM=new THREE.BufferAttribute(mt,4,true);
  const nearMat=mat(GL.nearV,GL.nearF,{tRock:{value:T.rock},tRockN:{value:T.rockn},tGr:{value:T.grass},tGrN:{value:T.grassn},tPa:{value:T.path},tPaN:{value:T.pathn}},{side:THREE.DoubleSide});
  W.chunks=[];W.sh=new THREE.Scene();W.sh.matrixWorldAutoUpdate=false;const dm=new THREE.ShaderMaterial({vertexShader:GL.depV,fragmentShader:GL.depF,side:THREE.DoubleSide});
  W.cast=(m,mt)=>{const c=new THREE.Mesh(m.geometry,mt||dm);c.matrixAutoUpdate=false;c.matrixWorldAutoUpdate=false;c.frustumCulled=m.frustumCulled;c.userData.o=m;m.updateWorldMatrix(true,false);c.matrixWorld=m.matrixWorld;W.sh.add(c);return c};const CH=48;
  for(let a=0;a<R-1;a+=CH){const b=Math.min(R-1,a+CH),geo=st=>{const ix=[];for(let i=a;i<b;i+=st)for(let j=0;j<J-1;j+=st){const i2=Math.min(i+st,b),p=i*J+j,q=i2*J+j,j2=Math.min(j+st,J-1)-j;ix.push(p,p+j2,q,q,p+j2,q+j2)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',aP);g.setAttribute('nrm',aN);g.setAttribute('mat',aM);g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix),1));return g};
    const bx=new THREE.Box3(),v=new V3();for(let i=a;i<=b;i+=4)for(let j=0;j<J;j+=8)bx.expandByPoint(v.fromArray(pos,(i*J+j)*3));
    const sp=bx.getBoundingSphere(new THREE.Sphere());sp.radius+=12;const hi=geo(1),lo=geo(2),xl=geo(4);hi.boundingSphere=lo.boundingSphere=xl.boundingSphere=sp;
    const m=new THREE.Mesh(hi,nearMat);m.userData={hi,lo,xl,s:(M.rows[a]+M.rows[b])/2,h:(M.rows[b]-M.rows[a])/2};W.chunks.push(m);scene.add(m);if(m.userData.s>-90&&m.userData.s<470)m.userData.c=W.cast(m)}
  // ---- far mountains
  {const m=M.M,h=new Uint16Array(D.far),[S0,S1,T0,T1]=M.far,[cs,hs,ct,ht]=M.warp,wp=(k,a,b,c,s)=>{const u0=Math.asinh((a-c)/s),u1=Math.asinh((b-c)/s);return c+s*Math.sinh(u0+(u1-u0)*k)};
    const p=new Float32Array(m*m*3),ix=new Uint32Array((m-1)*(m-1)*6);let o=0;
    for(let i=0;i<m;i++)for(let j=0;j<m;j++){const k=i*m+j;p[k*3]=wp(j/(m-1),T0,T1,ct,ht);p[k*3+1]=h[k]/25+400-Y0;p[k*3+2]=-wp(i/(m-1),S0,S1,cs,hs);
      if(i<m-1&&j<m-1){ix[o++]=k;ix[o++]=k+1;ix[o++]=k+m;ix[o++]=k+m;ix[o++]=k+1;ix[o++]=k+m+1}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setIndex(new THREE.BufferAttribute(ix,1));
    const uB={value:new THREE.Vector4(S0,S1,T0,T1)},f=new THREE.Mesh(g,mat(GL.farV,GL.farF,{tN:{value:T.farn},tM:{value:T.farm},tRock:{value:T.rock},uB},{side:THREE.DoubleSide}));f.frustumCulled=false;scene.add(f);
    // conifers, for scale
    const t=new Float32Array(D.trees),N=t.length/4,it=new Float32Array(N*4);for(let i=0;i<N;i++){it[i*4]=t[i*4+1];it[i*4+1]=t[i*4+2]-Y0;it[i*4+2]=-t[i*4];it[i*4+3]=t[i*4+3]}
    const c=new THREE.ConeGeometry(.5,1,5,1,true);c.translate(0,.5,0);const tg=new THREE.InstancedBufferGeometry();tg.index=c.index;tg.attributes=c.attributes;tg.setAttribute('iT',new THREE.InstancedBufferAttribute(it,4));tg.instanceCount=N;
    const tm=new THREE.Mesh(tg,mat(GL.treeV,GL.treeF,{tM:{value:T.farm},uB}));tm.frustumCulled=false;scene.add(tm);
    const lg=new THREE.CircleGeometry(1,48);lg.rotateX(-Math.PI/2);lg.scale(170,1,390);lg.translate(-1130,1143-Y0,-20);const lk=new THREE.Mesh(lg,mat(GL.farV,GL.lakeF));scene.add(lk)}
  // ---- sky
  {const g=new THREE.IcosahedronGeometry(1,3),s=new THREE.Mesh(g,mat(GL.skyV,GL.skyF,{uStar:W.uStar={value:0}},{side:THREE.BackSide,depthWrite:false,depthFunc:THREE.LessEqualDepth}));s.frustumCulled=false;s.renderOrder=5;scene.add(s)}
  // ---- grass tufts
  {const r=rng(4),bp=[],bn=[],bi=[];for(let b=0;b<12;b++){const a=r()*6.283,ln=.19+.16*r(),le=.05+.13*r(),w=.0055+.004*r(),ox=(r()-.5)*.13,oz=(r()-.5)*.13,ca=Math.cos(a),sa=Math.sin(a),o=bp.length/3;
      for(let k=0;k<3;k++){const f=k/2,ww=w*(1-f*.55),y=ln*f*(1-.18*f),d=le*f*f*1.5;for(const e of k<2?[-1,1]:[0]){bp.push(ox+ca*d-sa*e*ww,y,oz+sa*d+ca*e*ww);bn.push(-ca*.7,.6,-sa*.7)}}
      bi.push(o,o+1,o+2,o+2,o+1,o+3,o+2,o+3,o+4)}
    const P=new THREE.Float32BufferAttribute(bp,3),N=new THREE.Float32BufferAttribute(bn,3);
    W.uGust={value:0};W.uFeet={value:new V3(0,-99,0)};W.uT2={value:0};W.uGR={value:36};
    const gm=mat(GL.grassV,GL.grassF,{uGR:W.uGR,uGust:W.uGust,uFeet:W.uFeet,uT2:W.uT2,uNoiV:U.uNoi},{side:THREE.DoubleSide});
    W.tufts=[];const gd=new THREE.ShaderMaterial({vertexShader:GL.grassV,fragmentShader:GL.depF,uniforms:gm.uniforms,side:THREE.DoubleSide});let cnt=0,cur=null,cs=-1e9;const fl=()=>{if(!cur||!cur.p.length)return;const g=new THREE.InstancedBufferGeometry();g.setIndex(bi);g.setAttribute('position',P);g.setAttribute('normal',N);
      g.setAttribute('iP',new THREE.InstancedBufferAttribute(new Float32Array(cur.p),3));g.setAttribute('iN',new THREE.InstancedBufferAttribute(new Float32Array(cur.n),3));g.setAttribute('iD',new THREE.InstancedBufferAttribute(new Float32Array(cur.d),4));g.setAttribute('iL',new THREE.InstancedBufferAttribute(new Float32Array(cur.l),4));
      g.instanceCount=cur.p.length/3;const m=new THREE.Mesh(g,gm);m.frustumCulled=true;g.boundingSphere=new THREE.Sphere(new V3(cur.p[0],cur.p[1],cur.p[2]-4),14);m.userData.s=cs+4;scene.add(m);W.tufts.push(m);cnt+=g.instanceCount};
    const A=new V3,B=new V3,C=new V3;
    for(let i=0;i<R-1;i++){const s=M.rows[i];if(s<-48||s>446)continue;if(s-cs>8){fl();cur={p:[],n:[],d:[],l:[]};cs=s}
      for(let j=8;j<J-9;j++){const k=i*J+j,g=(gr[k]+gr[k+1]+gr[k+J])/765;if(g<.3)continue;const dt=Math.abs(pos[k*3]-M.pt[i]),dy=Math.abs(pos[k*3+1]+Y0-M.yp[i]),d=Math.hypot(dt,dy*.8);if(d>11)continue;
        A.fromArray(pos,k*3);B.fromArray(pos,k*3+3).sub(A);C.fromArray(pos,(k+J)*3).sub(A);const ar=B.clone().cross(C).length(),den=mix(20,2.6,sstep(.4,8,d))*g;let m=ar*den+r();
        for(m=Math.min(14,Math.floor(m));m>0;m--){const u=r(),v=r();cur.p.push(A.x+B.x*u+C.x*v,A.y+B.y*u+C.y*v-.015,A.z+B.z*u+C.z*v);cur.n.push(nrm[k*4]/127,nrm[k*4+1]/127,nrm[k*4+2]/127);
          cur.d.push(r()*6.283,(.55+.75*r())*mix(.72,1.15,sstep(.5,1.6,dt)),clamp(r()*.75+.35*Math.sin(s*.21+A.x*.5)*.6+.1,0,1),0);cur.l.push(ao[k]/255,hz[k]/255,0,0)}}}
    fl();W.tuftCount=cnt}
  // ---- stones along the path edge, baked into the ridge material
  {const r=rng(12),base=new THREE.IcosahedronGeometry(1,1),vs=[],ids=[],mp=new Map;const bp=base.attributes.position;for(let i=0;i<bp.count;i++){const k=[bp.getX(i),bp.getY(i),bp.getZ(i)].map(x=>x.toFixed(3)).join();if(!mp.has(k)){mp.set(k,vs.length);vs.push(new V3(bp.getX(i),bp.getY(i),bp.getZ(i)))}ids.push(mp.get(k))}
    const P=[],N=[],Q=[],I=[],add=(x,y,z,sz,h,a)=>{const rot=new THREE.Quaternion().setFromEuler(new THREE.Euler(r()*.5,r()*6.3,r()*.5)),sc=new V3(1,.45+.4*r(),.7+.5*r()),cut=[];for(let c=0;c<8;c++)cut.push([new V3(r()-.5,r()-.5,r()-.5).normalize(),.38+.34*r()]);
      const pv=vs.map(v=>{const p=v.clone();for(const[nn,dd]of cut){const e=p.dot(nn)-dd;if(e>0)p.addScaledVector(nn,-e)}return p.multiply(sc).applyQuaternion(rot).multiplyScalar(sz)});
      for(let i=0;i<ids.length;i+=3){const t3=[pv[ids[i]],pv[ids[i+1]],pv[ids[i+2]]],f=t3[1].clone().sub(t3[0]).cross(t3[2].clone().sub(t3[0])).normalize(),o=P.length/3;for(const p of t3){P.push(x+p.x,y+p.y,z+p.z);N.push(f.x*127,f.y*127,f.z*127,0);Q.push(clamp(a*(.5+.5*clamp(f.y+.5,0,1)),0,255),h,0,0)}I.push(o,o+1,o+2)}};
    for(let i=0;i<R;i++){const s=M.rows[i];if(s<-44||s>438)continue;for(let e=0;e<3;e++){if(r()>.62)continue;const sd=r()<.5?-1:1,off=(M.w[i]+.02+.5*r()*r())*sd,j=K+Math.round(Math.sign(off)*Math.log(1+Math.abs(off)*.0425/.13)/Math.log(1.0425)),k=i*J+clamp(j,1,J-2);if(nrm[k*4+1]<70)continue;
      const sz=.03+.13*Math.pow(r(),2.6);add(pos[k*3],pos[k*3+1]+sz*.15,pos[k*3+2],sz,hz[k],ao[k])}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('nrm',new THREE.BufferAttribute(new Int8Array(N),4,true));g.setAttribute('mat',new THREE.BufferAttribute(new Uint8Array(Q),4,true));g.setIndex(I);const m=new THREE.Mesh(g,nearMat);m.frustumCulled=false;scene.add(m);W.cast(m)}
  // ---- helper: nearest vertex on a side of the path
  const row=s=>{let a=0,b=R-1;while(b-a>1){const m=a+b>>1;M.rows[m]<=s?a=m:b=m}return a};W.row=row;
  W.light=s=>{const k=row(s)*J+K;return{hz:(hz[k]/255)**2*1.75-.2,ao:ao[k]/255}};
  const blank=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);blank.needsUpdate=true;
  W.prop=(o={})=>mat(GL.propV,GL.propF,{uCol:{value:new THREE.Color(...(o.c||[1,1,1]))},uHz:{value:o.hz??-.1},uAo:{value:o.ao??.9},uSpec:{value:o.spec??.05},uMap:{value:o.map?1:0},tMap:{value:o.map||blank},uGlow:o.glow||{value:0}},{side:o.side??THREE.FrontSide,defines:o.vc?{VC:1}:{}});
  const late=[];const mesh=(g,m,p,par=scene)=>{const x=new THREE.Mesh(g,m);if(p)x.position.copy(p);par.add(x);late.push(x);return x};
  const rod=(a,b,r,m,par=scene,seg=7)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r,r,d.length(),seg),x=mesh(g,m,a.clone().addScaledVector(d,.5),par);x.quaternion.setFromUnitVectors(new V3(0,1,0),d.normalize());return x};
  // ---- fixed cable
  W.cables=[];const cable=(s0,s1,sd,st)=>{const pts=[];for(let s=s0;s<=s1+.01;s+=st){const L=W.light(s),x=W.pathT(s)+sd*(W.pathW(s)+.13),y=W.pathY(s),b=new V3(x,y-.15,-s),t=new V3(x+sd*.03,y+.93,-s);rod(b,t,.017,W.prop({c:[.045,.035,.03],hz:L.hz,ao:.8,spec:.25}));
      mesh(new THREE.BoxGeometry(.05,.06,.09),W.prop({c:[.10,.095,.09],hz:L.hz,ao:.8,spec:.6}),t.clone().add(new V3(0,-.03,0)));pts.push(t.clone().add(new V3(-sd*.035,-.03,0)))}
      const fine=[];for(let i=0;i<pts.length-1;i++)for(let k=0;k<8;k++){const f=k/8,p=pts[i].clone().lerp(pts[i+1],f);p.y-=.075*4*f*(1-f);fine.push(p)}fine.push(pts.at(-1));
      const c=new THREE.CatmullRomCurve3(fine),L=W.light((s0+s1)/2);mesh(new THREE.TubeGeometry(c,fine.length*2,.0075,6),W.prop({c:[.34,.33,.32],hz:L.hz,ao:.9,spec:1.1}));
      W.cables.push({s0,s1,sd,at:s=>{const f=clamp((s-s0)/(s1-s0),0,1)*(fine.length-1),i=Math.min(fine.length-2,Math.floor(f));return fine[i].clone().lerp(fine[i+1],f-i)}})};
  cable(15,91,-1,3.8);cable(107,175,1,3.4);
  // ---- timber steps on the far side of the notch
  {const r=rng(8);for(let s=102;s<126;s+=.62){const L=W.light(s),x=W.pathT(s),y=W.pathY(s),w=W.pathW(s),m=mesh(new THREE.BoxGeometry(w*1.75,.13,.15),W.prop({c:[.20,.145,.095],hz:L.hz,ao:.85}),new V3(x,y+.015,-s));m.rotation.set((r()-.5)*.06,(r()-.5)*.1+.0,(r()-.5)*.05);
     for(const e of[-1,1])rod(new V3(x+e*w*.7,y-.2,-s+.085),new V3(x+e*w*.7,y+.12,-s+.085),.008,W.prop({c:[.08,.06,.05],hz:L.hz}))}}
  // ---- canvas textures
  const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;t.anisotropy=6;return t};
  const mark=cv(64,64,(g)=>{g.clearRect(0,0,64,64);const r=rng(3);const bar=(y,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(4,y);for(let x=4;x<=60;x+=7)g.lineTo(x,y+r()*2.5);for(let x=60;x>=4;x-=7)g.lineTo(x,y+19-r()*2.5);g.fill()};bar(2,'#eceae2');bar(22,'#c2281d');bar(42,'#eceae2')});
  const place=(s,sd,hgt)=>{const i=row(s);for(let j=K;j>1&&j<J-2;j+=sd){const k=i*J+j;if(pos[k*3+1]+Y0-M.yp[i]>hgt){const nn=new V3(nrm[k*4],nrm[k*4+1]*.3,nrm[k*4+2]).normalize(),p=new V3().fromArray(pos,k*3).addScaledVector(nn,.09);const L=W.light(s),m=mesh(new THREE.PlaneGeometry(.24,.2),W.prop({map:mark,hz:hz[k]/255*hz[k]/255*1.75-.2,ao:.9,side:THREE.DoubleSide}),p);m.lookAt(p.clone().add(nn));return}}};
  place(13,-1,1.25);place(44,-1,1.3);place(74,-1,1.2);place(120,1,1.3);place(150,1,1.2);
  // ---- signpost
  {const s=-22,x=W.pathT(s)+1.15,y=W.pathY(s)-.25,z=-s,g=new THREE.Group;g.position.set(x,y,z);scene.add(g);const steel=W.prop({c:[.34,.35,.35],spec:.5});rod(new V3(0,-.5,0),new V3(0,2.75,0),.032,steel,g,10);
    const sign=(t,sub)=>cv(512,104,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#111';c.beginPath();c.moveTo(4,4);c.lineTo(w-56,4);c.lineTo(w-4,h/2);c.lineTo(w-56,h-4);c.lineTo(4,h-4);c.fill();c.fillStyle='#f5c400';c.beginPath();c.moveTo(9,9);c.lineTo(w-58,9);c.lineTo(w-12,h/2);c.lineTo(w-58,h-9);c.lineTo(9,h-9);c.fill();c.fillStyle='#111';c.font='600 50px Hind,Arial,sans-serif';c.textBaseline='middle';c.fillText(t,30,h/2+4);if(sub){c.fillStyle='#fff';c.fillRect(w-92,9,26,h-18);c.fillStyle='#c2281d';c.fillRect(w-92,37,26,30)}});
    [['Altenalptürm',1],['Mesmer',1],['Säntis',1]].forEach(([t,b],i)=>{const m=mesh(new THREE.PlaneGeometry(.94,.19),W.prop({map:sign(t,b),side:THREE.DoubleSide,ao:1}),new V3(.46,2.42-i*.215,.036),g)});
    const pl=cv(512,160,(c,w,h)=>{c.fillStyle='#111';c.fillRect(0,0,w,h);c.fillStyle='#f4f3ee';c.fillRect(5,5,w-10,h-10);c.fillStyle='#111';c.font='600 62px Hind,Arial,sans-serif';c.fillText('Schäfler',30,76);c.font='500 44px Hind,Arial,sans-serif';c.fillText('1925 m',30,132)});
    mesh(new THREE.PlaneGeometry(.62,.19),W.prop({map:pl,side:THREE.DoubleSide,ao:1}),new V3(.0,2.63,.040),g);g.rotation.y=.42;
    const wn=cv(512,360,(c,w,h)=>{c.fillStyle='#c2281d';c.fillRect(0,0,w,h);c.fillStyle='#f4f3ee';c.fillRect(14,96,w-28,h-110);c.fillStyle='#fff';c.font='700 66px Hind,Arial,sans-serif';c.fillText('Gefahr',28,74);c.fillStyle='#111';c.font='500 41px Hind,Arial,sans-serif';['Nur für geübte','Berggänger mit','gutem Schuhwerk'].forEach((t,i)=>c.fillText(t,32,160+i*62))});
    const x2=W.pathT(-9)+.95,y2=W.pathY(-9)-.2,g2=new THREE.Group;g2.position.set(x2,y2,9);scene.add(g2);rod(new V3(0,-.4,0),new V3(0,1.25,0),.022,steel,g2);mesh(new THREE.PlaneGeometry(.52,.366),W.prop({map:wn,side:THREE.DoubleSide,ao:1}),new V3(0,1.18,.03),g2)}
  // ---- survey pyramid on the summit
  {const m=W.prop({c:[.55,.53,.5],spec:.5}),x=W.crestT(0),y=W.crestY(0),a=new V3(x,y+2.3,0);for(const[i,j]of[[1,1],[1,-1],[-1,-1],[-1,1]])rod(new V3(x+i*.8,y-.5,j*.8),a,.03,m);rod(a,a.clone().add(new V3(0,.7,0)),.04,m)}
  // ---- Berggasthaus Schäfler
  {W.lamp={value:0};const g=new THREE.Group,s=-74;g.position.set(W.pathT(s)-7,W.pathY(s)-.3,-s);scene.add(g);
    const fac=(w,h,nx,ny)=>cv(w,h,(c)=>{const r=rng(9);c.fillStyle='#4a3626';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=9)for(let x=-6;x<w;x+=11){const v=52+r()*34;c.fillStyle=`rgb(${v*1.25|0},${v*.93|0},${v*.66|0})`;c.fillRect(x+(y/9%2)*5,y,10,8)}
      for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const x=(i+.5)*w/nx-24,y=(j+.5)*h/ny-26;c.fillStyle='#b9b2a2';c.fillRect(x-5,y-5,58,62);c.fillStyle='#ffc06a';c.fillRect(x,y,48,52);c.fillStyle='#b9b2a2';c.fillRect(x+22,y,4,52);c.fillRect(x,y+24,48,4);c.fillStyle='#74231a';c.fillRect(x-24,y-4,18,60);c.fillRect(x+54,y-4,18,60)}});
    const fa=W.prop({map:fac(1024,440,7,3),glow:W.lamp,ao:.95}),fb=W.prop({map:fac(700,440,4,3),glow:W.lamp,ao:.95}),rf=W.prop({c:[.085,.072,.068],spec:.12}),st=W.prop({c:[.21,.20,.185]});
    const b=new THREE.Mesh(new THREE.BoxGeometry(10,7,16),[fa,fa,rf,rf,fb,fb]);b.position.y=5.2;g.add(b);const bs=mesh(new THREE.BoxGeometry(10.6,16,16.6),st,new V3(0,-6.2,0),g);
    for(const e of[-1,1]){const p=mesh(new THREE.BoxGeometry(6.9,.3,18),rf,new V3(e*2.75,10.35,0),g);p.rotation.z=-e*.52}
    const gb=new THREE.Shape([new THREE.Vector2(-5,0),new THREE.Vector2(5,0),new THREE.Vector2(0,2.9)]);for(const e of[-1,1]){const p=mesh(new THREE.ShapeGeometry(gb),W.prop({c:[.085,.060,.038],side:THREE.DoubleSide}),new V3(0,8.7,e*8),g)}
    const fp=new V3(6.5,0,-7);rod(fp,fp.clone().add(new V3(0,8,0)),.06,st,g);const fl=cv(128,128,c=>{c.fillStyle='#b01c15';c.fillRect(0,0,128,128);c.fillStyle='#d8d4cc';c.fillRect(52,24,24,80);c.fillRect(24,52,80,24)});
    const fg=new THREE.PlaneGeometry(1.7,1.7,8,1);W.flag=mesh(fg,W.prop({map:fl,side:THREE.DoubleSide}),fp.clone().add(new V3(.9,7,0)),g);W.flagBase=fg.attributes.position.array.slice()}
  scene.updateMatrixWorld(true);W.small=[];for(const x of late){x.matrixWorldAutoUpdate=true;const c=W.cast(x),v=new V3().setFromMatrixPosition(x.matrixWorld);x.geometry.computeBoundingSphere();W.small.push({x,c,s:-v.z,r:x.geometry.boundingSphere.radius>8||v.z>60?1e9:0})}late.length=0;late.push=()=>0;
  // ---- Säntis mast, tiny farm huts
  {const x=-497,z=-4594,y=2502-Y0-4,w=W.prop({c:[.75,.74,.72]}),r=W.prop({c:[.55,.10,.07]});for(let i=0;i<6;i++){const m=mesh(new THREE.CylinderGeometry(3.4-i*.45,3.8-i*.45,20.5,7),i%2?r:w,new V3(x,y+10+i*20.5,z))}mesh(new THREE.BoxGeometry(70,16,34),W.prop({c:[.32,.32,.33]}),new V3(x+30,y-2,z+10));
    const hy=(s,t)=>{const m=M.M,h=new Uint16Array(D.far),[S0,S1,T0,T1]=M.far,[cs,hs,ct,ht]=M.warp,iv=(v,a,b,c,q)=>{const u0=Math.asinh((a-c)/q),u1=Math.asinh((b-c)/q);return(Math.asinh((v-c)/q)-u0)/(u1-u0)*(m-1)},i=Math.round(iv(s,S0,S1,cs,hs)),j=Math.round(iv(t,T0,T1,ct,ht));return h[i*m+j]/25+400-Y0};
    W.groundFar=hy;const wall=W.prop({c:[.24,.15,.09]}),roof=W.prop({c:[.34,.32,.31]}),hs=[[330,-470],[352,-492],[300,-500],[385,-470],[420,-505],[255,-460],[-300,-1010],[-345,-1040],[-260,-985],[330,-1040],[420,-1085],[1900,-960],[1940,-985],[500,-1210],[610,-1180]];W.hutLights=[];
    for(const[s,t]of hs){const h=hy(s,t),a=(s*7%10)/10;const b=mesh(new THREE.BoxGeometry(11,5.5,16),wall,new V3(t,h+1.8,-s));b.rotation.y=a;const c=mesh(new THREE.CylinderGeometry(.01,8,4.5,4,1),roof,new V3(t,h+6.6,-s));c.rotation.y=a+Math.PI/4;c.scale.z=1.4;W.hutLights.push([t,h+5,-s])}}
  // ---- lights that come on after sunset
  {const r=rng(21),p=[],c=[],z=[];for(const l of W.hutLights){p.push(...l);c.push(1.6,1.0,.45);z.push(7)}
    for(let i=0;i<520;i++){const a=i<300?1500+r()*3800:-1200-r()*300,s=-3000+r()*8500;if(i>=300&&s>-900)continue;const cl=Math.floor(s/700)*700+350+(r()-.5)*260;p.push(a,1120-Y0-(a>0?0:150)+r()*70,-cl);c.push(1.3,.85+.3*r(),.35+.4*r());z.push(5+r()*9)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('sz',new THREE.Float32BufferAttribute(z,1));
    W.uOn={value:0};const m=new THREE.Points(g,new THREE.ShaderMaterial({vertexShader:GL.ptV,fragmentShader:GL.ptF,uniforms:{uOn:W.uOn,uPx:W.uPx={value:1}},blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));m.frustumCulled=false;m.renderOrder=8;scene.add(m);
    const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute([-497,2502-Y0+121,-4594,-497,2502-Y0+60,-4594],3));b.setAttribute('color',new THREE.Float32BufferAttribute([3,.15,.08,2,.1,.06],3));b.setAttribute('sz',new THREE.Float32BufferAttribute([34,24],1));
    W.uBeacon={value:0};const q=new THREE.Points(b,new THREE.ShaderMaterial({vertexShader:GL.ptV,fragmentShader:GL.ptF,uniforms:{uOn:W.uBeacon,uPx:W.uPx},blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));q.frustumCulled=false;q.renderOrder=8;scene.add(q)}
  // ---- drifting cloud scraps
  {const r=rng(31),a=[],b=[];for(let i=0;i<20;i++){const s=60+r()*1250,t=i%3?60+r()*260:-120-r()*420;a.push(t,-90-r()*(i%3?300:330),-s,80+r()*130);b.push(.16+.22*r(),r(),0,0)}
    W.wispN=a.length/4;for(let i=0;i<14;i++){a.push(0,-500,0,14+r()*16);b.push(0,r(),0,0)}
    const g=new THREE.InstancedBufferGeometry(),p=new THREE.PlaneGeometry(1,1);g.index=p.index;g.setAttribute('position',p.attributes.position);W.iW=new THREE.InstancedBufferAttribute(new Float32Array(a),4);W.iV=new THREE.InstancedBufferAttribute(new Float32Array(b),4);W.iW.setUsage(THREE.DynamicDrawUsage);W.iV.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iW',W.iW);g.setAttribute('iV',W.iV);g.instanceCount=a.length/4;
    const m=new THREE.Mesh(g,mat(GL.wispV,GL.wispF,{},{transparent:true,depthWrite:false}));m.frustumCulled=false;m.renderOrder=9;scene.add(m)}
  // ---- body parts
  const part=k=>{const o=D.models[k],b=D.body,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(b,o.p,o.v*3),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(b,o.n,o.v*3),3));g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(b,o.c,o.v*3),3,true));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(o.v*2),2));g.setIndex(new THREE.BufferAttribute(new Uint32Array(b,o.f,o.i),1));return g};
  W.bodyMat=W.prop({vc:1,spec:.06,ao:.95,side:THREE.DoubleSide});W.part=part;W.mesh=mesh;W.rod=rod;W.mat=mat;W.rng=rng;
  return W;
}
