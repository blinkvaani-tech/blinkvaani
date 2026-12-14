ALTER TABLE messages ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1));
ALTER TABLE deliveries ADD COLUMN acknowledged_at REAL;
ALTER TABLE feedback ADD COLUMN resolved INTEGER NOT NULL DEFAULT 0 CHECK(resolved IN (0,1));
ALTER TABLE links ADD COLUMN allow_messages INTEGER NOT NULL DEFAULT 1 CHECK(allow_messages IN (0,1));
ALTER TABLE links ADD COLUMN allow_help INTEGER NOT NULL DEFAULT 1 CHECK(allow_help IN (0,1));
CREATE TABLE communication_sessions(owner INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, nonce TEXT NOT NULL, started REAL NOT NULL, PRIMARY KEY(owner,nonce));
CREATE INDEX message_owner_time ON messages(owner,at);
CREATE INDEX practice_owner_time ON practice(owner,at);
CREATE INDEX caregiver_inbox ON deliveries(carer,at);
CREATE INDEX session_expiry ON sessions(expires);

ALTER TABLE accounts ADD COLUMN otp_secret TEXT;
ALTER TABLE accounts ADD COLUMN otp_step INTEGER DEFAULT -1;
