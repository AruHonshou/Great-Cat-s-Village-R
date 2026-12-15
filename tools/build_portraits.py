"""Export the two in-game portraits from each individual skin ZIP.

Requires Pillow and vpk. Pass the PERSONAJE DEADLOCK INDIVIDUAL directory
as the optional first argument. No game installation or unpacked cache needed.
Use --frames-only to refresh the card bounds from the existing WebP files.
"""

import argparse
import io
import json
import re
import shutil
import struct
import tempfile
import zipfile
from pathlib import Path

import vpk
from PIL import Image

SITE = Path(__file__).resolve().parents[1] / "site"
MANIFEST = SITE / "skins-portraits.json"
DEFAULT_SOURCE = Path(r"C:\TODO SOBRE MODELADO DEADLOCK\mod completado\PERSONAJE DEADLOCK INDIVIDUAL")

# Stage lighting based on each costume, hair and eye palette. Near-neutral
# colors use a lighter tint to keep the stage readable on dark backgrounds.
ACCENTS = {
    "Abrams": "#93ace7", "Apollo": "#ee858c", "Baba": "#b4c8e0", "Bebop": "#ffad74",
    "Billy": "#5acbab", "Calico": "#a5bcff", "Celeste": "#ff76b1",
    "Deadman Danny": "#df90e9", "Doorman": "#ffcd80", "Drifter": "#edb85f",
    "Dynamo": "#6699ff", "Graves": "#ff708c", "Grey Talon": "#f54b65",
    "Haze": "#ff7884", "Holliday": "#ce88d9", "Infernus": "#9abdfa", "Ivy": "#bac8ff",
    "Kelvin": "#ff6566", "Lady Geist": "#ff5867", "Lash": "#b2b9d8",
    "McGinnis": "#f15261", "Mina": "#b08ce1", "Mirage": "#75dbe7",
    "Mo & Krill": "#ff6750", "Nurse Harrow": "#ff91a2", "Paige": "#a18aff",
    "Paradox": "#52cffa", "Pocket": "#82a1f0", "Rat King": "#ffbc41", "Rem": "#ffbd72",
    "Seven": "#eabf67", "Shiv": "#8ea6eb", "Silver": "#ff9c7e", "Sinclair": "#9ebfff",
    "Solomon": "#43d4c9", "Venator": "#5099fb", "Victor": "#e080ce",
    "Vindicta": "#fbc968", "Violet": "#fac470", "Viscous": "#da8bef", "Vyper": "#f55969",
    "Warden": "#ef94b3", "Wraith": "#b786ff", "Yamato": "#b5a3f4",
}


def decode_texture(blob):
    """Decode the largest uncompressed BGRA or embedded PNG mip in a VTEX_C."""
    payload, _, _, offset, count = struct.unpack_from("<IHHII", blob)
    for i in range(count):
        block = 8 + offset + i * 12
        tag, relative, _ = struct.unpack_from("<4sII", blob, block)
        if tag != b"DATA":
            continue
        width, height, depth, fmt, levels = struct.unpack_from(
            "<HHHBB", blob, block + 4 + relative + 20
        )
        pixels = blob[payload:]
        if fmt == 16 and pixels.startswith(b"\x89PNG"):
            return Image.open(io.BytesIO(pixels)).convert("RGBA")
        if fmt == 28 and depth == 1:
            expected = sum(max(width >> n, 1) * max(height >> n, 1) * 4 for n in range(levels))
            if len(pixels) == expected:
                return Image.frombytes("RGBA", (width, height), pixels[-width*height*4:], "raw", "BGRA")
    raise ValueError("Unsupported or incomplete portrait texture")


def extract(zip_path, temp_path):
    with zipfile.ZipFile(zip_path) as archive:
        entry, = [name for name in archive.namelist() if name.endswith("_dir.vpk")]
        with archive.open(entry) as source, temp_path.open("wb") as dest:
            shutil.copyfileobj(source, dest)
    pak = vpk.open(str(temp_path))
    icon, = [path for path in pak if re.fullmatch(
        r"panorama/images/heroes/[^/]+_sm_(?:png|psd)\.vtex_c", path
    )]
    # Use the matching hero instead of the alternate werewolf card for Silver.
    card = icon.rsplit("_sm_", 1)[0] + "_card_psd.vtex_c"
    return {key: decode_texture(pak[path].read()) for key, path in (("portrait", icon), ("card", card))}


def write_index(index):
    for hero, entry in index.items():
        with Image.open(SITE / entry["card"]) as picture:
            bounds = picture.getchannel("A").getbbox()
            if not bounds:
                raise ValueError(f"Empty card for {hero}")
            x, y, right, bottom = bounds
            # Source dimensions followed by the SVG viewBox of the visible art.
            entry["frame"] = [picture.width, picture.height, x, y, right - x, bottom - y]
    MANIFEST.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def build(root):
    output = SITE / "assets" / "portraits"
    output.mkdir(parents=True, exist_ok=True)
    index = {}
    heroes = {p.name: p for p in root.iterdir() if p.is_dir()}
    if heroes.keys() != ACCENTS.keys():
        raise ValueError(f"Unmatched hero folders: {heroes.keys() ^ ACCENTS.keys()}")
    with tempfile.TemporaryDirectory() as folder:
        for hero, directory in sorted(heroes.items()):
            package, = directory.glob("* (Big Model).zip")
            prefix = f"Neco Arc - {hero} as "
            if not package.name.startswith(prefix):
                raise ValueError(f"Unexpected package name: {package.name}")
            name = package.name.removeprefix(prefix).removesuffix(" (Big Model).zip")
            entry = {"name": name, "accent": ACCENTS[hero]}
            slug = re.sub(r"[^a-z0-9]+", "-", hero.lower())
            images = extract(package, Path(folder) / "pak_dir.vpk")
            for kind, picture in images.items():
                if not picture.getbbox():
                    raise ValueError(f"Empty {kind} for {hero}")
                dest = output / f"{slug}-{kind}.webp"
                picture.save(dest, lossless=True, method=6, exact=True)
                entry[kind] = dest.relative_to(SITE).as_posix()
            index[hero] = entry
    write_index(index)
    print(f"Exported {len(index)} hero portraits and cards to {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, nargs="?", default=DEFAULT_SOURCE)
    parser.add_argument("--frames-only", action="store_true", help="Read local WebPs without extracting ZIPs")
    args = parser.parse_args()
    if args.frames_only:
        write_index(json.loads(MANIFEST.read_text(encoding="utf-8")))
    else:
        build(args.root)
