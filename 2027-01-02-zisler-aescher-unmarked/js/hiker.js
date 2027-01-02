// The hiker: one skinned body, solved each frame from foot, hand and gaze targets. Model faces -z, left is -x.
const TONES={'1':[.60,.405,.315],'2':[.47,.290,.205],'3':[.335,.190,.120],'4':[.195,.100,.060],'5':[.090,.046,.029]};
const JACKETS={red:[.27,.026,.018],orange:[.44,.115,.016],yellow:[.46,.285,.028],teal:[.020,.155,.170],blue:[.025,.070,.230],black:[.030,.031,.034]};
const HATS={red:[.060,.072,.092],orange:[.050,.085,.110],yellow:[.060,.065,.070],teal:[.36,.135,.045],blue:[.42,.30,.10],black:[.33,.045,.030]};
function makeHiker(THREE,W,U){
  const V3=THREE.Vector3,Q4=THREE.Quaternion,M4=THREE.Matrix4,H={data:{},cur:null,meshes:{}},KINDS={head:0,glove:1,pants:2,jacket:3,beanie:4,lens:5,frame:6,pack:7,hair:8};
  const dec=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};
  const NB=41*3+30,Bf=new Float32Array(192*4),uni={...U,uB:{value:Bf},uTone:{value:new V3},uJac:{value:new V3},uHair:{value:new V3(.030,.017,.010)},uHat:{value:new V3},uHz:{value:0},uAo:{value:1},uFP:{value:1},tS:{value:null},uT2:W.uT2};H.uni=uni;H.group=new THREE.Group;W.scene.add(H.group);
  const mats={};for(const k in KINDS)mats[k]=new THREE.ShaderMaterial({vertexShader:GL.hikV,fragmentShader:GL.hikF,uniforms:uni,side:THREE.DoubleSide,defines:{KIND:KINDS[k],NB:192,SHN:14}});
  const dep=new THREE.ShaderMaterial({vertexShader:GL.hikV,fragmentShader:GL.depF,uniforms:uni,side:THREE.DoubleSide,defines:{KIND:9,NB:192}});
  const casts=[];H.plug=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),W.prop({c:[.012,.012,.014],spec:0}));H.plug.scale.set(.098,.040,.092);H.group.add(H.plug);
  H.load=async(g,json,img)=>{const parts={};for(const k in json.parts){const o=json.parts[k],ge=new THREE.BufferGeometry(),p=Float32Array.from(dec(o.p,Int16Array),v=>v/16000),m=dec(o.m,Int8Array),n4=new Int8Array(o.n*4);for(let i=0;i<o.n;i++){n4[i*4]=m[i*3];n4[i*4+1]=m[i*3+1];n4[i*4+2]=m[i*3+2]}
      ge.setAttribute('position',new THREE.BufferAttribute(p,3));const nb=new THREE.BufferAttribute(n4,4,true);ge.setAttribute('nrm',nb);ge.setAttribute('bi',new THREE.BufferAttribute(dec(o.bi,Uint8Array),4));ge.setAttribute('bw',new THREE.BufferAttribute(dec(o.bw,Uint8Array),4,true));
      ge.setAttribute('ao',new THREE.BufferAttribute(Float32Array.from(dec(o.a,Uint8Array),v=>v/255),1));ge.setAttribute('aux',new THREE.BufferAttribute(dec(o.x,Int16Array),1,true));const us=o.us/32767;ge.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(dec(o.uv,Int16Array),v=>v*us),2));ge.setIndex(new THREE.BufferAttribute(dec(o.i,Uint16Array),1));parts[k]=ge}
    const t=new THREE.Texture(img);t.flipY=false;t.colorSpace=THREE.NoColorSpace;t.anisotropy=6;t.needsUpdate=true;
    const J={},idx={};json.bones.forEach((b,i)=>{J[b]=new V3(...json.joints[i]);idx[b]=i});H.data[g]={parts,tex:t,J,idx,bones:json.bones,parent:json.parent}};
  H.use=g=>{const d=H.data[g];H.cur=d;H.sex=g;uni.tS.value=d.tex;H.group.clear();H.group.add(H.plug);for(const c of casts)W.sh.remove(c);casts.length=0;H.meshes={};
    for(const k in d.parts){const m=new THREE.Mesh(d.parts[k],mats[k]);m.frustumCulled=false;H.group.add(m);H.meshes[k]=m;if(k!=='lens'){const c=W.cast(m,dep);c.frustumCulled=false;casts.push(c)}}
    const J=d.J;H.rest={};for(const s of'LR'){const ix=s==='L'?-1:1,fd=J['f31.'+s].clone().sub(J['hand.'+s]).normalize(),ac=J['f21.'+s].clone().sub(J['f51.'+s]).normalize();let pn=new V3().crossVectors(fd,ac).normalize();if(pn.dot(new V3(-ix,-.4,0))<0)pn.negate();H.rest[s]={fd,pn}}
    H.len={thigh:J['thigh.L'].distanceTo(J['calf.L']),calf:J['calf.L'].distanceTo(J['foot.L']),up:J['uparm.L'].distanceTo(J['loarm.L']),lo:J['loarm.L'].distanceTo(J['hand.L'])}};
  // look
  H.look=(tone,jac)=>{uni.uTone.value.set(...TONES[tone]);uni.uJac.value.set(...JACKETS[jac]);uni.uHat.value.set(...HATS[jac])};
  // ---- solver
  const q=[],p=[],loc={};for(let i=0;i<64;i++){q.push(new Q4);p.push(new V3)}
  const m4=new M4,a3=new V3,b3=new V3,c3=new V3;
  const basis=(d,pole)=>{const x=d.clone().normalize(),y=pole.clone().addScaledVector(x,-pole.dot(x)).normalize(),z=new V3().crossVectors(x,y);return new M4().makeBasis(x,y,z)};
  const align=(rd,rp,wd,wp)=>new Q4().setFromRotationMatrix(basis(wd,wp).multiply(basis(rd,rp).transpose()));
  const two=(A,T,l1,l2,pole)=>{const d=T.clone().sub(A);let L=d.length();d.normalize();L=Math.min(L,(l1+l2)*.9985);const c=(l1*l1+L*L-l2*l2)/(2*l1*L),h=Math.sqrt(Math.max(0,1-c*c))*l1,pp=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();const k=A.clone().addScaledVector(d,c*l1).addScaledVector(pp,h);return[k,A.clone().addScaledVector(d,L),pp]};
  const ax=(x,y,z,a)=>new Q4().setFromAxisAngle(new V3(x,y,z),a);
  const CURL={rest:[[.22,.30,.20],[.28,.38,.25],[.34,.42,.28],[.40,.45,.30],[.10,.15,.10]],fist:[[1.35,1.65,1.0],[1.4,1.7,1.0],[1.4,1.7,1.0],[1.4,1.65,1.0],[.55,.55,.75]],grip:[[.75,1.15,.65],[.85,1.2,.7],[.9,1.2,.7],[.95,1.15,.7],[.45,.35,.35]],hold:[[.55,.75,.4],[.62,.80,.45],[.66,.84,.45],[.70,.80,.45],[.20,.15,.25]],pad:[[.95,1.0,.5],[1.0,1.1,.55],[1.05,1.15,.6],[1.1,1.1,.6],[.05,.25,.35]],peace:[[-.04,.05,.04],[-.04,.05,.04],[1.45,1.7,1.0],[1.45,1.65,1.0],[.75,.75,.85]],thumb:[[1.45,1.7,1.0],[1.5,1.7,1.0],[1.5,1.7,1.0],[1.5,1.65,1.0],[-.35,-.15,-.10]],point:[[.02,.05,.05],[1.3,1.6,.9],[1.4,1.65,1.0],[1.4,1.6,1.0],[.5,.5,.6]],flat:[[.02,.06,.05],[.02,.06,.05],[.04,.08,.06],[.06,.10,.06],[.05,.05,.05]]};
  const cur={L:CURL.rest.map(x=>x.slice()),R:CURL.rest.map(x=>x.slice())};
  /* S: {x,y,z feet centre, hd heading, hip drop, lean, twist, feet:{L:{p:V3 ankle},R}, hands:{L:{p,pole,fd,pn,curl},R}, gaze:V3|null, breath} */
  H.pose=(S,dt)=>{const D=H.cur,J=D.J,I=D.idx,B=D.bones,par=D.parent;const Y=ax(0,1,0,-S.hd),fw=new V3(Math.sin(S.hd),0,-Math.cos(S.hd)),rt=new V3(Math.cos(S.hd),0,Math.sin(S.hd));
    const set=(b,loc)=>{const i=I[b],k=par[i];q[i].copy(q[k]).multiply(loc);p[i].copy(J[b]).sub(J[B[k]]).applyQuaternion(q[k]).add(p[k])};const ID=new Q4;
    const h=I.hips;q[h].copy(Y).multiply(ax(1,0,0,-(S.lean||0)*.4)).multiply(ax(0,0,1,S.sway||0)).multiply(ax(0,1,0,-(S.twist||0)*.5));p[h].set(S.x,S.y+J.hips.y-(S.drop||0),S.z).addScaledVector(rt,S.side||0).addScaledVector(fw,-J.hips.z+(S.fwd||0));
    const br=(S.breath||0),tw=(S.twist||0)*.45-(S.turn||0)*.33;set('spineA',ax(1,0,0,-(S.lean||0)*.5).multiply(ax(0,1,0,tw)).multiply(ax(0,0,1,-(S.sway||0))));set('spineB',ax(1,0,0,-(S.lean||0)*.5-br*.012).multiply(ax(0,1,0,tw)));set('chest',ax(1,0,0,br*.022+(S.arch||0)).multiply(ax(0,1,0,tw)));
    // gaze: shared by neck and head
    set('neck',ID);let gy=0,gp=S.nod||0;if(S.gaze){const ch=q[I.chest].clone().invert(),e=S.gaze.clone().sub(a3.copy(p[I.neck]).add(b3.set(0,.16,0))).applyQuaternion(ch).normalize();gy=clamp(Math.atan2(-e.x,-e.z),-1.25,1.25);gp=clamp(Math.asin(clamp(e.y,-1,1)),-.75,.95)}
    const k1=1-Math.exp(-dt*5);H.gy=(H.gy||0)+(gy-(H.gy||0))*k1;H.gp=(H.gp||0)+(gp-(H.gp||0))*k1;const til=S.tilt||0;
    set('neck',ax(0,1,0,H.gy*.42).multiply(ax(1,0,0,H.gp*.40)).multiply(ax(0,0,1,til*.5)));set('head',ax(0,1,0,H.gy*.56).multiply(ax(1,0,0,H.gp*.58)).multiply(ax(0,0,1,til*.5)));
    for(const s of'LR'){const sg=s==='L'?-1:1,ft=S.feet[s];
      // legs
      const th='thigh.'+s,cf='calf.'+s,fo='foot.'+s;set(th,ID);const pole=fw.clone().addScaledVector(rt,sg*.16);const[kn,an,pp]=two(p[I[th]],ft.p,H.len.thigh,H.len.calf,pole);const rp=new V3(sg*.16,0,-1);
      q[I[th]].copy(align(a3.copy(J[cf]).sub(J[th]),rp,b3.copy(kn).sub(p[I[th]]),pp));p[I[cf]].copy(kn);q[I[cf]].copy(align(a3.copy(J[fo]).sub(J[cf]),rp,b3.copy(an).sub(kn),pp));p[I[fo]].copy(an);q[I[fo]].copy(ft.q||Y);
      // arms
      const hn=S.hands[s],cl='clav.'+s,ua='uparm.'+s,la='loarm.'+s,ha='hand.'+s;set(cl,ax(0,0,1,sg*(hn.shrug||0)).multiply(ax(0,1,0,-sg*-(hn.reach||0))));set(ua,ID);
      if(hn.ext){const e=hn.p.clone().sub(p[I[ua]]),L=e.length(),m=(H.len.up+H.len.lo)*.985;if(L>m)p[I[ua]].addScaledVector(e,(L-m)/L)}
      const[el,wr,ep]=two(p[I[ua]],hn.p,H.len.up,H.len.lo,hn.pole);const rpa=new V3(0,-.35,1);
      q[I[ua]].copy(align(a3.copy(J[la]).sub(J[ua]),rpa,b3.copy(el).sub(p[I[ua]]),ep));p[I[la]].copy(el);const fd2=wr.clone().sub(el).normalize();const ql=align(a3.copy(J[ha]).sub(J[la]),rpa,fd2,ep);
      const R=H.rest[s],qh=align(R.fd,R.pn,hn.fd,hn.pn);const rel=qh.clone().multiply(ql.clone().invert());let ta=2*Math.atan2(rel.x*fd2.x+rel.y*fd2.y+rel.z*fd2.z,rel.w);ta=Math.atan2(Math.sin(ta),Math.cos(ta));ql.premultiply(new Q4().setFromAxisAngle(fd2,ta*.5));q[I[la]].copy(ql);p[I[ha]].copy(wr);q[I[ha]].copy(qh);
      // fingers
      const C=CURL[hn.curl||'rest'],kf=1-Math.exp(-dt*9);for(let f=1;f<=5;f++)for(let j=1;j<=3;j++){const b=`f${f}${j}.${s}`,nx=j<3?`f${f}${j+1}.${s}`:null,ci=f===1?4:f-2,cc=cur[s][ci];cc[j-1]+=(C[ci][j-1]-cc[j-1])*kf;const dir=(nx?a3.copy(J[nx]).sub(J[b]):a3.copy(J[b]).sub(J[`f${f}2.${s}`])).normalize();
        let hinge;if(f===1){const ac=b3.copy(J['f51.'+s]).sub(J['f21.'+s]).normalize().multiplyScalar(.75).addScaledVector(R.pn,.75);hinge=c3.crossVectors(dir,ac).normalize()}else hinge=c3.crossVectors(dir,R.pn).normalize();
        const l=new Q4().setFromAxisAngle(hinge,cc[j-1]);if(hn.curl==='peace'&&j===1&&(f===2||f===3))l.premultiply(new Q4().setFromAxisAngle(R.pn,(f===2?-1:1)*sg*.20));set(b,l)}}
    for(let i=0;i<B.length;i++){m4.makeRotationFromQuaternion(q[i]);const e=m4.elements,r=J[B[i]],o=i*12;for(let k=0;k<3;k++){Bf[o+k*4]=e[k];Bf[o+k*4+1]=e[4+k];Bf[o+k*4+2]=e[8+k];Bf[o+k*4+3]=p[i].getComponent(k)-(e[k]*r.x+e[4+k]*r.y+e[8+k]*r.z)}}
    H.plug.position.copy(J.chest).add(a3.set(0,1.392-J.chest.y,-.004-J.chest.z)).sub(J.chest).applyQuaternion(q[I.chest]).add(p[I.chest]);H.plug.quaternion.copy(q[I.chest]);
    H.headPos=p[I.head].clone().add(new V3(0,.075,-.03).applyQuaternion(q[I.head]))};
  H.at=b=>p[H.cur.idx[b]];H.rot=b=>q[H.cur.idx[b]];
  H.view=fp=>{uni.uFP.value=fp?1:0;H.plug.visible=fp;for(const k of['head','beanie','lens','frame','hair'])if(H.meshes[k])H.meshes[k].visible=!fp;if(H.meshes.pack)H.meshes.pack.visible=!fp;for(const c of casts)c.visible=true};
  return H;
}
