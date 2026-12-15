import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// The two banks share meshes. Their original bones jump back to the start
// at 40 and 80 seconds, sometimes in front of the moon. Extend their paths
// above the frame and below the village so that both resets are out of view.
export function cloudMotion(scene,mixer,period) {
  const half=period/2, margin=.25;
  const meshes=[], point=new THREE.Vector3();
  mixer.setTime(half+margin);
  scene.updateMatrixWorld(true);
  scene.traverse(node=>{
    if(!node.isSkinnedMesh || node.material.name!=='texture_13')return;
    const position=node.geometry.attributes.position;
    const height=new Float32Array(position.count), bank=new Uint8Array(position.count);
    // This rig uses only translations. Compare the bind pose with the pose
    // after the first reset to identify each vertex's bank once at load time.
    for(let i=0;i<position.count;i++){
      height[i]=position.getY(i);
      bank[i]=node.getVertexPosition(i,point).y>height[i] ? 1 : 0;
    }
    position.setUsage(THREE.DynamicDrawUsage);
    meshes.push({node,position,height,bank});
  });
  mixer.setTime(0);
  scene.updateMatrixWorld(true);
  // Keep the original sorting of the transparent layers even when some
  // clouds start their flight well below the horizon.
  for(const {node} of meshes)node.computeBoundingSphere();
  const offsets=[0,0];
  function update(){
    for(let b=0;b<2;b++){
      const age=(mixer.time+period+b*half-margin)%period;
      const enter=1-THREE.MathUtils.smoothstep(age,0,20);
      // The cloud drifts gently towards the castle, then descends faster
      // behind the rooftops. Even the interpolated reset stays out of view.
      const exit=Math.max(0,(age-half)/half);
      offsets[b]=16*enter-160*exit**4;
    }
    for(const {position,height,bank} of meshes){
      for(let i=0;i<position.count;i++)position.setY(i,height[i]+offsets[bank[i]]);
      position.needsUpdate=true;
    }
  }
  update();
  return update;
}

export function villageCamera(){
  const camera=new THREE.PerspectiveCamera(56,16/9,.1,1664.64);
  camera.position.set(-7.12,1.98,0);
  camera.lookAt(0,3.13,0);
  return camera;
}

// The Hideout scene, including the cloud, light and moon tracks, lives in
// its own canvas. Browsing the roster never resets the village animation.
export async function showVillage(host) {
  const {scene, animations}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('assets/village/village.glb');
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setClearColor(0x211b58);
  const camera=villageCamera();
  const mixer=new THREE.AnimationMixer(scene);
  mixer.clipAction(animations[0]).play();
  const updateClouds=cloudMotion(scene,mixer,animations[0].duration);
  scene.traverse(node=>{
    if(!node.isMesh) return;
    const mat=node.material;
    if(mat.map) mat.map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    if(mat.transparent) mat.depthWrite=false;
    if(mat.alphaTest>0) {
      mat.alphaTest=.25;
      mat.alphaToCoverage=renderer.getContext().getContextAttributes()?.antialias===true;
    }
    if(mat.name.endsWith('_add')) {
      mat.blending=THREE.AdditiveBlending;
      mat.transparent=true;
      mat.depthWrite=false;
      node.renderOrder=3;
    }
    node.frustumCulled=false;
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let last=0,frame=0;
  function start(){
    if(!document.hidden&&!frame)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(document.hidden)return;
    if(!reduced.matches && last){
      mixer.update(Math.min(.2,(now-last)*.001));
      updateClouds();
    }
    last=now;
    renderer.render(scene,camera);
    if(!reduced.matches)start();
  }
  function resize(){
    const {clientWidth:w,clientHeight:h}=host;
    if(!w||!h)return;
    camera.aspect=w/h;
    camera.fov=camera.aspect>2 ? 52 : 56;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,3840/Math.max(w,h)));
    renderer.setSize(w,h,false);
    start();
  }
  renderer.domElement.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    cancelAnimationFrame(frame);frame=0;
    host.classList.remove('live');
  });
  renderer.domElement.addEventListener('webglcontextrestored',()=>{resize();host.classList.add('live')});
  document.addEventListener('visibilitychange',()=>{last=0;start()});
  reduced.addEventListener('change',start);
  host.append(renderer.domElement);
  new ResizeObserver(resize).observe(host);
  resize();
  mixer.update(0);
  renderer.render(scene,camera);
  host.classList.add('live');
}
