"""Keep the select-screen dance on the three skins that use the hero skeleton."""
import argparse
import json
import os
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory

import vpk


# Three heroes run their menu clip on their own animation graph.
NATIVE = {
    'Rem': 'models/heroes_wip/familiar/familiar_wip.vmdl_c',
    'Dynamo': 'models/heroes_wip/dynamo/dynamo.vmdl_c',
    'Paradox': 'models/heroes_staging/chrono/chrono.vmdl_c',
}
NATIVE_CLIPS = {
    'Dynamo': 'models/heroes_wip/dynamo/clips/neco_ui_dance',
    'Paradox': 'models/heroes_staging/chrono/clips/neco_ui_dance',
    'Rem': 'ui_hero_select',
}
FRAMES = {'Dynamo': 248, 'Paradox': 116, 'Rem': 372}


def read_model(path):
    with path.open('rb') as f:
        magic, version, length, size, chunk = struct.unpack('<4sIII4s', f.read(20))
        if (magic, version, chunk) != (b'glTF', 2, b'JSON') or length != path.stat().st_size:
            raise ValueError(f'Invalid GLB file {path}')
        return json.loads(f.read(size))


def validate(hero, model):
    animation, = model['animations']
    if animation['name'] != NATIVE_CLIPS[hero]:
        raise ValueError(f'Unexpected clip for {hero}')
    # Root channels can have only one static key. Check the moving hip instead.
    channel, = (c for c in animation['channels'] if c['target']['path'] == 'rotation'
                and model['nodes'][c['target']['node']]['name'] == 'pelvis')
    sampler = animation['samplers'][channel['sampler']]
    times = model['accessors'][sampler['input']]
    frames = FRAMES[hero]
    if times['count'] != frames or abs(times['max'][0] - (frames - 1) / 30) > .001:
        raise ValueError(f'Incomplete dance for {hero}: {times}')


def export_glb(hero, actor, package, out, cli, raw=False):
    # Filtering in the exporter avoids hundreds of unused tracks per native hero.
    options = []
    if hero in NATIVE and not raw:
        clip = NATIVE_CLIPS[hero]
        resource = 'models/heroes_wip/familiar/clips/' + clip if hero == 'Rem' else clip
        if resource + '.vnmclip_c' not in vpk.open(str(package)):
            raise ValueError(f'Missing {resource} in {package}')
        options = ['--gltf_animation_list', clip]
    with (out.parent / 'export.log').open('wb') as log:
        subprocess.run([cli, '-i', package, '-f', actor, '-d', '--gltf_export_format', 'glb',
                        '--gltf_export_materials', '--gltf_export_animations',
                        *options, '-o', out], cwd=out.parent, check=True,
                       stdout=log, stderr=subprocess.STDOUT)
    model = read_model(out)
    if options:
        validate(hero, model)
    return model


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('hero', choices=NATIVE_CLIPS)
    parser.add_argument('glb', type=Path)
    parser.add_argument('package', type=Path)
    parser.add_argument('--cli', type=Path, default=Path(__file__).resolve().parents[1] /
                        '.work/s2v/Source2Viewer-CLI.exe')
    args = parser.parse_args()
    # Rebuild just the model from an existing VPK. Reuse the original texture files.
    with TemporaryDirectory(dir=args.glb.resolve().parent) as temp:
        output = Path(temp) / 'model.glb'
        export_glb(args.hero, NATIVE[args.hero], args.package.resolve(), output, args.cli.resolve())
        os.replace(output, args.glb)
