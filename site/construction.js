import {prepare,pending,forget,cleanup} from './pack-session.js';

const running=state=>['queued','running'].includes(state);
const steps=[
  ['Revisando tu selección','Checking selected mods'],
  ['Verificando archivos','Verifying files'],
  ['Resolviendo conflictos','Resolving conflicts'],
  ['Combinando recursos','Combining resources'],
  ['Creando archivos VPK','Building VPK files'],
  ['Comprimiendo la colección','Compressing collection'],
  ['Verificando el paquete final','Verifying final package'],
  ['Lista para descargar','Ready to download']
];
export function construction({root,t,say,formatSize,back}){
  const $=s=>root.querySelector(s);
  const screen=$('#construction'), edit=$('#build-edit'), cancel=$('#build-cancel');
  const detail=$('#build-detail'), files=$('#build-files'), progress=$('progress');
  const stages=steps.map(()=>{
    const li=document.createElement('li');
    $('#build-steps').append(li);
    return li;
  });
  let job=null,controller,voice='',links=[];
  let previous=pending();
  if(!previous)cleanup();
  function revoke(){
    for(const url of links)URL.revokeObjectURL(url);
    links=[];
  }
  function announce(force){
    let next=job.state;
    if(next==='running')next=job.stage<4?'queued':'working';
    if(!force&&voice===next)return;
    voice=next;
    if(next==='ready')say(t('¡Nyaaaa! Tu colección está lista. ¡Disfruta de tu nuevo Deadlock!','Nyaaaa! Your collection is ready. Enjoy your new Deadlock!'),101);
    else if(next==='working')say(t('Estoy organizando los personajes, preparando los sonidos y acomodando cada Neco en su lugar.','I’m sorting the characters, getting the sounds ready and finding a home for every Neco.'),109);
    else if(next==='queued')say(t('¡Déjamelo a mí! Voy a preparar tu colección personalizada.','Leave it to me! I’ll get your collection ready.'),106);
    else if(next==='cancelled')say(t('¡Listo! Detuve la preparación. Tu selección sigue aquí.','Stopped! I’ve kept your selection for you.'),110);
    else say(t('¡Ups! Algo salió mal. Tu selección sigue guardada para que puedas intentarlo de nuevo.','Oops! Something went wrong. I kept your selection so you can try again.'),118);
  }
  function downloadLinks(){
    files.replaceChildren();
    const single=job.files.length===2;
    job.files.forEach(({name,bytes,sha256,file},index)=>{
      const link=document.createElement('a');
      const part=String(index+1).padStart(2,'0');
      const title=document.createElement('strong'), size=document.createElement('span');
      title.textContent=!name.endsWith('.zip')?t('Guardar selección · JSON','Save selection · JSON'):
        single?t('DESCARGAR MI MOD','DOWNLOAD MY MOD'):t('DESCARGAR PARTE ','DOWNLOAD PART ')+part;
      size.textContent=formatSize(bytes)+'  ↓';
      link.href=links[index]??=URL.createObjectURL(file);
      link.download=name;
      link.title=sha256?name+' · SHA-256 '+sha256:name;
      link.append(title,size);
      files.append(link);
    });
  }
  function draw(force=false){
    const visible=!!job&&!root.hidden&&root.dataset.mode==='builder';
    screen.hidden=!visible;
    root.classList.toggle('building',visible);
    if(!visible)return;
    const {state,stage=0}=job;
    const busy=running(state), ready=state==='ready', stopped=state==='cancelled';
    screen.dataset.state=state;
    $('#build-title').textContent=busy?t('Preparando tu colección','Building your collection'):
      ready?t('¡TU COLECCIÓN DE NECO ARC ESTÁ LISTA!','YOUR NECO ARC COLLECTION IS READY!'):
      stopped?t('Preparación cancelada','Build cancelled'):t('No se pudo completar','Couldn’t finish this build');
    const messages={
      unsupported:t('Usa una ventana normal de Brave, Chrome o Edge en tu PC para crear el mod.','Use a regular Brave, Chrome or Edge window on your computer to build the mod.'),
      storage:t('Falta espacio temporal. Sal del modo privado, libera espacio o selecciona menos mods.','Not enough temporary space. Leave private mode, free up disk space or select fewer mods.'),
      incompatible:t('Hay versiones incompatibles. Revisa los tamaños y los conciertos.','These versions conflict. Check the sizes and concerts.'),
      invalid_selection:t('Vuelve a abrir el catálogo para actualizar la selección.','Reopen the catalog to update your selection.'),
      source:t('No pude descargar los archivos. Revisa tu conexión y vuelve a intentarlo.','Couldn’t download the files. Check your connection and try again.'),
      limit:t('Una parte supera el tamaño máximo. Prueba con menos mods.','A part is too large. Try selecting fewer mods.')
    };
    detail.textContent=ready?(job.files.length===2?
      t('Tu ZIP incluye el mod y las instrucciones para instalarlo.','Your ZIP includes the mod and installation instructions.'):
      t('Un solo mod en varias partes. Descárgalas todas y extráelas en la misma carpeta.','One mod in several parts. Download all parts and extract them to the same folder.')):
      stopped?t('Puedes cambiar los mods y volver a intentarlo.','You can edit your mods and try again.'):
      state==='queued'?t('Preparando los archivos en este navegador…','Getting the files ready in your browser…'):
      busy?t('Tu navegador está creando el mod. Mantén abierta esta pestaña.','Your browser is building the mod. Keep this tab open.'):
      messages[job.error]||t('Falló la verificación. Tu selección sigue guardada.','File verification failed. Your selection is saved.');
    $('#build-loading').hidden=!busy;
    if(busy){
      progress.setAttribute('aria-label',detail.textContent);
      if(job.progress==null)progress.removeAttribute('value');
      else progress.value=job.progress;
      $('.build-track b').textContent=job.progress==null?'':job.progress+'%';
      stages.forEach((li,i)=>{
        li.textContent=t(...steps[i]);
        li.className=i+1<stage?'done':i+1===stage?'now':'';
      });
    }
    files.hidden=!ready;
    if(ready)downloadLinks();
    edit.hidden=busy;
    edit.textContent=t('Volver a mi colección','Back to my collection');
    cancel.hidden=!busy;
    cancel.textContent=t('Cancelar preparación','Cancel build');
    announce(force);
    if(force)screen.focus({preventScroll:true});
  }
  async function start(ids){
    if(job||!ids.length)return;
    const current=controller=new AbortController();
    job={state:'queued'};
    draw(true);
    try{
      const result=await prepare(ids,current.signal,data=>{
        if(controller===current){job=data;draw()}
      });
      if(controller!==current)return;
      job=result;
    }catch(error){
      if(controller!==current)return;
      forget();
      job={state:'failed',error:error.name==='QuotaExceededError'?'storage':error.message};
    }
    controller=null;
    draw();
  }
  cancel.onclick=()=>{
    if(!controller)return;
    controller.abort();
    controller=null;
    forget();
    job={state:'cancelled'};
    draw();
  };
  edit.onclick=()=>{
    if(controller)return;
    forget();
    job=null;
    voice='';
    revoke();
    draw();
    back();
  };
  return {
    start,
    show(){
      if(previous&&root.dataset.mode==='builder'){
        const ids=previous;
        previous=null;
        start(ids);
      }else draw(true);
      return !!job;
    }
  };
}
