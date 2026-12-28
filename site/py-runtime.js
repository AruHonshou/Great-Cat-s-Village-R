import {loadPyodide} from './wasm/pyodide.mjs';

export async function startPython(){
  const indexURL=new URL('./wasm/',import.meta.url).href;
  const python=await loadPyodide({indexURL,fullStdLib:false});
  await python.loadPackage(['lz4','zstandard','hashlib']);
  python.runPython('import hashlib, lz4.block, zstandard; hashlib.md5()');
  return python;
}
