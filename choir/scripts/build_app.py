#!/usr/bin/env python3
"""
Build pipeline for Próba Chóru (MPA architecture at root /choir/):
  1. Splits authoring css/styles.css into route-specific CSS files:
       css/base.css, css/home.css, css/path.css, css/exercise.css, css/conductor.css
  2. Compiles active MusicXML files into compact JSON in data/scores/*.json
     (zero runtime DOMParser overhead; ~94% smaller gzipped).
  3. Exports authoring js/data.js via macOS JavaScriptCore (jsc) into:
       data/voices-index.json + data/voice-{alt,sopran,kontralt,bas,solo}.json
  4. Generates js/version.js + asset-manifest.json in the exact object-map schema
     ({ version, generatedAt, files: { path: { hash, size } } }) so existing
     installed PWAs reuse unchanged .m4a / .svg / .png files with zero re-download.
"""

from __future__ import annotations

import gzip
import hashlib
import json
import subprocess
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

CHOIR_DIR = Path(__file__).resolve().parent.parent

JSC_CANDIDATES = [
    "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc",
    "/System/Library/Frameworks/JavaScriptCore.framework/Helpers/jsc",
]

SCORE_FILES = [
    "all.musicxml",
    "alt-sop-cde.musicxml",
    "alt-sop-bas-cde.musicxml",
    "kontralt-b-e.musicxml",
]

# Authoring-only source files (kept in repo, NOT shipped in offline asset-manifest.json)
EXCLUDED_CSS = {"styles.css"}
EXCLUDED_JS = {"data.js", "app.js", "version.js"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


# ==================== 1. SPLIT CSS BY ROUTE ====================
def build_split_css() -> None:
    src = (CHOIR_DIR / "css" / "styles.css").read_text(encoding="utf-8")
    lines = src.splitlines(keepends=True)
    total = len(lines)

    def chunk(start_1: int, end_1: int) -> str:
        return "".join(lines[start_1 - 1 : min(end_1, total)])

    css_dir = CHOIR_DIR / "css"
    css_dir.mkdir(parents=True, exist_ok=True)

    base_extra = """
/* ==================== MPA PLATFORM ENHANCEMENTS ==================== */
@view-transition {
  navigation: auto;
}

a.voice-card,
a.lesson-node-btn,
a.btn-back,
a.btn-duo,
a.rehearsal-voice-btn {
  text-decoration: none;
  color: inherit;
}

a.icon-btn {
  text-decoration: none;
}

/* Native <dialog> modal styling matching existing modal-sheet look */
dialog.native-dialog {
  border: none;
  outline: none;
  padding: 20px;
  margin: auto;
  width: min(100%, 480px);
  max-width: 100%;
  max-height: 100dvh;
  background: transparent;
  overflow: visible;
}

dialog.native-dialog:focus,
dialog.native-dialog:focus-visible {
  outline: none;
  box-shadow: none;
}

dialog.native-dialog :focus:not(:focus-visible) {
  outline: none;
}

dialog.native-dialog::backdrop {
  background: rgba(15, 23, 42, 0.54);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}

dialog.native-dialog .modal-sheet {
  margin: 0 auto;
}

dialog.native-dialog--wide {
  width: min(100%, 560px);
}
"""

    home_extra = """
/* Native <details> welcome accordion (zero-JS progressive enhancement) */
details.welcome-box > summary.welcome-toggle {
  list-style: none;
}
details.welcome-box > summary.welcome-toggle::-webkit-details-marker {
  display: none;
}
details.welcome-box[open] .welcome-toggle__chevron {
  transform: rotate(180deg);
}
details.welcome-box .welcome-panel {
  display: block;
}
"""

    path_extra = """
/* Skip off-screen layout/paint work on long rehearsal paths */
.path-section {
  content-visibility: auto;
  contain-intrinsic-size: auto 440px;
}
"""

    base_css = (
        chunk(1, 231)
        + "\n"
        + chunk(260, 730)
        + "\n"
        + chunk(1292, 1315)
        + "\n"
        + chunk(2104, 2111)
        + "\n"
        + chunk(4165, 4246)
        + "\n"
        + chunk(4419, 4527)
        + "\n"
        + chunk(5390, 5511)
        + "\n"
        + chunk(5832, total)
        + "\n"
        + base_extra
    )

    home_css = chunk(232, 259) + "\n" + chunk(731, 1277) + "\n" + home_extra
    path_css = chunk(1278, 2092) + "\n" + path_extra
    exercise_css = chunk(2093, 4418) + "\n" + chunk(4528, 4711)
    conductor_css = chunk(4712, 5831)

    outputs = {
        "base.css": base_css,
        "home.css": home_css,
        "path.css": path_css,
        "exercise.css": exercise_css,
        "conductor.css": conductor_css,
    }
    for name, content in outputs.items():
        if content.count("{") != content.count("}"):
            raise RuntimeError(
                f"Unbalanced braces in {name}: {{={content.count('{')} }}={content.count('}')}"
            )
        (css_dir / name).write_text(content, encoding="utf-8")


# ==================== 2. COMPILE MUSICXML -> COMPACT JSON ====================
def _text(el: ET.Element | None, path: str) -> str:
    if el is None:
        return ""
    child = el.find(path)
    return (child.text or "").strip() if child is not None else ""


def compile_musicxml(xml_path: Path) -> dict:
    tree = ET.parse(xml_path)
    root = tree.getroot()

    doc_tempo = None
    first_sound = root.find(".//part//sound[@tempo]")
    if first_sound is not None and first_sound.get("tempo"):
        try:
            t = float(first_sound.get("tempo"))
            if t > 0:
                doc_tempo = round(t, 2)
        except ValueError:
            pass

    has_doc_rehearsal_a = any(
        (r_el.text or "").strip().upper() == "A"
        for r_el in root.findall(".//direction//rehearsal")
    )

    p1_rehearsals: dict[str, str] = {}
    p1 = root.find("part[@id='P1']")
    if p1 is not None:
        for pm in p1.findall("measure"):
            r_el = pm.find(".//direction//rehearsal")
            if r_el is not None and (r_el.text or "").strip():
                m_num = pm.get("number")
                if m_num:
                    p1_rehearsals[str(int(m_num))] = (r_el.text or "").strip()

    parts_out: dict[str, list] = {}
    for part in root.findall("part"):
        pid = part.get("id") or "P1"
        measures_out = []
        for idx, m_el in enumerate(part.findall("measure")):
            m_num_raw = m_el.get("number")
            try:
                m_num = int(m_num_raw) if m_num_raw is not None else idx + 1
            except ValueError:
                m_num = idx + 1

            m_obj: dict = {"n": m_num}

            attrs = m_el.find("attributes")
            if attrs is not None:
                a_obj: dict = {}
                div_t = _text(attrs, "divisions")
                if div_t:
                    a_obj["div"] = int(div_t)
                b_t = _text(attrs, "time/beats")
                if b_t:
                    a_obj["b"] = int(b_t)
                bt_t = _text(attrs, "time/beat-type")
                if bt_t:
                    a_obj["bt"] = int(bt_t)
                kf_t = _text(attrs, "key/fifths")
                if kf_t != "":
                    a_obj["kf"] = int(kf_t)
                cs_t = _text(attrs, "clef/sign")
                if cs_t:
                    a_obj["cs"] = cs_t
                cl_t = _text(attrs, "clef/line")
                if cl_t:
                    a_obj["cl"] = int(cl_t)
                co_t = _text(attrs, "clef/clef-octave-change")
                if co_t != "":
                    a_obj["co"] = int(co_t)
                if a_obj:
                    m_obj["a"] = a_obj

            sound_el = m_el.find("direction/sound[@tempo]")
            if sound_el is None:
                sound_el = m_el.find("sound[@tempo]")
            if sound_el is not None and sound_el.get("tempo"):
                try:
                    pt = float(sound_el.get("tempo"))
                    if pt > 0:
                        m_obj["t"] = round(pt, 2)
                except ValueError:
                    pass

            reh_el = m_el.find(".//direction//rehearsal")
            if reh_el is not None and (reh_el.text or "").strip():
                m_obj["r"] = (reh_el.text or "").strip()

            notes_out = []
            for n_el in m_el.findall("note"):
                n_obj: dict = {}
                if n_el.find("chord") is not None:
                    n_obj["c"] = 1
                is_rest = n_el.find("rest") is not None
                if is_rest:
                    n_obj["r"] = 1

                dur_t = _text(n_el, "duration")
                if dur_t:
                    n_obj["d"] = int(dur_t)

                ty = _text(n_el, "type")
                if ty:
                    n_obj["ty"] = ty

                dots = len(n_el.findall("dot"))
                if dots:
                    n_obj["dt"] = dots

                if not is_rest:
                    step = _text(n_el, "pitch/step") or "G"
                    alt_t = _text(n_el, "pitch/alter")
                    alter = int(alt_t) if alt_t != "" else 0
                    oct_t = _text(n_el, "pitch/octave")
                    octave = int(oct_t) if oct_t else 4
                    n_obj["p"] = [step, alter, octave]

                acc = _text(n_el, "accidental")
                if acc:
                    n_obj["ac"] = acc

                stem = _text(n_el, "stem")
                if stem and stem != "up":
                    n_obj["st"] = stem

                beams = {}
                for b_el in n_el.findall("beam"):
                    b_num = b_el.get("number") or "1"
                    beams[b_num] = (b_el.text or "").strip()
                if beams:
                    n_obj["bm"] = beams

                ties = [t_el.get("type") for t_el in n_el.findall("tie") if t_el.get("type")]
                if ties:
                    n_obj["ti"] = ties

                slurs = [s_el.get("type") for s_el in n_el.findall("notations/slur") if s_el.get("type")]
                if slurs:
                    n_obj["sl"] = slurs

                if n_el.find("notations/articulations/staccato") is not None:
                    n_obj["sc"] = 1
                if n_el.find("notations/articulations/scoop") is not None:
                    n_obj["sq"] = 1

                nh = _text(n_el, "notehead").lower()
                if not is_rest and nh in ("x", "cross"):
                    n_obj["sh"] = 1

                lyr_el = n_el.find("lyric")
                if lyr_el is not None:
                    l_text = _text(lyr_el, "text")
                    l_syl = _text(lyr_el, "syllabic") or "single"
                    if l_text:
                        n_obj["ly"] = [l_text, l_syl]

                notes_out.append(n_obj)

            m_obj["notes"] = notes_out
            measures_out.append(m_obj)
        parts_out[pid] = measures_out

    return {
        "docTempo": doc_tempo,
        "hasDocRehearsalA": has_doc_rehearsal_a,
        "p1Rehearsals": p1_rehearsals,
        "parts": parts_out,
    }


def build_compiled_scores() -> None:
    scores_dir = CHOIR_DIR / "data" / "scores"
    scores_dir.mkdir(parents=True, exist_ok=True)
    for fname in SCORE_FILES:
        src = CHOIR_DIR / "musicxml" / fname
        compiled = compile_musicxml(src)
        out_name = fname.replace(".musicxml", ".json")
        out_path = scores_dir / out_name
        raw = json.dumps(compiled, separators=(",", ":"), ensure_ascii=False)
        out_path.write_text(raw, encoding="utf-8")
        gz_len = len(gzip.compress(raw.encode("utf-8"), compresslevel=6))
        print(
            f"  score {fname} ({src.stat().st_size/1024:.0f} KB XML) -> "
            f"{out_name} ({len(raw)/1024:.0f} KB JSON, {gz_len/1024:.1f} KB gz)"
        )


# ==================== 3. EXPORT PER-VOICE JSON FROM data.js ====================
def find_jsc() -> str:
    for c in JSC_CANDIDATES:
        if Path(c).is_file():
            return c
    raise FileNotFoundError("JavaScriptCore (jsc) not found")


def remap_paths(obj):
    """Map ./musicxml/*.musicxml -> ./data/scores/*.json (assets stay ./assets/...)."""
    if isinstance(obj, str):
        if obj.startswith("./musicxml/") and obj.endswith(".musicxml"):
            return "./data/scores/" + obj[len("./musicxml/") : -len(".musicxml")] + ".json"
        return obj
    if isinstance(obj, list):
        return [remap_paths(x) for x in obj]
    if isinstance(obj, dict):
        return {k: remap_paths(v) for k, v in obj.items()}
    return obj


def build_voice_json() -> None:
    jsc = find_jsc()
    data_js = (CHOIR_DIR / "js" / "data.js").read_text(encoding="utf-8")
    harness = (
        "var window = { location: { search: '' } };\n"
        + data_js
        + "\nprint(JSON.stringify({ VOICES: window.ChoirData.VOICES }));\n"
    )
    res = subprocess.run([jsc, "-e", harness], capture_output=True, text=True, check=True)
    parsed = json.loads(res.stdout.strip())
    voices = remap_paths(parsed["VOICES"])

    data_dir = CHOIR_DIR / "data"
    data_dir.mkdir(parents=True, exist_ok=True)

    voices_index = {}
    for vid, v in voices.items():
        secs_idx = []
        for s in v.get("sections", []):
            secs_idx.append({
                "id": s["id"],
                "number": s.get("number"),
                "unnumbered": bool(s.get("unnumbered")),
                "unlockAfterSections": s.get("unlockAfterSections") or None,
                "stationIds": [st["id"] for st in s.get("stations", [])],
            })
        voices_index[vid] = {
            "id": v["id"],
            "name": v["name"],
            "comingSoon": bool(v.get("comingSoon")),
            "sections": secs_idx,
        }
        v_path = data_dir / f"voice-{vid}.json"
        v_raw = json.dumps(v, separators=(",", ":"), ensure_ascii=False)
        v_path.write_text(v_raw, encoding="utf-8")
        print(f"  voice {vid:10s} -> {v_path.name} ({len(v_raw)/1024:.1f} KB)")

    idx_raw = json.dumps(voices_index, separators=(",", ":"), ensure_ascii=False)
    (data_dir / "voices-index.json").write_text(idx_raw, encoding="utf-8")
    print(f"  voices-index.json ({len(idx_raw)/1024:.1f} KB)")


# ==================== 4. GENERATE ROOT asset-manifest.json (OBJECT-MAP SCHEMA) ====================
def build_manifest() -> None:
    entries: list[tuple[str, Path]] = []

    for root_file in ["index.html", "path.html", "exercise.html", "conductor.html", "manifest.json"]:
        p = CHOIR_DIR / root_file
        if p.is_file():
            entries.append((root_file, p))

    for sub in ["css", "js", "data", "icons", "assets/mascots", "assets/audio"]:
        base = CHOIR_DIR / sub
        if not base.is_dir():
            continue
        for p in sorted(base.rglob("*")):
            if not p.is_file() or p.name.startswith(".") or p.name in (".DS_Store", "Thumbs.db"):
                continue
            if sub == "css" and p.name in EXCLUDED_CSS:
                continue
            if sub == "js" and p.name in EXCLUDED_JS:
                continue
            rel = p.relative_to(CHOIR_DIR).as_posix()
            entries.append((rel, p))

    files_map: dict[str, dict[str, object]] = {}
    combined = hashlib.sha256()

    for rel, path in sorted(entries, key=lambda x: x[0]):
        digest = sha256_file(path)
        size = path.stat().st_size
        files_map[rel] = {"hash": digest, "size": size}
        combined.update(f"{rel}:{digest}\n".encode("utf-8"))

    version = combined.hexdigest()[:12]
    ver_file = CHOIR_DIR / "js" / "version.js"
    ver_file.write_text(f"window.__CHOIR_APP_VERSION__ = {json.dumps(version)};\n", encoding="utf-8")
    files_map["js/version.js"] = {"hash": sha256_file(ver_file), "size": ver_file.stat().st_size}
    files_map = dict(sorted(files_map.items()))

    total_bytes = sum(int(v["size"]) for v in files_map.values())
    manifest = {
        "version": version,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "files": files_map,
    }
    out_file = CHOIR_DIR / "asset-manifest.json"
    out_file.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        f"Generated asset-manifest.json (version={version}, files={len(files_map)}, total={total_bytes/1024:.1f} KB)"
    )


def main() -> None:
    print("1) Splitting CSS...")
    build_split_css()
    print("2) Compiling MusicXML -> JSON...")
    build_compiled_scores()
    print("3) Exporting per-voice JSON...")
    build_voice_json()
    print("4) Generating asset-manifest.json...")
    build_manifest()


if __name__ == "__main__":
    main()
