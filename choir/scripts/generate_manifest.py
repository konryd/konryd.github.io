#!/usr/bin/env python3
"""
Generate asset-manifest.json with SHA-256 hashes for all PWA runtime files.

Run from anywhere:
    python3 scripts/generate_manifest.py
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
OUTPUT_FILE = ROOT_DIR / "asset-manifest.json"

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
    "musicxml",
]

IGNORED_NAMES = {
    ".DS_Store",
    "Thumbs.db",
}


def sha256_file(path: Path) -> str:
    hasher = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            hasher.update(chunk)
    return hasher.hexdigest()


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
            if rel_dir == "musicxml" and path.suffix.lower() != ".musicxml":
                continue
            collected.append(path)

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

    manifest = {
        "version": combined_hasher.hexdigest()[:12],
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
