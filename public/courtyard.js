// The same lens covers the whole move. Rays from the reference camera locate
// the terrace, pool walls, basin floor, wings and skyline in world space.
// A second camera travels across those surfaces with true perspective.
const courtVertex=`
 precision highp float;
 attribute vec2 pixel;
 uniform vec3 eye;
 uniform vec2 aim, gate;
 uniform float flooded, built;
 varying vec2 ref;
 varying vec3 pos;
 const vec2 principal=vec2(916.,578.);
 const float focal=1280.;
 void main(){
  ref=pixel;
  float x=ref.x,y=ref.y;
  float invGround=max(.16,(y-578.)/97.);
  float wall=max((916.-x)/296.,(x-916.)/268.);
  float basin=max(max(1.,wall),(y-578.)/197.);
  float wet=max(1.,invGround);
  // The wall depth is bounded at the coping, where the terrace meets the sides.
  float pool=mix(min(invGround,basin),wet,flooded);
  float wing=.90+.47*clamp((458.-x)/458.,0.,1.)+.21*clamp((x-1277.)/395.,0.,1.);
  float terrain=.41+.49*smoothstep(530.,662.,y);
  float facade=mix(terrain,wing,built);
  float depth=max(facade,pool);
  // Leave the canopy in front of the roof and the hillside far behind it.
  float leaves=(1.-smoothstep(165.,890.,x+.95*y))*(1.-smoothstep(110.,284.,y));
  depth=mix(depth,1.65,leaves);
  float z=21./depth;
  pos=vec3((ref-principal)*z/focal,z);
  vec3 forward=normalize(vec3((aim-principal)*23.33/focal,23.33)-eye);
  vec3 right=normalize(cross(vec3(0.,1.,0.),forward));
  vec3 down=cross(forward,right);
  vec3 v=pos-eye;
  float w=dot(v,forward);
  vec2 projected=vec2(dot(v,right),-dot(v,down))*focal;
  gl_Position=vec4(2.*projected/gate,1.001*w-.23,w);
 }`;
const courtFragment=`
 precision highp float;
 varying vec2 ref;
 varying vec3 pos;
 uniform vec3 eye;
 uniform sampler2D buildImg,dayImg,nightImg,dryTall,dayTall,nightTall;
 uniform float built,complete,nightMix,clock,flooded,skim;
 const vec2 dims=vec2(1672.,941.);
 vec3 finished(vec2 q){
  return mix(texture2D(dayImg,q).rgb,texture2D(nightImg,q).rgb,nightMix);
 }
 // Restore fine edges softened by resampling. Limit the correction to
 // protect bright stone, dark glazing and the moving reflections.
 vec3 plateColor(vec2 q){
  if(complete<.5)return texture2D(buildImg,q).rgb;
  if(nightMix<=.001)return texture2D(dayImg,q).rgb;
  if(nightMix>=.999)return texture2D(nightImg,q).rgb;
  return finished(q);
 }
 vec3 photograph(vec2 p){
  vec2 q=p/dims;
  q.x=1.-abs(1.-abs(q.x));
  vec3 c=plateColor(q);
  if(q.y>.08&&q.y<.735){
   vec2 dx=vec2(.86/dims.x,0.),dy=vec2(0.,.86/dims.y);
   vec3 average=.25*(plateColor(q+dx)+plateColor(q-dx)+plateColor(q+dy)+plateColor(q-dy));
   float detail=dot(c-average,vec3(.2126,.7152,.0722));
   float weight=smoothstep(.08,.19,q.y)*(1.-smoothstep(.68,.735,q.y));
   c+=vec3(clamp(detail*.42,-.033,.033)*weight);
  }
  if(q.y<.182||q.y>.81){
   float start=q.y<.182?1371.:1509.;
   vec2 tall=vec2(q.x,(p.y+start)/3532.);
   tall.y=1.-abs(1.-abs(tall.y));
   vec3 ext=texture2D(dayTall,tall).rgb;
   if(q.y>.81&&flooded<1.)ext=mix(texture2D(dryTall,tall).rgb,ext,flooded);
   if(nightMix>.0)ext=mix(ext,texture2D(nightTall,tall).rgb,nightMix);
   c=mix(ext,c,smoothstep(mix(.058,.143,smoothstep(.445,.53,q.x)),.18,q.y)*(1.-smoothstep(.81,1.,q.y)));
  }
  return c;
 }
 void main(){
  float edge=677.+max(0.,max((716.-ref.x)*.121,(ref.x-1184.)*.098));
  float surface=flooded*smoothstep(edge+1.,edge+33.,ref.y);
  if(surface<.001){gl_FragColor=vec4(photograph(ref),1.);return;}
  // Wave phases live on the pool in metres, so they pass the camera as it
  // moves. Reflect rays from this eye into the calibrated facade and sky.
  vec2 p=pos.xz;
  float a=sin(dot(p,vec2(2.4,10.6))+clock*1.33+.84*sin(p.x*3.7+clock*.6));
  float b=sin(dot(p,vec2(-5.3,16.3))-clock*1.72+a*.66);
  float c=sin(dot(p,vec2(8.5,23.))-clock*2.15+b*.77);
  float d=sin(dot(p,vec2(-12.,31.4))+clock*2.66+c*.57);
  float wave=a+.58*b+.32*c+.19*d;
  vec3 normal=normalize(vec3(.014*(b+.34*d),-1.,.022*wave));
  vec3 ray=normalize(pos-eye);
  vec3 reflected=reflect(ray,normal);
  vec3 hit=pos+reflected*((23.33-pos.z)/max(.02,reflected.z));
  vec2 uv=(vec2(916.,578.)+1280.*hit.xy/23.33)/dims;
  vec3 mirror=finished(clamp(uv,vec2(.002,.002),vec2(.998,.716)));
  float fresnel=pow(1.-clamp(-dot(ray,normal),0.,1.),3.);
  float ripples=surface*(1.+1.3*skim)*(.38+.62*smoothstep(685.,925.,ref.y));
  // Reflective texture follows the viewing direction. Caustics stay
  // anchored on the pool bottom, avoiding stretched vertical streaks.
  float freeboard=1.5914-eye.y;
  float v=675.+1280.*freeboard*(1./max(.12,pos.z-eye.z)-1./(21.-eye.z));
  float horizontal=916.+1280.*(eye.x+(23.33-eye.z)*ray.x/ray.z)/23.33;
  vec2 flow=vec2(horizontal,v);
  vec3 photo=photograph(flow+vec2(1.9*b,1.55*wave)*ripples);
  if(surface<1.)photo=mix(photograph(ref),photo,surface);
  float caustics=pow(max(0.,1.-abs(a+.48*b+.35*c)),7.);
  photo+=vec3(.05,.23,.21)*(.48*caustics+.10*c+.11*wave)*smoothstep(830.,1380.,v)*(1.-.8*nightMix);
  vec3 tint=mix(vec3(.016,.34,.37),vec3(.01,.12,.15),nightMix);
  vec3 clear=mix(tint,mirror,.14+.73*fresnel);
  float amount=surface*mix(.37,.72,skim)*(.32+.68*fresnel);
  vec3 color=mix(photo,clear,amount);
  float spec=pow(max(0.,dot(normal,normalize(vec3(.007,-1.,.041)))),2550.);
  color+=surface*(.45+.55*skim)*(.024*wave*vec3(.42,1.,.9)
        +vec3(1.,.79,.47)*spec*pow(max(0.,.46*a+.31*b+.23*c),4.)*.62);
  gl_FragColor=vec4(color,1.);
 }`;
function courtyardRenderer(canvas,assembly,day,night,invalidate){
 const tall=['basin.webp','canopy.webp','twilight.webp'].map(src=>{
  const im=new Image();im.onload=()=>invalidate();im.src=src;return im;
 });
 night.addEventListener('load',invalidate);
 let renderer,failed=false,lastTick=-Infinity;
 function hide(){canvas.classList.remove('ready');canvas.style.opacity=''}
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();hide();renderer=null;failed=true;invalidate()});
 canvas.addEventListener('webglcontextrestored',()=>{failed=false;invalidate()});
 function init(){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});
  if(!gl)throw Error('Courtyard WebGL unavailable');
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,courtVertex],[gl.FRAGMENT_SHADER,courtFragment]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  // Subdivide at wall corners and the waterline. The extra rows cover tall displays.
  const steps=(a,b,h)=>Array.from({length:Math.ceil((b-a)/h)},(_,i)=>a+h*i);
  const xs=[...new Set([...steps(-310,1982,14),0,458,620,716,916,1184,1277,1672])].sort((a,b)=>a-b);
  const ys=[...steps(-1900,0,36),...steps(0,630,12),...steps(630,810,3),...steps(810,1160,10),...steps(1160,2600,28)];
  const points=[],indices=[],n=xs.length;
  ys.forEach((y,j)=>xs.forEach((x,i)=>{
   const k=j*n+i;points.push(x,y);
   if(j&&i)indices.push(k-n-1,k-n,k,k-n-1,k,k-1);
  }));
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
  const attr=gl.getAttribLocation(program,'pixel');
  gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  const loc=name=>gl.getUniformLocation(program,name);
  const sources=[assembly,day,night,...tall];
  const texNames=['buildImg','dayImg','nightImg','dryTall','dayTall','nightTall'];
  const upload=im=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  sources.forEach((im,i)=>{
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
   upload(im);gl.uniform1i(loc(texNames[i]),i);
  });
  gl.activeTexture(gl.TEXTURE0);
  const u={};for(const name of ['eye','aim','gate','built','complete','nightMix','clock','flooded','skim'])u[name]=loc(name);
  const step=x=>{const v=Math.max(0,Math.min(1,x));return v*v*(3-2*v)};
  let uploaded=-1;
  return function draw(t,dusk,ms){
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
   const ratio=Math.min(devicePixelRatio||1,3,Math.sqrt(2880000/(w*h)));
   const W=Math.round(w*ratio),H=Math.round(h*ratio);
   if(canvas.width!==W||canvas.height!==H){
    canvas.width=W;canvas.height=H;gl.viewport(0,0,W,H)
   }
   const aspect=w/h;
   const gate=Math.min(3020*aspect,1190+220*step((aspect-.65)/.85));
   const {side,height,advance,aimX,aimY}=journey(t);
   gl.uniform2f(u.gate,gate,gate/aspect);
   gl.uniform3f(u.eye,side,-height,advance);
   gl.uniform2f(u.aim,aimX,aimY);
   gl.uniform1f(u.built,step((t-.87)/.76));
   gl.uniform1f(u.complete,t>=4.94?1:0);
   gl.uniform1f(u.nightMix,dusk);
   gl.uniform1f(u.flooded,step((t-4.46)/.46));
   gl.uniform1f(u.skim,step((t-5)/.94)-step((t-6.22)/.82));
   gl.uniform1f(u.clock,ms*.001);
   if(t<4.94&&uploaded!==Math.max(t,.97)){
    upload(assembly);uploaded=Math.max(t,.97);
   }
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
  }
 }
 const paint=(t,dusk,ms,changed,moving)=>{
  if(failed||!night.naturalWidth||tall.some(im=>!im.naturalWidth))return;
  if(!changed&&(!moving||ms-lastTick<32))return;
  try{
   if(!renderer)renderer=init();
   renderer(t,dusk,ms);lastTick=ms;
   canvas.classList.add('ready');
  }catch(e){failed=true;hide();console.warn('Using courtyard stills',e)}
 };

 // Decode the supporting panoramas before the automatic title movement.
 paint.ready=Promise.allSettled(tall.map(im=>im.decode?im.decode():Promise.resolve()));
 return paint;
}
