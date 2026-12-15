"""Recover distinct actor textures merged by basename in Source2Viewer 20.1."""

import io
import json
from pathlib import Path
import shutil
import struct
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import vpk
from PIL import Image


WORK = Path(__file__).resolve().parents[1] / ".work"
ARCHIVES = Path(r"C:\TODO SOBRE MODELADO DEADLOCK\mod completado\PERSONAJE DEADLOCK INDIVIDUAL")

# The two actors' materials occur in this order in each selection model.
# These are the original VMAT texture directories, in the individual ZIPs.
ACTORS = {
    "Sinclair": ("neco_n13/neco_arc_sinclair", "neco_n13/neco_riesbyfe_asistente"),
    "Victor": ("neco_n13/neco_mech_hisui_victor", "neco_victor_kohaku_v003"),
}


def _rgba(blob):
    """Read the uncompressed RGBA8888 artwork stored under colores_exactos."""
    payload, _, _, offset, count = struct.unpack_from("<IHHII", blob)
    for i in range(count):
        block = 8 + offset + i * 12
        tag, relative, _ = struct.unpack_from("<4sII", blob, block)
        if tag == b"DATA":
            w, h, depth, fmt, mips = struct.unpack_from("<HHHBB", blob, block + 4 + relative + 20)
            if (depth, fmt, mips) == (1, 4, 1) and len(blob) - payload == w * h * 4:
                return Image.frombytes("RGBA", (w, h), blob[payload:])
    raise ValueError("Expected a single uncompressed RGBA8888 texture")


def fixes(hero: str, model=None, archives=ARCHIVES) -> dict[int, bytes]:
    """Return replacement PNG bytes keyed by original GLB material index."""
    if hero not in ACTORS:
        return {}
    folder = WORK / "imports" / hero
    if model is None:
        with (folder / "model.glb").open("rb") as f:
            size = struct.unpack_from("<I", f.read(20), 12)[0]
            model = json.loads(f.read(size))
    indices = {}
    for i, material in enumerate(model["materials"]):
        indices.setdefault(material["name"], []).append(i)

    patches = {}
    archive, = (Path(archives) / hero).glob("* (Big Model).zip")
    with TemporaryDirectory() as temp:
        path = Path(temp) / "hero_dir.vpk"
        with ZipFile(archive) as z:
            entry, = [s for s in z.namelist() if s.endswith("_dir.vpk")]
            with z.open(entry) as src, path.open("wb") as dst:
                shutil.copyfileobj(src, dst)
        pak = vpk.open(str(path))
        for name, group in indices.items():
            if len(group) == 1:
                continue
            for i, actor in zip(group, ACTORS[hero], strict=True):
                material = model["materials"][i]["pbrMetallicRoughness"]
                texture = model["textures"][material["baseColorTexture"]["index"]]
                uri = model["images"][texture["source"]]["uri"]
                key = f"materials/{actor}/colores_exactos/{name}.vtex_c"
                original = _rgba(pak[key].read())
                with Image.open(folder / uri) as exported:
                    if original.size == exported.size and original.tobytes() == exported.convert("RGBA").tobytes():
                        continue
                png = io.BytesIO()
                original.save(png, format="PNG")
                patches[i] = png.getvalue()
    return patches
