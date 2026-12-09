"""Index real local bias, fairness, audio, and video dataset records."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "database" / "datasets" / "raw"
PROCESSED_DIR = ROOT / "database" / "datasets" / "processed"
REQUIRED_FIELDS = {
    "bias": {"id", "text", "language", "protected_attribute", "protected_group", "label", "source"},
    "fairness": {"id", "language", "gold_label", "predicted_label", "split", "model", "source"},
    "audio_to_text": {"id", "audio_path", "language", "transcript", "duration_seconds", "source"},
    "video_to_text": {"id", "video_path", "language", "transcript", "segments", "source"},
}


def prepare_category(category: str) -> dict[str, object]:
    required = REQUIRED_FIELDS[category]
    source_dir = RAW_DIR / category
    files = sorted(source_dir.glob("*.jsonl"))
    if not files:
        return {"category": category, "status": "source_required", "records": 0, "files": []}

    rows: list[dict[str, object]] = []
    errors: list[str] = []
    seen: set[str] = set()
    for path in files:
        with path.open(encoding="utf-8") as source:
            for line_number, line in enumerate(source, start=1):
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                except json.JSONDecodeError as exc:
                    errors.append(f"{path}:{line_number}: invalid JSON ({exc.msg})")
                    continue
                missing = sorted(required - set(row))
                if missing:
                    errors.append(f"{path}:{line_number}: missing {', '.join(missing)}")
                    continue
                record_id = str(row["id"])
                if record_id in seen:
                    errors.append(f"{path}:{line_number}: duplicate id {record_id}")
                    continue
                seen.add(record_id)
                row["category"] = category
                rows.append(row)

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    output = PROCESSED_DIR / f"{category}.jsonl"
    with output.open("w", encoding="utf-8") as target:
        for row in rows:
            target.write(json.dumps(row, ensure_ascii=False) + "\n")
    result = {"category": category, "status": "ready" if not errors else "invalid", "records": len(rows), "files": [str(path.relative_to(ROOT)) for path in files], "errors": errors}
    (PROCESSED_DIR / f"{category}.metadata.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if errors:
        raise ValueError(f"{category} has {len(errors)} invalid records")
    return result


if __name__ == "__main__":
    print(json.dumps([prepare_category(category) for category in REQUIRED_FIELDS], ensure_ascii=False, indent=2))