"""Prepare portable meshopt GLBs for the selector, without rig simplification."""
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import struct
import subprocess
import sys

from PIL import Image
from texture_fixes import fixes

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / '.work'
OUT = ROOT / 'site/assets/dances'
PACK = ROOT / 'node_modules/gltfpack/cli.js'
if not PACK.exists():
    PACK = WORK / 'node_modules/gltfpack/cli.js'


def linear(c):
    c /= 255
    return c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4


def prepare(hero):
    folder = WORK / 'imports' / hero
    with (WORK / 'raw' / (hero+'.glb')).open('rb') as source:
        g = json.loads(source.read(struct.unpack_from('<I', source.read(20), 12)[0]))
        length, block = struct.unpack('<I4s', source.read(8))
        assert block == b'BIN\x00'
        (folder / 'scene.bin').write_bytes(source.read(length))
    if hero in ['Dynamo','Rem','Paradox']:
        for node in g['nodes']:
            if node.get('mesh',0) != 0:
                del node['mesh']
                node.pop('skin',None)
    if hero == 'Baba':
        g['animations'] = [a for a in g['animations'] if a['name']=='rumba']
    assert len(g['animations']) == 1, (hero, 'unexpected animation count')
    clip = g['animations'][0]
    for m in g['meshes']:
        for p in m['primitives']:
            p['attributes']={k:v for k,v in p['attributes'].items() if k in
                             ('POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0')}
    # Uniform swatches become linear RGB. Keep painted maps at their original resolution.
    images, textures = [], []
    patches = fixes(hero,g)
    for index,m in enumerate(g['materials']):
        pbr=m['pbrMetallicRoughness']
        image_id=g['textures'][pbr['baseColorTexture']['index']]['source']
        path = folder/g['images'][image_id]['uri']
        if index in patches:
            path = folder / f'patch-{index}.png'
            path.write_bytes(patches[index])
        with Image.open(path) as im:
            if max(im.size)<=16 and len(im.getcolors(256) or [])==1:
                pbr.pop('baseColorTexture')
                pbr['baseColorFactor']=[linear(c) for c in im.getpixel((0,0))[:3]]+[1]
            else:
                pbr['baseColorTexture']={'index': len(textures)}
                textures.append({'source': len(images)})
                images.append({'uri': path.name})
        pbr['metallicFactor']=0
        pbr['roughnessFactor']=.89
        for key in ['extras','normalTexture','occlusionTexture','emissiveTexture','emissiveFactor']:
            m.pop(key,None)
    g['images'],g['textures']=images,textures
    g.pop('samplers',None)
    g['buffers'][0]['uri']='scene.bin'
    (folder/'scene.gltf').write_text(json.dumps(g), encoding='utf-8')
    dest = OUT / (re.sub('[^a-z0-9]+','-',hero.lower())+'.glb')
    subprocess.run(['node',PACK,'-i','scene.gltf','-o',dest,'-cc','-vp','16','-vt','14',
                    '-vn','10','-ar','16','-at','20','-af','0'], cwd=folder,check=True)
    with dest.open('rb') as f:
        packed=json.loads(f.read(struct.unpack_from('<I',f.read(20),12)[0]))
    for img in packed.get('images',[]):
        assert 'uri' not in img, (dest,img)
    duration = max(g['accessors'][s['input']]['max'][0] for s in clip['samplers'])
    assert packed.get('animations') or duration == 0, (hero, duration)
    print(dest.stem,clip['name'],round(duration,3),len(packed.get('images',[])),dest.stat().st_size,flush=True)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True,parents=True)
    heroes = sys.argv[1:] or list(json.loads((ROOT/'site/skins-portraits.json').read_text(encoding='utf8')))
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(prepare, heroes))
