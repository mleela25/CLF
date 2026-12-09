# Database dataset module

The real source, preparation module, and generated artifacts are kept under
this database-owned directory:

```bash
backend/.venv/bin/python database/datasets/prepare_sentiment_dataset.py
backend/.venv/bin/python database/mongodb/import_sentiment_dataset.py
```

The preparation module writes `processed/sentiment_50000.jsonl` and metadata.
The MongoDB importer stores rows in `sentiment_samples` and metadata in
`dataset_metadata`.

The module also defines `raw/bias`, `raw/fairness`, `raw/audio_to_text`, and
`raw/video_to_text`. Add licensed JSONL records to those directories and run:

```bash
backend/.venv/bin/python database/datasets/prepare_multimodal_datasets.py
```

The validator reports `source_required` for empty categories and never creates
fake bias, fairness, audio, or video records. See `catalog.json` for required
fields and source provenance.

## Additional dataset modules

The database dataset module also defines `raw/bias`, `raw/fairness`,
`raw/audio_to_text`, and `raw/video_to_text`. Validate real JSONL records with:

```bash
backend/.venv/bin/python database/datasets/prepare_multimodal_datasets.py
```

Empty categories report `source_required`; no fake bias, fairness, audio, or
video records are generated.