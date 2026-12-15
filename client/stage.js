export {showVillage} from './village.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const TAU = Math.PI * 2;
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function shadowMap() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'#fff');gradient.addColorStop(.36,'#ffffff87');gradient.addColorStop(1,'#ffffff00');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(canvas);
}

function dispose(scene) {
  const assets=new Set();
  scene.traverse(obj=>{
    if(!obj.isMesh) return;
    assets.add(obj.geometry);
    assets.add(obj.material);
    if(obj.material.map) assets.add(obj.material.map);
    if(obj.skeleton) assets.add(obj.skeleton);
  });
  for(const asset of assets){
    asset.source?.data?.close?.();
    asset.dispose();
  }
}

export function createStage(container, onState) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-hidden','true');
  container.prepend(canvas);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,55);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const pivot=new THREE.Group();
  scene.add(pivot);
  const sun=new THREE.DirectionalLight(0xfff1df,2.04);
  sun.position.set(1.45,7,4.2);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-2.8,right:2.8,bottom:-2.8,top:2.8,near:.1,far:19});
  sun.shadow.normalBias=.009;
  sun.shadow.bias=-.00035;
  const rim=new THREE.DirectionalLight(0xff9cac,2.6);
  rim.position.set(-2,3,-4);
  scene.add(new THREE.HemisphereLight(0xfffaff,0xe4dafa,1.85),sun,rim);
  function floor(material,size,y) {
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(size,size),material);
    mesh.rotation.x=-Math.PI/2;
    mesh.position.y=y;
    scene.add(mesh);
    return mesh;
  }
  floor(new THREE.ShadowMaterial({opacity:.13,transparent:true,depthWrite:false}),10,-.012).receiveShadow=true;
  const shadow=floor(new THREE.MeshBasicMaterial({color:0x1d1645,map:shadowMap(),transparent:true,opacity:.52,depthWrite:false}),2.3,-.01);

  let actor, mixer, request, visible=false, paused=motion.matches, last=0, frame=0;
  let span=.89, centerY=.5, maxHeight=2.22;
  let yaw=0, targetYaw=0, baseYaw=0, width=1, height=1, zoom=1, intro=0, metadata;
  const layout=()=>{
    const {clientWidth:w,clientHeight:h}=container;
    if(!w || !h) return;
    if(w!==width || h!==height){
      width=w;height=h;
      renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.75),2,2000/Math.max(w,h)));
      renderer.setSize(w,h,false);
    }
    const aspect=width/height;
    const halfHeight=1.35/zoom;
    camera.top=halfHeight;
    camera.bottom=-halfHeight;
    camera.right=halfHeight*aspect;
    camera.left=-camera.right;
    camera.position.set(0,10*Math.sin(.14),10*Math.cos(.14));
    camera.lookAt(0,0,0);
    camera.updateProjectionMatrix();
    wake();
  };
  function frameActor(rotation) {
    const [sx,sy,sz]=metadata.size;
    // Reserve the width of the whole dance, including both dancers in a pair.
    const projected=Math.max(sx,Math.hypot(Math.cos(rotation)*sx,Math.sin(rotation)*sz));
    const scale=Math.min(maxHeight/sy,2.7*width/height*span/projected);
    pivot.rotation.y=rotation;
    pivot.scale.setScalar(scale);
    const aim=sy*scale*centerY+(maxHeight-sy*scale)*.1;
    camera.position.y=aim+10*Math.sin(.14);
    shadow.scale.set(projected*scale*.465,.5,1);
  }
  const tick=now=>{
    frame=0;
    if(!visible || document.hidden) return;
    const dt=Math.min((now-(last||now))/1000,.25);
    last=now;
    if(!paused) mixer?.update(dt);
    yaw=THREE.MathUtils.damp(yaw,targetYaw,16,dt);
    if(intro>0) intro=Math.max(0,intro-dt*2.25);
    if(actor) frameActor(baseYaw+yaw+intro**3*.85);
    renderer.render(scene,camera);
    if(!paused || intro>0 || Math.abs(yaw-targetYaw)>.0001) wake();
  };
  function wake(){
    if(visible&&!frame&&!document.hidden) frame=requestAnimationFrame(tick);
  }
  function reset(){
    targetYaw=yaw=0;
    zoom=1;
    layout();
  }
  async function select(hero,model,accent){
    request?.abort();
    const ctrl=new AbortController();
    request=ctrl;
    onState('loading');
    if(actor) { pivot.remove(actor);dispose(actor);actor=null;mixer=null; }
    const tint=new THREE.Color(accent);
    rim.color.copy(tint).lerp(new THREE.Color(0xffeeff),.38);
    wake();
    try{
      const response=await fetch(model.file,{signal:ctrl.signal});
      if(!response.ok) throw Error('GLB '+response.status);
      const data=await response.arrayBuffer();
      if(ctrl.signal.aborted)return;
      const gltf=await loader.parseAsync(data,'');
      if(ctrl.signal.aborted){dispose(gltf.scene);return;}
      metadata=model;
      // Allow for the projected extremes of the dance, including props and jumps.
      span=({McGinnis:.80,Paige:.82,Doorman:.83,Wraith:.83,Venator:.84,Kelvin:.85,Viscous:.87,
        Graves:.92,Calico:.92,Apollo:.92})[hero]??.88;
      centerY=({Graves:.25,Bebop:.4,Paradox:.42,'Lady Geist':.58})[hero]??.5;
      maxHeight=hero==='Lady Geist'||hero==='Graves'?2.08:2.22;
      actor=gltf.scene;
      actor.traverse(obj=>{
        if(!obj.isMesh) return;
        obj.frustumCulled=false;
        obj.castShadow=true;
        obj.receiveShadow=false;
        if(obj.material.map) obj.material.map.anisotropy=4;
        if(/outline/.test(obj.material.name)) obj.material.color.multiplyScalar(.55);
      });
      actor.position.fromArray(model.center).multiplyScalar(-1);
      // The duo's low spin and Paradox's leg sweep dip below the standing plane.
      if(hero==='Graves' || hero==='Paradox') actor.position.y=0;
      pivot.add(actor);
      baseYaw=({Kelvin:-.72,Graves:-.26,Bebop:.14})[hero] ?? -.11;
      mixer=new THREE.AnimationMixer(actor);
      if(gltf.animations.length) mixer.clipAction(gltf.animations[0]).play();
      mixer.update(0);
      intro=motion.matches||paused?0:1;
      reset();
      onState('ready');
    } catch(error) {
      if(!ctrl.signal.aborted){
        console.error('Character preview',hero,error);
        onState('failed');
      }
    }
  }
  let drag;
  container.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !actor || !e.isPrimary) return;
    drag={x:e.clientX,angle:targetYaw,id:e.pointerId};
    container.setPointerCapture(e.pointerId);
  });
  container.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId) return;
    targetYaw=drag.angle+(e.clientX-drag.x)*TAU/Math.min(600,width);
    wake();
  });
  container.addEventListener('lostpointercapture',()=>{drag=null;});
  new ResizeObserver(layout).observe(container);
  document.addEventListener('visibilitychange',()=>{last=0;wake();});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onState('failed');});
  canvas.addEventListener('webglcontextrestored',()=>{if(actor)onState('ready');wake();});
  return {
    select,reset,
    rotate(delta){targetYaw+=delta;wake();},
    setPaused(value){paused=value;last=0;wake();},
    setVisible(value){visible=value;last=0;wake();},
    zoom(step){zoom=THREE.MathUtils.clamp(zoom+step,.76,1.55);layout();}
  };
}
