CREATE TABLE research_trials (
    session_id TEXT NOT NULL,
    owner INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    participant TEXT NOT NULL,
    consent_at TEXT NOT NULL,
    started_at TEXT NOT NULL,
    result_json TEXT NOT NULL,
    PRIMARY KEY(owner,session_id)
);
CREATE INDEX research_trials_owner_started ON research_trials(owner,started_at);
