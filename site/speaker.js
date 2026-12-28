// All expressions share the same registration marks on a 1024 × 1024 sheet.
// Keep the elbow and collar fixed when moving between illustrated poses.
export function createSpeaker(canvas,voiceLevel) {
  const ctx=canvas.getContext('2d');
  const sprites=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let current=100, speaking=false, began=0, last=0, raf=0;
  let voiced=false,open=false;
  let blink=performance.now()+2850;
  const normal=new Set([100,110,120]);
  // These poses share the same smile. Use the mouth from the original
  // speaking pose without replacing the glasses, eyes or raised paw.
  const smiling=new Set([106,108,109,111,118]);
  const mouth=new Path2D('M446 608 H482 L488 611 Q497 617 503 617 L504 633 H496 V644 H456 V631 H446 Z');
  const tongue=new Path2D('M464 623 L474 622 Q480 626 490 625 V636 L483 640 H469 L464 636 Z');
  function load(id) {
    if(sprites.has(id))return sprites.get(id);
    const image=new Image();
    image.src='assets/guide/st_face_0019_'+id+'.png';
    sprites.set(id,image);
    image.onload=()=>{if(current===id||!last)draw(performance.now())};
    return image;
  }
  [100,110,120].forEach(load);
  function draw(now){
    const move=!reduced.matches, t=now/1000;
    const age=now-began;
    const level=move?voiceLevel():null;
    if(level!==null)voiced=true;
    const typing=speaking&&!voiced;
    // A lower closing threshold avoids flicker on sustained vowels.
    open=level!==null ? level>(open ? .32 : .49) : typing&&Math.sin(t*24)+.35*Math.cos(17*t)>-.12;
    let face=current;
    if(normal.has(current)&&move){
      if(now>blink+125)blink=now+2600+Math.random()*2700;
      if(now>=blink)face=120;
      else if(level!==null||typing)face=open?100:110;
      else if(current===100)face=110;
    }
    let img=load(face);
    if(!img.naturalWidth)img=load(100);
    if(!img.naturalWidth)return;
    const inhale=move?Math.sin(t*1.95):0;
    const bounce=move&&age<430?Math.sin(Math.PI*age/430)**2:0;
    const scale=canvas.width/280;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.scale(scale,scale);
    ctx.translate(-354,-430);
    ctx.translate(481,733-2.2*inhale-bounce*([101,105,114,119].includes(current)?11:4)-2*(level??0));
    ctx.rotate(move ? .017*Math.sin(t*1.28)+.014*bounce+(typing||open ? .004*Math.sin(t*15) : 0) : 0);
    ctx.translate(-481,-733);
    // The hair tuft rocks around its roots. The shear goes to zero at
    // the parting, leaving the illustrated face, glasses and raised paw intact.
    const swing=move ? .034*Math.sin(t*2.6)+.06*bounce:0;
    ctx.drawImage(img,350,492,290,268,350,492,290,268);
    if((level!==null||typing)&&!open&&face===114){
      // Keep the laughing eyes while resting on the small smile between syllables.
      const smile=load(120);
      if(smile.naturalWidth){
        ctx.drawImage(smile,448,602,56,10,448,591,56,20);
        ctx.drawImage(smile,448,609,56,35,448,609,56,35);
      }
    }else if(open&&face===113){
      // Leave the shaded cheeks and the expression lines in place.
      const lips=load(100);
      if(lips.naturalWidth){
        ctx.save();
        ctx.clip(tongue);
        ctx.drawImage(lips,457,621,37,23,463,622,27,18);
        ctx.restore();
      }
    }else if((level!==null||typing)&&((open&&smiling.has(face))||(!open&&face===101))){
      const lips=load(open?100:110);
      if(lips.naturalWidth){
        ctx.save();
        ctx.clip(mouth);
        ctx.drawImage(lips,440,600,70,50,440,600,70,50);
        ctx.restore();
      }
    }
    ctx.translate(0,492);
    ctx.transform(1,0,swing,1,0,0);
    ctx.drawImage(img,350,425,290,67.45,350,-67,290,67.45);
    ctx.restore();
  }
  function loop(now){
    raf=0;
    if(document.hidden||!canvas.offsetWidth)return;
    if(!last||now-last>=1000/30){draw(now);last=now}
    if(!reduced.matches)raf=requestAnimationFrame(loop);
  }
  function wake(){
    last=0;
    if(!raf)raf=requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange',wake);
  reduced.addEventListener('change',wake);
  new ResizeObserver(wake).observe(canvas);
  return {
    pose(id){
      load(id);
      voiced=false;open=false;
      current=id;began=performance.now();
      wake();
    },
    talk(state){speaking=state;wake()}
  };
}
