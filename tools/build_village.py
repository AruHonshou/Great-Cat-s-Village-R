"""Export the Hideout village, including its original 80-second stage animation."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
from zipfile import ZipFile

from PIL import Image

from native_dance import read_model
from pack_dances import PACK, ROOT, WORK


BUILD = WORK / 'village'
RAW = BUILD / 'raw/models'
SOURCE = Path(r'C:\TODO SOBRE MODELADO DEADLOCK\mod completado\COMPLETO') / (
    'Neco Arc - Hideout, Rem Room and Menus.zip')
OUTPUT = ROOT / 'site/assets/village/village.glb'
VILLAGE = 'aru_menu_village_r69'
MOON = 'aru_menu_moon_r69'


def extract(archive, cli):
    package = BUILD / 'hide_dir.vpk'
    with ZipFile(archive) as z:
        entry, = [name for name in z.namelist() if name.endswith('_dir.vpk')]
        with z.open(entry) as source, package.open('wb') as dest:
            shutil.copyfileobj(source, dest)
    with (BUILD / 'export.log').open('wb') as log:
        subprocess.run([cli, '-i', package, '-d', '-f', f'models/{VILLAGE}/,models/{MOON}/',
                        '--gltf_export_format', 'glb', '--gltf_export_materials',
                        '--gltf_export_animations', '-o', RAW.parent],
                       cwd=BUILD, stdout=log, stderr=subprocess.STDOUT, check=True)


def material(scene, glb, folder, source, cache):
    name = source['name']
    for i, item in enumerate(scene['materials']):
        if item['name'] == name:
            return i
    params = source['extras']['vmat']['IntParams']
    if not params.get('F_UNLIT'):
        raise ValueError(f'Unexpected lighting on {name}')
    base = source['pbrMetallicRoughness']['baseColorTexture']['index']
    img = glb['images'][glb['textures'][base]['source']]
    path = folder / img['uri']
    mode = source.get('alphaMode', 'OPAQUE')
    # Opaque Source textures use alpha as a material channel. Discard it to
    # prevent a browser's premultiplied-alpha decoder from losing color.
    channels = 'RGB' if mode == 'OPAQUE' else 'RGBA'
    key = hashlib.sha256(path.read_bytes()).digest(), channels
    if key not in cache:
        i = len(cache)
        cache[key] = i
        uri = f'map_{i}.webp'
        with Image.open(path) as im:
            im.convert(channels).save(BUILD / uri, quality=95, method=5, exact=True)
        scene['images'].append({'uri': uri})
        scene['textures'].append({'extensions': {'EXT_texture_webp': {'source': i}}})
    target = {
        'name': name, 'doubleSided': True, 'alphaMode': mode,
        'pbrMetallicRoughness': {'baseColorTexture': {'index': cache[key]}},
        'extensions': {'KHR_materials_unlit': {}}
    }
    if mode == 'MASK':
        target['alphaCutoff'] = source['alphaCutoff']
    scene['materials'].append(target)
    return len(scene['materials']) - 1


def add_part(scene, part, folder, cache):
    path = folder / 'village.glb'
    data = read_model(path)
    with path.open('rb') as f:
        f.seek(struct.unpack_from('<I', f.read(20), 12)[0], 1)
        size, tag = struct.unpack('<I4s', f.read(8))
        if tag != b'BIN\x00' or size != data['buffers'][0]['byteLength']:
            raise ValueError(f'Unexpected buffer in {part}')
        (BUILD / f'{part}.bin').write_bytes(f.read(size))
    data['buffers'][0]['uri'] = f'{part}.bin'
    offset = {k: len(scene[k]) for k in ('buffers', 'bufferViews', 'accessors', 'nodes', 'meshes', 'skins')}
    for view in data['bufferViews']:
        view['buffer'] += offset['buffers']
    for acc in data['accessors']:
        acc['bufferView'] += offset['bufferViews']
    for mesh in data['meshes']:
        mesh['name'] = part
        for prim in mesh['primitives']:
            prim['material'] = material(scene, data, folder, data['materials'][prim['material']], cache)
            prim['indices'] += offset['accessors']
            prim['attributes'] = {k: i + offset['accessors'] for k, i in prim['attributes'].items()
                                  if k in ('POSITION', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')}
    for skin in data['skins']:
        skin['inverseBindMatrices'] += offset['accessors']
        skin['joints'] = [idx + offset['nodes'] for idx in skin['joints']]
        if 'skeleton' in skin:
            skin['skeleton'] += offset['nodes']
    for i, node in enumerate(data['nodes']):
        node['name'] = f'{part}_{i}'
        if 'children' in node:
            node['children'] = [idx + offset['nodes'] for idx in node['children']]
        if 'mesh' in node:
            node['mesh'] += offset['meshes']
            node['skin'] += offset['skins']
    # The map uses identity transforms and starts all 16 moving props at once.
    if part != 'part_00':
        clip, = data['animations']
        group = scene['animations'][0]
        if clip['name'] != 'idle':
            raise ValueError(f'Unexpected sequence on {part}')
        for channel in clip['channels']:
            # These two props switch between sprite frames stacked 40.6 m
            # apart. Linear interpolation would drag them through the camera.
            if part in ('part_01', 'part_12') and channel['target']['path'] == 'translation':
                clip['samplers'][channel['sampler']]['interpolation'] = 'STEP'
            channel['sampler'] += len(group['samplers'])
            channel['target']['node'] += offset['nodes']
        for sampler in clip['samplers']:
            sampler['input'] += offset['accessors']
            sampler['output'] += offset['accessors']
        group['channels'].extend(clip['channels'])
        group['samplers'].extend(clip['samplers'])
    for key in offset:
        scene[key].extend(data[key])
    scene['scenes'][0]['nodes'].append(len(scene['nodes']))
    scene['nodes'].append({'name': part, 'children': [
        idx + offset['nodes'] for idx in data['scenes'][0]['nodes']]})


def build(output):
    scene = {k: [] for k in ('buffers', 'bufferViews', 'accessors', 'nodes', 'meshes',
                             'skins', 'images', 'textures', 'materials')}
    scene.update(
        asset={'version': '2.0', 'copyright': 'MELTY BLOOD: TYPE LUMINA / TYPE-MOON / Project LUMINA. '
               'Original 3D conversion by Eiton. Hideout adaptation by AruHonshou.'},
        scene=0, scenes=[{'nodes': []}], animations=[{'name': 'idle', 'channels': [], 'samplers': []}],
        extensionsUsed=['KHR_materials_unlit', 'EXT_texture_webp'], extensionsRequired=['EXT_texture_webp'])
    cache = {}
    for i in range(16):
        name = f'part_{i:02}'
        add_part(scene, name, RAW / VILLAGE / name, cache)
    add_part(scene, 'moon', RAW / MOON, cache)
    (BUILD / 'village.gltf').write_text(json.dumps(scene), encoding='utf-8')
    glb = BUILD / 'village.glb'
    # Floating point positions protect the fine detail in the square even
    # though the sprite stacks extend more than 770 m above it.
    subprocess.run(['node', PACK, '-i', 'village.gltf', '-o', glb, '-cc', '-kn', '-km',
                    '-vpf', '-vp', '20', '-vt', '15', '-af', '20', '-at', '18', '-ar', '16'],
                   cwd=BUILD, check=True)
    model = read_model(glb)
    names = {node.get('name') for node in model['nodes']}
    if (not all(node in names for node in ['moon', *(f'part_{i:02}' for i in range(16))])
            or len(model['materials']) != 23 or len(model['animations']) != 1
            or any('uri' in item for item in model['images'])):
        raise ValueError('Incomplete village export')
    # gltfpack discards the source credit. Keep it in the portable asset.
    model['asset']['copyright'] = scene['asset']['copyright']
    raw = glb.read_bytes()
    payload = raw[20 + struct.unpack_from('<I', raw, 12)[0]:]
    meta = json.dumps(model, separators=(',', ':')).encode('utf-8')
    meta += b' ' * (-len(meta) % 4)
    header = struct.pack('<4sIII4s', b'glTF', 2, 20 + len(meta) + len(payload), len(meta), b'JSON')
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_bytes(header + meta + payload)
    print(output, output.stat().st_size, 'bytes', len(model['images']), 'images')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, default=SOURCE)
    parser.add_argument('--cli', type=Path, default=WORK / 's2v/Source2Viewer-CLI.exe')
    parser.add_argument('--output', type=Path, default=OUTPUT)
    parser.add_argument('--reuse-export', action='store_true')
    args = parser.parse_args()
    BUILD.mkdir(exist_ok=True, parents=True)
    if not args.reuse_export:
        extract(args.archive, args.cli.resolve())
    build(args.output)
