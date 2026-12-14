CREATE TABLE google_identities (subject TEXT PRIMARY KEY, owner INTEGER UNIQUE NOT NULL REFERENCES accounts(id) ON DELETE CASCADE);
CREATE TABLE google_attempts (state TEXT PRIMARY KEY, browser TEXT NOT NULL, nonce TEXT NOT NULL, verifier TEXT NOT NULL, expires REAL NOT NULL, link_session TEXT);
CREATE INDEX google_attempt_expiry ON google_attempts(expires);
