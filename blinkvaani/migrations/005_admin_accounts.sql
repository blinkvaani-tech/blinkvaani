ALTER TABLE accounts ADD COLUMN created_at REAL;
CREATE INDEX account_registration_date ON accounts(created_at);
CREATE TABLE deletion_requests(
    owner INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    requested_at REAL NOT NULL
);
CREATE INDEX audit_time ON audit(at);
