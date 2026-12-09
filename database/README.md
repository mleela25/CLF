# Database Schemas — Cross-Lingual Fairness Audit Platform

This folder contains the reference data definitions and migrations for the
three database layers of the platform.

```
database/
├── mongodb/        Operational store (documents)
│   ├── schemas/    JSON-Schema for each collection (validation)
│   └── migrations/ Index + seeding scripts
├── neo4j/          Knowledge graph (nodes + edges + Cypher constraints)
└── chromadb/       Vector store schema (GraphRAG embeddings)
```

No databases need to be running to demo the frontend — the Next.js app has
high-fidelity mock generators. Use the `backend/` FastAPI services to swap in
live databases when GPU/inference is enabled.

## Sentiment dataset

Prepare the real 50,000-row dataset first, then import it into MongoDB:

```bash
backend/.venv/bin/python database/datasets/prepare_sentiment_dataset.py
backend/.venv/bin/python database/mongodb/import_sentiment_dataset.py
```

Rows are stored in `sentiment_samples`, and calculated dataset metadata is
stored in `dataset_metadata`. The importer replaces only the
`indic-sentiment-50000` dataset version, so rerunning it is safe and does not
touch users, audit runs, or other collections.
