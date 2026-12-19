#!/usr/bin/env python3
"""
Generate asset-manifest.json with SHA-256 hashes for all PWA runtime files.

Run from anywhere:
    python3 scripts/generate_manifest.py
"""

from __future__ import annotations

import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
OUTPUT_FILE = ROOT_DIR / "asset-manifest.json"
VERSION_FILE = ROOT_DIR / "js" / "version.js"

# Files and directories included in the offline PWA cache
INCLUDED_FILES = [
    "index.html",
    "manifest.json",
]

INCLUDED_DIRS = [
    "css",
    "js",
    "assets",
    "icons",
]

IGNORED_NAMES = {
    ".DS_Store",
    "Thumbs.db",
    "version.js",
}


def sha256_file(path: Path) -> str:
    hasher = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            hasher.update(chunk)
    return hasher.hexdigest()


def discover_referenced_musicxml() -> list[Path]:
    """Only cache MusicXML files actually referenced by js/*.js so unused/untracked exports never break sync."""
    refs: set[str] = set()
    js_dir = ROOT_DIR / "js"
    if js_dir.is_dir():
        for js_file in sorted(js_dir.rglob("*.js")):
            text = js_file.read_text(encoding="utf-8", errors="ignore")
            for match in re.findall(r"(?:\./)?(musicxml/[A-Za-z0-9_.\-()]+\.musicxml)", text):
                refs.add(match)
    found: list[Path] = []
    for rel in sorted(refs):
        candidate = ROOT_DIR / rel
        if candidate.is_file():
            found.append(candidate)
        else:
            raise FileNotFoundError(f"Referenced MusicXML file missing: {rel}")
    return found


def collect_files() -> list[Path]:
    collected: list[Path] = []

    for rel in INCLUDED_FILES:
        candidate = ROOT_DIR / rel
        if candidate.is_file():
            collected.append(candidate)

    for rel_dir in INCLUDED_DIRS:
        base = ROOT_DIR / rel_dir
        if not base.is_dir():
            continue
        for path in sorted(base.rglob("*")):
            if not path.is_file():
                continue
            if path.name in IGNORED_NAMES or path.name.startswith("."):
                continue
            collected.append(path)

    collected.extend(discover_referenced_musicxml())

    return sorted(collected, key=lambda p: p.relative_to(ROOT_DIR).as_posix())


def main() -> None:
    files_map: dict[str, dict[str, object]] = {}
    combined_hasher = hashlib.sha256()

    for file_path in collect_files():
        rel_posix = file_path.relative_to(ROOT_DIR).as_posix()
        digest = sha256_file(file_path)
        size = file_path.stat().st_size

        files_map[rel_posix] = {
            "hash": digest,
            "size": size,
        }
        combined_hasher.update(f"{rel_posix}:{digest}\n".encode("utf-8"))

    version = combined_hasher.hexdigest()[:12]

    VERSION_FILE.write_text(
        f"window.__CHOIR_APP_VERSION__ = {json.dumps(version)};\n",
        encoding="utf-8",
    )
    ver_rel = VERSION_FILE.relative_to(ROOT_DIR).as_posix()
    files_map[ver_rel] = {
        "hash": sha256_file(VERSION_FILE),
        "size": VERSION_FILE.stat().st_size,
    }
    files_map = dict(sorted(files_map.items()))

    manifest = {
        "version": version,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "files": files_map,
    }

    OUTPUT_FILE.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    print(
        f"Generated {OUTPUT_FILE.name} (version={manifest['version']}, "
        f"files={len(files_map)})"
    )


if __name__ == "__main__":
    main()
