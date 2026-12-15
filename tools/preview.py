"""Serve the site and the individual ZIPs on loopback."""

import argparse
import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, unquote

from build_downloads import ARCHIVES, MANIFEST, SITE, inventory


class Preview(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".json": "application/json",
        ".glb": "model/gltf-binary",
        ".vrm": "model/gltf-binary",
        ".wasm": "application/wasm",
    }

    def send_head(self):
        if self.headers.get("Host", "").partition(":")[0] not in {"127.0.0.1", "localhost"}:
            self.send_error(403)
            return None
        url = unquote(self.path.partition("?")[0])
        download = url.startswith("/downloads/")
        try:
            if download:
                path = self.server.downloads[url]
            else:
                parts = url.removeprefix("/").split("/") if url != "/" else ["index.html"]
                if any(not part or part.startswith(".") or part.endswith((" ", "."))
                       or "\\" in part or ":" in part or "\0" in part for part in parts):
                    raise ValueError
                path = SITE.joinpath(*parts)
            if path.resolve(strict=True) != path or not path.is_file():
                raise ValueError
            source = path.open("rb")
        except (OSError, ValueError, KeyError, RuntimeError):
            self.send_error(404)
            return None
        self.send_response(200)
        self.send_header("Content-Type", "application/zip" if download else self.guess_type(str(path)))
        self.send_header("Content-Length", str(os.fstat(source.fileno()).st_size))
        self.send_header("Cache-Control", "no-store" if download else "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        if download:
            self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{quote(path.name)}")
        self.end_headers()
        return source


def create_server(port: int, archives: Path) -> ThreadingHTTPServer:
    root = archives.resolve(strict=True)
    manifest = inventory(root)
    if manifest != json.loads(MANIFEST.read_text(encoding="utf-8")):
        raise ValueError("Los ZIP cambiaron. Vuelve a generar skins-downloads.json con build_downloads.py.")
    server = ThreadingHTTPServer(("127.0.0.1", port), Preview)
    server.downloads = {
        f"/downloads/{hero}/{entry['filename']}": root / hero / entry["filename"]
        for hero, entries in manifest.items() for entry in entries
    }
    return server


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archives", type=Path, default=ARCHIVES)
    parser.add_argument("--port", type=int, default=4175)
    args = parser.parse_args()
    with create_server(args.port, args.archives) as httpd:
        print(f"http://127.0.0.1:{httpd.server_port}/", flush=True)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
