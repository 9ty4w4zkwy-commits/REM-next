#!/usr/bin/env python3
"""Match Montecristo narration to the exact REM ebook, with real word timestamps."""
import argparse
import json
import math
import re
import subprocess
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path
import whisper

ROOT = Path("audio/montecristo")
TEXT = Path("content/books/montecristo")

def normalize(s):
    return "".join(c for c in unicodedata.normalize("NFKD", s.lower()) if c.isalnum() and not unicodedata.combining(c))

def duration(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)], text=True).strip())

def prepare_audio(n):
    stem = f"capitolo-{n:02d}"
    path = Path("alignment-input") / (stem + ".m4a")
    if not path.is_file():
        raise FileNotFoundError(path)
    return path

def run(n, model):
    stem = f"capitolo-{n:02d}"
    path = prepare_audio(n)
    length = duration(path)
    content = (TEXT / (stem + ".txt")).read_bytes().decode("utf-8-sig")
    # Browser offsets are UTF-16 units, not Python Unicode code points.
    offsets = [0]
    for char in content:
        offsets.append(offsets[-1] + (2 if ord(char) > 0xffff else 1))
    source = [(normalize(m.group()), offsets[m.start()]) for m in re.finditer(r"[^\W_]+(?:['’][^\W_]+)*", content, re.UNICODE)]
    result = model.transcribe(str(path), language="it", word_timestamps=True, fp16=False, verbose=False, condition_on_previous_text=False, temperature=(0.0, 0.2, 0.4, 0.6))
    spoken = []
    for seg in result["segments"]:
        for w in seg.get("words", []):
            key = normalize(w["word"])
            start, end = float(w["start"]), float(w["end"])
            if key and math.isfinite(start) and math.isfinite(end) and 0 <= start <= end <= length + 0.2:
                spoken.append((key, start, min(end, length)))
    # Compare actual transcription against every chapter in part 3; no automatic renaming.
    candidates = []
    spoken_keys = [w[0] for w in spoken]
    for candidate in sorted(TEXT.glob("capitolo-*.txt")):
        number = int(candidate.stem.split("-")[-1])
        if not 50 <= number <= 117:
            continue
        raw = candidate.read_bytes().decode("utf-8-sig")
        keys = [normalize(m.group()) for m in re.finditer(r"[^\W_]+(?:['’][^\W_]+)*", raw, re.UNICODE)]
        score = sum(b.size for b in SequenceMatcher(None, keys, spoken_keys, autojunk=False).get_matching_blocks()) / max(1, len(keys))
        candidates.append({"chapter": candidate.stem, "coverage": round(score, 3)})
    candidates.sort(key=lambda x: x["coverage"], reverse=True)
    diagnostic = {"chapter": stem, "spoken_words": len(spoken), "best_matches": candidates[:5]}
    Path("retry-diagnostics").mkdir(exist_ok=True)
    (Path("retry-diagnostics") / (stem + ".json")).write_text(json.dumps(diagnostic, indent=2), encoding="utf-8")
    print(json.dumps(diagnostic), flush=True)
    matcher = SequenceMatcher(None, [w[0] for w in source], [w[0] for w in spoken], autojunk=False)
    mapped = []
    for tag, a, b, c, d in matcher.get_opcodes():
        if tag == "equal":
            for i, j in zip(range(a, b), range(c, d)):
                start, end = round(spoken[j][1], 3), round(spoken[j][2], 3)
                if start <= end and (not mapped or start >= mapped[-1]["start"]):
                    mapped.append({"offset": source[i][1], "start": start, "end": end})
    coverage = len(mapped) / max(1, len(source))
    data = {"chapter": stem, "method": "whisper-small-word-timestamps", "coverage": round(coverage, 3), "duration": round(length, 3), "matched": len(mapped), "total": len(source), "words": mapped}
    if coverage < .55 or not candidates or candidates[0]["chapter"] != stem:
        raise ValueError(f"Unverified alignment {stem}: {coverage:.1%}")
    ROOT.mkdir(parents=True, exist_ok=True)
    (ROOT / (stem + ".words.json")).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{stem}: {len(mapped)}/{len(source)} words ({coverage:.1%})", flush=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--first", type=int, required=True)
    parser.add_argument("--last", type=int, required=True)
    args = parser.parse_args()
    if not 50 <= args.first <= args.last <= 117:
        parser.error("Chapter range must be within 50..117")
    model = whisper.load_model("small")
    for chapter in range(args.first, args.last + 1):
        run(chapter, model)
