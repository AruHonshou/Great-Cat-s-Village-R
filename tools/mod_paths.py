"""Local input directories for the website's asset exporters."""

import json
from pathlib import Path


WORK = Path(__file__).resolve().parents[1] / ".work"
CONFIG = WORK / "mod-paths.json"
paths = json.loads(CONFIG.read_text(encoding="utf-8-sig")) if CONFIG.is_file() else {}
INDIVIDUAL = Path(paths.get("individual", WORK / "mods" / "individual"))
COMPLETE = Path(paths.get("complete", WORK / "mods" / "complete"))
