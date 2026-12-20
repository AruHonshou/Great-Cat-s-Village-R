// The two 44.1 kHz MP3s have an intro followed by repeated music. Loop at
// matching samples within the first repeat, before the fade or partial ending.
const tracks={
  menu:{file:'background-music.mp3',volume:.22,offset:.77,start:1215305,end:6100129,bytes:5600653},
  select:{file:'character-select.mp3',volume:.39,offset:.46,start:607882,end:2175824},
};
const cues={
  move:{file:'Menu_MoveCursor.wav',volume:.42},
  ok:{file:'Menu_OK.wav',volume:.34},
  cancel:{file:'Menu_Cancel.wav',volume:.40},
};
// Match the perceived loudness of the original recordings at playback.
const reactions=[.22,.21,.19,.22,.31,.19,.20,.25,.19,.25,.38];
const voices=new Map([
  ['start',.21],['welcome',.23],['select-character',.28],['thanks',.23],
  ...reactions.map((volume,i)=>[String(i+1),volume]),
].map(([id,volume])=>[id,{file:'voices/'+id+'.wav',volume}]));
const url=file=>new URL('./assets/audio/'+file,import.meta.url);

export function createVoicePicker(){
  let bag=[],last;
  return (scene,previous)=>{
    if(scene===previous)return null;
    if(scene==='skins')return previous?'select-character':null;
    if(scene==='home')return previous?'welcome':'start';
    if(scene==='donors')return 'thanks';
    // Use all eleven reactions before refilling, even across submenu changes.
    if(!bag.length)bag=reactions.map((_,i)=>String(i+1));
    let index=Math.floor(Math.random()*bag.length);
    if(bag[index]===last)index=(index+1)%bag.length;
    last=bag.splice(index,1)[0];
    return last;
  };
}

export function createSound(context){
  try{context??=new AudioContext({latencyHint:'interactive'})}
  catch{ // The site remains navigable without an audio device.
    return {locked:false,prepare(){},scene(){},resume(){},setVolume(){},cue(){},speak(){},stopVoice(){},voiceLevel:()=>null};
  }
  const buffers=new Map(),positions=new Map();
  const music=context.createGain(),master=context.createGain();
  music.connect(master);
  master.connect(context.destination);
  let wanted,current,effect,lastMove=-Infinity,started=false;
  let line,request=0;
  function setVolume(fraction){
    if(!Number.isFinite(fraction))return;
    const target=Math.max(0,Math.min(1,fraction)),now=context.currentTime,gain=master.gain;
    if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);
    else{
      const value=gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(value,now);
    }
    // Apply the saved setting before any sound starts, then smooth live changes.
    if(!started||context.state!=='running')gain.setValueAtTime(target,now);
    else gain.linearRampToValueAtTime(target,now+.03);
  }
  function load(clip){
    if(!buffers.has(clip)){
      // Some static servers ignore Range. Still decode just the useful frames.
      const options=clip.bytes?{headers:{Range:'bytes=0-'+(clip.bytes-1)}}:{};
      const pending=fetch(url(clip.file),options).then(async response=>{
        if(!response.ok)throw Error('HTTP '+response.status);
        const data=await response.arrayBuffer();
        return context.decodeAudioData(clip.bytes && data.byteLength>clip.bytes?data.slice(0,clip.bytes):data);
      }).catch(error=>{
        buffers.delete(clip);
        console.warn('Audio unavailable',clip.file,error);
        return null;
      });
      buffers.set(clip,pending);
    }
    return buffers.get(clip);
  }
  function prepare(selecting){
    const clips=[...Object.values(cues),selecting?tracks.select:tracks.menu];
    if(!selecting)clips.push(voices.get('start'),voices.get('select-character'));
    return Promise.all(clips.map(load));
  }
  function source(buffer,output=master){
    const node=context.createBufferSource(),level=context.createGain();
    started=true;
    node.buffer=buffer;
    node.connect(level).connect(output);
    node.onended=()=>{node.disconnect();level.disconnect()};
    return {node,gain:level.gain};
  }
  function fadeOut(voice,seconds){
    const now=context.currentTime;
    const value=voice.gain.value;
    voice.gain.cancelScheduledValues(now);
    voice.gain.setValueAtTime(value,now);
    voice.gain.linearRampToValueAtTime(0,now+seconds);
    voice.node.stop(now+seconds);
  }
  async function scene(selecting){
    const clip=wanted=selecting?tracks.select:tracks.menu;
    if(current?.clip===clip)return;
    const buffer=await load(clip);
    if(wanted!==clip||current?.clip===clip||context.state!=='running')return;
    const now=context.currentTime;
    if(current){
      const {node,clip:old,began}=current;
      const elapsed=now-began;
      positions.set(old,elapsed<node.loopEnd?elapsed:
        node.loopStart+(elapsed-node.loopStart)%(node.loopEnd-node.loopStart));
      fadeOut(current,.48);
      current=null;
    }
    if(!buffer)return;
    const {node,gain}=source(buffer,music);
    node.loop=true;
    node.loopStart=clip.start/44100;
    node.loopEnd=clip.end/44100;
    const offset=positions.get(clip)??clip.offset;
    gain.setValueAtTime(0,now);
    gain.linearRampToValueAtTime(clip.volume,now+.38);
    node.start(now,offset);
    current={clip,node,gain,began:now-offset};
  }
  function setMusicLevel(target,seconds){
    const now=context.currentTime,gain=music.gain,value=gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(value,now);
    gain.linearRampToValueAtTime(target,now+seconds);
  }
  function stopVoice(){
    request++;
    if(!line)return;
    fadeOut(line,.03);
    line=null;
    setMusicLevel(1,.26);
  }
  async function speak(id){
    stopVoice();
    const clip=voices.get(id);
    if(!clip)return;
    const ticket=request,earliest=context.currentTime+.11;
    const buffer=await load(clip);
    if(!buffer||ticket!==request)return;
    const part=source(buffer);
    part.gain.value=clip.volume;
    part.began=Math.max(earliest,context.currentTime);
    line=part;
    setMusicLevel(.62,.07);
    part.node.addEventListener('ended',()=>{
      if(line!==part)return;
      line=null;
      setMusicLevel(1,.26);
    });
    // The recordings all have at least 280 ms of silence at the end.
    part.node.start(part.began,0,buffer.duration-.23);
  }
  // Read a short RMS window on the playback clock, even after text is skipped.
  function voiceLevel(){
    if(!line)return null;
    const {node,began,gain}=line;
    const elapsed=context.currentTime-began;
    if(elapsed<0)return 0;
    const samples=node.buffer.getChannelData(0),rate=node.buffer.sampleRate;
    const start=Math.floor(elapsed*rate),end=Math.min(samples.length,start+Math.round(rate*.03));
    let energy=0,count=0;
    for(let i=start;i<end;i+=8){energy+=samples[i]**2;count++}
    return count?Math.min(1,Math.sqrt(energy/count)*gain.value*16):0;
  }
  function resume(){
    if(context.state!=='running')context.resume().catch(()=>{});
    if(wanted&&!current&&context.state==='running')scene(wanted===tracks.select);
  }
  context.onstatechange=()=>{
    if(context.state==='running'&&wanted)scene(wanted===tracks.select);
  };
  async function cue(kind){
    const clip=cues[kind];
    const time=performance.now();
    if(kind==='move'){
      if(context.state!=='running'||time-lastMove<45)return;
      lastMove=time;
    }
    const buffer=await load(clip);
    if(!buffer||performance.now()-time>350)return;
    const voice=source(buffer);
    voice.gain.value=clip.volume;
    if(kind!=='move'){
      if(effect)fadeOut(effect,.045);
      effect=voice;
      voice.node.addEventListener('ended',()=>{if(effect===voice)effect=null});
    }
    voice.node.start();
  }
  return {
    get locked(){return context.state==='suspended'||context.state==='interrupted'},
    prepare,scene,resume,setVolume,cue,speak,stopVoice,voiceLevel,
  };
}

// Listen once, including dynamically created choices, portraits and ZIP links.
export function bindSounds(sound){
  const control=target=>target?.closest?.('.volume-control')?null:target?.closest?.('button, a[href], #cast-search, #speech');
  let keyboard=false,hovered=null;
  // A newly revealed option under a stationary cursor isn't a mouse move.
  document.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    const item=control(event.target);
    if(item===hovered)return;
    hovered=item;
    if(item&&!item.disabled)sound.cue('move');
  });
  document.addEventListener('pointerleave',()=>{hovered=null});
  document.addEventListener('pointerdown',()=>{keyboard=false},true);
  document.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    keyboard=event.key==='Tab'||event.key.startsWith('Arrow');
    sound.resume();
  },true);
  document.addEventListener('focusin',event=>{
    if(keyboard&&control(event.target))sound.cue('move');
  });
  document.addEventListener('click',event=>{
    if(event.target.id==='cast-dialog'){sound.cue('cancel');return}
    const item=control(event.target);
    if(!item||item.disabled)return;
    keyboard=false;
    sound.resume();
    if(item.matches('#back, #return-to-story, #cast-close, #model-expand[aria-pressed="true"]')){
      sound.cue('cancel');
    }else if(item.matches('.choice, button[data-hero]')){
      sound.cue('ok');
    }
  },true);
  document.querySelector('#cast-dialog').addEventListener('cancel',()=>sound.cue('cancel'));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)sound.stopVoice();
    else sound.resume();
  });
}
