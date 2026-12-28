import {createSHA256,createCRC32,createMD5} from './wasm/hash.mjs';
import {INDEX_SHA256} from './mod-index.js';
import {check,read,write,fetchSource,unpackRecord,zipPart,verifyPart} from './browser-io.js';
import {splitVpk,writeVpk} from './browser-vpk.js';
import {Collection} from './selection.js';

const enc=new TextEncoder(),CHUNK=1024*1024;
const pad=n=>String(n).padStart(2,'0');
const edges=[0,0,1,33,35,56,71,91,100];
const mapKeys=['maps/dl_hideout.vpk','maps/dl_midtown.vpk'];
const ratio=(stage,n)=>Math.floor(edges[stage]+(edges[stage+1]-edges[stage])*n);
let last='';
function show(stage,fraction=0){
  const progress=Math.min(99,ratio(stage,fraction));
  const key=stage+'-'+progress;
  if(last!==key)postMessage({state:'running',stage,progress});
  last=key;
}
async function getIndex(){
  const res=await fetch(new URL('./mod-index.bin',import.meta.url));
  check(res.ok,'source');
  const buf=await res.arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',buf);
  check([...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('')===INDEX_SHA256);
  const raw=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(raw).json();
}
function plan(mods){
  const index=new Map(),byTask=new Map(),names=new Map(),mixed=new Map(),maps=new Map();
  for(const [key,mod] of mods){
    for(const record of mod.records){
      for(const [name,crc,at,size] of record[5]){
        const k=name.toLowerCase();
        if(!index.has(k))index.set(k,[]);
        index.get(k).push({key,record,name,crc,at,size});
      }
      record.length=5;
    }
  }
  for(const [k,versions] of index){
    const first=versions[0];
    names.set(k,first.name);
    const diff=versions.some(v=>v.crc!==first.crc||v.size!==first.size);
    if(diff&&mapKeys.includes(k)){
      const anchor=k===mapKeys[1]?'scene_palette':mods.has('scene_classic')?'scene_classic':'scene_christmas';
      maps.set(k,versions.find(v=>v.key===anchor)||first);
      continue;
    }
    for(const v of diff?versions:[first]){
      if(!byTask.has(v.record))byTask.set(v.record,[]);
      byTask.get(v.record).push(v);
      if(diff)v.conflict=k;
    }
  }
  const owned=[];
  for(const group of byTask.values()){
    group.sort((a,b)=>a.at-b.at);
    for(const v of group){
      if(!v.conflict){owned.push(v);continue}
      if(!mixed.has(v.conflict))mixed.set(v.conflict,new Map());
      mixed.get(v.conflict).set(v.key,v);
    }
  }
  for(const v of maps.values()){
    if(!byTask.has(v.record))byTask.set(v.record,[]);
    byTask.get(v.record).push(v);
    v.map=true;
  }
  return {names,owned,byTask,mixed,maps};
}
async function build({id,ids,base}){
  check(typeof FileSystemFileHandle!=='undefined'&&FileSystemFileHandle.prototype.createSyncAccessHandle,'unsupported');
  try{new CompressionStream('deflate-raw');new DecompressionStream('deflate-raw')}catch{throw Error('unsupported')}
  check(/^[0-9a-f]{32}$/.test(id),'invalid_selection');
  const prefix=new URL(base,location.href);
  check(prefix.origin===location.origin||prefix.protocol==='https:','source');
  show(1);
  const [{items},db,sha256,crc32,md5]=await Promise.all([
    fetch(new URL('./neco-arc-catalog.json',import.meta.url)).then(r=>r.json()),
    getIndex(),createSHA256(),createCRC32(),createMD5()
  ]);
  const chosen=new Collection(items);
  check(Array.isArray(ids)&&ids.length&&ids.length<=205,'invalid_selection');
  for(const i of ids)check(chosen.byId.has(i)&&!chosen.add(i).length,'incompatible');
  const mods=new Map(Object.entries(db).filter(([,v])=>chosen.ids.has(v.id)));
  check(mods.size===ids.length,'invalid_selection');
  for(const k of Object.keys(db))delete db[k];
  const keys=[...mods.keys()];
  const total=[...mods.values()].reduce((n,x)=>n+x.size,0);
  const {names,owned,byTask,mixed,maps}=plan(mods);
  const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('neco-'+id,{create:true});
  const handles=new Map();
  async function open(name){
    const fh=await dir.getFileHandle(name,{create:true});
    const file=await fh.createSyncAccessHandle();
    handles.set(name,file);
    return file;
  }
  async function close(name,drop=false){
    handles.get(name)?.close();handles.delete(name);
    if(drop)await dir.removeEntry(name);
  }
  let mixer;
  try{
    const source=await open('source'),member=await open('member'),data=await open('data');
    const digests=new Map();
    const toolkit={sha256,crc32,md5};
    let end=0;
    function put(row,file,at,size){
      // Only distinct payloads occupy disk space. A nested map can exceed 1 GB.
      const start=end;
      sha256.init();crc32.init();
      const buffer=new Uint8Array(Math.min(size,CHUNK));
      for(let pos=0;pos<size;pos+=CHUNK){
        const chunk=buffer.subarray(0,Math.min(CHUNK,size-pos));
        check(file.read(chunk,{at:at+pos})===chunk.length);
        sha256.update(chunk);crc32.update(chunk);
        if(size>CHUNK)write(data,start+pos,chunk);
      }
      const digest=sha256.digest(),crc=parseInt(crc32.digest(),16);
      check(row.crc===undefined||row.crc===crc);
      if(!digests.has(digest)){
        if(size<=CHUNK)write(data,start,buffer);
        digests.set(digest,start);
        end+=size;
      }
      Object.assign(row,{size,crc,digest,offset:digests.get(digest)});
    }
    function insert(name,bytes){
      const digest=sha256.init().update(bytes).digest();
      if(!digests.has(digest)){
        write(data,end,bytes);digests.set(digest,end);
        end+=bytes.length;
      }
      owned.push({name,crc:parseInt(crc32.init().update(bytes).digest(),16),
        size:bytes.length,digest,offset:digests.get(digest)});
    }
    let done=0;
    show(2);
    for(const mod of mods.values()){
      let received=0;
      await fetchSource(new URL(mod.id,prefix),mod,source,sha256,n=>{
        received=Math.max(n,received);
        show(2,(done+received*.5)/total);
      });
      for(const record of mod.records){
        const rows=byTask.get(record);
        if(!rows)continue;
        await unpackRecord(source,record,member,crc32);
        const identical=new Map();
        for(const row of rows){
          const alias=row.at+':'+row.size+':'+row.crc;
          if(row.conflict){
            row.bytes=read(member,row.at,row.size);
            check(parseInt(crc32.init().update(row.bytes).digest(),16)===row.crc);
          }else if(identical.has(alias)){
            const other=identical.get(alias);
            row.digest=other.digest;row.offset=other.offset;
          }else{
            put(row,member,row.at,row.size);
            identical.set(alias,row);
          }
          delete row.record;
        }
        byTask.delete(record);
      }
      done+=mod.size;show(2,done/total);
    }
    await close('source',true);
    await close('member',true);
    show(3);
    const count=mixed.size+maps.size;
    const {createMixer}=await import('./localmix.js');
    mixer=await createMixer(async()=> (await import('./py-runtime.js')).startPython(),keys,count);
    const extra=mixer?await mixer.extra():new Map();
    for(const [name,bytes] of extra){
      check(!names.has(name.toLowerCase()));
      insert(name,bytes);
    }
    const supplements=[...extra.keys()].sort();
    extra.clear();
    show(4);
    let i=0;
    for(const [k,versions] of mixed){
      insert(names.get(k),await mixer.mix(k,new Map([...versions].map(([key,v])=>[key,v.bytes]))));
      show(4,++i/count);
    }
    for(const k of mapKeys){
      const v=maps.get(k);
      if(!v)continue;
      const result=await open('map');
      const out={write:(p,b)=>write(result,p,b),read:(p,n)=>read(result,p,n)};
      const input={size:v.size,read:(p,n)=>{check(p>=0&&p+n<=v.size);return read(data,v.offset+p,n)}};
      const size=await mixer.map(k,new Map([[v.key,input]]),out);
      check(size===result.getSize());
      const row={name:names.get(k)};
      put(row,result,0,size);owned.push(row);
      await close('map',true);
      show(4,++i/count);
    }
    mixer?.close();mixer=null;
    check(owned.length===names.size+supplements.length);
    const report={selection:keys,paths:owned.length,unique_blobs:new Set(owned.map(v=>v.digest)).size,
      supplements,merged:[...mixed.keys(),...maps.keys()].sort(),files:[]};
    names.clear();mixed.clear();maps.clear();
    data.flush();
    show(5);
    const parts=splitVpk(owned);
    owned.length=0;
    const bytesTotal=parts.reduce((n,p)=>n+p.size,0);
    done=0;
    const vpks=[];
    for(const part of parts){
      const file=await open(part.name);
      vpks.push(writeVpk(part,data,file,toolkit,p=>show(5,(done+part.size*p)/bytesTotal)));
      await close(part.name);
      done+=part.size;
    }
    await close('data',true);
    show(6);
    const manifest=JSON.stringify({selection:keys},null,1);
    const label='Neco Arc - '+sha256.init().update(enc.encode(manifest)).digest().slice(0,12);
    const packages=[];
    const files=[];
    done=0;
    for(const [n,vpk] of vpks.entries()){
      const title=label+(vpks.length>1?' - Part '+pad(n+1)+' of '+pad(vpks.length):'');
      const name=title+'.zip';
      const instructions=[title,'Deadlock 6965 | '+keys.length+' modules | Part '+(n+1)+' of '+vpks.length,'',
        'Close Deadlock. Disable overlapping mods and earlier versions.',
        'Install all parts of this build together. Never mix different builds.',
        'Back up existing files first. Do not overwrite unrelated mods.',
        'Extract each game folder into your Deadlock folder, preserving game/citadel/addons/.',
        'To uninstall, remove only the VPK files included in this collection.',
        'Keep selection.json to edit your choices later.','','Included modules','----------------',
        ...keys.map(key=>chosen.byKey.get(key).title),''].join('\r\n');
      const entry=await zipPart(await open(name),await open(vpk.name),vpk,instructions,manifest,crc32,
        n=>show(6,(done+=n)/bytesTotal));
      await close(vpk.name,true);
      await close(name);
      packages.push({name,entry});
    }
    show(7);
    done=0;
    for(const {name,entry} of packages){
      const hash=await verifyPart(await open(name),entry,sha256,n=>show(7,(done+=n)/bytesTotal));
      await close(name);
      files.push({name,bytes:entry.bytes,sha256:hash});
      report.files.push({file:name,bytes:entry.bytes,sha256:hash,vpk:entry.vpk.name,
        vpk_bytes:entry.vpk.bytes,vpk_sha256:entry.vpk.sha256});
    }
    const bytes=enc.encode(JSON.stringify(report,null,2));
    const meta=await open('selection.json');
    meta.truncate(0);write(meta,0,bytes);
    await close('selection.json');
    files.push({name:'selection.json',bytes:bytes.length,sha256:sha256.init().update(bytes).digest()});
    postMessage({id,state:'ready',stage:8,progress:100,files,paths:report.paths});
  }finally{
    for(const handle of handles.values())handle.close();
    mixer?.close();
  }
}
self.onmessage=({data})=>build(data).catch(error=>{
  console.error(error);
  postMessage({state:'failed',error:error.name==='QuotaExceededError'?'storage':error.message});
});
