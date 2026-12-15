// Keep addresses out of the public list, even if a provider includes one in the display name.
export function publicName(raw,lang){
  const alias=String(raw??'')
    .replace(/[^\s()<>[\]]+@[^\s()<>[\]]+/g,'')
    .replace(/\(\s*\)|\[\s*\]|<\s*>/g,'')
    .trim();
  return alias || (lang==='es'?'Anónimo':'Anonymous');
}

export function supporterBoard(panel) {
  const $=q=>panel.querySelector(q);
  const currency=$('#currency'),list=$('#ranking'),status=$('#ranking-status');
  const count=$('#summary span'),total=$('#summary strong');
  let lang,request,timer,code='USD';
  const t=(es,en)=>lang==='es'?es:en;

  function message(value){
    status.textContent=value;
    status.hidden=!value;
    list.hidden=!!value;
  }
  function field(tag,value){
    const element=document.createElement(tag);
    element.textContent=value;
    return element;
  }
  function currencies(codes){
    if(codes.length===1){
      currency.replaceChildren(t('Aportes en ','Amounts in '),field('strong',code));
      return;
    }
    if(codes.join()!==Array.from(currency.children,b=>b.value).join()){
      currency.replaceChildren(...codes.map(value=>{
        const button=field('button',value);
        button.value=value;
        button.onclick=()=>{
          if(value===code)return;
          code=value;
          currencies(codes);
          load();
        };
        return button;
      }));
    }
    for(const button of currency.children)button.setAttribute('aria-pressed',button.value===code);
  }
  function render(data,refresh){
    const money=new Intl.NumberFormat(lang,{style:'currency',currency:code,currencyDisplay:'narrowSymbol'});
    currencies([...new Set(['USD',code,...data.currencies])]);
    const rows=data.donors.map((donor,index)=>{
      const item=document.createElement('li');
      const rank=field('span',String(index+1).padStart(2,'0'));
      rank.className='rank';
      const identity=document.createElement('div');
      identity.append(field('bdi',publicName(donor.name,lang)),
        field('small',donor.provider==='kofi'?'Ko-fi':'Buy Me a Coffee'));
      item.append(rank,identity,field('strong',money.format(donor.amount/100)));
      return item;
    });
    const scroll=refresh?list.scrollTop:0;
    list.replaceChildren(...rows);
    message(rows.length?'':t('Aún no hay aportes públicos en esta moneda.','No public contributions in this currency yet.'));
    list.scrollTop=scroll;
    const sum=data.donors.reduce((n,d)=>n+d.amount,0);
    const supporters=rows.length===1?t('donador','supporter'):t('donadores','supporters');
    count.textContent=rows.length+' '+supporters;
    total.textContent=`Total  ${money.format(sum/100)}`;
  }
  async function load(refresh=false) {
    if(panel.hidden||(refresh&&document.hidden))return;
    request?.abort();
    const current=request=new AbortController();
    if(!refresh){
      message(t('Cargando aportes…','Loading contributions…'));
      count.textContent=total.textContent='';
    }
    const timeout=setTimeout(()=>current.abort(),10000);
    try{
      const response=await fetch(window.necoApi.url('/api/donors?currency='+encodeURIComponent(code)),
        {signal:current.signal,cache:'no-store'});
      if(!response.ok)throw Error('Supporters unavailable');
      const data=await response.json();
      if(current===request)render(data,refresh);
    }catch{
      if(current===request&&(!refresh||list.hidden)){
        message(t('No se pudo cargar la lista. Se volverá a intentar en un minuto.',
          'The list could not be loaded. Retrying in one minute.'));
      }
    }finally{clearTimeout(timeout)}
  }
  function hide(){
    clearInterval(timer);
    request?.abort();
    request=null;
    panel.hidden=true;
  }
  function show(language){
    lang=language;
    $('#ranking-heading').textContent=t('Donadores','Supporters');
    currencies([code]);
    panel.hidden=false;
    load();
    timer=setInterval(()=>load(true),60000);
  }
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&!panel.hidden)load(!list.hidden);
  });
  return {show,hide};
}
