import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile, stat} from 'node:fs/promises';
import {AnimationMixer,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {cloudMotion,villageCamera} from '../client/village.js';
import {conversations} from '../site/conversations.js';
import {publicName} from '../site/supporter-board.js';
import {createSound,createVoicePicker} from '../site/music.js';

const asset=path=>new URL('../site/'+path,import.meta.url);
const json=async file=>JSON.parse(await readFile(asset(file),'utf8'));
const checkFile=async file=>assert.ok((await stat(asset(file))).size>0,file);

test('each hero has matching Big Model and Original Size ZIPs, HUD, audio, artwork and a 3D model',async()=>{
  const [portraits,models,zips]=await Promise.all(['portraits','models','downloads'].map(key=>json('skins-'+key+'.json')));
  const heroes=Object.keys(portraits);
  assert.equal(heroes.length,44);
  assert.equal(new Set(heroes.map(h=>h.toLowerCase().replace(/[^a-z0-9]+/g,'-'))).size,44);
  assert.equal(portraits.Apollo.name,'Neco Noel');
  assert.equal(new Set(Object.values(zips).flat().map(entry=>entry.filename)).size,176);
  assert.equal(new Set(Object.values(zips).flat().map(entry=>entry.asset.toLowerCase())).size,176);
  for(const hero of heroes){
    assert.deepEqual(zips[hero].map(entry=>entry.kind),['big','original','hud','audio'],hero);
    const [big,original]=zips[hero];
    assert.ok(big.filename.startsWith('Neco Arc - '+hero+' as '),hero);
    assert.match(big.filename,/ \(Big Model\)\.zip$/);
    assert.equal(original.filename,big.filename.replace(' (Big Model).zip',' (Original Size).zip'),hero);
    for(const entry of zips[hero]){
      assert.ok(entry.filename.endsWith('.zip')&&entry.size>0&&entry.size<2**31);
      assert.match(entry.asset,/^[A-Za-z0-9-]+\.zip$/);
      assert.equal(entry.asset,entry.filename.slice(0,-4).replaceAll('&','and')
        .replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.zip');
    }
    await Promise.all([portraits[hero].portrait,portraits[hero].card,models[hero].file].map(checkFile));
  }
});

test('every card frame fits its original lossless WebP',async()=>{
  const heroes=Object.entries(await json('skins-portraits.json'));
  assert.equal(heroes.length,44);
  for(const [hero,{card,frame}] of heroes){
    assert.ok(Array.isArray(frame)&&frame.length===6&&frame.every(Number.isInteger),hero);
    const [width,height,x,y,w,h]=frame;
    const webp=await readFile(asset(card));
    assert.equal(webp.toString('ascii',8,16),'WEBPVP8L',hero);
    // VP8L packs width - 1 and height - 1 into consecutive 14-bit fields.
    const dimensions=webp.readUInt32LE(21);
    assert.equal(width,(dimensions&0x3fff)+1,hero);
    assert.equal(height,((dimensions>>>14)&0x3fff)+1,hero);
    assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=width&&y+h<=height,hero);
  }
});

test('Hideout clouds cross the 40 s and 80 s resets without jumping in the sky',async()=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Load the actual skinned geometry and clip without a browser image decoder.
  loader.register(()=>({name:'EXT_texture_webp',loadTexture:async()=>null}));
  const bytes=await readFile(asset('assets/village/village.glb'));
  const {scene,animations:[clip]}=await loader.parseAsync(new Uint8Array(bytes).buffer,'');
  assert.equal(clip.duration,80);
  const camera=villageCamera(),mixer=new AnimationMixer(scene);
  camera.updateMatrixWorld();
  mixer.clipAction(clip).play();
  const updateClouds=cloudMotion(scene,mixer,clip.duration);
  const vertices=[],point=new Vector3();
  scene.traverse(node=>{
    if(!node.isSkinnedMesh||node.material.name!=='texture_13')return;
    for(let i=0;i<node.geometry.attributes.position.count;i++){
      vertices.push({node,i,previous:new Vector3()});
    }
  });
  // At 1080p and 60 fps allow two pixels per frame. A reset may move a
  // vertex much further only if both endpoints are outside the sky.
  const inSky=p=>p.y>=0&&p.y<=1&&Math.abs(p.x)<=1;
  for(const reset of [40,80]){
    mixer.setTime(reset-.5);
    for(let frame=0;frame<=60;frame++){
      if(frame)mixer.update(1/60);
      updateClouds();
      scene.updateMatrixWorld(true);
      let visible=0,maxStep=0;
      for(const {node,i,previous} of vertices){
        node.getVertexPosition(i,point).applyMatrix4(node.matrixWorld).project(camera);
        if(inSky(point))visible++;
        if(frame&&(inSky(point)||inSky(previous))){
          const step=Math.hypot((point.x-previous.x)*960,(point.y-previous.y)*540);
          maxStep=Math.max(maxStep,step);
        }
        previous.copy(point);
      }
      assert.ok(visible>0,'Empty sky at '+mixer.time+' s');
      if(frame)assert.ok(maxStep>0&&maxStep<=2,'Cloud movement of '+maxStep+' px at '+mixer.time+' s');
    }
  }
});

test('both languages offer the current full mod on GameBanana and the individual selector',async()=>{
  const paths=scene=>scene.choices.map(choice=>choice.to||choice.href);
  const mod='https://gamebanana.com/mods/721867';
  const scenes={};
  for(const lang of ['es','en']){
    const tree=scenes[lang]=conversations(lang);
    assert.deepEqual(paths(tree.home),['skins','contents',mod,'more']);
    assert.ok(paths(tree.project).includes(mod));
    assert.match(tree.credits.text,/AruHonshou.*(?:creó|created).*JustNerro/);
    assert.ok(tree.credits.choices.every(option=>!option.href));
    const known=id=>id==='skins'||Object.hasOwn(tree,id);
    const visited=new Set(),queue=['home'];
    while(queue.length){
      const id=queue.shift();
      if(id==='skins'||visited.has(id))continue;
      const {face,text,choices,back}=tree[id];
      visited.add(id);
      assert.doesNotMatch(id,/^(install|packs)/);
      assert.ok(known(back)&&text&&choices.length<=4,id);
      assert.ok(choices.length>0||id==='donors',id);
      await checkFile('assets/guide/st_face_0019_'+face+'.png');
      for(const option of choices){
        assert.ok(option.label&&!option.download,id);
        if(option.to){
          assert.ok(known(option.to),option.to);
          queue.push(option.to);
        }else {
          assert.match(option.href,/^https:\/\//);
          assert.doesNotMatch(option.href,/sketchfab|\.zip\b/i);
          if(option.href.includes('gamebanana.com'))assert.equal(option.href,mod);
        }
      }
    }
    assert.equal(visited.size,Object.keys(tree).length);
    const catalog=new Set(),pending=['contents'];
    while(pending.length){
      const id=pending.pop();
      if(catalog.has(id)||id==='skins'||id.startsWith('faq'))continue;
      catalog.add(id);
      for(const option of tree[id].choices)if(option.to)pending.push(option.to);
    }
    const files=[...catalog].map(id=>tree[id]).filter(node=>node.file);
    assert.equal(new Set(files.map(s=>s.file)).size,20);
    for(const pack of files){
      assert.match(pack.file,/^Neco Arc - .+\.zip$/);
      assert.ok(paths(pack).includes(mod),pack.file);
    }
    assert.match(tree['faq-crates'].text,/pak17_dir\.vpk/);
    assert.match(tree['faq-files'].text,/Big Model.*Original Size/);
    assert.ok(paths(tree['original-size']).includes('skins'));
    assert.match(tree.hud.text,/55.*44/);
    assert.match(tree.voices.text,/49.*33/);
  }
  for(const [id,es] of Object.entries(scenes.es)){
    assert.deepEqual(paths(es),paths(scenes.en[id]),id);
    assert.equal(es.file,scenes.en[id].file);
    assert.notEqual(es.text,scenes.en[id].text);
  }
});

test('welcome localizes the GameBanana total and labels an offline count',()=>{
  const data={count:123456,stale:false};
  assert.match(conversations('es',data).home.text,/123\.456 descargas en GameBanana/);
  assert.match(conversations('en',data).home.text,/123,456 downloads on GameBanana/);
  assert.match(conversations('es',{...data,stale:true}).home.text,/Último registro.*123\.456/);
  assert.match(conversations('en',{...data,stale:true}).home.text,/Last GameBanana count.*123,456/);
  assert.doesNotMatch(conversations('es').home.text,/descargas|undefined|NaN/);
  for(const stats of [data,{...data,stale:true},undefined]){
    assert.ok(conversations('es',stats).home.text.endsWith('¡¡Gracias por el apoyo!!'));
    assert.ok(conversations('en',stats).home.text.endsWith('Thanks for your support!!'));
  }
});

test('public donor names keep aliases without showing email addresses',()=>{
  assert.equal(publicName('Neco(donor@example.org)','es'),'Neco');
  assert.equal(publicName('Neco (DBM)','en'),'Neco (DBM)');
  assert.equal(publicName('guest@example.com','es'),'Anónimo');
  assert.equal(publicName('guest@example.com','en'),'Anonymous');
});

test('music follows the screen, survives a blocked start and resumes inside its loop',async t=>{
  const requests=[],sources=[];
  t.mock.method(globalThis,'fetch',async url=>{
    const bytes=await readFile(url);
    requests.push(url.pathname.split('/').pop());
    return {ok:true,arrayBuffer:async()=>bytes};
  });
  const context={
    currentTime:0,state:'suspended',
    decodeAudioData:bytes=>bytes.byteLength,
    createBufferSource(){
      return {
        connect:target=>target,addEventListener(){},
        start(time,offset){this.offset=offset;sources.push(this)},
        stop(time){this.stopTime=time},
      };
    },
    createGain(){
      return {connect(){},gain:{setValueAtTime(){},cancelScheduledValues(){},linearRampToValueAtTime(){}}};
    },
    async resume(){this.state='running';this.onstatechange()},
  };
  const sound=createSound(context);
  await sound.prepare(false);
  assert.ok(sound.locked);
  await sound.scene(false);
  assert.equal(sources.length,0);
  sound.resume();
  await sound.scene(false);
  assert.equal(sound.locked,false);
  assert.equal(sources.length,1);
  const [menu]=sources;
  assert.ok(menu.loop&&menu.loopEnd<menu.buffer/40000);
  context.currentTime=3;
  const previous=sound.scene(true);
  await sound.scene(false);
  await previous;
  assert.equal(sources.length,1,'an obsolete load must not change the music');
  await sound.scene(true);
  await sound.scene(true);
  assert.equal(sources.length,2);
  assert.ok(menu.stopTime>3&&menu.stopTime<4);
  const select=sources[1];
  assert.ok(select.loop&&select.loopEnd<select.buffer/40000);
  context.currentTime=90;
  await sound.scene(false);
  assert.equal(sources[2].offset,menu.offset+3);
  await sound.scene(true);
  assert.ok(sources[3].offset>=select.loopStart&&sources[3].offset<select.loopEnd);
  for(const cue of ['move','ok','cancel'])await sound.cue(cue);
  assert.equal(sources.length,7);
  assert.equal(new Set(sources.slice(-3).map(s=>s.buffer)).size,3);
  assert.equal(requests.length,7);
  assert.ok(requests.includes('start.wav'));
  assert.ok(requests.includes('select-character.wav'));
});

test('dialogues use the four dedicated voices and cycle through all eleven reactions',async()=>{
  const pick=createVoicePicker();
  assert.equal(pick('home',''),'start');
  assert.equal(pick('home','home'),null);
  assert.equal(pick('skins',''),null);
  assert.equal(pick('skins','home'),'select-character');
  assert.equal(pick('skins','skins'),null);
  assert.equal(pick('home','skins'),'welcome');
  assert.equal(pick('donors','support'),'thanks');
  assert.equal(pick('more','more'),null);
  const ids=Array.from({length:11},(_,i)=>String(i+1));
  let last;
  for(let cycle=0;cycle<5;cycle++){
    const batch=ids.map(()=>pick('contents','home'));
    assert.notEqual(batch[0],last);
    assert.deepEqual(new Set(batch),new Set(ids));
    last=batch.at(-1);
  }
  for(const id of ['start','welcome','select-character','thanks',...ids]){
    const wav=await readFile(asset('assets/audio/voices/'+id+'.wav'));
    assert.equal(wav.toString('ascii',8,12),'WAVE',id);
  }
});

test('rapid changes discard late voices and only the current voice restores the music',async t=>{
  const sources=[],ramps=[];
  let unblock;
  const slow=new Promise(resolve=>{unblock=resolve});
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.pathname.endsWith('/start.wav'))await slow;
    return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)};
  });
  const samples=new Float32Array(48000);
  samples.fill(.24,0,12000);
  const context={
    state:'running',currentTime:0,
    decodeAudioData:()=>({duration:1,sampleRate:48000,getChannelData:()=>samples}),
    createGain(){
      return {connect(){},gain:{value:1,setValueAtTime(){},cancelScheduledValues(){},
        linearRampToValueAtTime(value){ramps.push(value)}}};
    },
    createBufferSource(){
      return {
        connect:target=>target,addEventListener(type,callback){this.end=callback},
        start(time){this.began=time;sources.push(this)},stop(time){this.stopped=time},
      };
    },
  };
  const sound=createSound(context);
  const late=sound.speak('start');
  await sound.speak('welcome');
  unblock();
  await late;
  assert.equal(sources.length,1);
  assert.equal(sound.voiceLevel(),0);
  context.currentTime=.2;
  assert.ok(sound.voiceLevel()>.5);
  context.currentTime=.5;
  assert.equal(sound.voiceLevel(),0);
  await sound.speak('thanks');
  assert.ok(sources[0].stopped<sources[1].began);
  sources[0].end();
  assert.ok(ramps.at(-1)<1);
  sources[1].end();
  assert.equal(ramps.at(-1),1);
  assert.equal(sound.voiceLevel(),null);
  const pending=sound.speak('select-character');
  sound.stopVoice();
  await pending;
  assert.equal(sources.length,2);
});
