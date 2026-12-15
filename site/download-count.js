const cacheKey='neco-downloads-v2';
const valid=value=>Number.isSafeInteger(value?.count)&&value.count>=0&&Number.isFinite(value.at);

export function welcome(lang,stats){
  const es=lang==='es';
  const intro=es
    ? '¡Bienvenido a la página oficial de GREAT CAT’S VILLAGE R!\nAquí los 44 héroes de Deadlock se convierten en Necos.'
    : 'Welcome to the official GREAT CAT’S VILLAGE R website!\nHere, all 44 Deadlock heroes become Necos.';
  const thanks=es?'¡¡Gracias por el apoyo!!':'Thanks for your support!!';
  if(!stats)return intro+'\n'+thanks;
  const count=stats.count.toLocaleString(es?'es-ES':'en-US');
  const label=es?(stats.count===1?'descarga':'descargas'):(stats.count===1?'download':'downloads');
  const total=stats.stale
    ? (es ? `Último registro de GameBanana · ${count} ${label}.` : `Last GameBanana count · ${count} ${label}.`)
    : (es ? `El mod ya tiene ${count} ${label} en GameBanana.` : `The mod has ${count} ${label} on GameBanana.`);
  return intro+'\n'+total+' '+thanks;
}

export function watchDownloads(onChange){
  let previous,busy=false,lastAttempt=0;
  try{
    const saved=JSON.parse(localStorage.getItem(cacheKey));
    if(valid(saved))previous=saved;
  }catch{/* Storage may be disabled. */}
  async function refresh(){
    if(busy||document.hidden||Date.now()-lastAttempt<15000)return;
    busy=true;
    lastAttempt=Date.now();
    try{
      const url=window.necoApi.url('/api/downloads?_='+Math.floor(lastAttempt/60000));
      const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(8000)});
      const data=response.ok?await response.json():null;
      if(!valid(data))throw Error('Downloads unavailable');
      previous=data;
      try{localStorage.setItem(cacheKey,JSON.stringify(data))}catch{}
    }catch{
      if(previous)previous={...previous,stale:true};
    }finally{busy=false}
    if(previous)onChange(previous);
  }
  if(previous)onChange({...previous,stale:true});
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('focus',refresh);
  setInterval(refresh,5*60000);
  refresh();
}
