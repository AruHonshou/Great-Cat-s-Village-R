// Streaming ZIP32 I/O in the dedicated builder worker. No multi-GB ArrayBuffers.
const MAX=1572864000, BLOCK=1024*1024;
const utf8=new TextEncoder();
export function check(ok,code='integrity'){
  if(!ok)throw Error(code);
}
export function read(handle,at,n){
  const out=new Uint8Array(n);
  check(!n||handle.read(out,{at})===n);
  return out;
}
export function write(handle,at,bytes){
  check(!bytes.length||handle.write(bytes,{at})===bytes.length,'storage');
}
export function stream(file,at,n){
  return new ReadableStream({
    pull(c){
      if(!n)return c.close();
      const size=Math.min(BLOCK,n);
      c.enqueue(read(file,at,size));
      at+=size;n-=size;
    }
  });
}
export async function consume(source,writeChunk){
  const reader=source.getReader();
  let offset=0;
  // Inflaters can emit thousands of small chunks. Buffer adjacent writes.
  const slab=new Uint8Array(BLOCK);
  let pending=0;
  function flush(){
    if(!pending)return;
    writeChunk(slab.subarray(0,pending),offset);
    offset+=pending;pending=0;
  }
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      if(value.length>=BLOCK){
        flush();
        writeChunk(value,offset);offset+=value.length;continue;
      }
      if(pending+value.length>BLOCK)flush();
      slab.set(value,pending);pending+=value.length;
    }
    flush();
    return offset;
  }finally{reader.releaseLock()}
}
export async function fetchSource(url,mod,file,hash,progress){
  for(let attempt=0;;attempt++){
    try{return await download(url,mod,file,hash,progress)}
    catch(error){
      if(error.message!=='retry'&&error.name!=='TypeError'&&error.name!=='NetworkError')throw error;
      if(attempt>=2)throw Error('source');
      await new Promise(r=>setTimeout(r,1000*2**attempt));
    }
  }
}
async function download(url,mod,file,hash,progress){
  const res=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(res.status===408||res.status===429||res.status>=500){
    await res.body?.cancel();
    throw Error('retry');
  }
  check(res.ok&&res.body,'source');
  const header=Number(res.headers.get('Content-Length'));
  check(!header||header===mod.size,'source');
  file.truncate(0);
  hash.init();
  const size=await consume(res.body,(chunk,at)=>{
    check(at+chunk.length<=mod.size);
    hash.update(chunk);
    write(file,at,chunk);
    progress(at+chunk.length);
  });
  check(size===mod.size&&hash.digest()===mod.sha256);
}
export async function unpackRecord(source,[start,packed,method,size,expected],dest,crc){
  check(start+packed<=source.getSize());
  dest.truncate(0);
  crc.init();
  const bytes=stream(source,start,packed);
  const n=await consume(method===8?bytes.pipeThrough(new DecompressionStream('deflate-raw')):bytes,(chunk,at)=>{
    check(at+chunk.length<=size);
    crc.update(chunk);write(dest,at,chunk);
  });
  check(n===size&&parseInt(crc.digest(),16)===expected);
}
function fields(...pairs){
  const out=new Uint8Array(pairs.reduce((sum,[size])=>sum+size,0));
  const view=new DataView(out.buffer);
  let at=0;
  for(const [width,n] of pairs){
    if(width===4)view.setUint32(at,n,true);else view.setUint16(at,n,true);
    at+=width;
  }
  return out;
}
function zipHeader(rec,central=false){
  const common=[[2,20],[2,0x800],[2,rec.method],[2,0],[2,33],[4,rec.crc],
    [4,rec.packed],[4,rec.size],[2,rec.name.length],[2,0]];
  const header=central?fields([4,0x02014b50],[2,20],...common,[2,0],[2,0],[2,0],[4,0],[4,rec.start]):
    fields([4,0x04034b50],...common);
  const out=new Uint8Array(header.length+rec.name.length);
  out.set(header);out.set(rec.name,header.length);
  return out;
}
export async function zipPart(output,input,vpk,readme,selection,crc,progress){
  output.truncate(0);
  let offset=0;
  function append(bytes){
    write(output,offset,bytes);
    offset+=bytes.length;
    check(offset<MAX,'limit');
  }
  const first={name:utf8.encode('game/citadel/addons/'+vpk.name),start:0,crc:vpk.crc,
    size:vpk.bytes,method:8,packed:0};
  const rows=[first];
  append(zipHeader(first));
  first.at=offset;
  const compressed=stream(input,0,vpk.bytes).pipeThrough(new TransformStream({
    transform(chunk,c){progress(chunk.length);c.enqueue(chunk)}
  })).pipeThrough(new CompressionStream('deflate-raw'));
  first.packed=await consume(compressed,append);
  write(output,0,zipHeader(first));
  for(const [name,payload] of [['README.txt',readme],['selection.json',selection]]){
    const data=utf8.encode(payload);
    const rec={name:utf8.encode(name),start:offset,crc:parseInt(crc.init().update(data).digest(),16),
      size:data.length,method:0,packed:data.length,data};
    rows.push(rec);
    append(zipHeader(rec));rec.at=offset;append(data);
  }
  const start=offset;
  for(const row of rows)append(zipHeader(row,true));
  append(fields([4,0x06054b50],[2,0],[2,0],[2,rows.length],[2,rows.length],[4,offset-start],[4,start],[2,0]));
  output.flush();
  check(output.getSize()===offset);
  return {rows,bytes:offset,vpk};
}
export async function verifyPart(output,{rows,bytes,vpk},hash,progress){
  let central=rows.at(-1).at+rows.at(-1).size;
  function match(at,expected){
    const actual=read(output,at,expected.length);
    check(expected.every((v,i)=>v===actual[i]));
  }
  const start=central;
  for(const row of rows){
    match(row.start,zipHeader(row));
    if(row.data)match(row.at,row.data);
    const header=zipHeader(row,true);
    match(central,header);central+=header.length;
  }
  match(central,fields([4,0x06054b50],[2,0],[2,0],[2,rows.length],[2,rows.length],[4,central-start],[4,start],[2,0]));
  const payload=stream(output,rows[0].at,rows[0].packed).pipeThrough(new DecompressionStream('deflate-raw'));
  hash.init();
  const size=await consume(payload,(chunk,at)=>{
    check(at+chunk.length<=vpk.bytes);
    hash.update(chunk);progress(chunk.length);
  });
  check(size===vpk.bytes&&hash.digest()===vpk.sha256);
  hash.init();
  for(let at=0;at<bytes;at+=BLOCK)hash.update(read(output,at,Math.min(BLOCK,bytes-at)));
  return hash.digest();
}
