CREATE TABLE research_aggregate_consents (
    owner INTEGER NOT NULL,
    session_id TEXT NOT NULL,
    granted_at REAL NOT NULL,
    PRIMARY KEY(owner,session_id),
    FOREIGN KEY(owner,session_id) REFERENCES research_trials(owner,session_id) ON DELETE CASCADE
);
