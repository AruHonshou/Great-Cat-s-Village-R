import {INDEX_SHA256} from './mod-index.js';

const LOCK='neco.pack.local', CACHE=LOCK+'.result.', TTL=2*60*60*1000;
const valid=id=>/^[a-f0-9]{32}$/.test(id);
const validIds=ids=>Array.isArray(ids)&&ids.length>0&&ids.length<=205&&ids.every(i=>/^\d{3}$/.test(i));
const fingerprint=ids=>INDEX_SHA256+':'+[...ids].sort().join(',');
function save(ids){
  try{
    if(ids)sessionStorage.setItem(LOCK,JSON.stringify(ids));
    else sessionStorage.removeItem(LOCK);
  }catch{}
}
export function pending(){
  try{
    const ids=JSON.parse(sessionStorage.getItem(LOCK));
    if(validIds(ids))return ids;
  }catch{}
}
async function remove(root,id){
  if(!valid(id))return;
  try{localStorage.removeItem(CACHE+id)}catch{}
  for(let i=0;i<4;i++){
    try{return await root.removeEntry('neco-'+id,{recursive:true})}
    catch(err){if(err.name==='NotFoundError')return}
    await new Promise(resolve=>setTimeout(resolve,150*(i+1)));
  }
}
async function loadFiles(root,result){
  const dir=await root.getDirectoryHandle('neco-'+result.id);
  const files=[];
  for(const entry of result.files){
    if(!/^(selection\.json|Neco Arc - [0-9a-f]{12}( - Part \d{2} of \d{2})?\.zip)$/.test(entry.name))throw Error('integrity');
    const file=await (await dir.getFileHandle(entry.name)).getFile();
    if(file.size!==entry.bytes)throw Error('integrity');
    files.push({...entry,file});
  }
  return {...result,files};
}
// Under the exclusive build lock, an unfinished folder belongs to a closed tab.
async function collect(root,key){
  let hit;
  const expired=[];
  for await(const [name,dir] of root.entries()){
    if(dir.kind!=='directory'||!/^neco-[a-f0-9]{32}$/.test(name))continue;
    const id=name.slice(5);
    try{
      const item=JSON.parse(localStorage.getItem(CACHE+id));
      if(item?.result?.id===id&&item.until>Date.now()){
        if(item.key===key)hit=await loadFiles(root,item.result);
        continue;
      }
    }catch{}
    expired.push(id);
  }
  for(const id of expired)await remove(root,id);
  return hit;
}
export function cleanup(){
  if(navigator.locks&&navigator.storage?.getDirectory)
    navigator.locks.request(LOCK,{ifAvailable:true},async lock=>{
      if(lock)await collect(await navigator.storage.getDirectory());
    }).catch(()=>{});
}
function run(id,ids,signal,update){
  const base=new URL(window.NECO_SITE_CONFIG?.packBase||'./catalog-downloads/',document.baseURI).href;
  const worker=new Worker(new URL('./browser-worker.js',import.meta.url),{type:'module'});
  return new Promise((resolve,reject)=>{
    signal.onabort=()=>reject(signal.reason);
    worker.onerror=()=>reject(Error('source'));
    worker.onmessage=({data})=>{
      if(data.state==='running')update(data);
      else if(data.state==='ready'&&data.id===id)resolve(data);
      else reject(Error(data.error||'integrity'));
    };
    worker.postMessage({id,ids,base});
  }).finally(()=>{signal.onabort=null;worker.terminate()});
}
export async function prepare(ids,signal,update){
  if(!validIds(ids))throw Error('invalid_selection');
  if(!navigator.storage?.getDirectory||!navigator.locks||!window.Worker||
    !window.CompressionStream||!window.DecompressionStream||!window.WebAssembly)throw Error('unsupported');
  save(ids);
  return navigator.locks.request(LOCK,{signal},async()=>{
    let root;
    try{root=await navigator.storage.getDirectory()}catch{throw Error('unsupported')}
    const key=fingerprint(ids);
    const cached=await collect(root,key);
    signal.throwIfAborted();
    if(cached)return cached;
    update({state:'running',stage:1,progress:0});
    const id=crypto.randomUUID().replaceAll('-','');
    try{
      const result=await run(id,ids,signal,update);
      const ready=await loadFiles(root,result);
      signal.throwIfAborted();
      try{localStorage.setItem(CACHE+id,JSON.stringify({key,until:Date.now()+TTL,result}))}catch{}
      return ready;
    }catch(error){
      await remove(root,id);
      throw error;
    }
  });
}
export function forget(){save(null)}
