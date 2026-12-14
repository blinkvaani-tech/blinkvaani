CREATE TABLE IF NOT EXISTS ml_datasets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    csv_text TEXT NOT NULL,
    metadata_json TEXT NOT NULL,
    imported_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ml_models (
    version TEXT PRIMARY KEY,
    metadata_json TEXT NOT NULL,
    artifact_b64 TEXT,
    artifact_sha256 TEXT,
    is_active INTEGER NOT NULL DEFAULT 0 CHECK(is_active IN (0,1)),
    created_at TEXT NOT NULL
);
