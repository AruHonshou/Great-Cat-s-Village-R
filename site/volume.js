const storageKey='gcv.volume.v1';
const initial={level:40,restore:40};

function readSetting(fallback){
  try{
    const state=JSON.parse(localStorage.getItem(storageKey));
    if(!state)return initial;
    const valid=n=>Number.isInteger(n)&&n>=0&&n<=100;
    if(valid(state.level)&&valid(state.restore)&&state.restore>0)return state;
  }catch{}
  return fallback;
}

const controls=`
  <button type="button" class="volume-toggle">
    <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 11h4.5L14 5.5v17L7.5 17H3z" fill="currentColor" stroke-width="1.5"/>
      <path class="wave-one" d="M18 10a6 6 0 0 1 0 8"/>
      <path class="wave-two" d="M21 6.5a10.5 10.5 0 0 1 0 15"/>
      <path class="wave-off" d="m18.5 11 6 6m0-6-6 6"/>
    </svg>
  </button>
  <div class="volume-fader">
    <div class="volume-rail" aria-hidden="true">
      <span class="volume-track"><span class="volume-fill"></span></span>
      <span class="volume-jewel"></span>
    </div>
    <input type="range" min="0" max="100" step="1" autocomplete="off">
  </div>
  <span class="volume-percent" aria-hidden="true"></span>`;

export function installVolume(sound,enableAudio){
  let setting=readSetting(initial);
  const views=[];
  function update(){
    const {level}=setting;
    const es=document.documentElement.lang==='es';
    const volume=es?'Volumen':'Volume';
    const action=level?(es?'Silenciar':'Mute'):(es?'Activar sonido':'Unmute');
    for(const {host,button,input,percent} of views){
      host.style.setProperty('--level',level+'%');
      host.classList.toggle('is-muted',level===0);
      host.classList.toggle('is-quiet',level<=25);
      input.value=level;
      input.setAttribute('aria-label',volume);
      input.setAttribute('aria-valuetext',level+'%');
      button.title=action;
      button.setAttribute('aria-label',action);
      percent.textContent=level+'%';
    }
  }
  function change(level,restore){
    setting={level,restore:level||restore||setting.restore};
    sound.setVolume(level/100);
    if(level)enableAudio();
    update();
    try{localStorage.setItem(storageKey,JSON.stringify(setting))}catch{}
  }
  for(const host of document.querySelectorAll('.volume-control')){
    host.innerHTML=controls;
    const button=host.querySelector('button'),input=host.querySelector('input');
    const percent=host.querySelector('.volume-percent');
    views.push({host,button,input,percent});
    let beforeDrag=0,pulse;
    function shine(){
      host.classList.add('adjusting');
      clearTimeout(pulse);
      pulse=setTimeout(()=>host.classList.remove('adjusting'),470);
    }
    button.addEventListener('click',e=>{
      change(setting.level?0:setting.restore,setting.level);
      shine();
      if(e.detail)button.blur();
    });
    input.addEventListener('pointerdown',()=>{beforeDrag=setting.level||setting.restore});
    input.addEventListener('input',()=>{
      change(input.valueAsNumber,beforeDrag);
      shine();
    });
    input.addEventListener('lostpointercapture',()=>{beforeDrag=0;input.blur()});
    input.addEventListener('pointerup',()=>{beforeDrag=0;input.blur()});
    input.addEventListener('pointercancel',()=>{beforeDrag=0});
    host.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown',' ','Enter'].includes(e.key)){
        beforeDrag=0;
        e.stopPropagation();
      }
    });
  }
  function sync(){
    setting=readSetting(setting);
    sound.setVolume(setting.level/100);
    update();
  }
  sound.setVolume(setting.level/100);
  update();
  document.addEventListener('neco:languagechange',update);
  window.addEventListener('storage',e=>{if(e.key===storageKey||e.key===null)sync()});
  window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
}
