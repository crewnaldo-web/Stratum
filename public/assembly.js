// Smooth, reversible camera track. Positions use metres, not CSS magnification.
// Camera right, height relative to the starting eye, distance travelled,
// followed by the focus point in the calibrated 1672 x 941 view.
const tourTrack=[
 [0,     0,    0,     0, 836,470.5],
 [ .87,   0,    0,    0, 836,470.5],
 [1.36, 1.34,  .68,  .33, 817,554],
 [2,    3.32, 1.36,  .80, 797,543],
 [2.96, -.36,  .18, 1.39, 902,397],
 [3.78,-4.08, -.53, 1.96,938,378],
 [4.48,-2.08,  .19, 2.58, 973,437],
 [5.07, 1.24,  .72, 3.21, 818,474],
 [5.61, 3.15, -.42, 4.10, 821,543],
 [6.08,  .26,-1.04, 5.51, 880,617],
 [6.63,-2.94, -.66, 6.11,1025,559],
 [7.12,-3.79,  .89, 6.49, 996,445],
 [7.82,-3.95, 1.83, 6.68, 923,360]
];
function railSample(rows,t){
 const end=rows.length-1;
 if(t<=rows[0][0])return rows[0].slice(1);
 if(t>=rows[end][0])return rows[end].slice(1);
 const i=rows.findIndex(row=>row[0]>t)-1;
 const a=rows[Math.max(0,i-1)], b=rows[i], c=rows[i+1], d=rows[Math.min(end,i+2)];
 const h=c[0]-b[0], u=(t-b[0])/h;
 const slope=(p,q)=>p*q<=0?0:2*p*q/(p+q);
 return b.slice(1).map((v,j)=>{
  const k=j+1, m=(c[k]-v)/h;
  const left=i===0?0:slope((v-a[k])/(b[0]-a[0]),m);
  const right=i===end-1?0:slope(m,(d[k]-c[k])/(d[0]-c[0]));
  return v+(c[k]-v)*u*u*(3-2*u)+h*u*(1-u)*((1-u)*left-u*right);
 });
}
function journey(t){
 const [side,height,advance,aimX,aimY]=railSample(tourTrack,t);
 return {side,height,advance,aimX,aimY};
}
function buildMotion(t){
 const phase=t<=1.58?1:t<3.32?1+(t-1.58)*2.32/1.74:t;
 return {phase};
}
// Precast sections descend under acceleration with a short cushioned landing.
function foundationLift(t,i){
 const u=Math.min(1,Math.max(0,(t-.97-i*.081)/.36));
 return 1-u*u*(2.45-1.45*u);
}
// All paths are measured in the 1672 × 941 courtyard projection.
function buildCourt(surface, site, concrete, finish) {
 const ctx=surface.getContext('2d',{alpha:false});
 const parts=[];
 function section(image, start, duration, shape, motion='rise'){
  let [x,y,w,h]=shape,path=new Path2D();
  if(shape.length===4)path.rect(x,y,w,h);
  else{
   const xs=shape.filter((_,i)=>!(i%2)),ys=shape.filter((_,i)=>i%2);
   x=Math.min(...xs);y=Math.min(...ys);w=Math.max(...xs)-x;h=Math.max(...ys)-y;
   path.moveTo(shape[0],shape[1]);
   for(let i=2;i<shape.length;i+=2)path.lineTo(shape[i],shape[i+1]);
   path.closePath();
  }
  parts.push({rect:shape.length===4,image,start,duration,path,x,y,w,h,motion});
 }
 const frame=(at,shape,mode,d=.37)=>section(concrete,at,d,shape,mode);
 const detail=(at,shape,mode,d=.23)=>section(finish,at,d,shape,mode);
 // Ground floor piers, structural steel, recessed rooms and side walls.
 const piers=[[457,121,237],[629,98,237],[775,31,174],[1092,31,172],[1172,105,225]];
 piers.forEach(([x,w],i)=>frame(1.1+i*.106,[x,456,w,209]));
 [15,297,818,1069,1360,1408,1475].forEach((x,i)=>frame(1.18+i*.094,[x,480,x===15?27:22,x===15?208:184]));
 frame(1.53,[0,410,420,490,458,490,458,665,0,691]);
 frame(1.69,[458,490,819,175]);
 frame(1.83,[1277,513,1480,544,1672,502,1672,666,1277,666]);
 // Slabs settle onto the bearing walls.
 frame(1.94,[0,361,422,458,458,458,458,500,419,500,0,416],'land');
 frame(2.06,[457,457,821,37],'land');
 frame(2.14,[775,448,348,55],'land');
 frame(2.19,[1276,455,1612,455,1612,488,1408,523,1276,523],'land');
 piers.forEach(([x,w,y],i)=>frame(2.31+i*.081,[x,y,w,461-y]));
 frame(2.71,[1192,210,44,250]);
 frame(2.51,[0,220,356,237,422,275,458,275,458,462,419,462,0,364]);
 frame(2.64,[576,261,201,198]);
 frame(2.73,[805,310,288,140]);
 frame(2.84,[1122,258,117,202]);
 frame(2.93,[775,249,1122,249,1122,319,775,319],'land',.31);
 // Travertine is laid in separate courses. Leave the voids open for glazing.
 piers.forEach(([x,w,top],i)=>{
  for(let y=665,j=0;y>top;y-=54,j++){
   const edge=Math.max(top,y-54);
   detail(3.14+.048*i+.049*j,[x,edge,w,y-edge],'stone',.155);
  }
 });
 detail(3.32,[0,358,421,454,458,454,458,493,422,493,0,415],'land');
 detail(3.44,[457,454,820,38],'stone');
 detail(3.52,[1276,453,1612,453,1612,488,1408,523,1276,523],'land');
 detail(3.59,[775,441,348,62],'land');
 detail(3.68,[1192,209,45,247],'stone');
 detail(3.74,[775,244,348,74],'land');
 // Glazed bays slide into their own jambs, including the two-storey sidelights.
 function panes(at,y,b,edges){
  edges.slice(1).forEach((r,i)=>detail(at+i*.043,[edges[i],y,r-edges[i],b-y],'glass',.245));
 }
 panes(3.78,492,665,[579,630]);
 panes(3.83,492,665,[726,776]);
 panes(3.89,502,665,[805,868,960,1033,1094]);
 panes(4.05,492,665,[1122,1173]);
 panes(3.9,258,457,[579,630]);
 panes(3.95,258,457,[726,776]);
 panes(3.97,315,395,[805,861,919,979,1041,1094]);
 detail(4.08,[1122,255,51,202],'glass');
 detail(3.92,[0,229,360,233,422,272,458,272,458,456,420,456,0,360],'glass',.38);
 detail(4.09,[0,411,420,491,458,491,458,665,0,692],'glass',.35);
 for(let i=0;i<9;i++)detail(3.88+i*.042,[807+31*i,i===0||i===8?182:200,31,i===0||i===8?65:47],'rise',.19);
 for(let i=0;i<4;i++)detail(4.26+i*.042,[790,431-i*12,320,12],'glass',.18);
 detail(4.26,[1277,489,395,179],'fade',.35);
 // Finish the terrace, planting and furniture before the pool fills.
 detail(4.38,[0,510,582,510,582,667,1184,667,1184,510,1672,510,1672,725,1184,678,719,678,0,759],'fade',.32);
 detail(4.44,[0,671,1672,270],'fill',.47);
 const smooth=x=>x*x*(3-2*x);
 function draw(p,u){
  const {image,x,y,w,h,path,motion}=p;
  if(u===1&&p.rect){ctx.drawImage(image,x,y,w,h,x,y,w,h);return}
  ctx.save();
  if(u<1){
   const m=1-u;
   if(motion==='rise'){
    ctx.beginPath();ctx.rect(x,y+m*h,w,h*u);ctx.clip();
   }else if(motion==='fill'){
    // A receding trapezoid keeps the water against the inside of the basin.
    const back=675+100*m,left=718-96*m,right=1184;
    ctx.beginPath();
    ctx.moveTo(left,back);ctx.lineTo(right,back);
    ctx.lineTo(1672,724+190*m);ctx.lineTo(1672,941);
    ctx.lineTo(0,941);ctx.lineTo(0,759+225*m);ctx.closePath();
    ctx.clip();
    ctx.globalAlpha=Math.min(1,4*u);
    ctx.drawImage(image,0,675,1672,266,0,back,1672,941-back);
    ctx.restore();return;
   }else if(motion==='fade')ctx.globalAlpha=u;
   else{
    ctx.globalAlpha=Math.min(1,u*8);
    if(motion==='glass'){
     ctx.beginPath();ctx.rect(x,y,w*u,h);ctx.clip();
    }else ctx.translate(0,motion==='land'?-(image===concrete?345:60)*m:18*m);
   }
  }
  ctx.clip(path);
  ctx.drawImage(image,x,y,w,h,x,y,w,h);
  if(u<1&&motion==='glass'){
   ctx.fillStyle='rgba(220,241,255,'+(.25*Math.sin(Math.PI*u))+')';
   ctx.fillRect(x,y,w,h);
  }
  ctx.restore();
 }
 // Perspective projection of the five footings onto the courtyard slab.
 const foundation=[[777,1123,0],[457,777,1],[1123,1277,2],[-25,457,3],[1277,1620,4]];
 function footing(a,b,index,time){
  const lift=foundationLift(time,index);
  if(lift>=1)return;
  const y=670-824*lift,top=y-18,far=z=>433+(z-433)*.755;
  const left=896+(a-896)*.755,right=896+(b-896)*.755;
  function face(points,shade){
   ctx.beginPath();ctx.moveTo(points[0],points[1]);
   for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
   ctx.closePath();ctx.fillStyle=shade;ctx.fill();
  }
  ctx.save();
  const dx=lift*140;
  ctx.globalAlpha=.36*(1-lift);
  face([a+dx,673,b+dx,673,right+dx,far(670),left+dx,far(670)],'#2b1a10');
  ctx.globalAlpha=1;
  if(a>896)face([a,top,left,far(top),left,far(y),a,y],'#947458');
  if(b<896)face([b,top,right,far(top),right,far(y),b,y],'#68584a');
  const upward=top>433,z=upward?top:y;
  const plane=[a,z,b,z,right,far(z),left,far(z)];
  const tone=ctx.createLinearGradient(a,z,b,far(z));
  tone.addColorStop(0,upward?'#d5b496':'#6e5744');
  tone.addColorStop(1,upward?'#fff2d5':'#392f28');
  face(plane,tone);
  ctx.save();ctx.clip();ctx.globalAlpha=upward?.69:.28;
  const height=Math.max(1,Math.abs(z-far(z)));
  ctx.drawImage(site,0,605,1672,58,0,Math.min(z,far(z)),1672,height);
  ctx.restore();
  for(let x=a;x<b;x+=108){
   const w=Math.min(108,b-x);
   ctx.drawImage(concrete,458,375+(index%3)*20,w,18,x,top,w,18);
  }
  ctx.fillStyle='rgba(56,36,18,.23)';ctx.fillRect(a,top,b-a,18);
  ctx.fillStyle='#fff1cf';ctx.fillRect(a,top,b-a,1.5);
  ctx.fillStyle='#4c392b';ctx.fillRect(a,y-1,b-a,1);ctx.fillRect(a,top,1,18);
  ctx.restore();
 }
 let last=-1;
 return function render(t){
  if(t>=4.94){surface.style.visibility='hidden';last=-1;return}
  surface.style.visibility='visible';
  if(!site.naturalWidth||!concrete.naturalWidth||!finish.naturalWidth){surface.style.visibility='hidden';return}
  t=Math.max(.97,t);
  if(last===t)return;
  last=t;
  ctx.drawImage(site,0,0);
  const clock=t;
  if(clock<4.7){
   ctx.save();ctx.globalAlpha=1-smooth(Math.max(0,(clock-4.36)/.34));
   for(const [a,b,index] of foundation)footing(a,b,index,clock);
   ctx.restore()
  }
  t=buildMotion(clock).phase;
  if(t>4.36){
   ctx.globalAlpha=smooth(Math.min(1,(t-4.36)/.32));
   ctx.save();ctx.beginPath();
   ctx.moveTo(0,671);ctx.lineTo(1672,671);ctx.lineTo(1672,725);
   ctx.lineTo(1184,676);ctx.lineTo(718,676);ctx.lineTo(0,760);
   ctx.closePath();ctx.clip();ctx.drawImage(finish,0,0);ctx.restore();ctx.globalAlpha=1;
  }
  for(const p of parts)if(t>p.start)draw(p,smooth(Math.min(1,(t-p.start)/p.duration)));
  // Match the ambient sky and tree exposure outside the building outline.
  if(t>4.45){
   ctx.globalAlpha=smooth(Math.min(1,(t-4.45)/.32));
   ctx.drawImage(finish,0,0,1672,671,0,0,1672,671);
   ctx.globalAlpha=1;
  }
 };
}
