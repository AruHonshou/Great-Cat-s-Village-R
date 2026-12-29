import {createSpeaker} from './speaker.js?v=2';
import {conversations} from './conversations.js?v=8';
import {createCommissionBoard} from './commissions.js?v=2';
import {createCatalog} from './catalog.js';
import {welcome,watchDownloads} from './download-count.js';
import {supporterBoard} from './supporter-board.js';
import {createSound,bindSounds,createVoicePicker} from './music.js?v=2';
import {installVolume} from './volume.js?v=1';
import {createGamepad,createPadNavigation} from './gamepad.js';

const $=selector=>document.querySelector(selector);
const story=$('#story'),strip=$('#answers'),speech=$('#speech');
const cast=$('#skins'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
const sound=createSound();
installVolume(sound,()=>sound.resume());
const pickVoice=createVoicePicker();
const speaker=createSpeaker($('#neco'),sound.voiceLevel);
const catalog=createCatalog($('#catalog'),speaker,go);
const catalogScenes=new Set(['catalog','builder']);
const formerCommissionPages=new Set(['commission-models','commission-poses','commission-effects','contact']);
// Preserve bookmarks to the old guide and the former complete-collection tab.
const oldGuide=new Set(('complete contents heroes big-models original-size hud voices audio npc announcer rift world '+
  'city hideout regular-hideout village shop teams patrons guardians jungle troopers items buffs crates rejuvenator urn').split(' '));
sound.prepare(location.hash==='#skins');
bindSounds(sound);
const village=import('./character-stage.js').then(mod=>mod.showVillage($('#village')))
  .catch(error=>{
    $('#village').classList.add('fallback');
    console.warn('Village 3D unavailable',error);
  });
let lang='es';
try {lang=(localStorage.getItem('neco-language')||navigator.language).startsWith('es')?'es':'en'} catch{}
const entryURL=new URL(location.href);
const requested=entryURL.searchParams.get('lang');
if(requested==='es'||requested==='en'){
  lang=requested;
  try{localStorage.setItem('neco-language',lang)}catch{}
  entryURL.searchParams.delete('lang');
  history.replaceState(history.state,'',entryURL);
}
const t=(es,en)=>lang==='es'?es:en;
const name=(el,value)=>{el.title=value;el.setAttribute('aria-label',value)};
let scenes,scene='',trail=[],choice=0,typing=0,started=false;
let selector,stats,entrance,waitingForStart=false;
const board=supporterBoard($('#supporters'));
const commissions=createCommissionBoard($('#commission-board'),strip,sound);

function settings(){
  name($('#home'),t('Inicio','Home'));
  name($('#back'),t('Volver','Back'));
  $('#back span').textContent=t('Volver','Back');
  name($('#language'),t('Cambiar a inglés','Switch to Spanish'));
  name($('#look'),t('Ver la aldea','View the village'));
  name($('#return-to-story'),t('Volver al menú','Return to menu'));
  name(strip,t('Opciones','Choices'));
  const full=!!document.fullscreenElement;
  $('#expand-stage').hidden=!document.fullscreenEnabled;
  name($('#expand-stage'),full?t('Salir de pantalla completa','Leave full screen'):t('Pantalla completa','Full screen'));
}
function localize(){
  document.documentElement.lang=lang;
  settings();
  scenes=conversations(lang,stats,window.NECO_SITE_CONFIG?.duelUrl);
  document.dispatchEvent(new Event('neco:languagechange'));
  if(started)route(true);
}

function sceneURL(key){
  const url=new URL(location.href);
  if(key!=='skins')url.searchParams.delete('skin');
  url.hash=key==='home'?'':key;
  return url;
}
function go(to){
  if(to===scene)return;
  if(scene)trail.push(scene);
  if(to==='home')trail=[];
  history.pushState({trail},'',sceneURL(to));
  route();
}
function back(){
  if(scene==='skins'&&$('#skins').classList.contains('showcase')){
    selector.then(mod=>mod.toggleShowcase());
    return;
  }
  if(trail.length&&history.state?.trail?.length)history.back();
  else {
    const key=trail.pop()||scenes[scene]?.back||'home';
    history.replaceState({trail},'',sceneURL(key));
    route();
  }
}
function highlight(index){
  const links=[...strip.children];
  if(!links.length)return;
  choice=(index+links.length)%links.length;
  links.forEach((link,i)=>link.classList.toggle('active',choice===i));
}
function makeOption(item,i){
  const b=document.createElement(item.href?'a':'button');
  b.className='choice';
  b.style.setProperty('--n',i);
  const panel=document.createElement('span');
  panel.className='choice-box';
  const title=document.createElement('span');
  title.className='option-text';
  title.textContent=item.label;
  b.append(panel,title);
  if(item.accessibleLabel)b.setAttribute('aria-label',item.accessibleLabel);
  if(item.to==='commissions')b.classList.add('commission-link');
  if(item.icon){
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use=document.createElementNS(icon.namespaceURI,'use');
    use.setAttribute('href','#icon-'+item.icon);
    icon.setAttribute('aria-hidden','true');
    icon.append(use);
    title.before(icon);
  }
  if(item.href){
    b.href=item.href;
    if(!item.sameTab){
      b.target='_blank';
      b.rel='noopener noreferrer';
    }
  } else if(item.start){
    b.onclick=()=>{
      waitingForStart=false;
      route(true,true);
    };
  } else b.onclick=()=>go(item.to);
  b.onpointerenter=()=>highlight(i);
  b.onfocus=()=>highlight(i);
  return b;
}
// Coordinate the menu with the portrait's actual transition, including on
// slower GPUs. An explicit skip jumps straight to the final arrangement.
function stageSpeaker(){
  story.classList.add('staged');
  const moving=$('#speaker').getAnimations().filter(a=>a.transitionProperty);
  entrance=Promise.allSettled(moving.map(a=>a.finished));
}
function finish(skip=true){
  cancelAnimationFrame(typing);
  typing=0;
  if(!scenes[scene])return;
  $('#line').textContent=scenes[scene].text;
  speaker.talk(false);
  if(skip||!entrance){
    story.classList.remove('enter');
    story.classList.add('staged','ready');
  }else{
    const transition=entrance;
    transition.then(()=>{if(transition===entrance)story.classList.add('ready')});
  }
  $('#advance').hidden=!strip.childElementCount;
  name($('#advance'),t('Resaltar opciones','Focus choices'));
}
function typeLine(text,immediate,intro){
  const line=$('#line'),visible=document.createTextNode(''),rest=document.createElement('span');
  rest.textContent=text;
  line.replaceChildren(visible,rest);
  $('#spoken').textContent=text;
  $('#advance').hidden=false;
  name($('#advance'),t('Mostrar todo el texto','Show full text'));
  if(immediate||reduced.matches){finish();return}
  let start=performance.now()+(intro?600:60);
  speaker.talk(true);
  function type(now){
    text=scenes[scene].text;
    const n=Math.max(0,Math.floor((now-start)/12));
    if(intro&&!entrance&&n>=text.length-34)stageSpeaker();
    if(n>=text.length){finish(false);return}
    visible.data=text.slice(0,n);
    rest.textContent=text.slice(n);
    typing=requestAnimationFrame(type);
  }
  typing=requestAnimationFrame(type);
}
function route(instant=false,starting=false){
  const previous=starting?'':scene;
  const hash=location.hash.slice(1);
  const alias=oldGuide.has(hash)?'catalog':formerCommissionPages.has(hash)?'commissions':null;
  const key=alias||(hash==='the-mod'?'project':hash);
  if(alias)history.replaceState({trail},'',sceneURL(key));
  scene=key==='skins'||catalogScenes.has(key)||Object.hasOwn(scenes,key)?key:'home';
  if(scene!=='commissions')commissions.close();
  const selecting=scene==='skins';
  const browsing=catalogScenes.has(scene);
  const returning=!started&&hash==='home';
  const intro=!started&&scene==='home'&&!returning;
  // Keep shared links to individual heroes and FAQ topics directly accessible.
  if(intro)waitingForStart=sound.locked;
  if(scene!=='home')waitingForStart=false;
  if(!waitingForStart){
    sound.scene(selecting);
    // A language refresh or a new selected skin is still the same dialogue.
    if(browsing)sound.stopVoice();
    else if((starting||previous||!sound.locked)&&!document.hidden){
      const voice=pickVoice(scene,previous);
      if(voice)sound.speak(voice);
    }
  }
  started=true;
  entrance=null;
  board.hide();
  cancelAnimationFrame(typing);typing=0;
  story.hidden=selecting||browsing;cast.hidden=!selecting;
  if(catalogScenes.has(previous)&&!browsing){
    catalog.hide();
    $('#speaker').append($('#neco'));
  }
  document.body.classList.toggle('selecting',selecting);
  $('.navigation').hidden=scene==='home';
  $('#home').hidden=trail.at(-1)==='home'||(!trail.length&&(selecting||browsing||scenes[scene]?.back==='home'));
  if(browsing){
    if(!catalogScenes.has(previous))$('#catalog-portrait').append($('#neco'));
    selector?.then(mod=>{if(scene!=='skins')mod?.hideSelector()});
    catalog.show(lang,scene);
    return;
  }
  if(selecting){
    speaker.talk(false);
    if(!selector)selector=import('./selector.js').catch(error=>{
      console.warn('Selector unavailable',error);
      $('.model-status').textContent=t('Recarga la página para ver los personajes.','Reload this page to see the characters.');
      selector=null;
    });
    selector.then(mod=>{if(scene==='skins')mod?.showSelector()});
    return;
  }
  selector?.then(mod=>{if(scene!=='skins')mod?.hideSelector()});
  const node=scenes[scene],old=choice;
  story.classList.remove('ready');
  story.classList.toggle('enter',intro);
  story.classList.toggle('staged',!intro);
  story.classList.toggle('commission-scene',scene==='commissions');
  $('#commission-board').hidden=scene!=='commissions';
  if(scene==='commissions')commissions.show(node,lang);
  $('#speech .speaker-name').textContent=node.speaker||'Neco-Arc';
  speaker.pose(node.face);
  $('#choices').hidden=!node.choices.length;
  const choices=waitingForStart
    ? [{start:true,label:t('Empezar','Start')},...node.choices.filter(item=>item.to==='commissions')]
    : node.choices;
  $('#choices').classList.toggle('five',choices.length===5);
  $('#choices').classList.toggle('six',choices.length===6);
  strip.replaceChildren(...choices.map(makeOption));
  highlight(instant?old:0);
  if(scene==='donors')board.show(lang);
  if(scene==='creator')showDownloads();
  typeLine(node.text,instant||returning||scene==='commissions',intro);
}
function showDownloads(){
  if(scene==='creator'){
    const link=strip.querySelector('a[href*="gamebanana"] .option-text');
    if(link)link.textContent=stats&&!stats.stale
      ? 'GameBanana · '+stats.count.toLocaleString(lang)+t(' descargas',' downloads')
      : scenes.creator.choices[0].label;
  }else if(scene==='home'){
    $('#spoken').textContent=scenes.home.text;
    if(!typing)$('#line').textContent=scenes.home.text;
  }
}
function look(active){
  if(active)sound.stopVoice();
  document.body.classList.toggle('scenery',active);
  $('#return-to-story').hidden=!active;
  if(scene==='skins')selector?.then(mod=>mod?.setScenery(active));
  if(active)$('#return-to-story').focus();
  else $('#look').focus();
}
async function fullScreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{ /* Denied by the host or an embedded browser. Keep the page usable. */ }
  settings();
}
$('#look').onclick=()=>look(true);
$('#return-to-story').onclick=()=>look(false);
$('#expand-stage').onclick=fullScreen;
document.addEventListener('fullscreenchange',settings);
$('#language').onclick=()=>{
  lang=t('en','es');
  try{localStorage.setItem('neco-language',lang)}catch{}
  localize();
};
$('#back').onclick=back;
$('#home').onclick=()=>go('home');
speech.onclick=()=>{if(typing)finish();else strip.children[choice]?.focus()};
story.addEventListener('click',e=>{
  if(e.target===story&&typing){sound.resume();finish()}
});
function moveChoice(step){
  if(typing)finish();
  highlight(choice+step);
  strip.children[choice]?.focus({preventScroll:true});
}
function confirmChoice(){
  if(typing)finish();
  else if(scene==='commissions')commissions.navigate('confirm');
  else strip.children[choice]?.click();
}
function moveMenu(direction){
  if(scene==='commissions'&&commissions.navigate(direction))return;
  moveChoice(direction==='ArrowUp'||direction==='ArrowLeft'?-1:1);
}
const pads=createGamepad(),readMenu=createPadNavigation();
// A held confirm from the arcade's return link must not reopen it.
let acceptPad=false;
function menuPad(now){
  requestAnimationFrame(menuPad);
  const pad=pads.read();
  const ready=!!scene&&!document.hidden&&document.hasFocus();
  const tap=readMenu(pad,now,!ready||!acceptPad);
  acceptPad=ready;
  if(!tap.some(Boolean))return;
  if($('#commission-request').open)return commissions.navigateDialog(tap);
  if($('dialog[open]'))return;
  if(document.body.classList.contains('scenery')){
    if(tap[0]||tap[1])$('#return-to-story').click();
    return;
  }
  if(tap[1]&&scene!=='home')return $('#back').click();
  if(catalogScenes.has(scene))return catalog.navigate(tap);
  if(scene==='skins'||scene==='donors')return;
  if(tap[12])moveMenu('ArrowUp');
  else if(tap[13])moveMenu('ArrowDown');
  else if(tap[14])moveMenu('ArrowLeft');
  else if(tap[15])moveMenu('ArrowRight');
  else if(tap[0])confirmChoice();
}
requestAnimationFrame(menuPad);
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||!scene)return;
  if(document.body.classList.contains('scenery')){
    if(['Escape','Enter',' '].includes(e.key)){e.preventDefault();sound.cue('cancel');look(false)}
    return;
  }
  if(e.defaultPrevented||e.isComposing||document.querySelector('dialog[open]'))return;
  if(e.target.matches('input,select')&&!(e.target.id==='catalog-query'&&e.key==='Escape'))return;
  if(e.key==='Escape'&&scene!=='home'){e.preventDefault();sound.cue('cancel');back();return}
  if(scene==='skins'||catalogScenes.has(scene))return;
  if(scene==='donors'&&!typing)return;
  if(e.key==='ArrowUp'||e.key==='ArrowDown'||(scene==='commissions'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))){
    e.preventDefault();
    moveMenu(e.key);
  }else if((e.key==='Enter'||e.key===' ')&&!e.target.closest('button,a')){
    e.preventDefault();
    if(!e.repeat)confirmChoice();
  }
});
window.addEventListener('popstate',e=>{
  trail=e.state?.trail||[];
  if(document.body.classList.contains('scenery'))look(false);
  if(started)route(true);
});
trail=history.state?.trail||[];
localize();
watchDownloads(data=>{
  if(stats?.count===data.count&&!!stats.stale===!!data.stale)return;
  stats=data;
  scenes.home.text=welcome(lang,stats);
  showDownloads();
});
await Promise.race([village,new Promise(done=>setTimeout(done,950))]);
document.body.classList.remove('opening');
$('#language').disabled=false;
if(!started)route();
