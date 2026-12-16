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
 const items=[...document.querySelectorAll('#process .stage')];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const observer=new IntersectionObserver(entries=>{
  let n=0;
  for(const {target,isIntersecting,boundingClientRect} of entries){
   if(isIntersecting){
    target.style.setProperty('--wait',n++*115+'ms');
    target.classList.add('in-view');
   }else if(boundingClientRect.top>0&&!target.contains(document.activeElement)){
    target.classList.remove('in-view');
   }
  }
 },{rootMargin:'0px 0px -5% 0px',threshold:.04});
 for(const item of items){
  const control=item.querySelector('button'),panel=item.querySelector('.answer');
  observer.observe(item);
  const icon=control.querySelector('svg');
  const replay=()=>{
   if(reduce.matches)return;
   for(const animation of icon.getAnimations({subtree:true})){
    animation.currentTime=0;animation.play();
   }
  };
  control.addEventListener('click',()=>{
   const open=control.getAttribute('aria-expanded')==='false';
   control.setAttribute('aria-expanded',String(open));
   panel.inert=!open;
   panel.setAttribute('aria-hidden',String(!open));
   if(open)replay();
  });
  control.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')replay()});
  control.addEventListener('focus',()=>{item.classList.add('in-view');replay()});
 }
}
