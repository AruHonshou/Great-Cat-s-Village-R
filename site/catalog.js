import {createBuilder} from './builder.js';

const normalize=text=>text.normalize('NFD').toLowerCase().replace(/\p{Mark}/gu,'')
  .replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();

// Match a standalone number by ID, never by a cross-reference in a dialogue.
export function catalogSearch(items) {
  const index=items.map(item=>({
    item, filename:normalize(item.filename), title:normalize(item.title),
    category:normalize(item.folder.replace(/^\d+ - /,'')),
    words:normalize([item.id,item.folder,item.subfolder,item.title,item.filename,item.skin].join(' ')).split(' '),
    dialogue:new Set(normalize(item.speech.es+' '+item.speech.en).split(' '))
  }));
  return (query,edition)=>{
    const text=normalize(query);
    const id=/^\d{1,3}$/.test(text)?text.padStart(3,'0'):null;
    const terms=text.split(' ');
    const matches=index.filter(({item})=>!edition||item.edition===edition);
    const getItem=entry=>entry.item;
    if(!text)return matches.map(getItem);
    if(id)return matches.filter(({item})=>item.id===id).map(getItem);
    const exact=matches.filter(entry=>entry.filename===text||entry.title===text);
    if(exact.length)return exact.map(getItem);
    const folders=matches.filter(entry=>entry.category===text);
    if(folders.length)return folders.map(getItem);
    return matches.filter(({words,dialogue})=>
      terms.every(term=>words.some(word=>word.startsWith(term))||
        (term.length>=3&&!['original','size','big','model'].includes(term)&&dialogue.has(term))))
      .map(getItem);
  };
}

export function compatibility(item,lang) {
  const t=(es,en)=>lang==='es'?es:en;
  if(item.chooseOneWith?.length){
    const other=item.chooseOneWith.join(', ');
    return t('No lo combines con el ZIP ','Do not combine with ZIP ')+other+'.';
  }
  if(item.includes?.length)return t('Ya incluye los ZIP ','Already includes ZIPs ')+item.includes.join(', ')+'.';
  if(item.includedIn?.length)return t('También viene en el ZIP ','Also included in ZIP ')+item.includedIn.join(', ')+'.';
  return '';
}

function element(tag,cls,text) {
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
}
function icon(path) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const line=document.createElementNS(svg.namespaceURI,'path');
  line.setAttribute('d',path);
  svg.append(line);
  return svg;
}
function formatSize(bytes,lang) {
  const units=['B','KB','MB','GB'];
  const i=Math.min(units.length-1,Math.floor(Math.log10(bytes)/3));
  return (bytes/1000**i).toLocaleString(lang,{maximumFractionDigits:i===3?2:1})+' '+units[i];
}
function expression(item){
  if(!item)return 106;
  if(item.kind==='tool'||item.includes)return item.includes?101:109;
  if(item.includedIn)return 109;
  if(item.edition==='Big Model')return 101;
  if(item.edition)return 106;
  if(item.filename.includes('Music')||item.filename.includes('Concert'))return 114;
  return [100,106,118,109][Number(item.id)%4];
}

export function createCatalog(root,speaker,go) {
  const $=selector=>root.querySelector(selector);
  const search=$('#catalog-query'),fold=$('#catalog-fold'),list=$('#catalog-list');
  const filters=$('.catalog-filters'),total=$('#catalog-total'),empty=$('.catalog-empty');
  const file=$('#catalog-file'),speech=$('#catalog-speech'),warning=$('#catalog-warning');
  let lang,items,folders,portraits,find,loading,rest,welcome;
  let edition='',active=null,selected=null,hoverReady=false;
  const expanded=new Set();
  const t=(es,en)=>lang==='es'?es:en;
  let mode='catalog',builder;
  const building=()=>mode==='builder';
  function say(text,face){
    if(root.hidden||!building())return;
    clearTimeout(rest);
    file.hidden=warning.hidden=true;
    speech.textContent=text;
    $('#catalog-dialogue').scrollTop=0;
    speaker.pose(face);
    speaker.talk(true);
    rest=setTimeout(()=>{
      speaker.talk(false);
      speaker.pose(110);
      if(active&&!root.classList.contains('building')&&selected?.matches(':hover,:focus-within'))explain(active,false);
    },Math.min(2900,1200+text.length*15));
  }
  function greeting(){
    if(building())return t('¡Nya! ¿Vamos a convertir Deadlock en nuestro propio mundo? Elige todo lo que quieras y yo me encargo del resto.','Nya! Shall we make Deadlock our own? Pick what you like and leave the rest to me.');
    return welcome[lang];
  }

  function explain(item=null,animate=true){
    clearTimeout(rest);
    selected?.classList.remove('current');
    active=item;
    selected=item?list.querySelector('[data-zip="'+item.id+'"]'):null;
    selected?.classList.add('current');
    file.hidden=!item;
    file.textContent=item?item.id+'  ·  '+item.filename:'';
    speech.textContent=item?item.speech[lang]:items?greeting():'';
    warning.textContent=item?compatibility(item,lang):'';
    warning.hidden=!warning.textContent;
    $('#catalog-dialogue').scrollTop=0;
    speaker.pose(animate?expression(item):110);
    speaker.talk(animate);
    if(animate)rest=setTimeout(()=>{
      speaker.talk(false);
      speaker.pose(110);
    },Math.min(2100,660+speech.textContent.length*9));
  }

  function row(item){
    const line=element('div','zip-row');
    line.dataset.zip=item.id;
    const info=element('button','zip-info');
    const weight=formatSize(item.bytes,lang);
    info.setAttribute('aria-label',item.id+' · '+item.title+' · '+weight);
    info.append(element('span','zip-id',item.id),element('strong','zip-title',item.edition||item.title),
      element('span','zip-size',weight));
    const available=item.downloadUrl&&/^(https:\/\/|catalog-downloads\/|\.\/)/i.test(item.downloadUrl);
    const action=element(available?'a':'button','zip-action');
    const label=available?t('Descargar','Download'):t('Próximamente','Coming soon');
    action.title=label+' · '+item.filename;
    action.setAttribute('aria-label',label+' · '+item.id+' · '+item.title);
    if(available){
      action.href=item.downloadUrl;
      action.download=item.filename;
      action.rel='noopener';
      action.append(icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5'));
    }else{
      action.disabled=true;
      action.append(icon('M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0'),element('span','',label));
    }
    line.append(info,action);
    if(building())builder.bind(line,item,info);
    const select=()=>{if(active!==item)explain(item)};
    trackPointer(line,select);
    line.addEventListener('focusin',select);
    line.onclick=select;
    if(building())info.onclick=e=>{
      if(e.pointerType==='touch')explain(item);
      else line.querySelector('input').click();
    };
    return line;
  }

  // A stationary mouse over the previous menu must not skip the greeting.
  // Wheel scrolling still changes the line under the cursor.
  function trackPointer(node,select){
    node.onpointerenter=e=>{if(hoverReady&&e.pointerType!=='touch')select()};
    node.onpointermove=e=>{if(e.pointerType!=='touch'){hoverReady=true;select()}};
  }
  list.addEventListener('wheel',()=>{hoverReady=true},{passive:true});

  function heroBlock(item){
    const block=element('div','zip-hero');
    const hero=element('div','zip-character');
    const art=portraits[item.subfolder];
    if(art){
      const img=element('img');
      img.alt='';
      img.src=art.portrait;
      img.loading='lazy';
      img.onerror=()=>img.remove();
      hero.style.setProperty('--accent',art.accent);
      hero.append(img);
    }
    const caption=element('span');
    caption.append(element('strong','',item.subfolder),element('small','',item.skin));
    hero.append(caption);
    const introduce=()=>{
      if(active?.subfolder!==item.subfolder)explain(item);
    };
    trackPointer(hero,introduce);
    hero.onclick=introduce;
    block.append(hero,element('div','zip-variants'));
    return block;
  }

  function updateFold(){
    const open=expanded.size>0;
    fold.title=open?t('Plegar todo','Collapse all'):t('Abrir todo','Expand all');
    fold.querySelector('span').textContent=fold.title;
    fold.dataset.count=list.childElementCount;
    fold.disabled=!list.childElementCount;
  }
  function folder(name,entries){
    const group=element('section','zip-folder');
    const heading=element('h3');
    const toggle=element('button','zip-toggle');
    const body=element('div','zip-files');
    const [number,title]=name.split(' - ');
    body.id='zip-folder-'+number;
    toggle.setAttribute('aria-controls',body.id);
    toggle.append(element('span','folder-number',number),element('span','folder-title',title),
      element('span','folder-count',entries.length+' ZIP'),icon('m6 9 6 6 6-6'));
    if(entries[0].kind!=='standalone')group.classList.add('zip-special');
    heading.append(toggle);
    if(building())builder.category(heading,name);
    group.append(heading,body);
    function setOpen(open){
      toggle.setAttribute('aria-expanded',String(open));
      body.hidden=!open;
      if(!open||body.hasChildNodes())return;
      const heroes=new Map();
      for(const item of entries){
        if(!item.edition){body.append(row(item));continue}
        if(!heroes.has(item.subfolder)){
          const block=heroBlock(item);
          heroes.set(item.subfolder,block.lastElementChild);
          body.append(block);
        }
        heroes.get(item.subfolder).append(row(item));
      }
    }
    setOpen(expanded.has(name));
    toggle.onclick=()=>{
      const opening=body.hidden;
      if(opening)expanded.add(name);
      else expanded.delete(name);
      setOpen(opening);
      updateFold();
      if(!opening&&active?.folder===name)explain(null,false);
      const bounds=list.getBoundingClientRect();
      if(opening&&body.firstElementChild.getBoundingClientRect().bottom>bounds.bottom)
        body.firstElementChild.scrollIntoView({block:'nearest'});
      else if(heading.getBoundingClientRect().top<bounds.top)heading.scrollIntoView({block:'start'});
    };
    return group;
  }

  function available(){
    return building()?items.filter(item=>item.kind==='standalone'):items;
  }
  function resultsFor(pool){
    const matched=new Set(find(search.value,edition));
    return pool.filter(item=>matched.has(item)&&(!building()||builder.includes(item)));
  }
  function render(reset=false){
    if(!find)return;
    hoverReady=false;
    const pool=available(),results=resultsFor(pool);
    const grouped=new Map(folders.map(f=>[f.name,[]]));
    for(const item of results)grouped.get(item.folder).push(item);
    if(reset){
      expanded.clear();
      if(search.value.trim()||edition||(building()&&builder.filtering)){
        for(const item of results)expanded.add(item.folder);
      }else expanded.add(folders[0].name);
    }
    const scroll=reset?0:list.scrollTop;
    const groups=[];
    for(const [name,entries] of grouped)if(entries.length)groups.push(folder(name,entries));
    list.replaceChildren(...groups);
    list.scrollTop=scroll;
    total.textContent=(results.length===pool.length?'':results.length+' / ')+pool.length+' ZIP';
    for(const btn of filters.querySelectorAll('[data-edition]'))btn.setAttribute('aria-pressed',String(btn.dataset.edition===edition));
    updateFold();
    empty.hidden=!!results.length;
    list.hidden=!results.length;
    if(!results.length){
      empty.querySelector('p').textContent=t('No encontré ningún ZIP.','I couldn’t find a matching ZIP.');
      empty.querySelector('button').textContent=t('Quitar filtros','Clear filters');
    }
    if(active)explain(results.includes(active)&&expanded.has(active.folder)?active:null,false);
  }

  function reset(){
    builder?.clearFilter();
    search.value='';
    edition='';
    render(true);
  }
  search.oninput=()=>render(true);
  filters.onclick=e=>{
    const button=e.target.closest('[data-edition]');
    if(!button)return;
    edition=button.dataset.edition;
    render(true);
  };
  fold.onclick=()=>{
    if(expanded.size)expanded.clear();
    else for(const item of resultsFor(available()))expanded.add(item.folder);
    render();
    list.scrollTop=0;
  };
  $('#catalog-builder').onclick=()=>go('builder');
  for(const button of root.querySelectorAll('.pack-modes button'))button.onclick=()=>go(button.dataset.mode);
  empty.querySelector('button').onclick=()=>{
    if(!find)show(lang,mode);
    else {reset();search.focus()}
  };

  function move(key){
    hoverReady=false;
    const focus=document.activeElement;
    const controls=[...list.querySelectorAll('.zip-toggle,.zip-files:not([hidden]) .zip-info')];
    const index=controls.indexOf(focus.closest('.zip-row')?.querySelector('.zip-info')||focus);
    if(!controls.length)return;
    if(key==='ArrowRight'&&index!==-1){
      if(focus.matches('.zip-toggle[aria-expanded=false]'))focus.click();
      else focus.closest('.zip-row')?.querySelector('a')?.focus();
      return;
    }
    if(key==='ArrowLeft'&&index!==-1){
      if(focus.matches('a'))controls[index].focus();
      else if(focus.matches('.zip-toggle[aria-expanded=true]'))focus.click();
      else focus.closest('.zip-folder').querySelector('.zip-toggle').focus();
      return;
    }
    const next=key==='Home'?0:key==='End'?controls.length-1:
      Math.max(0,Math.min(controls.length-1,index+(key==='ArrowUp'?-1:1)));
    const target=controls[next];
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest'});
  }
  root.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
    if(e.target!==search&&!list.contains(e.target))return;
    hoverReady=false;
    if(e.target===search){
      if(e.key==='Escape'&&search.value){
        search.value='';
        render(true);
      }else if(e.key==='ArrowDown'||e.key==='Enter'){
        (list.querySelector('.zip-files:not([hidden]) .zip-info')||$('.zip-toggle'))?.focus();
      }else return;
    }else if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)||
      (list.contains(e.target)&&['ArrowLeft','ArrowRight'].includes(e.key)))move(e.key);
    else return;
    e.preventDefault();
  });
  function navigate(tap){
    if(tap[0]){
      if(root.contains(document.activeElement))document.activeElement.click();
      else move('Home');
    }else if(tap[12])move('ArrowUp');
    else if(tap[13])move('ArrowDown');
    else if(tap[14])move('ArrowLeft');
    else if(tap[15])move('ArrowRight');
  }

  async function load(file,options){
    const res=await fetch(file,options);
    if(!res.ok)throw Error('HTTP '+res.status);
    return res.json();
  }
  async function show(language,nextMode='catalog'){
    const entering=root.hidden||mode!==nextMode;
    mode=nextMode;
    root.dataset.mode=mode;
    root.hidden=false;
    lang=language;
    search.placeholder=t('Buscar héroe, ZIP o carpeta','Search heroes, ZIPs or folders');
    search.setAttribute('aria-label',search.placeholder);
    filters.setAttribute('aria-label',t('Tamaño del modelo','Model size'));
    filters.firstElementChild.textContent=t('Todos','All');
    const action=t('CREA TU PROPIO MOD DE NECO ARC','BUILD YOUR OWN NECO ARC MOD');
    $('#catalog-builder').firstChild.nodeValue=action;
    $('#catalog-title').textContent=building()?action:'MOD COMPLETO INDIVIDUAL';
    const captions={
      catalog:t('Descargar mods individuales','Download individual mods'),
      builder:t('Crear tu propia colección','Build your own collection')
    };
    $('.pack-modes').setAttribute('aria-label',t('Opciones de descarga','Download options'));
    for(const button of root.querySelectorAll('.pack-modes button')){
      button.querySelector('span').textContent=captions[button.dataset.mode];
      button.setAttribute('aria-pressed',String(mode===button.dataset.mode));
    }
    if(entering){
      active=selected=null;
      builder?.clearFilter();
      search.value='';
      edition='';
      speaker.pose(110);
      if(matchMedia('(pointer:fine)').matches)search.focus({preventScroll:true});
    }
    if(!find){
      fold.disabled=$('#catalog-builder').disabled=true;
      empty.hidden=true;
      speech.textContent=t('Cargando los ZIP…','Loading ZIPs…');
      if(loading)return;
      loading=Promise.all([load('neco-arc-catalog.json',{cache:'no-cache'}),load('skins-portraits.json').catch(()=>({}))]);
      try{
        const [catalog,art]=await loading;
        ({folders,items,welcome}=catalog);
        const base=window.NECO_SITE_CONFIG?.packBase;
        if(base)for(const item of items)item.downloadUrl=new URL(item.id,base).href;
        portraits=art;
        builder=createBuilder({root,items,portraits,formatSize:bytes=>formatSize(bytes,lang),t,say,render,reset});
        find=catalogSearch(items);
      }catch{
        empty.hidden=false;
        empty.querySelector('p').textContent=t('No se pudo abrir el catálogo.','Could not load the catalog.');
        empty.querySelector('button').textContent=t('Reintentar','Try again');
        speech.textContent='';
        return;
      }finally{loading=null}
      if(root.hidden)return;
    }
    $('#catalog-builder').disabled=false;
    render(entering||!list.childElementCount);
    const inProgress=builder.show();
    if(!inProgress&&!active)explain(null,entering);
  }
  function hide(){
    root.hidden=true;
    clearTimeout(rest);
    active=selected=null;
    speaker.talk(false);
  }
  return {show,hide,navigate};
}
