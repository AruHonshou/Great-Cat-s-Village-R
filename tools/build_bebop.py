"""Rebuild Bebop's five-person menu performance from the individual ZIP."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from math import cos, radians, sin
from pathlib import Path
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from PIL import Image

from extract_dances import ARCHIVES, WORK
from native_dance import export_glb, read_model
from pack_dances import PACK, linear


# maps/ui/hero_prefabs/bebop.vpk -> default_ents.vents_c
# Source X, Y, yaw in degrees and uniform scale. All five origins are at Z=0.
CAST = {
    'neco': (39.6, -5.6, -8, 1.20),
    'chaos': (-72.0, -109.0, 2, 1.04),
    'bubbles': (-12.7, -54.0, -3, 1.05),
    'destiny': (2.8, 55.7, -13, 1.05),
    'evolution': (-39.0, 124.7, -18, 1.04),
}


def export_actor(directory, role, cli):
    # Source 2 materials from different skins use the same image filenames.
    folder = directory / role
    folder.mkdir()
    actor = f'models/neco_bebop_r131/{role}/actor.vmdl_c'
    glb = folder / 'actor.glb'
    data = export_glb('Bebop', actor, directory / 'hero_dir.vpk', glb, cli)
    with glb.open('rb') as stream:
        stream.seek(struct.unpack_from('<I', stream.read(20), 12)[0], 1)
        size, tag = struct.unpack('<I4s', stream.read(8))
        if tag != b'BIN\x00' or size != data['buffers'][0]['byteLength']:
            raise ValueError(f'Unexpected buffer in {role}')
        (folder / 'actor.bin').write_bytes(stream.read(size))
    data['buffers'][0]['uri'] = f'{role}/actor.bin'
    return data


def add_actor(directory, result, role, data, textures):
    offset = {key: len(result[key]) for key in
              ('buffers', 'bufferViews', 'accessors', 'materials', 'meshes', 'skins', 'nodes')}
    for view in data['bufferViews']:
        view['buffer'] += offset['buffers']
    for accessor in data['accessors']:
        accessor['bufferView'] += offset['bufferViews']

    for mat in data['materials']:
        pbr = mat['pbrMetallicRoughness']
        image = data['textures'][pbr['baseColorTexture']['index']]['source']
        uri = role + '/' + data['images'][image]['uri']
        path = directory / uri
        with Image.open(path) as img:
            if max(img.size) <= 16 and len(img.getcolors(256) or []) == 1:
                pbr.pop('baseColorTexture')
                pbr['baseColorFactor'] = [linear(v) for v in img.getpixel((0, 0))[:3]] + [1]
            else:
                digest = sha256(path.read_bytes()).digest()
                if digest not in textures:
                    textures[digest] = len(result['textures'])
                    result['textures'].append({'source': len(result['images'])})
                    result['images'].append({'uri': uri})
                pbr['baseColorTexture'] = {'index': textures[digest]}
        pbr.update(metallicFactor=0, roughnessFactor=.89)
        for key in ('extras', 'normalTexture', 'occlusionTexture', 'emissiveTexture', 'emissiveFactor'):
            mat.pop(key, None)

    for mesh in data['meshes']:
        for prim in mesh['primitives']:
            prim['material'] += offset['materials']
            prim['indices'] += offset['accessors']
            prim['attributes'] = {k: v + offset['accessors'] for k, v in prim['attributes'].items()
                                  if k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')}
    for skin in data['skins']:
        skin['inverseBindMatrices'] += offset['accessors']
        skin['joints'] = [j + offset['nodes'] for j in skin['joints']]
        if 'skeleton' in skin:
            skin['skeleton'] += offset['nodes']
    for node in data['nodes']:
        node['name'] = role + '_' + node['name']
        if 'children' in node:
            node['children'] = [j + offset['nodes'] for j in node['children']]
        if 'mesh' in node:
            node['mesh'] += offset['meshes']
            node['skin'] += offset['skins']

    # Combine the original simultaneous tracks into one AnimationMixer action.
    clip, = data['animations']
    group = result['animations'][0]
    start = len(group['samplers'])
    duration = max(data['accessors'][s['input']]['max'][0] for s in clip['samplers'])
    if clip['name'] != 'gangnam' or abs(duration - 371 / 30) > .001:
        raise ValueError(f'Unexpected clip for {role}')
    for channel in clip['channels']:
        channel['sampler'] += start
        channel['target']['node'] += offset['nodes']
    for sampler in clip['samplers']:
        sampler['input'] += offset['accessors']
        sampler['output'] += offset['accessors']
    group['channels'].extend(clip['channels'])
    group['samplers'].extend(clip['samplers'])
    for key in offset:
        result[key].extend(data[key])

    x, y, yaw, scale = CAST[role]
    half = radians(yaw) / 2
    result['scenes'][0]['nodes'].append(len(result['nodes']))
    result['nodes'].append({
        'name': role,
        'translation': [y * .0254, 0, x * .0254],
        'rotation': [0, sin(half), 0, cos(half)],
        'scale': [scale] * 3,
        'children': [j + offset['nodes'] for j in data['scenes'][0]['nodes']],
    })


def build(directory, archives, cli, output):
    archive, = (archives / 'Bebop').glob('* (Big Model).zip')
    with ZipFile(archive) as z:
        entry, = [p for p in z.namelist() if p.endswith('_dir.vpk')]
        with z.open(entry) as src, (directory / 'hero_dir.vpk').open('wb') as dst:
            shutil.copyfileobj(src, dst)
    scene = {key: [] for key in ('buffers', 'bufferViews', 'accessors', 'materials', 'meshes',
                                 'skins', 'nodes', 'images', 'textures')}
    scene.update(asset={'version': '2.0'}, scenes=[{'nodes': []}], scene=0,
                 animations=[{'name': 'gangnam', 'channels': [], 'samplers': []}])
    textures = {}
    with ThreadPoolExecutor(max_workers=2) as pool:
        actors = pool.map(lambda role: export_actor(directory, role, cli), CAST)
        for role, data in zip(CAST, actors):
            add_actor(directory, scene, role, data, textures)
    (directory / 'group.gltf').write_text(json.dumps(scene), encoding='utf-8')
    packed = directory / 'group.glb'
    subprocess.run(['node', PACK, '-i', 'group.gltf', '-o', packed, '-cc', '-vp', '16',
                    '-vt', '14', '-vn', '10', '-ar', '16', '-at', '20', '-af', '0'],
                   check=True, cwd=directory)
    data = read_model(packed)
    if (len(data['skins']) != len(CAST) or len(data['animations']) != 1
            or any('uri' in item for item in data['images'])):
        raise ValueError('Incomplete group')
    output.parent.mkdir(exist_ok=True, parents=True)
    shutil.copyfile(packed, output)
    print(output, len(CAST), 'actors,', output.stat().st_size, 'bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archives', type=Path, default=ARCHIVES)
    parser.add_argument('--cli', type=Path, default=WORK / 's2v/Source2Viewer-CLI.exe')
    parser.add_argument('--output', type=Path, default=WORK / 'bebop-group.glb')
    args = parser.parse_args()
    with TemporaryDirectory(dir=WORK) as temp:
        build(Path(temp), args.archives, args.cli.resolve(), args.output)
