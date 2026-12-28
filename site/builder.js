import {Collection} from './selection.js';
import {construction} from './construction.js';

const STORAGE='neco.pack.selection.v1';
export function createBuilder({root,items,portraits,formatSize,t,say,render,reset}){
  const $=s=>root.querySelector(s);
  const bag=$('#pack-bag'), summary=$('#pack-items'), alert=$('#pack-alert');
  const mobile=$('#pack-mobile'), only=$('#only-selected'), size=$('#pack-edition');
  const collection=new Collection(items);
  const heroFolder=collection.items.find(item=>item.edition).folder;
  let selectedOnly=false,storageError=false;
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE));
    if(saved){
      collection.load(saved);
      if(['Original Size','Big Model'].includes(saved.edition))collection.edition=saved.edition;
    }
  }catch{storageError=true}

  function drawer(open){
    root.classList.toggle('bag-open',open);
    mobile.setAttribute('aria-expanded',String(open));
    if(open)$('#pack-close').focus({preventScroll:true});
  }
  const build=construction({root,t,say,formatSize,back(){
    drawer(false);
    say(t('Puedes seguir ajustando tu colección.','You can keep fine-tuning your collection.'),106);
    $('#catalog-query').focus({preventScroll:true});
  }});
  function hint(text=''){
    alert.textContent=text||(storageError?t('El navegador no pudo guardar los cambios. Descarga tu selección en JSON.','Browser storage unavailable. Save your selection as JSON.'):'');
    alert.hidden=!alert.textContent;
  }
  function refresh(){
    const picked=collection.entries, count=picked.length;
    const heroes=picked.filter(item=>item.edition).length;
    const bytes=picked.reduce((sum,item)=>sum+item.bytes,0);
    const stats=count+(count===1?' mod':' mods')+'  ·  '+heroes+(heroes===1?t(' héroe',' hero'):t(' héroes',' heroes'));
    $('#pack-stats').textContent=stats;
    $('#pack-estimate').textContent=t('Descarga inicial','Initial download')+'   ≈ '+(bytes?formatSize(bytes):'0 B');
    $('#pack-estimate').title=t('El navegador descarga los mods elegidos y los combina en tu equipo.','Your browser downloads the chosen mods and combines them on your computer.');
    const note=$('#pack-space');
    note.hidden=bytes<450000000;
    note.textContent=bytes>=10000000000?t('Deja unos 25 GB libres y evita el modo privado.','Allow about 25 GB of free space and avoid private mode.'):t('Usa una ventana normal con espacio libre en disco.','Use a regular window with free disk space.');
    mobile.textContent=t('Mi colección','My collection')+'  ·  '+count+'   '+(count?'≈ '+formatSize(bytes):'')+'   ›';
    $('#pack-start').disabled=$('#pack-save').disabled=!count;
    $('#pack-all').textContent=t('Seleccionar todo','Select all');
    $('#pack-clear').disabled=!count;
    size.value=collection.edition;
    only.setAttribute('aria-pressed',String(selectedOnly));
    const fragment=document.createDocumentFragment();
    if(!count){
      const note=document.createElement('p');
      note.textContent=t('Marca los mods que quieras combinar. Aquí verás tu selección.','Check the mods you want to combine. Your picks will appear here.');
      fragment.append(note);
    }
    for(const item of picked){
      const row=document.createElement('div'), text=document.createElement('span');
      if(item.edition&&portraits[item.subfolder]){
        const image=document.createElement('img');
        image.alt='';
        image.loading='lazy';
        image.src=portraits[item.subfolder].portrait;
        row.append(image);
      }
      const title=document.createElement('strong'), meta=document.createElement('small');
      title.textContent=item.subfolder||item.title;
      meta.textContent=(item.edition||item.id)+'  ·  '+formatSize(item.bytes);
      text.append(title,meta);
      const remove=document.createElement('button');
      remove.dataset.remove=item.id;
      remove.title=t('Quitar ','Remove ')+item.title;
      remove.setAttribute('aria-label',remove.title);
      remove.textContent='×';
      row.append(text,remove);
      fragment.append(row);
    }
    const scroll=summary.scrollTop;
    summary.replaceChildren(fragment);
    summary.scrollTop=scroll;
    for(const row of root.querySelectorAll('.zip-row[data-zip]')){
      const input=row.querySelector('input');
      if(input)mark(row,input);
    }
  }
  function change(text,face=106,warning='',clearFilters=false){
    try{
      localStorage.setItem(STORAGE,JSON.stringify({...collection.export(),edition:collection.edition}));
      storageError=false;
    }catch{storageError=true}
    if(clearFilters){selectedOnly=false;reset()}
    else if(selectedOnly)render(true);
    refresh();
    hint(warning);
    say(text,face);
  }
  function toggle(item,on){
    if(!on){
      collection.ids.delete(item.id);
      change(t('Quité ','I removed ')+(item.subfolder||item.title)+t(' de tu colección. Puedes volver a añadirlo cuando quieras.',' from your collection. You can always add it back.'),110);
      return;
    }
    const replaced=collection.add(item.id);
    if(replaced.length){
      const warning=t('El ZIP ','ZIP ')+item.id+t(' sustituye a ',' replaces ')+replaced.join(', ')+'.';
      const text=item.edition?t('¡Espera, espera! Solo puedo usar un tamaño por héroe. Dejé a ','Wait! Only one size per hero. I kept ')+item.subfolder+t(' en ',' in ')+item.edition+'.':
        item.includes?t('¡Ese ya trae los dos conciertos y los nombres de equipo! Quité los repetidos.','This one includes both concerts and the team names! I removed the duplicates.'):
        item.includedIn?t('Quité el paquete de conciertos para que puedas elegir sus partes por separado. Marca las otras que quieras conservar.','I removed the concert bundle. Pick any other parts you want to keep separately.'):
        t('Solo cabe un escondite. Dejé el último que elegiste.','Only one hideout fits. I kept the one you just chose.');
      change(text,118,warning);
    }else if(item.id==='122')change(t('¡Prepara tus oídos! Chaos y yo tenemos 81 canciones para ti.','Get your ears ready! Chaos and I have 81 songs for you.'),114);
    else if(item.edition==='Big Model')change(t('¿Así que quieres una Neco más grande? ¡Entendido!','A bigger Neco? You got it!'),101);
    else change(t('¡Buena elección! Ya lo añadí a tu colección.','Great pick! I added it to your collection.'),106);
  }
  function batch(folder){
    const replaced=collection.select(folder);
    const message=folder===heroFolder?t('¡Los 44 héroes están listos! Puedes cambiar el tamaño de cada uno en la lista.','All 44 heroes are ready! You can change any hero’s size in the list.'):
      folder?t('¡Añadí toda la categoría! Puedes quitar lo que no necesites.','I added the whole category! Remove anything you don’t need.'):
      t('¡Estás creando una invasión de Necos! Elegí una versión por héroe y un solo escondite. Los conciertos van separados.','It’s a Neco invasion! One size per hero, one hideout and both concerts as separate picks.');
    change(message,101,replaced.length?t('Actualicé las variantes incompatibles según tu selección.','I updated conflicting variants to match your selection.'):'');
  }
  function mark(line,input){
    input.checked=collection.ids.has(line.dataset.zip);
    line.classList.toggle('is-picked',input.checked);
  }
  function bind(line,item,info){
    const label=document.createElement('label'), check=document.createElement('input');
    label.className='zip-check';
    check.type='checkbox';
    check.setAttribute('aria-label',item.id+' · '+item.title);
    mark(line,check);
    label.append(check);
    line.prepend(label);
    check.onchange=()=>toggle(item,check.checked);
    info.title=item.filename;
  }
  function category(heading,folder){
    const button=document.createElement('button');
    button.className='zip-batch';
    button.textContent=t('+ Categoría','+ Category');
    button.title=t('Seleccionar toda la carpeta ','Select the entire folder ')+folder;
    button.setAttribute('aria-label',button.title);
    button.onclick=()=>batch(folder);
    heading.append(button);
  }
  summary.onclick=e=>{
    const id=e.target.closest('[data-remove]')?.dataset.remove;
    if(id)toggle(collection.byId.get(id),false);
  };
  mobile.onclick=()=>drawer(true);
  $('#pack-close').onclick=()=>{drawer(false);mobile.focus()};
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&root.classList.contains('bag-open')){
      e.preventDefault();
      e.stopPropagation();
      $('#pack-close').click();
    }
  });
  only.onclick=()=>{
    selectedOnly=!selectedOnly;
    only.setAttribute('aria-pressed',String(selectedOnly));
    render(true);
  };
  $('#pack-all').onclick=()=>batch();
  $('#pack-heroes').onclick=()=>batch(heroFolder);
  size.onchange=()=>{
    collection.edition=size.value;
    batch(heroFolder);
  };
  $('#pack-clear').onclick=()=>{
    collection.ids.clear();
    selectedOnly=false;
    render(true);
    change(t('Quité todos los mods. Conservé tus filtros.','All mods removed. I kept your filters.'),110);
  };
  $('#pack-reset').onclick=()=>{
    collection.ids.clear();
    collection.edition='Original Size';
    change(t('¡De vuelta al principio! Elige tus mods.','A fresh start! Pick your mods.'),106,'',true);
    drawer(false);
  };
  $('#pack-save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(collection.export(),null,2)],{type:'application/json'}));
    const a=document.createElement('a');
    a.download='selection.json';
    a.href=url;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  $('#pack-load').onclick=()=>$('#pack-import').click();
  $('#pack-import').onchange=async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(!file)return;
    try{
      if(file.size>1048576)throw Error();
      const replaced=collection.load(JSON.parse(await file.text()));
      change(t('¡Ya recuperé tu colección!','I’ve restored your collection!'),106,
        replaced.length?t('Había versiones incompatibles. Conservé la última de cada grupo.','I kept the last of each conflicting group.'):'',true);
    }catch{
      const message=t('No reconocí esa selección. Usa un selection.json de esta colección de mods.','I don’t recognize that selection. Use a selection.json from this mod catalog.');
      hint(message);
      say(message,118);
    }
  };
  $('#pack-start').onclick=()=>{drawer(false);build.start([...collection.ids])};
  function show(){
    drawer(false);
    $('#pack-heading').textContent=t('Mi colección','My collection');
    $('#pack-close').setAttribute('aria-label',t('Cerrar','Close'));
    $('#pack-heroes').textContent=t('Todos los héroes','All heroes');
    $('#pack-clear').textContent=t('Desmarcar todo','Deselect all');
    size.setAttribute('aria-label',t('Cambiar los 44 héroes a este tamaño','Set all 44 heroes to this size'));
    size.title=size.getAttribute('aria-label');
    only.textContent=t('Elegidos','Selected only');
    $('#pack-save span').textContent=t('Guardar','Save');
    $('#pack-load span').textContent=t('Cargar','Load');
    $('#pack-reset span').textContent=t('Reiniciar','Reset');
    $('#pack-start').textContent=t('Crear mi colección','Build my collection');
    refresh();
    hint();
    return build.show();
  }
  return {bind,category,show,includes:item=>!selectedOnly||collection.ids.has(item.id),
    clearFilter(){selectedOnly=false;only.setAttribute('aria-pressed','false')},
    get filtering(){return selectedOnly}};
}
