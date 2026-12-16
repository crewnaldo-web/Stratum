// ---- villa loader: zlib blob -> meshes ----
async function loadVilla(url,texBase,onProg){
 const response=await fetch(url);
 if(!response.ok)throw Error('Geometry unavailable');
 const raw=await new Response(response.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
 const hl=new DataView(raw).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,hl))),base=4+hl;
 let version=0;
 const refresh=()=>{version++};
 const loader=new THREE.TextureLoader(),texs=H.tex.map(f=>{const t=loader.load(texBase+f,refresh);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t;});
 const out=[];
 for(const m of H.meshes){
  const o=m.o,nv=m.nv,ni=m.ni;
  const q=new Int16Array(raw.slice(base+o[0],base+o[0]+nv*6)),nq=new Int8Array(raw.slice(base+o[1],base+o[1]+nv*4)),uq=new Uint16Array(raw.slice(base+o[2],base+o[2]+nv*4)),ix=new Uint32Array(raw.slice(base+o[3],base+o[3]+ni*4));
  const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2);
  for(let i=0;i<nv;i++){for(let k=0;k<3;k++){P[i*3+k]=m.pmin[k]+(q[i*3+k]+32768)/65535*m.pr[k];N[i*3+k]=nq[i*4+k]/127;}
   U[i*2]=m.umin[0]+uq[i*2]/65535*m.ur[0];U[i*2+1]=m.umin[1]+uq[i*2+1]/65535*m.ur[1];}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));g.setIndex(new THREE.BufferAttribute(ix,1));
  const shade=new Float32Array(nv*3);
  for(let i=0;i<nv;i++){const a=nq[i*4+3]/127;shade.set([a+(1-a)*.048,a,a*.99],3*i)}
  g.setAttribute('color',new THREE.BufferAttribute(shade,3));
  g.computeBoundingSphere();g.computeBoundingBox();
  out.push({geo:g,kind:m.kind,color:m.color,tex:m.tex>=0?texs[m.tex]:null,name:m.names[0],n:m.n,mat:m.mat});
 }
 return {parts:out,bbox:H.bbox,get version(){return version}};
}

async function runVilla(canvas,read){
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;

const R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
const glInfo=R.getContext(),ext=glInfo.getExtension('WEBGL_debug_renderer_info');
const software=ext&&/swiftshader|llvmpipe|software/i.test(glInfo.getParameter(ext.UNMASKED_RENDERER_WEBGL));
const small=innerWidth<1000||software;
const PR=software?.85:Math.min(devicePixelRatio,2.5,Math.sqrt(2260000/(innerWidth*innerHeight)));
R.localClippingEnabled=true;
R.setPixelRatio(PR);
R.shadowMap.enabled=!software;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.physicallyCorrectLights=true;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(44,1,.08,1600);
const C=h=>new THREE.Color(h).convertSRGBToLinear();
const aniso=R.capabilities.getMaxAnisotropy();

// ---------- procedural material textures ----------
let seed=90210;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const hash3=(x,y,z)=>{const s=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return s-Math.floor(s);};
function cv(size,draw){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');draw(g,size);return c;}
function speckle(g,s,amt){const d=g.getImageData(0,0,s,s),a=d.data;for(let i=0;i<a.length;i+=4){const r=(rnd()-.5)*amt;a[i]+=r;a[i+1]+=r;a[i+2]+=r;}g.putImageData(d,0,0);}
function blotches(g,s,n,rMin,rMax,a){for(let i=0;i<n;i++){g.fillStyle=`rgba(${rnd()<.5?'0,0,0':'255,255,255'},${rnd()*a})`;g.beginPath();g.arc(rnd()*s,rnd()*s,rMin+rnd()*(rMax-rMin),0,7);g.fill();}}
function colorTex(c){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=aniso;return t;}
function normalTex(c,k){const s=c.width,d=c.getContext('2d').getImageData(0,0,s,s).data,h=new Float32Array(s*s);for(let i=0;i<s*s;i++)h[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11)/255;
 const o=document.createElement('canvas');o.width=o.height=s;const og=o.getContext('2d'),od=og.createImageData(s,s);
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){const l=h[y*s+(x-1+s)%s],r=h[y*s+(x+1)%s],u=h[((y-1+s)%s)*s+x],dn=h[((y+1)%s)*s+x];let nx=(l-r)*k,ny=(dn-u)*k,nz=1;const n=Math.hypot(nx,ny,nz);const i=(y*s+x)*4;od.data[i]=(nx/n*.5+.5)*255;od.data[i+1]=(ny/n*.5+.5)*255;od.data[i+2]=(nz/n*.5+.5)*255;od.data[i+3]=255;}
 og.putImageData(od,0,0);const t=new THREE.CanvasTexture(o);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;return t;}

const grassC=cv(512,(g,s)=>{g.fillStyle='#737b4e';g.fillRect(0,0,s,s);blotches(g,s,260,6,90,.09);
 for(let i=0;i<5000;i++){g.strokeStyle=`rgba(${rnd()<.5?'30,38,18':'150,150,95'},${rnd()*.22})`;g.lineWidth=1;const x=rnd()*s,y=rnd()*s;g.beginPath();g.moveTo(x,y);g.lineTo(x+(rnd()-.5)*5,y-3-rnd()*8);g.stroke();}
 speckle(g,s,26);});
const grassT=colorTex(grassC);grassT.repeat.set(140,140);


const gg=new THREE.PlaneGeometry(1500,1500,150,150),gpp=gg.attributes.position,gcc=[];
const vn=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),a=hash3(xi,yi,5.1),b=hash3(xi+1,yi,5.1),c=hash3(xi,yi+1,5.1),d=hash3(xi+1,yi+1,5.1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;};
for(let i=0;i<gpp.count;i++){const x=gpp.getX(i),y=gpp.getY(i),n=vn(x/90,y/90)*.55+vn(x/26,y/26)*.3+vn(x/9,y/9)*.15;const k=.72+.62*n;gcc.push(k*(1.02-.08*n),k*(1+.04*n),k*(.86+.1*n));}
gg.setAttribute('color',new THREE.Float32BufferAttribute(gcc,3));
const ground=new THREE.Mesh(gg,new THREE.MeshStandardMaterial({map:grassT,vertexColors:true,roughness:1,color:C('#bdb9a6')}));ground.rotation.x=-Math.PI/2;ground.position.y=-3.02;ground.receiveShadow=true;scene.add(ground);

// ---------- the villa: a real 3D model, packed small ----------
const poolPos=[-5.41,.286,-20.41],poolSize=[7.4,19.39];
const warmGlow=C('#ffb877');
const glassMat=new THREE.MeshStandardMaterial({color:C('#9eb2b6'),metalness:.82,roughness:.075,transparent:true,opacity:.36,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:1,emissive:warmGlow,emissiveIntensity:0});
const villaGroup=new THREE.Group();scene.add(villaGroup);
let villaReady=false;
const srgbCol=(c,lo,hi)=>{const k=v=>Math.min(hi,Math.max(lo,v));return new THREE.Color(k(c[0]),k(c[1]),k(c[2])).convertSRGBToLinear();};
function villaMat(p){
 if(p.kind==='glass')return glassMat;
 const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,envMapIntensity:.62,roughness:.78});
 if(p.tex){m.map=p.tex;
 const stone=/7637|7643|7645|wall_065/.test(p.mat);
 if(p.kind!=='grass'){m.bumpMap=p.tex;m.bumpScale=stone?.025:.006;}
 m.color=C('#ffeed8');m.roughness=stone?.52:.84;if(p.kind==='grass')m.color=C('#b4aa78');}
 else if(p.kind==='metal'){m.color=srgbCol(p.color,.1,.8);m.metalness=.62;m.roughness=.27;m.envMapIntensity=1.2;}
 else m.color=srgbCol(p.color,.16,.88);
 if(p.mat.includes('Oak Matt Natural'))m.color=C('#aa764c');
 return m;
}

const limit=new THREE.Plane(new THREE.Vector3(0,-1,0),14);
const metalLimit=limit.clone(),stoneLimit=limit.clone();
const glassLimit=new THREE.Plane(new THREE.Vector3(0,-1,0),14);
const v=await loadVilla('model/villa.bin','model/tex/');
for(const p of v.parts){
 if(p.kind==='water')continue;
 const mat=villaMat(p),me=new THREE.Mesh(p.geo,mat);
 mat.clippingPlanes=[p.kind==='glass'?glassLimit:p.kind==='metal'?metalLimit:/7637|7643|7645|wall_065/.test(p.mat)?stoneLimit:limit];mat.clipShadows=true;
 me.castShadow=me.receiveShadow=p.kind!=='glass';if(!me.castShadow)me.renderOrder=2;
 villaGroup.add(me)
}
// Pool reflection with wave crests anchored to the water plane
const poolFallback=new THREE.Mesh(new THREE.PlaneGeometry(poolSize[0],poolSize[1]),new THREE.MeshStandardMaterial({color:C('#1b4350'),roughness:.05,metalness:.7}));
poolFallback.rotation.x=-Math.PI/2;poolFallback.position.set(...poolPos);scene.add(poolFallback);
let water=null;
if(THREE.Reflector&&!software){
 const WS={uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},uT:{value:0}},
  vertexShader:`uniform mat4 textureMatrix;varying vec4 vUv;varying vec2 ocean;void main(){ocean=position.xy;vUv=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 color;uniform sampler2D tDiffuse;uniform float uT;
  varying vec4 vUv;
  varying vec2 ocean;
  void main(){
   vec4 uv=vUv;
   vec2 p=ocean;
   float a=sin(p.y*12.2+uT*1.65+sin(p.x*3.7-uT)*1.9);
   float b=sin(p.y*19.6-uT*2.3+p.x*5.8+sin(p.x*8.4+uT));
   float c=sin(dot(p,vec2(-8.2,28.4))+uT*2.5+a*.32);
   uv.xy+=vec2((a+.5*c)*.0019,(a+b*.58+c*.29)*.0051)*uv.w;
   vec3 r=texture2DProj(tDiffuse,uv).rgb;
   gl_FragColor=vec4(mix(color,r*1.05,.68+.06*a)+vec3(.021,.047,.044)*pow(abs(.6*b+.4*c),7.),1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`};
 water=new THREE.Reflector(new THREE.PlaneGeometry(poolSize[0],poolSize[1]),{shader:WS,textureWidth:Math.round(Math.min(small?640:1152,innerWidth*PR)),textureHeight:Math.round(Math.min(small?768:960,innerHeight*PR)),clipBias:.003,color:C('#17404d')});
 water.rotation.x=-Math.PI/2;water.position.set(...poolPos);scene.add(water);
}

// ---------- trees, shrubs, grass ----------
const wind={value:0};
function leafTex(kind){
 return new THREE.CanvasTexture(cv(256,(g,s)=>{
  g.clearRect(0,0,s,s);
  const N=kind==='grass'?0:kind==='cyp'?620:300;
  if(kind==='grass'){
   for(let i=0;i<34;i++){const x=20+rnd()*(s-40),h=70+rnd()*150,l=.55+rnd()*.45,bend=(rnd()-.5)*60;
    const gr=g.createLinearGradient(0,s,0,s-h);gr.addColorStop(0,`rgb(${78*l|0},${90*l|0},${44*l|0})`);gr.addColorStop(1,`rgb(${176*l|0},${182*l|0},${104*l|0})`);
    g.fillStyle=gr;g.beginPath();g.moveTo(x-3.5,s);g.quadraticCurveTo(x+bend*.3,s-h*.55,x+bend,s-h);g.quadraticCurveTo(x+bend*.3+3,s-h*.5,x+3.5,s);g.fill();}
   return;}
  for(let i=0;i<N;i++){
   const x=14+rnd()*(s-28),y=14+rnd()*(s-28),a=rnd()*6.283,L=kind==='cyp'?20+rnd()*16:20+rnd()*16,W=L*(kind==='cyp'?.3:.42);
   const sh=.42+rnd()*.58,hu=rnd();
   const r=(kind==='cyp'?34:44)+hu*34,gg=(kind==='cyp'?52:66)+hu*50,bb=(kind==='cyp'?30:26)+hu*18;
   g.save();g.translate(x,y);g.rotate(a);
   g.fillStyle=`rgb(${r*sh|0},${gg*sh|0},${bb*sh|0})`;
   g.beginPath();g.moveTo(-L/2,0);g.quadraticCurveTo(-L*.1,-W,L/2,0);g.quadraticCurveTo(-L*.1,W,-L/2,0);g.fill();
   g.strokeStyle=`rgba(${r*sh*1.5|0},${gg*sh*1.5|0},${bb*sh*1.4|0},.55)`;g.lineWidth=.9;g.beginPath();g.moveTo(-L/2,0);g.lineTo(L/2,0);g.stroke();
   g.restore();}
 }));
}
function prepLeafTex(t){t.encoding=THREE.sRGBEncoding;t.anisotropy=aniso;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t;}
const texRound=prepLeafTex(leafTex('round')),texCyp=prepLeafTex(leafTex('cyp')),texGrass=prepLeafTex(leafTex('grass'));
function leafMat(tex,ac){
 const m=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,alphaTest:ac,side:THREE.DoubleSide,roughness:.82,metalness:0,envMapIntensity:.7});
 m.onBeforeCompile=sh=>{sh.uniforms.uWind=wind;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uWind;attribute float aSway;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\n{vec3 wp=(modelMatrix*vec4(position,1.)).xyz;float ph=wp.x*.21+wp.z*.17;float sw=aSway;transformed.x+=sin(uWind*1.4+ph)*.07*sw+sin(uWind*3.1+ph*2.3)*.025*sw;transformed.z+=cos(uWind*1.15+ph*1.3)*.06*sw;transformed.y+=sin(uWind*2.2+ph)*.02*sw;}');};
 return m;}
const matRound=leafMat(texRound,.32),matCyp=leafMat(texCyp,.32),matGrass=leafMat(texGrass,.3);
function depthMat(tex,ac){return new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tex,alphaTest:ac});}
function makeForest(){
 let GY=0,GT=-3;
 const q=new THREE.PlaneGeometry(1,1),qp=q.attributes.position,qu=q.attributes.uv,qi=q.index.array;
 const buckets={};
 function bucket(name){return buckets[name]||(buckets[name]={p:[],n:[],u:[],c:[],w:[],i:[]});}
 const v=new THREE.Vector3(),nv=new THREE.Vector3(),ax=new THREE.Vector3(),m4=new THREE.Matrix4(),qt=new THREE.Quaternion(),sc=new THREE.Vector3(),ps=new THREE.Vector3();
 // one leaf card: centre, size, normal-from (crown centre), tint, sway
 function card(name,cx,cy,cz,size,ox,oy,oz,tint,sway,flat){
  const B=bucket(name),base=B.p.length/3;
  nv.set(cx-ox,cy-oy,cz-oz);if(nv.lengthSq()<1e-4)nv.set(0,1,0);nv.normalize();
  ax.set(rnd()-.5,rnd()-.5,rnd()-.5).normalize();
  // face roughly outward with random tumble
  qt.setFromUnitVectors(new THREE.Vector3(0,0,1),nv);
  const tw=new THREE.Quaternion().setFromAxisAngle(ax,(rnd()-.5)*(flat?1.2:2.6));qt.multiply(tw);
  const rz=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),rnd()*6.283);qt.multiply(rz);
  sc.set(size*(.8+rnd()*.4),size*(.8+rnd()*.4),1);ps.set(cx,cy+GY,cz);m4.compose(ps,qt,sc);
  for(let k=0;k<4;k++){v.set(qp.getX(k),qp.getY(k),qp.getZ(k)).applyMatrix4(m4);B.p.push(v.x,v.y,v.z);
   const dx=v.x-ox,dy=v.y-oy-GY,dz=v.z-oz,l=Math.hypot(dx,dy,dz)||1;B.n.push(dx/l,(dy/l)*.8+.25,dz/l);
   B.u.push(qu.getX(k),qu.getY(k));B.c.push(tint[0],tint[1],tint[2]);B.w.push(sway);}
  for(let k=0;k<qi.length;k++)B.i.push(base+qi[k]);}
 // wood (trunks, branches)
 const wp=[],wn=[],wc=[],wi=[];const barkA=C('#4a3c30'),barkB=C('#2f2620');
 function cylBetween(x1,y1,z1,x2,y2,z2,r1,r2,col){
  const g=new THREE.CylinderGeometry(r2,r1,1,7,1,true);const a=new THREE.Vector3(x1,y1+GY,z1),b=new THREE.Vector3(x2,y2+GY,z2),d=b.clone().sub(a),len=d.length();
  const q2=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());const mm=new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),q2,new THREE.Vector3(1,len,1));
  g.applyMatrix4(mm);const p=g.attributes.position,n=g.attributes.normal,ix=g.index.array,base=wp.length/3;
  for(let i=0;i<p.count;i++){wp.push(p.getX(i),p.getY(i),p.getZ(i));wn.push(n.getX(i),n.getY(i),n.getZ(i));const t=hash3(p.getX(i)*3,p.getY(i)*.7,p.getZ(i)*3);wc.push(col.r*(.8+.4*t),col.g*(.8+.4*t),col.b*(.8+.4*t));}
  for(let i=0;i<ix.length;i++)wi.push(base+ix[i]);}
 const tintLo=[.5,.62,.34],tintHi=[1.15,1.15,.78];
 function tintAt(t,sd){const j=.8+.4*hash3(sd,t*9,1.3);return[(tintLo[0]+(tintHi[0]-tintLo[0])*t)*j,(tintLo[1]+(tintHi[1]-tintLo[1])*t)*j,(tintLo[2]+(tintHi[2]-tintLo[2])*t)*j];}
 function round(x,z,s,sd){
  const th=3.4*s,cy=th+2.9*s,R=3.7*s;
  cylBetween(x,0,z,x+(rnd()-.5)*.3,th,z+(rnd()-.5)*.3,.34*s,.2*s,barkA);
  const ang0=rnd()*6.28;
  for(let b=0;b<5;b++){const a=ang0+b*1.26+(rnd()-.5)*.5,len=R*(.55+rnd()*.3),hy=cy+(rnd()-.2)*1.6*s;cylBetween(x,th*.8,z,x+Math.cos(a)*len,hy,z+Math.sin(a)*len,.15*s,.05*s,barkB);
   for(let c=0;c<2;c++){const a2=a+(rnd()-.5)*.9,l2=len*(.7+rnd()*.4);cylBetween(x+Math.cos(a)*len*.6,(th+hy)/2+.5,z+Math.sin(a)*len*.6,x+Math.cos(a2)*l2,hy+(rnd()-.3)*1.4*s,z+Math.sin(a2)*l2,.07*s,.03*s,barkB);}}
  const NC=small?90:300;
  for(let i=0;i<NC;i++){const u=rnd(),vv=rnd()*2-1,a=rnd()*6.283,rr=Math.pow(rnd(),.42),rxz=Math.sqrt(1-vv*vv);
   const bx=Math.cos(a)*rxz*rr*R,bz=Math.sin(a)*rxz*rr*R,by=vv*rr*R*.68;
   const top=Math.max(0,Math.min(1,(vv*.5+.5)*.8+rr*.35));
   card('round',x+bx,cy+by,z+bz,1.15*s,x,cy-.4*s,z,tintAt(top,sd+i),1);}
 }
 function cypress(x,z,h,sd){
  cylBetween(x,0,z,x,2.2,z,.18,.12,barkB);
  const NC=small?45:150;
  for(let i=0;i<NC;i++){const t=Math.pow(rnd(),.8),y=1.1+t*(h-1.3);const prof=Math.sin(Math.PI*Math.min(1,.12+.88*(1-t)))*.82*(1-t*.1)+.08;const a=rnd()*6.283,rr=Math.sqrt(rnd());
   card('cyp',x+Math.cos(a)*rr*prof,y,z+Math.sin(a)*rr*prof,.95+.3*(1-t),x,y,z,tintAt(.2+.6*t,sd+i),.6+t*.8,true);}
 }
 function shrub(x,y,z,s,sd){
  const NC=small?55:110;
  for(let i=0;i<NC;i++){const a=rnd()*6.283,vv=rnd()*.9,rr=Math.pow(rnd(),.5);
   card('round',x+Math.cos(a)*rr*s*.95,y+.22*s+vv*s*.8,z+Math.sin(a)*rr*s*.95,.5*s,x,y+.2*s,z,tintAt(.25+.6*vv,sd+i),.5);}
 }
 GY=-3;
 // neighbouring lots, outside the plot walls
 [[-30,-8],[-33,-24],[-28,-40],[-31,8],[-30,24],[32,-6],[34,-22],[32,-40],[33,10],[35,26],[-24,-62],[22,-60],[-8,-66],[6,-68],[-40,40],[40,42]].forEach(([x,z],i)=>cypress(x,z,9+((i*37)%5),i*7));
 [[-44,-16],[-46,-34],[-42,0],[-48,20],[46,-12],[48,-30],[46,6],[50,24],[-34,-58],[34,-58],[-16,-74],[14,-76],[-28,-80],[26,-82],[-56,-50],[58,-48],[-58,30],[60,34],[-70,-10],[70,-4]].forEach(([x,z],i)=>round(x,z,1.15+(i%3)*.25,i*5+1));
 GY=.3;
 // inside the plot: the garden at the back and along the walls
 [[-16,-49],[-12.5,-50.5],[13.5,-49.5],[16.5,-45]].forEach(([x,z],i)=>cypress(x,z,6.5+(i%3),i*3+50));
 [[-14,-44.5,.8],[-6,-47,.9],[3,-46.5,.78],[10.5,-44,.75]].forEach(([x,z,s],i)=>round(x,z,s,i*5+99));
 [[-17.6,-36],[-17.6,-30],[16.6,-38],[16.8,-30],[-17.4,-24]].forEach(([x,z],i)=>shrub(x,0,z,1.2+(i%3)*.25,i*11+3));
 for(let i=0;i<22;i++){let x=i%2?-17.2:16.6;shrub(x,.2,-43+i*1.23,.55+rnd()*.66,420+i)}
 // meadow outside the plot
 {const NT=small?700:3200;
  for(let i=0;i<NT;i++){let x,z,tries=0;do{const a=rnd()*6.283,d=Math.sqrt(rnd())*110;x=Math.cos(a)*d;z=-8+Math.sin(a)*d;tries++;}while((x>-29&&x<27&&z>-57&&z<50)&&tries<8);
   if(x>-29&&x<27&&z>-57&&z<50)continue;
   const h=.5+rnd()*.6,B=bucket('grass'),base=B.p.length/3,rot=rnd()*3.14,tn=1.25+.6*hash3(Math.floor(x*.12),Math.floor(z*.12),2.1),tint=[tn*(.92+rnd()*.16),tn,tn*.82];
   for(let c=0;c<2;c++){const r=rot+c*1.5708,cx=Math.cos(r)*h*.5,cz=Math.sin(r)*h*.5;
    const co=[[-cx,-cz,0],[cx,cz,0],[-cx,-cz,h],[cx,cz,h]];
    for(let k=0;k<4;k++){B.p.push(x+co[k][0],GT+co[k][2],z+co[k][1]);B.n.push(0,1,0);B.u.push(k%2,k<2?0:1);B.c.push(tint[0],tint[1],tint[2]);B.w.push(k<2?0:1);}
    B.i.push(base+c*4,base+c*4+1,base+c*4+2,base+c*4+2,base+c*4+1,base+c*4+3);}
  }}
 const mats={round:[matRound,texRound],cyp:[matCyp,texCyp],grass:[matGrass,texGrass]};
 for(const name in buckets){const B=buckets[name],g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(B.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(B.c,3));g.setAttribute('aSway',new THREE.Float32BufferAttribute(B.w,1));g.setIndex(B.i);
  const me=new THREE.Mesh(g,mats[name][0]);me.castShadow=name!=='grass';me.receiveShadow=true;me.frustumCulled=false;if(name!=='grass')me.customDepthMaterial=depthMat(mats[name][1],.4);scene.add(me);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(wn,3));g.setAttribute('color',new THREE.Float32BufferAttribute(wc,3));g.setIndex(wi);
 const wm=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,side:THREE.DoubleSide,envMapIntensity:.4}));wm.castShadow=true;wm.receiveShadow=true;scene.add(wm);
}
makeForest();

// distant ridge: follows the camera, tinted by haze
const rg=new THREE.CylinderGeometry(560,560,1,120,1,true),rp=rg.attributes.position,rc=[];
for(let i=0;i<rp.count;i++){const top=rp.getY(i)>0,a=Math.atan2(rp.getZ(i),rp.getX(i));const h=Math.max(10,26+16*Math.sin(a*3+1)+10*Math.sin(a*7+2)+6*Math.sin(a*17+4)+3*Math.sin(a*41));rp.setY(i,top?h:-20);const v=top?.7:1;rc.push(v,v,v);}
rg.setAttribute('color',new THREE.Float32BufferAttribute(rc,3));
const ridge=new THREE.Mesh(rg,new THREE.MeshBasicMaterial({side:THREE.BackSide,vertexColors:true,fog:false}));scene.add(ridge);


// ---------- lights ----------
const warm=C('#ffc98f');
const lamps=[[-3,2.2,1],[8,2,-4],[8,6,-12],[-5.5,1.4,-22],[4,2,-22],[-8,2,22],[10,3,20]].slice(0,small?4:7).map(p=>{const l=new THREE.PointLight(warm,0,22,2);l.position.set(...p);scene.add(l);return l;});
const sun=new THREE.DirectionalLight(0xffffff,3);
sun.castShadow=true;sun.shadow.mapSize.set(small?1024:2048,small?1024:2048);
Object.assign(sun.shadow.camera,{left:-62,right:62,top:62,bottom:-62,near:1,far:330});
sun.shadow.bias=-.00018;sun.shadow.normalBias=.035;sun.shadow.radius=2;
sun.target.position.set(-1,0,-8);scene.add(sun,sun.target);
const hemi=new THREE.HemisphereLight(0xffffff,0x000000,.2);scene.add(hemi);

// ---------- sky ----------
const skyV=`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const skyF=`uniform vec3 uTop,uHor,uBot,uSunCol,uSun;uniform float uSunAmt,uT,uCloud,uStars;varying vec3 vD;
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float h=d.y;
vec3 c=h>0.?mix(uHor,uTop,pow(h,.5)):mix(uHor,uBot,pow(-h,.35));
float s=max(dot(d,normalize(uSun)),0.);
c+=uSunCol*(pow(s,1400.)*14.+pow(s,12.)*.5+pow(s,2.)*.08)*uSunAmt;
if(h>.005&&uCloud>0.){vec2 uv=d.xz/(h+.1)*.5+vec2(uT*.004,uT*.0015);float n=fbm(uv*1.7);float cov=smoothstep(.5,.8,n);float fade=smoothstep(.0,.16,h);
vec3 lit=uHor*1.15+uSunCol*.6*uSunAmt;vec3 shade=mix(uTop,uHor,.4)*.8;float w=clamp(fbm(uv*3.4+3.)*1.3+pow(s,3.)*.9,0.,1.);
c=mix(c,mix(shade,lit,w),cov*fade*uCloud);}
if(h>0.&&uStars>0.){vec3 p=floor(d*900.);float r=fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);c+=vec3(.8,.85,1.)*step(.9992,r)*uStars*.7*smoothstep(.04,.3,h);}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`;
function skyMat(){return new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{uTop:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uBot:{value:new THREE.Color()},uSunCol:{value:new THREE.Color()},uSun:{value:new THREE.Vector3(1,.3,0)},uSunAmt:{value:1},uT:{value:0},uCloud:{value:1},uStars:{value:0}},vertexShader:skyV,fragmentShader:skyF});}
const sky=new THREE.Mesh(new THREE.SphereGeometry(900,48,24),skyMat());scene.add(sky);
const DAY={top:C('#507696'),hor:C('#f5e3cd'),bot:C('#6a645a')};
const NIGHT={top:C('#02040a'),hor:C('#1b2437'),bot:C('#060708')};
const DUSK={top:C('#1d2a45'),hor:C('#c0775a'),bot:C('#2a2420')};
scene.fog=new THREE.Fog(DAY.hor.clone(),60,400);

const pmrem=new THREE.PMREMGenerator(R);
function env(set,sunAmt,stars){const s=new THREE.Scene(),m=skyMat(),u=m.uniforms;u.uTop.value.copy(set.top);u.uHor.value.copy(set.hor);u.uBot.value.copy(set.bot);u.uSunCol.value.copy(C('#ffd9a8'));u.uSun.value.set(.6,.3,.7);u.uSunAmt.value=sunAmt;u.uCloud.value=.5;u.uStars.value=stars;s.add(new THREE.Mesh(new THREE.SphereGeometry(10,32,16),m));return pmrem.fromScene(s,.02).texture;}
const envs=[env(DAY,1,0),env(DUSK,.6,0),env(NIGHT,0,1)];
scene.environment=envs[0];



R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;
// Fixed lens per aspect ratio. Camera and focus travel independently.
// Time, camera xyz, point of interest xyz. The last pass stays inside the coping.
const cameraTrack=[
 [0, -26,21,-48, -3,.8,-7],
 [1, -23,18,-44, -4,.7,-9],
 [2, -16,12,-38, -4,1.8,-7],
 [3,   1,11,-36, -4,4,-5],
 [3.72,6,8.6,-34, -3.5,4,-5],
 [4.41,-.6,6.4,-33, -4,3.8,-6],
 [5, -10.5,4.7,-31.4, -4,3.15,-8],
 [5.54,-7.6,1.48,-27.5, -4.8,2.35,-7.5],
 [6.06,-3.15,.96,-23.8, -5.4,2.15,-7],
 [6.55,-5.55,1.58,-20, -4.65,2.85,-5.7],
 [7.04,-9.7,4.92,-17, -4,3.8,-4],
 [7.85,-11.8,8.2,-15.9, -4,5,-3]
];
const lightingTrack=[[5,-1.12,.48,0],[5.5,-1.24,.39,.04],[6,-1.30,.19,.39],[6.5,-1.37,.15,.48],[7,-1.40,-.04,.97]];
const clamp01=v=>Math.min(1,Math.max(0,v)),ss=t=>t*t*(3-2*t);
const st={};
function sample(t){[st.az,st.el,st.nt]=railSample(lightingTrack,t)}
const mouse={x:0,y:0,sx:0,sy:0};
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mouse.x=e.clientX/innerWidth-.5;mouse.y=e.clientY/innerHeight-.5}});
function resize(){R.setSize(innerWidth,innerHeight,false);cam.aspect=(canvas.clientWidth||innerWidth)/(canvas.clientHeight||innerHeight);cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
let desiredNight=0,lastPose="",lastRender=0,last=0,manual=0,manualSun=.48;
// Never put a series of full model and reflection draws in front of user input.
// Wait without blocking the browser. Keep the last completed frame when idle.
let fence=null,submittedAt=0,slow=!!software,scaled=false,shadowKey='',lastReflection='';
R.shadowMap.autoUpdate=false;
if(water){
 const reflectScene=water.onBeforeRender;
 water.onBeforeRender=function(...args){
  const key=lastPose+'/'+manual.toFixed(3)+'/'+mouse.sx.toFixed(3)+'/'+mouse.sy.toFixed(3);
  if(key===lastReflection)return;
  reflectScene.apply(this,args);
  lastReflection=key;
 };
}
const sunWarm=C('#ffc183'),sunWhite=C('#fff6ea'),sunDusk=C('#ff7b45');
const sd=new THREE.Vector3(),tmpC=new THREE.Color();

// Slabs meet the courtyard grade before the walls rise.
const slabMat=new THREE.MeshStandardMaterial({color:0xd3b998,roughness:.85});
const pads=[[-5,0,10,18],[5,0,10,18],[-14,0,8,18],[10,-18,10,18],[-14,-18,8,18]].map(([x,z,w,d])=>{
 const pad=new THREE.Mesh(new THREE.BoxGeometry(w-.04,.8,d-.04),slabMat);
 pad.position.set(x,0,z);pad.castShadow=pad.receiveShadow=true;scene.add(pad);return pad
});
function frame(now){
 try{drawModel(now)}
 catch(error){
  canvas.classList.remove('drawn');
  disableModel();
  console.warn('Using the courtyard tour',error);
 }
}
function drawModel(now){
 const {t,active,light,build}=read();
 if(!active||document.hidden){submittedAt=performance.now();setTimeout(()=>requestAnimationFrame(frame),180);return}
 if(fence){
  if(glInfo.clientWaitSync(fence,0,0)===glInfo.TIMEOUT_EXPIRED){
   requestAnimationFrame(frame);return
  }
  glInfo.deleteSync(fence);fence=null;
  if(performance.now()-submittedAt>240)slow=true;
 }
 const pose=[build.toFixed(3),light,innerWidth,innerHeight,v.version].join('/');
 const settled=Math.abs(manual-(light===0?desiredNight:light===1?0:.96))<.004;
 const idle=slow||reduce||(Math.abs(mouse.sx-mouse.x)+Math.abs(mouse.sy-mouse.y)<.018&&now-lastRender<(water&&build>=4.95?40:1400));
 if(lastPose===pose&&settled&&idle){
  requestAnimationFrame(frame);return
 }
 lastPose=pose;
 const dt=Math.min(.20,(now-last)/1000);last=now;
 sample(t);desiredNight=st.nt;
 const shot=buildMotion(build);
 pads.forEach((pad,i)=>{
  const lift=foundationLift(build,i);
  pad.visible=lift<1&&build<2.2;
  pad.position.y=lift*95-.02-.8*ss(clamp01((build-1.72)/.48));
 });
 const phase=(start,end)=>ss(clamp01((shot.phase-start)/(end-start)));
 limit.constant=.32+4.35*phase(1.05,2.22)+6*phase(2.24,3.45);
 stoneLimit.constant=.32+10.35*phase(2.94,3.98);
 metalLimit.constant=.32+10.35*phase(3.4,4.29);
 glassLimit.constant=.32+10.35*phase(3.82,4.63);
 poolFallback.material.transparent=true;
 poolFallback.material.opacity=phase(4.55,4.95);
 const mix=slow||!lastRender||reduce?1:1-Math.exp(-dt*5);
 manual+=((light===0?st.nt:light===1?0:.96)-manual)*mix;
 manualSun+=((light===1?.53:light===2?-.05:st.el)-manualSun)*mix;st.nt=manual;st.el=manualSun;
 if(!slow&&!reduce){mouse.sx+=(mouse.x-mouse.sx)*mix;mouse.sy+=(mouse.y-mouse.sy)*mix}
 const nt=st.nt;
 // Move laterally across the site, descend and pass through the pool court.
 const portrait=clamp01((1.35-cam.aspect)/.90);
 cam.fov=44+portrait*25;
 cam.updateProjectionMatrix();
 const [ex,ey,ez,tx,ty,tz]=railSample(cameraTrack,reduce?5:build);
 const mx=reduce?0:mouse.sx,my=reduce?0:mouse.sy;
 cam.position.set(ex-mx*.86,ey-my*.24,ez);
 cam.lookAt(tx-mx*1.46,ty-my*.82,tz);
 sky.position.copy(cam.position);ridge.position.set(cam.position.x,0,cam.position.z);
 // sun and sky colour from time of day
 sd.set(Math.cos(st.el)*Math.cos(st.az),Math.sin(st.el),Math.cos(st.el)*Math.sin(st.az));
 sun.position.copy(sun.target.position).addScaledVector(sd,140);
 const hi=ss(Math.min(1,Math.max(0,(st.el-.02)/.45)));
 sun.color.copy(sunDusk).lerp(sunWarm,Math.min(1,hi*3)).lerp(sunWhite,hi*hi*.44);
 sun.intensity=(1-nt)*(1+3.4*hi)*ss(Math.min(1,Math.max(0,(st.el+.02)/.1)));
 hemi.intensity=.3*(1-nt)+.05+.16*nt;hemi.color.copy(DAY.top).lerp(NIGHT.hor,nt);hemi.groundColor.copy(C('#4a3f33')).lerp(NIGHT.bot,nt);
 const u=sky.material.uniforms;
 const mid=1-Math.abs(nt*2-1);  // 0 at day, 1 at nt=.5, 0 at night
 tmpC.copy(DAY.top).lerp(NIGHT.top,nt);u.uTop.value.copy(tmpC).lerp(DUSK.top,mid*.6);
 tmpC.copy(DAY.hor).lerp(NIGHT.hor,nt);u.uHor.value.copy(tmpC).lerp(DUSK.hor,mid*.55);
 u.uBot.value.copy(DAY.bot).lerp(NIGHT.bot,nt);
 u.uSun.value.copy(sd);u.uSunCol.value.copy(sun.color);u.uSunAmt.value=Math.max(.12,1-nt*.9);u.uT.value=now/1000;u.uCloud.value=1-nt*.75;u.uStars.value=ss(Math.max(0,(nt-.55)/.45));
 scene.fog.color.copy(u.uHor.value);
 ridge.material.color.copy(u.uHor.value).multiplyScalar(.82).lerp(u.uTop.value,.25);
 scene.environment=nt<.3?envs[0]:nt<.75?envs[1]:envs[2];
 // night lights
 const gl=ss(Math.max(0,(nt-.3)/.7));glassMat.emissiveIntensity=gl*.36;lamps.forEach((l,i)=>l.intensity=(.025+gl)*(i<4?91:52));
 const reflect=build>=4.95&&t>3.6&&t<7.41;if(water)water.visible=reflect;poolFallback.visible=!water||!reflect;
 if(water)water.material.uniforms.uT.value=reduce?0:now/1000;wind.value=reduce?0:now/1000;

 R.toneMappingExposure=1.04+nt*.73;
 const key=[Math.min(build,4.95).toFixed(3),manualSun.toFixed(3),st.az.toFixed(3)].join('/');
 if(shadowKey!==key){R.shadowMap.needsUpdate=true;shadowKey=key}
 if(slow&&!scaled){
  R.setPixelRatio(Math.min(PR,Math.sqrt(700000/(innerWidth*innerHeight))));scaled=true;
 }
 lastRender=now;
 submittedAt=performance.now();
 R.render(scene,cam);
 if(glInfo.fenceSync){
  fence=glInfo.fenceSync(glInfo.SYNC_GPU_COMMANDS_COMPLETE,0);glInfo.flush()
 }
 if(performance.now()-submittedAt>240)slow=true;
 canvas.classList.add('drawn');
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
}
