// A service contributes one line to the discount, regardless of quantity.
const comboStep=5,discordLimit=2000;
function estimate(services,quantities,lang){
  let count=0,subtotal=0;
  const lines=[],costs=[];
  for(const [id,price,label] of services){
    const qty=quantities.get(id);
    if(!Number.isSafeInteger(qty)||qty<1)continue;
    count+=qty;
    subtotal+=price*qty;
    lines.push([qty+' × '+label,'$'+price*qty]);
  }
  const discount=comboStep*Math.max(0,lines.length-1),total=subtotal-discount;
  if(discount){
    costs.push(['Subtotal','$'+subtotal],[lang==='es'?'Descuento por combo':'Bundle discount','−$'+discount]);
  }
  costs.push([lang==='es'?'Total estimado':'Estimated total','$'+total+' USD']);
  return {count,subtotal,discount,total,lines,costs};
}

export function commissionSummary(services,quantities,lang,details=''){
  const {lines,costs,...summary}=estimate(services,quantities,lang);
  const es=lang==='es';
  const greeting=es?'¡Hola, AruHonshou! Me gustaría pedirte este encargo para Deadlock.':
    'Hi AruHonshou! I’d like to commission the following for Deadlock.';
  const format=([label,price])=>label+' · '+price;
  const text=[greeting,'',...lines.map(format),'',...costs.map(format)];
  if(details.trim())text.push('',es?'Detalles del encargo':'Project details',details.trim());
  return {...summary,message:summary.count?text.join('\n'):''};
}

export function createCommissionBoard(board,contacts,sound){
  const find=selector=>board.querySelector(selector);
  const list=find('ul'),template=find('template'),total=find('output b');
  const review=find('#commission-review'),clear=find('#commission-clear'),note=find('output small');
  const dialog=document.getElementById('commission-request');
  const field=id=>dialog.querySelector('#request-'+id);
  const details=field('details'),manual=field('text'),fallback=field('fallback');
  const copy=field('copy'),discord=field('discord'),limit=field('limit');
  const status=field('feedback').querySelector('span'),profile=field('feedback').querySelector('a');
  // Keep the selection through language changes and back navigation in this tab.
  const quantities=new Map();
  let services,lang,summary,draft;
  const t=(es,en)=>lang==='es'?es:en;

  function update(){
    summary=estimate(services,quantities,lang);
    total.textContent='$'+summary.total+' USD';
    if(summary.discount){
      const savings=document.createElement('span');
      savings.textContent=t('Combo','Bundle')+' −$'+summary.discount;
      note.replaceChildren('Subtotal $'+summary.subtotal+' · ',savings);
    }else{
      note.textContent=t('−$'+comboStep+' por cada tipo de servicio adicional','Save $'+comboStep+' per additional service type');
    }
    review.disabled=clear.disabled=!summary.count;
    for(const row of list.children){
      const [id,price,label,details]=services[row.dataset.index];
      const qty=quantities.get(id)||0;
      const pick=row.querySelector('.commission-pick');
      const units=row.querySelector('.commission-units');
      pick.setAttribute('aria-pressed',String(qty>0));
      pick.setAttribute('aria-label',label+' · $'+price+' USD'+(qty?' × '+qty:''));
      const description=row.querySelector('small');
      description.textContent=qty>1?qty+' × $'+price+' USD':details;
      description.toggleAttribute('data-multiple',qty>1);
      row.querySelector('strong').textContent='$'+(qty||1)*price;
      if(!qty&&units.contains(document.activeElement))pick.focus({preventScroll:true});
      units.hidden=!qty;
      units.querySelector('span').textContent=qty;
    }
  }
  function change(row,step){
    const id=services[row.dataset.index][0],qty=quantities.get(id)||0;
    const next=step?Math.max(0,qty+step):Number(!qty);
    if(next===qty)return;
    if(next)quantities.set(id,next);
    else quantities.delete(id);
    update();
    sound.cue(next>qty?'ok':'cancel');
  }
  list.onclick=event=>{
    const button=event.target.closest('button');
    if(button)change(button.closest('li'),Number(button.dataset.step||0));
  };
  clear.onclick=()=>{
    quantities.clear();
    update();
    sound.cue('cancel');
    find('.commission-pick').focus();
  };
  function renderRows(container,rows){
    container.replaceChildren(...rows.flatMap(([label,price])=>{
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;
      dd.textContent=price;
      return [dt,dd];
    }));
  }
  function refreshDraft(){
    draft=commissionSummary(services,quantities,lang,details.value);
    const over=draft.message.length>discordLimit;
    limit.textContent=(over?t('Acorta el mensaje para Discord','Shorten your Discord message'):t('Mensaje','Message'))
      +' · '+draft.message.length+' / '+discordLimit;
    details.setAttribute('aria-invalid',String(over));
    copy.disabled=discord.disabled=over;
    status.textContent='';
    manual.value='';
    fallback.hidden=profile.hidden=true;
  }
  function openRequest(){
    if(!summary.count||dialog.open)return;
    renderRows(field('lines'),summary.lines);
    renderRows(field('costs'),summary.costs);
    refreshDraft();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  review.onclick=openRequest;
  contacts.addEventListener('click',event=>{
    if(board.hidden||!summary?.count||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    if(event.target.closest('a')?.href!==profile.href)return;
    event.preventDefault();
    openRequest();
  });
  details.oninput=refreshDraft;
  field('edit').onclick=field('close').onclick=()=>dialog.close();
  async function prepare(openDiscord){
    const request=draft;
    const current=()=>dialog.open&&draft===request;
    try{
      await navigator.clipboard.writeText(request.message);
    }catch{
      if(!current())return;
      fallback.hidden=profile.hidden=false;
      manual.value=request.message;
      status.textContent=t('Copia el texto seleccionado y pégalo en el chat.','Copy the selected text and paste it in the chat.');
      manual.focus();
      manual.select();
      manual.scrollTop=0;
      field('feedback').scrollIntoView({block:'nearest'});
      return;
    }
    if(!current())return;
    sound.cue('ok');
    fallback.hidden=true;
    profile.hidden=!openDiscord;
    status.textContent=openDiscord
      ? t('Pedido copiado. Pégalo en el chat y pulsa Enviar.','Request copied. Paste it in the chat and press Send.')
      : t('Pedido copiado.','Request copied.');
    // Only the public profile URL leaves the page. The customer sends the DM.
    if(openDiscord)window.open(profile.href,'_blank','noopener,noreferrer');
  }
  copy.onclick=()=>prepare(false);
  discord.onclick=()=>prepare(true);

  function show(node,language){
    lang=language;
    services=node.services;
    find('#commission-heading').textContent=node.title;
    find('#commission-instruction').textContent=node.instruction;
    list.setAttribute('aria-label',node.currency);
    find('output span').textContent='Total';
    clear.title=t('Borrar selección','Clear selection');
    clear.setAttribute('aria-label',clear.title);
    review.querySelector('span').textContent=t('Preparar pedido','Review request');
    field('title').textContent=t('Tu pedido','Your request');
    field('close').setAttribute('aria-label',t('Cerrar','Close'));
    field('selected').textContent=t('Servicios elegidos','Selected services');
    field('edit').textContent=t('Editar selección','Edit selection');
    dialog.querySelector('[for=request-details]').textContent=t('Cuéntame tu idea','Tell me about your idea');
    details.placeholder=t('¿Qué héroe u objeto quieres cambiar? Describe el resultado que imaginas y añade enlaces de referencia.',
      'Which hero or item do you want to change? Describe what you have in mind and add reference links.');
    field('how').textContent=t('Al elegir Discord se copiará el pedido y se abrirá mi perfil. Pulsa Mensaje, pega el texto y envíalo.',
      'Choosing Discord copies your request and opens my profile. Click Message, paste the text and send it.');
    dialog.querySelector('[for=request-text]').textContent=t('Copia manual','Copy manually');
    copy.querySelector('span').textContent=t('Copiar pedido','Copy request');
    discord.querySelector('span').textContent=t('Enviar por Discord','Send via Discord');
    profile.textContent=t('Abrir Discord','Open Discord');
    profile.href=node.choices.find(item=>item.icon==='discord').href;
    list.replaceChildren(...services.map(([icon,,label],i)=>{
      const row=template.content.firstElementChild.cloneNode(true);
      row.dataset.index=i;
      row.style.setProperty('--n',i);
      row.querySelector('use').setAttribute('href','#icon-'+icon);
      row.querySelector('b').textContent=label;
      row.querySelector('small').id='service-detail-'+icon;
      row.querySelector('.commission-pick').setAttribute('aria-describedby','service-detail-'+icon);
      row.querySelector('[data-step="-1"]').setAttribute('aria-label',t('Quitar uno','Remove one')+' · '+label);
      row.querySelector('[data-step="1"]').setAttribute('aria-label',t('Añadir uno','Add one')+' · '+label);
      return row;
    }));
    update();
  }

  // Vertical navigation moves through the list, actions and contact links.
  // Horizontal navigation on a service adjusts its quantity.
  function navigate(direction){
    const active=document.activeElement;
    const row=list.contains(active)?active.closest('li'):null;
    const picks=[...list.querySelectorAll('.commission-pick')];
    const actions=review.disabled?[]:[review,clear];
    const current=row?row.querySelector('.commission-pick'):active;
    const step=direction==='ArrowLeft'||direction==='ArrowUp'?-1:1;
    const horizontal=direction==='ArrowLeft'||direction==='ArrowRight';
    if(horizontal&&row){change(row,step);return true}
    if(horizontal&&!actions.includes(current))return false;
    const buttons=horizontal?actions:[...picks,...actions,...contacts.children];
    const index=buttons.indexOf(current);
    if(direction==='confirm'){
      if(index<0)picks[0].focus();
      else active.click();
    }else{
      const next=index<0?(step>0?0:buttons.length-1):(index+step+buttons.length)%buttons.length;
      buttons[next].focus();
    }
    return true;
  }
  function navigateDialog(tap){
    if(tap[1])return dialog.close();
    const buttons=[...dialog.querySelectorAll('button:enabled,textarea,a')].filter(el=>el.getClientRects().length);
    const index=buttons.indexOf(document.activeElement);
    if(tap[0])buttons[index]?.click();
    else if(tap[12]||tap[13]||tap[14]||tap[15]){
      const step=tap[12]||tap[14]?-1:1;
      buttons[(index+step+buttons.length)%buttons.length].focus();
    }
  }
  return {show,navigate,navigateDialog,close:()=>dialog.close()};
}
