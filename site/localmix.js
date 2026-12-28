// Resource adaptors for the web worker. Temporary map data stays on disk.
const root='/home/pyodide/neco_mix';
const asset=name=>new URL('./mix/'+name,import.meta.url);
const hex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');

async function read(url){
  const response=await fetch(url,{cache:'no-cache'});
  if(!response.ok)throw Error('mix_missing');
  return response;
}

export async function createMixer(pyodide,ids,conflicts=true){
  const {assets,extras}=await (await read(asset('release.json'))).json();
  const loaded=new Set(), active=new Set(ids);
  const heroes=ids.filter(id=>/^hero_.+_(big|original)$/.test(id)).length===44;
  const objects=extras.some(group=>group.every(id=>active.has(id)));
  if(!conflicts&&!heroes&&!objects)return null;
  if(typeof pyodide==='function')pyodide=await pyodide();
  const selection=JSON.stringify(ids);
  async function load(name){
    if(loaded.has(name))return;
    const data=await (await read(asset(name+'.zip'))).arrayBuffer();
    const expected=assets[name];
    if(data.byteLength!==expected.bytes||hex(await crypto.subtle.digest('SHA-256',data))!==expected.sha256)
      throw Error('mix_integrity');
    pyodide.unpackArchive(data,'zip',{extractDir:root});
    loaded.add(name);
  }
  await load('core');
  pyodide.runPython("import sys\nsys.dont_write_bytecode=True\nsys.path.insert(0,'"+root+"')");
  const bridge=pyodide.pyimport('browser_mix');
  return {
    async extra(){
      const result=new Map();
      if(heroes)await load('heroes');
      if(objects)await load('objects');
      bridge.supplemental(selection,(key,bytes)=>result.set(key,bytes));
      return result;
    },
    async mix(key,versions){
      if(key==='panorama/styles/hud_minimap.vcss_c'||(!key.startsWith('panorama/styles/')&&
         key!=='soundevents/ambience/ambience_hideout.vsndevts_c'))await load('world');
      const value=bridge.combine(selection,key,JSON.stringify([...versions.keys()]),name=>versions.get(name));
      try{return value.toJs()}finally{value.destroy()}
    },
    async map(key,versions,out){
      const city=key==='maps/dl_midtown.vpk';
      if(!city&&key!=='maps/dl_hideout.vpk')throw Error('invalid_map');
      const anchor=city?'scene_palette':active.has('scene_classic')?'scene_classic':'scene_christmas';
      const source=versions.get(anchor)||versions.values().next().value;
      if(!source||!Number.isSafeInteger(source.size)||source.size<28)throw Error('missing_map');
      await load('stock');
      await load(city?'city':'hide');
      return bridge.map_overlay(selection,key,source,out);
    },
    close(){
      bridge.destroy();
    }
  };
}
