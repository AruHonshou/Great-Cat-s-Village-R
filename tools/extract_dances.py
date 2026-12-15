"""Extract the actual hero selection actors, materials and animation tracks from the individual mods."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import shutil
from zipfile import ZipFile

import vpk

from native_dance import NATIVE, export_glb

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / '.work'
ARCHIVES = Path(r'C:\TODO SOBRE MODELADO DEADLOCK\mod completado\PERSONAJE DEADLOCK INDIVIDUAL')


def model_path(hero, package):
    if hero in NATIVE:
        return NATIVE[hero]
    if hero == 'Bebop':
        return 'models/neco_bebop_r131/neco/actor.vmdl_c'
    candidates = [name for name in package if name.endswith(('/actor.vmdl_c', '/rumba.vmdl_c',
                                                             '/kelvin_trineo.vmdl_c', '/rey_trono.vmdl_c'))]
    if len(candidates) != 1:
        raise ValueError((hero, candidates))
    return candidates[0]


def extract(directory):
    hero = directory.name
    tmp = WORK / 'imports' / hero
    tmp.mkdir(parents=True, exist_ok=True)
    output = WORK / 'raw' / (hero + '.glb')
    package = tmp / 'hero_dir.vpk'
    (archive,) = directory.glob('* (Big Model).zip')
    with ZipFile(archive) as z:
        (entry,) = [e for e in z.namelist() if e.endswith('.vpk')]
        with z.open(entry) as src, package.open('wb') as out:
            shutil.copyfileobj(src, out)
    actor = model_path(hero, vpk.open(str(package)))
    model = export_glb(hero, actor, package, tmp / 'model.glb', args.cli, raw=args.raw)
    clips = [a['name'] for a in model.get('animations', [])]
    if not args.raw and (not clips or not model.get('materials')):
        raise ValueError(f'Missing dance or materials for {hero}')
    shutil.copyfile(tmp / 'model.glb', output)
    print(hero, actor, clips, len(model.get('materials', [])), round(output.stat().st_size/1e6,1), flush=True)
    if not args.raw:
        package.unlink()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archives', type=Path, default=ARCHIVES)
    parser.add_argument('--cli', type=Path, default=WORK / 's2v/Source2Viewer-CLI.exe')
    parser.add_argument('--raw', action='store_true')
    parser.add_argument('heroes', nargs='*')
    args = parser.parse_args()
    args.cli = args.cli.resolve()
    (WORK / 'raw').mkdir(exist_ok=True, parents=True)
    heroes = args.heroes or sorted(d.name for d in args.archives.iterdir() if d.is_dir())
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(extract, [args.archives / hero for hero in heroes]))
