CREATE TABLE accounts (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  temporary_password INTEGER NOT NULL DEFAULT 1 CHECK(temporary_password IN(0,1))
) STRICT;
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_account ON sessions(account_id);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE verification_limits (
  scope TEXT PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX verification_limits_expiry ON verification_limits(expires_at);
CREATE TRIGGER accounts_id_immutable BEFORE UPDATE OF id ON accounts
BEGIN SELECT RAISE(ABORT,'Account ID is immutable'); END;
CREATE TRIGGER accounts_revoke_sessions AFTER UPDATE OF password_hash,email ON accounts
BEGIN DELETE FROM sessions WHERE account_id=NEW.id; END;
CREATE TRIGGER memberships_revoke_sessions AFTER DELETE ON memberships
BEGIN DELETE FROM sessions WHERE account_id=OLD.user_id; END;
