"""Download and prepare the real 50,000-row project sentiment dataset."""

from __future__ import annotations

import hashlib
import json
import sys
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

from langdetect import LangDetectException, detect_langs

try:
    import pyarrow.parquet as parquet
except ImportError as exc:  # pragma: no cover - exercised in a clean environment
    raise SystemExit("Install pyarrow first: python -m pip install pyarrow") from exc


ROOT = Path(__file__).resolve().parent.parent
SOURCE_DIR = ROOT / "datasets" / "sentiment"
OUTPUT_DIR = ROOT / "datasets" / "processed"
SOURCE_URL = (
    "https://huggingface.co/datasets/Advaith1612/INDIC_SENTIMENT/"
    "resolve/main/data/train-00000-of-00001.parquet"
)
SOURCE_REVISION = "main"
SOURCE_PATH = SOURCE_DIR / "indic_sentiment_train.parquet"
OUTPUT_PATH = OUTPUT_DIR / "sentiment_50000.jsonl"
METADATA_PATH = OUTPUT_DIR / "sentiment_50000.metadata.json"
TARGET_SIZE = 50_000
LANGUAGES = ("hi", "ta", "te", "bn", "mr", "gu", "kn", "ml", "pa")
LABELS = {"positive", "negative", "neutral"}

# Unicode script ranges provide a reproducible language field for the source,
# which has review text and labels but no language column.
SCRIPT_RANGES = {
    "hi": (0x0900, 0x097F),
    "bn": (0x0980, 0x09FF),
    "pa": (0x0A00, 0x0A7F),
    "gu": (0x0A80, 0x0AFF),
    "ta": (0x0B80, 0x0BFF),
    "te": (0x0C00, 0x0C7F),
    "kn": (0x0C80, 0x0CFF),
    "ml": (0x0D00, 0x0D7F),
}


def detect_language(text: str) -> str | None:
    counts = Counter(
        language
        for character in text
        for language, (start, end) in SCRIPT_RANGES.items()
        if start <= ord(character) <= end
    )
    if not counts:
        return None
    language, script_count = counts.most_common(1)[0]
    if script_count / max(1, sum(counts.values())) < 0.6:
        return None
    if language == "hi":
        try:
            detected = detect_langs(text)
            marathi = next((item.prob for item in detected if item.lang == "mr"), 0.0)
            hindi = next((item.prob for item in detected if item.lang == "hi"), 0.0)
            if marathi >= 0.5 and marathi > hindi:
                return "mr"
        except LangDetectException:
            pass
    return language


def download_source() -> None:
    SOURCE_DIR.mkdir(parents=True, exist_ok=True)
    if SOURCE_PATH.exists():
        return
    print(f"Downloading real source: {SOURCE_URL}")
    urllib.request.urlretrieve(SOURCE_URL, SOURCE_PATH)


def load_rows() -> tuple[list[dict[str, str]], dict[str, int]]:
    table = parquet.read_table(SOURCE_PATH, columns=["INDIC REVIEW", "LABEL", "ID"])
    rows: list[dict[str, str]] = []
    excluded = Counter()
    seen: set[tuple[str, str, str]] = set()

    for source_id, raw_text, raw_label in zip(
        table["ID"].to_pylist(),
        table["INDIC REVIEW"].to_pylist(),
        table["LABEL"].to_pylist(),
    ):
        text = str(raw_text or "").strip()
        label = str(raw_label or "").strip().lower()
        if not text or not label:
            excluded["missing_values"] += 1
            continue
        if label not in LABELS:
            label = {"0": "negative", "1": "neutral", "2": "positive"}.get(label, "")
        if label not in LABELS:
            excluded["unsupported_labels"] += 1
            continue
        language = detect_language(text)
        if language not in LANGUAGES:
            excluded["unsupported_or_ambiguous_language"] += 1
            continue
        key = (text, language, label)
        if key in seen:
            excluded["duplicates"] += 1
            continue
        seen.add(key)
        rows.append({"id": str(source_id), "text": text, "language": language, "label": label})

    return rows, dict(excluded)


def allocate_targets(available: Counter[str]) -> dict[str, int]:
    if len(available) != len(LANGUAGES):
        missing = sorted(set(LANGUAGES) - set(available))
        raise RuntimeError(f"Source has no usable rows for: {', '.join(missing)}")
    if sum(available.values()) < TARGET_SIZE:
        raise RuntimeError(f"Only {sum(available.values())} usable rows are available; {TARGET_SIZE} required")

    total = sum(available.values())
    targets = {language: min(available[language], TARGET_SIZE * available[language] // total) for language in LANGUAGES}
    remaining = TARGET_SIZE - sum(targets.values())
    for language in sorted(LANGUAGES, key=lambda item: (-available[item], item)):
        if remaining == 0:
            break
        if targets[language] < available[language]:
            targets[language] += 1
            remaining -= 1
    if remaining:
        raise RuntimeError("Could not allocate exactly 50,000 source rows")
    return targets


def prepare() -> dict[str, object]:
    download_source()
    rows, excluded = load_rows()
    by_language: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in rows:
        by_language[row["language"]].append(row)
    targets = allocate_targets(Counter({language: len(by_language[language]) for language in LANGUAGES}))

    selected: list[dict[str, str]] = []
    for language in LANGUAGES:
        language_rows = sorted(by_language[language], key=lambda row: hashlib.sha256(row["id"].encode()).hexdigest())
        selected.extend(language_rows[:targets[language]])
    selected.sort(key=lambda row: (row["language"], row["id"]))
    for index, row in enumerate(selected, start=1):
        row["id"] = str(index)
        row["split"] = "train" if index <= 40_000 else "validation" if index <= 45_000 else "test"

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", encoding="utf-8") as output:
        for row in selected:
            output.write(json.dumps(row, ensure_ascii=False) + "\n")

    language_counts = Counter(row["language"] for row in selected)
    label_counts = Counter(row["label"] for row in selected)
    split_counts = Counter(row["split"] for row in selected)
    metadata = {
        "source": SOURCE_URL,
        "source_revision": SOURCE_REVISION,
        "total_samples": len(selected),
        "languages": dict(language_counts),
        "labels": dict(label_counts),
        "splits": dict(split_counts),
        "missing_values": sum(1 for row in selected if any(not row[field] for field in ("id", "text", "language", "label"))),
        "duplicate_values": len(selected) - len({(row["text"], row["language"], row["label"]) for row in selected}),
        "excluded_source_rows": excluded,
        "fields": ["id", "text", "language", "label", "split"],
    }
    METADATA_PATH.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return metadata


if __name__ == "__main__":
    try:
        result = prepare()
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"Dataset preparation failed: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
    print(json.dumps(result, ensure_ascii=False, indent=2))