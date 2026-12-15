"""Build the individual skin manifest from the original ZIPs (Python 3.10+)."""

import argparse
import json
import re
from pathlib import Path
from zipfile import ZipFile


SITE = Path(__file__).resolve().parents[1] / "site"
MANIFEST = SITE / "skins-downloads.json"
ARCHIVES = Path(r"C:\TODO SOBRE MODELADO DEADLOCK\mod completado\PERSONAJE DEADLOCK INDIVIDUAL")
KINDS = ("big", "original", "hud", "audio")


def release_name(filename: str) -> str:
    # GitHub rewrites punctuation and spaces in uploaded asset names.
    stem = filename.removesuffix(".zip").replace("&", "and")
    return re.sub(r"[^a-zA-Z0-9]+", "-", stem).strip("-") + ".zip"


def identify(hero: str, filename: str) -> str:
    prefix = f"Neco Arc - {hero}"
    if filename.startswith(prefix + " as "):
        if filename.endswith(" (Big Model).zip"):
            return "big"
        if filename.endswith(" (Original Size).zip"):
            return "original"
    if filename == prefix + " - HUD Animations.zip":
        return "hud"
    if filename.startswith(prefix + " - Voice Lines") and filename.endswith(".zip"):
        return "audio"
    raise ValueError(f"{hero}: nombre de ZIP inesperado: {filename}")


def inventory(root: Path, *, verify: bool = False) -> dict:
    root = root.resolve(strict=True)
    folders = sorted((p for p in root.iterdir() if p.is_dir()), key=lambda p: p.name.casefold())
    if len(folders) != 44:
        raise ValueError(f"Se esperaban 44 carpetas en {root}, hay {len(folders)}")
    manifest = {}
    for folder in folders:
        if folder.resolve() != folder:
            raise ValueError(f"No se admiten enlaces: {folder}")
        files = {}
        for path in folder.glob("*.zip"):
            if not path.is_file() or path.resolve() != path:
                raise ValueError(f"Ruta de ZIP no válida: {path}")
            kind = identify(folder.name, path.name)
            if kind in files:
                raise ValueError(f"ZIP duplicado de tipo {kind} en {folder}")
            if verify:
                with ZipFile(path) as archive:
                    if not any(name.endswith(".vpk") for name in archive.namelist()):
                        raise ValueError(f"Falta el VPK en {path}")
                    corrupt = archive.testzip()
                    if corrupt is not None:
                        raise ValueError(f"Datos dañados en {path}: {corrupt}")
            files[kind] = {"filename": path.name, "asset": release_name(path.name),
                           "size": path.stat().st_size, "kind": kind}
        if set(files) != set(KINDS):
            raise ValueError(f"Faltan ZIP en {folder}: {sorted(set(KINDS) - set(files))}")
        expected = files["big"]["filename"].removesuffix(" (Big Model).zip") + " (Original Size).zip"
        if files["original"]["filename"] != expected:
            raise ValueError(f"Las dos variantes deben corresponder a la misma skin en {folder}: {expected}")
        manifest[folder.name] = [files[kind] for kind in KINDS]
    assets = [entry["asset"].casefold() for entries in manifest.values() for entry in entries]
    if len(assets) != len(set(assets)):
        raise ValueError("Hay nombres de descarga duplicados para GitHub Releases.")
    return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archives", type=Path, default=ARCHIVES)
    args = parser.parse_args()
    result = inventory(args.archives, verify=True)
    MANIFEST.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n",
                        encoding="utf-8", newline="\n")
    print(f"{len(result)} héroes, {sum(map(len, result.values()))} ZIP verificados. {MANIFEST}")
