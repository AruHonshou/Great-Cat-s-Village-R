const root = document.querySelector('.selection');
const $ = query => root.querySelector(query);
const text = (en,es) => document.documentElement.lang === 'es' ? es : en;
const svg = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
const label = (button,value) => {
  button.title = value;
  button.setAttribute('aria-label',value);
};
const portraitLayout = matchMedia('(max-aspect-ratio: 1/1)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const view = $('#model-view');
const dialog = $('#cast-dialog');
const grid = $('#cast-grid');
const search = $('#cast-search');
const strip = $('#cast-strip');
const play = $('#stage-play');
const expand = $('#model-expand');
const art = $('.model-art');
const note = $('#archive-note');
const modelStatus = $('.model-status');
const local = ['127.0.0.1','localhost'].includes(location.hostname);
const previewServer = ['4173','4174'].includes(location.port) ? 'http://127.0.0.1:4175' : '';
const base = window.NECO_SITE_CONFIG?.downloadBase;
const catalog = async file => {
  const r = await fetch(file);
  if (!r.ok) throw Error(file);
  return r.json();
};
const archiveIcon = {
  big:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  original:'M12 5l6 3.5v7L12 19l-6-3.5v-7zM6 8.5l6 3.5 6-3.5M12 12v7M2 6V2h4m12 0h4v4M2 18v4h4m12 0h4v-4',
  hud:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M12 7l5 5-5 5-5-5z',
  audio:'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4'
};

let portraits,models,archives,heroes,index,stage,loadingStage,nearby=false,paused=motion.matches;
const active = () => heroes[index];
const wrap = n => (n+heroes.length)%heroes.length;
const heroLink = name => name.toLowerCase().replace(/[^a-z0-9]+/g,'-');


function files(hero) {
  const entries=archives[hero].map(({filename,asset,kind,size})=>{
    const title = kind==='big' ? 'Skin · Big Model'
      : kind==='original' ? 'Skin · Original Size'
      : kind==='hud' ? text('HUD animations','Animaciones del HUD')
      : /music/i.test(filename) ? text('Voices & music','Voces y música')
      : /sounds/i.test(filename) ? text('Voices & sounds','Voces y sonidos') : text('Voice lines','Voces');
    const link = document.createElement('a');
    const mb = (size/1e6).toLocaleString(document.documentElement.lang,{minimumFractionDigits:1,maximumFractionDigits:1});
    if(local || base) {
      link.href = local ? previewServer+'/downloads/'+encodeURIComponent(hero)+'/'+encodeURIComponent(filename)
        : base.replace(/\/?$/,'/')+encodeURIComponent(asset);
      link.download=local?filename:asset;
    } else link.setAttribute('aria-disabled','true');
    link.title=filename;
    link.setAttribute('aria-label',title+' · '+filename+' · '+mb+' MB');
    link.innerHTML=svg(archiveIcon[kind])+'<span>'+title+'</span><small>'+mb+' MB</small>'+
      svg('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5');
    return link;
  });
  $('#hero-archives').replaceChildren(...entries);
  note.textContent = local || base
    ? text('Choose one skin size per hero.', 'Elige un solo tamaño por héroe.')
    : text('ZIPs pending publication.', 'ZIP pendientes de publicación.');
}

function captions() {
  const hero=active();
  const name=portraits[hero].name;
  $('.player span').textContent=text('PLAYER','JUGADOR');
  $('#hero-name').textContent=hero;
  $('#neco-name').textContent=name;
  $('#neco-name').dataset.long=name.length>23?'wide':name.length>13?'medium':'short';
  $('.cast-count strong').textContent=String(index+1).padStart(2,'0');
  view.setAttribute('aria-label',name+' · '+hero+' · '+text('3D view. Use the arrow keys to rotate.','Vista 3D. Usa las flechas para girar.'));
  label($('#cast-prev'),text('Previous character','Personaje anterior'));
  label($('#cast-next'),text('Next character','Personaje siguiente'));
  label($('#cast-close'),text('Close','Cerrar'));
  label($('#zoom-in'),text('Zoom in','Acercar'));
  label($('#zoom-out'),text('Zoom out','Alejar'));
  label($('#view-reset'),text('Reset view','Restablecer vista'));
  $('#selection-title').textContent=text('Character Select','Selección de personaje');
  $('#download-heading').textContent=text('Downloads','Descargas');
  $('#show-cast span').textContent=text('Search','Buscar');
  $('#cast-heading').textContent=text('Find a character','Buscar personaje');
  $('#empty-cast').textContent=text('No matching characters.','No hay personajes que coincidan.');
  search.placeholder=text('Find a hero or Neco…','Buscar héroe o Neco…');
  search.setAttribute('aria-label',search.placeholder);
  play.hidden=!models[hero].duration;
  label(play,paused?text('Play animation','Reproducir animación'):text('Pause animation','Pausar animación'));
  play.innerHTML=svg(paused?'M6 4v16l13-8z':'M8 5v14m8-14v14');
  const expanded=root.classList.contains('showcase');
  label(expand,expanded?text('Show character grid','Ver los personajes'):text('Enlarge dance','Ampliar el baile'));
  expand.setAttribute('aria-pressed',String(expanded));
  expand.innerHTML=svg(expanded?'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6':'M3 10V3h7m4 18h7v-7M3 3l7 7m11 11-7-7');
  statusText();
}
export function toggleShowcase() {
  root.classList.toggle('showcase');
  stage?.reset();
  captions();
}
function statusText(){
  const state=root.dataset.state;
  modelStatus.textContent=state==='loading'?text('Loading 3D…','Cargando 3D…'):
    state==='failed'?text('Portrait · 3D unavailable','Retrato · 3D no disponible'):'';
}
function showState(state) {
  root.dataset.state=state;
  if(state==='failed') root.classList.remove('showcase');
  $('.stage-tools').hidden=state!=='ready';
  statusText();
}
// Fit the complete illustration inside its frame, ignoring transparent margins.
function illustration(source,[width,height,x,y,w,h]) {
  const ns='http://www.w3.org/2000/svg';
  const frame=document.createElementNS(ns,'svg');
  frame.setAttribute('aria-hidden','true');
  frame.setAttribute('viewBox',[x,y,w,h].join(' '));
  frame.setAttribute('preserveAspectRatio','xMidYMid meet');
  const image=document.createElementNS(ns,'image');
  image.setAttribute('href',source);
  image.setAttribute('width',width);
  image.setAttribute('height',height);
  frame.append(image);
  return frame;
}
function buttonFor(hero,full) {
  const {name,portrait,card,accent,frame}=portraits[hero];
  const button=document.createElement('button');
  button.type='button';
  button.style.setProperty('--glint',accent);
  button.dataset.hero=hero;
  button.setAttribute('aria-pressed',String(hero===active()));
  label(button,name+' · '+hero);
  if(full) {
    const img=document.createElement('img');
    img.alt='';
    img.draggable=false;
    img.src=portrait;
    const caption=document.createElement('span');
    const character=document.createElement('strong');
    character.textContent=name;
    caption.append(character,hero);
    button.append(img,caption);
  } else {
    const rim=document.createElement('span');
    rim.className='cast-frame';
    rim.setAttribute('aria-hidden','true');
    button.append(rim,illustration(card,frame));
  }
  button.addEventListener('click',()=>{
    if(full)dialog.close();
    select(heroes.indexOf(hero));
  });
  return button;
}
function buildRows() {
  strip.replaceChildren();
  const rows=portraitLayout.matches?[8,7,7,8,7,7]:[15,15,14];
  let start=0;
  for(const [rowIndex,count] of rows.entries()) {
    const row=heroes.slice(start,start+count);
    start+=count;
    const group=document.createElement('div');
    group.className='cast-row';
    const span=!portraitLayout.matches&&rowIndex===rows.length-1 ? .96 : 1;
    group.style.width=span*100+'%';
    const widths=row.map(hero=>{
      const [,,,,w,h]=portraits[hero].frame;
      return Math.min(1.65,Math.max(1,w/h/.64));
    });
    const sum=widths.reduce((a,b)=>a+b,0);
    // Measure both edges on the same V, even across different row widths.
    // The hinge falls inside a card when the row has no seam at the center.
    let left=-span;
    row.forEach((hero,i)=>{
      const b=buttonFor(hero,false);
      const right=left+2*span*widths[i]/sum;
      const hinge=Math.min(right,Math.max(left,0));
      b.style.setProperty('--weight',widths[i]);
      b.style.setProperty('--drop',1-Math.abs(hinge));
      b.style.setProperty('--rise-left',hinge-left);
      b.style.setProperty('--rise-right',right-hinge);
      b.style.setProperty('--hinge',100*(hinge-left)/(right-left)+'%');
      left=right;
      group.append(b);
    });
    strip.append(group);
  }
}
function adjacentRow(direction){
  const rows=[...strip.children];
  const current=strip.querySelector('[aria-pressed="true"]');
  const target=rows[(rows.indexOf(current.parentNode)+direction+rows.length)%rows.length];
  const center=b=>b.offsetLeft+b.offsetWidth/2;
  const x=center(current);
  const nearest=[...target.children].reduce((a,b)=>Math.abs(center(a)-x)<Math.abs(center(b)-x)?a:b);
  return heroes.indexOf(nearest.dataset.hero);
}
function rail() {
  if(!strip.children.length) buildRows();
  for(const b of strip.querySelectorAll('button')){
    const selected=b.dataset.hero===active();
    b.setAttribute('aria-pressed',String(selected));
    b.tabIndex=selected?0:-1;
  }
}
function searchRoster(){
  const query=search.value.trim().toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
  let count=0;
  for(const button of grid.children){
    button.hidden=!button.title.toLowerCase().replace(/[^a-z0-9]/g,'').includes(query);
    if(!button.hidden)count++;
  }
  $('#empty-cast').hidden=count>0;
  grid.scrollTop=0;
}
function openRoster(){
  if(!grid.childElementCount)grid.append(...heroes.map(hero=>buttonFor(hero,true)));
  for(const b of grid.children)b.setAttribute('aria-pressed',String(b.dataset.hero===active()));
  search.value='';
  searchRoster();
  dialog.showModal();
  search.focus({preventScroll:true});
  const current=grid.querySelector('[aria-pressed="true"]');
  grid.scrollTop=current.offsetTop-grid.offsetTop-grid.clientHeight/2+current.offsetHeight/2;
  stage?.setVisible(false);
}
function loadScene(){
  if(!heroes || !nearby)return;
  if(stage) {
    const hero=active();
    stage.select(hero,models[hero],portraits[hero].accent);
    return;
  }
  if(loadingStage)return;
  loadingStage=import('./character-stage.js').then(({createStage})=>{
    stage=createStage(view,showState);
    stage.setVisible(nearby&&!dialog.open&&!document.body.classList.contains('scenery'));
    stage.setPaused(paused);
    loadScene();
  }).catch(error=>{console.warn('3D unavailable',error);showState('failed');});
}
function select(n,initial=false) {
  if(!initial && wrap(n)===index)return;
  index=wrap(n);
  const hero=active();
  const {accent,card}=portraits[hero];
  root.style.setProperty('--accent',accent);
  $('.player-art').src=portraits[hero].portrait;
  $('.player-art').hidden=false;
  art.src=card;
  art.hidden=false;
  captions();
  files(hero);
  rail();
  syncLink(hero);
  loadScene();
}
function syncLink(hero){
  const url=new URL(location.href);
  if(url.searchParams.get('skin')===heroLink(hero))return;
  url.searchParams.set('skin',heroLink(hero));
  url.hash='skins';
  history.replaceState(history.state,'',url);
}
function visibility(){
  stage?.setVisible(nearby&&!dialog.open&&!document.body.classList.contains('scenery'));
  root.classList.toggle('is-away',!nearby);
}
function setPaused(value){
  paused=value;
  stage?.setPaused(value);
  root.classList.toggle('is-paused',value);
  captions();
}
function bind() {
  $('#show-cast').onclick=openRoster;
  $('#cast-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',visibility);
  dialog.addEventListener('click',e=>{
    if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    }
  });
  search.addEventListener('input',searchRoster);
  search.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault();
      grid.querySelector('button:not([hidden])')?.click();
    }
  });
  $('#cast-next').onclick=()=>select(index+1);
  $('#cast-prev').onclick=()=>select(index-1);
  expand.onclick=toggleShowcase;
  $('#view-reset').onclick=()=>stage?.reset();
  $('#zoom-in').onclick=()=>stage?.zoom(.13);
  $('#zoom-out').onclick=()=>stage?.zoom(-.13);
  play.onclick=()=>setPaused(!paused);
  document.addEventListener('keydown',e=>{
    if(!nearby||dialog.open||e.ctrlKey||e.altKey||e.metaKey||document.body.classList.contains('scenery'))return;
    const direction={ArrowLeft:-1,ArrowRight:1,ArrowDown:1,ArrowUp:-1}[e.key];
    if(!direction)return;
    e.preventDefault();
    if(e.target===view && ['ArrowLeft','ArrowRight'].includes(e.key))stage?.rotate(direction*.42);
    else {
      if(e.key==='ArrowUp'||e.key==='ArrowDown') {
        select(adjacentRow(direction));
      } else select(index+direction);
      if(!root.classList.contains('showcase'))strip.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    }
  });
  document.addEventListener('neco:languagechange',()=>{if(heroes){captions();files(active())}});
  portraitLayout.addEventListener('change',()=>{
    const focused=strip.contains(document.activeElement);
    buildRows();
    rail();
    if(focused)strip.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  });
  motion.addEventListener('change',e=>setPaused(e.matches));
}
let init;
export async function showSelector(){
  nearby=true;
  try{
    if(!init)init=Promise.all(['skins-portraits.json','skins-models.json','skins-downloads.json'].map(catalog))
      .then(([p,m,a])=>{
        portraits=p;models=m;archives=a;
        const keys=Object.keys(p);
        const kinds=Object.keys(archiveIcon);
        if(keys.length!==44 || keys.some(h=>!m[h]||a[h]?.length!==kinds.length||
          kinds.some((kind,i)=>a[h][i].kind!==kind)))throw Error('Incomplete roster');
        heroes=keys;
        bind();
      });
    await init;
    if(!nearby)return;
    const key=new URL(location.href).searchParams.get('skin');
    const initial=heroes.find(hero=>heroLink(hero)===key)||active()||'Apollo';
    if(active()!==initial)select(heroes.indexOf(initial),true);
    else {
      syncLink(initial);
      if(!stage)loadScene();
    }
    setPaused(paused);
    visibility();
  }catch(error){
    init=null;
    console.error(error);
    modelStatus.textContent=text('Could not load the roster. Reload this page.','No se pudo cargar la lista. Recarga la página.');
  }
}
export function hideSelector(){
  nearby=false;
  root.classList.remove('showcase');
  if(dialog.open)dialog.close();
  visibility();
}
export function setScenery(active){
  stage?.setVisible(!active&&nearby&&!dialog.open);
}
