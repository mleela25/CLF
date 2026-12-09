"""Load the prepared real sentiment dataset into MongoDB."""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from pymongo import ASCENDING, MongoClient, UpdateOne

ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from core.config import get_settings  # noqa: E402


DATASET_PATH = ROOT / "database" / "datasets" / "processed" / "sentiment_50000.jsonl"
METADATA_PATH = ROOT / "database" / "datasets" / "processed" / "sentiment_50000.metadata.json"
DATASET_ID = "indic-sentiment-50000"
BATCH_SIZE = 500


def import_dataset() -> dict[str, int | str]:
    if not DATASET_PATH.exists() or not METADATA_PATH.exists():
        raise FileNotFoundError("Run database/datasets/prepare_sentiment_dataset.py first")

    settings = get_settings()
    client = MongoClient(settings.mongo_uri, serverSelectionTimeoutMS=5000)
    try:
        client.admin.command("ping")
        database = client[settings.mongo_db]
        samples = database["sentiment_samples"]
        metadata_collection = database["dataset_metadata"]

        samples.delete_many({"datasetId": DATASET_ID})
        operations: list[UpdateOne] = []
        imported = 0
        with DATASET_PATH.open(encoding="utf-8") as source:
            for line in source:
                row = json.loads(line)
                row["datasetId"] = DATASET_ID
                operations.append(
                    UpdateOne(
                        {"datasetId": DATASET_ID, "id": row["id"]},
                        {"$set": row},
                        upsert=True,
                    )
                )
                if len(operations) == BATCH_SIZE:
                    samples.bulk_write(operations, ordered=False)
                    imported += len(operations)
                    operations.clear()
            if operations:
                samples.bulk_write(operations, ordered=False)
                imported += len(operations)

        samples.create_index(
            [("datasetId", ASCENDING), ("id", ASCENDING)], unique=True, name="dataset_id"
        )
        samples.create_index(
            [("datasetId", ASCENDING), ("language", ASCENDING), ("label", ASCENDING)],
            name="dataset_language_label",
        )
        samples.create_index(
            [("datasetId", ASCENDING), ("split", ASCENDING)], name="dataset_split"
        )

        metadata = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
        metadata.update({
            "datasetId": DATASET_ID,
            "importedAt": datetime.now(timezone.utc).isoformat(),
            "collection": "sentiment_samples",
        })
        metadata_collection.replace_one({"datasetId": DATASET_ID}, metadata, upsert=True)
        stored = samples.count_documents({"datasetId": DATASET_ID})
        return {"datasetId": DATASET_ID, "collection": "sentiment_samples", "imported": imported, "stored": stored}
    finally:
        client.close()


if __name__ == "__main__":
    print(json.dumps(import_dataset(), indent=2))