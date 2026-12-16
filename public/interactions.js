// Keep the original knock-out and its counters as a single even-odd path.
// All seven hit areas stay still, even when the contours above them move.
function openingLetters(portal, screen, motionReduced) {
 const cutout=portal.querySelector('path[fill-rule]'), original=cutout.getAttribute('d');
 const parts=original.match(/M[^M]+/g);
 const glyphs=[parts[1],parts[2],parts[3]+parts[4],parts[5]+parts[6],parts[7],parts[8],parts[9]];
 const edges=[0,110.5,225,342.5,457,566,682,826];
 const shift=glyphs.map(path=>{
  const segments=path.match(/[A-Z][^A-Z]*/g).map(seg=>{
   const op=seg[0], numbers=seg.slice(1).trim().split(/[ ,]+/).filter(Boolean).map(Number);
   return dy=>op+numbers.map((n,i)=>op==='V'||(i%2===1)?(n+dy).toFixed(2):n).join(' ');
  });
  return dy=>dy===0?path:segments.map(f=>f(dy)).join('');
 });
 let over=-1,stamp=0,frame=0,last=0,touchTimer;
 const offsets=glyphs.map(()=>0);
 function moving(now){
  const dt=Math.min(52,now-last);last=now;
  let changing=false;
  for(let i=0;i<7;i++){
   const goal=over===i?-10:0;
   const d=goal-offsets[i];
   if(Math.abs(d)>.02){offsets[i]+=d*(1-Math.exp(-dt/(goal?59:93)));changing=true}
   else offsets[i]=goal;
  }
  cutout.setAttribute('d',parts[0]+shift.map((f,i)=>f(offsets[i])).join(''));
  frame=changing?requestAnimationFrame(moving):0;
 }
 function select(i){
  if(i===over)return;
  over=i;stamp=performance.now();
  screen.classList.toggle('on-letter',i>=0);
  if(!frame){last=stamp;frame=requestAnimationFrame(moving)}
 }
 function pick(event){
  if(time>.065||motionReduced()||event.target.closest('button,a')){select(-1);return}
  const point=portal.createSVGPoint();
  point.x=event.clientX;point.y=event.clientY;
  const view=cutout.getScreenCTM();
  if(!view)return;
  const {x,y}=point.matrixTransform(view.inverse());
  const index=edges.findIndex((v,i)=>x>=v&&x<edges[i+1]);
  select(y>=-10&&y<=148?index:-1);
 }
 screen.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')pick(e)});
 screen.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){pick(e);clearTimeout(touchTimer);touchTimer=setTimeout(()=>select(-1),230)}
 });
 for(const evt of ['pointerleave','pointercancel'])screen.addEventListener(evt,e=>{if(e.pointerType!=='touch'||evt==='pointercancel')select(-1)});
 window.addEventListener('blur',()=>select(-1));
 return {
  holding:()=>over>=0 || (stamp>0&&performance.now()-stamp<300),
  clear:()=>select(-1)
 };
}

function animateProcess(){
 const section=document.getElementById('process');
 const pin=section.querySelector('.process-pin');
 const items=[...section.querySelectorAll('.stage')];
 const buttons=items.map(item=>item.querySelector('button'));
 const panels=items.map(item=>item.querySelector('.answer'));
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let active=0,chapter=-1,request=0;
 function replay(i){
  if(reduce.matches)return;
  for(const anim of buttons[i].querySelector('svg').getAnimations({subtree:true})){
   anim.currentTime=0;anim.play();
  }
 }
 function show(i){
  active=i;
  items.forEach((row,j)=>{
   const open=i===j;
   buttons[j].setAttribute('aria-expanded',String(open));
   panels[j].inert=!open;
   panels[j].setAttribute('aria-hidden',String(!open));
   row.classList.toggle('selected',open);
  });
  if(i>=0)replay(i);
 }
 function sync(){
  request=0;
  const box=section.getBoundingClientRect(),h=innerHeight;
  if(box.top>h||box.bottom<0)return;
  const travel=section.offsetHeight-pin.offsetHeight;
  const pinned=travel>0&&!reduce.matches;
  const top=pin.getBoundingClientRect().top;
  const p=pinned?Math.min(1,Math.max(0,-box.top/travel)):0;
  items.forEach((row,i)=>{
   const start=buttons[i].getBoundingClientRect().top;
   const arrival=Math.min(1,Math.max(0,(h-start)/(.195*h)));
   const progress=reduce.matches||top<=0?1:arrival;
   row.classList.toggle('in-view',progress>0||row.contains(document.activeElement));
   row.style.setProperty('--arrive',progress.toFixed(4));
   const fill=!pinned?1:Math.min(1,Math.max(0,4*p-i));
   row.style.setProperty('--fill',fill.toFixed(4));
  });
  if(reduce.matches)return;
  // On a short screen the list moves normally. Advance as it crosses mid-screen.
  const list=section.querySelector('.stages');
  const position=pinned?p:Math.min(1,Math.max(0,(h*.5-list.getBoundingClientRect().top)/Math.max(1,list.offsetHeight)));
  const next=Math.min(3,Math.floor(position*4));
  if(next!==chapter){
   chapter=next;
   show(next);
  }
 }
 function schedule(){if(!request)request=requestAnimationFrame(sync)}
 buttons.forEach((button,i)=>{
  button.addEventListener('click',()=>show(active===i?-1:i));
  button.addEventListener('focus',()=>{items[i].classList.add('in-view');replay(i)});
  button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')replay(i)});
 });
 show(0);
 addEventListener('scroll',schedule,{passive:true});
 addEventListener('resize',schedule,{passive:true});
 reduce.addEventListener('change',schedule);
 document.fonts.ready.then(schedule);
 schedule();
}
