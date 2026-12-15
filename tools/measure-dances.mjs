/* Sample the skinned geometry across each original clip to frame the whole motion.
   Uses the same loader as the browser. Only texture decoding is omitted. */
import fs from 'node:fs/promises';
import { AnimationMixer, Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(()=>({name:'skipBitmaps',loadTexture:()=>Promise.resolve(null)}));
const base = new URL('../site/',import.meta.url);
const roster = JSON.parse(await fs.readFile(new URL('skins-portraits.json', base)));
const results={};
const round=n=>Math.round(n*10000)/10000;
for (const hero of Object.keys(roster)) {
  if(process.argv.length>2 && !process.argv.slice(2).includes(hero)) continue;
  const file='assets/dances/'+hero.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.glb';
  const bytes = await fs.readFile(new URL(file,base));
  const {scene,animations} = await loader.parseAsync(new Uint8Array(bytes).buffer,'');
  const clip=animations[0];
  if(!clip && hero!=='Rat King') throw Error(hero+' missing animation');
  const mixer=new AnimationMixer(scene);
  const bounds=new Box3(), first=new Box3(), eyes=new Box3(), point=new Vector3();
  if(clip) mixer.clipAction(clip).play();
  const frames=clip ? Math.max(12,Math.min(90,Math.ceil(clip.duration*3))) : 1;
  for(let i=0;i<frames;i++){
    if(clip) mixer.setTime(clip.duration*i/frames);
    scene.updateMatrixWorld(true);
    scene.traverse(obj=>{
      if(!obj.isMesh) return;
      const count=obj.geometry.attributes.position.count;
      const eye=/eyes|^m0$|chaos_ink/i.test(obj.material.name);
      for(let j=0;j<count;j+=Math.max(1,Math.floor(count/620))){
        obj.getVertexPosition(j,point).applyMatrix4(obj.matrixWorld);
        bounds.expandByPoint(point);
        if(!i) {
          first.expandByPoint(point);
          if(eye) eyes.expandByPoint(point);
        }
      }
    });
  }
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  const face = eyes.getCenter(new Vector3()).sub(first.getCenter(new Vector3()));
  if(!Number.isFinite(size.y) || size.y<.001) throw Error('Bad bounds on '+hero);
  console.log(hero, [size.x,size.y,size.z,center.x,bounds.min.y,center.z].map(round).join(' '),'face', [face.x,face.z].map(round).join(' '),round(clip?.duration||0));
  results[hero]={file,center:[center.x,bounds.min.y,center.z].map(round),size:size.toArray().map(round),duration:round(clip?.duration||0)};
}
if(process.argv.length===2){
  await fs.writeFile(new URL('skins-models.json',base),JSON.stringify(results,null,2)+'\n');
}
