-- Migration script: Remove legacy image-based credential recovery feature
-- 
-- PURPOSE: Upgrade database from old version (with image enrollment) to new simplified version
-- WHEN TO USE: Only when upgrading from versions that had image-based recovery
-- NEW INSTALLATIONS: Ignore this file - use schema.sql directly
-- 
-- WARNING: This migration:
--   - Removes stored image verifiers
--   - Invalidates old reset and reveal sessions
--   - Retains accounts, passwords, roles, website content and media
-- 
-- USAGE: sqlite3 your-database.db < auth/drop-image-credential.sql

DROP TRIGGER memberships_revoke_sessions;
DROP TRIGGER accounts_revoke_sessions;
DROP TRIGGER accounts_id_immutable;

CREATE TABLE accounts_replacement (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  temporary_password INTEGER NOT NULL DEFAULT 1 CHECK(temporary_password IN(0,1))
) STRICT;
INSERT INTO accounts_replacement SELECT id,email,password_hash,temporary_password FROM accounts;

CREATE TABLE sessions_replacement (
  token_hash TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts_replacement(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) STRICT;
INSERT INTO sessions_replacement SELECT token_hash,account_id,expires_at FROM sessions WHERE purpose='login';

DROP TABLE sessions;
DROP TABLE accounts;
ALTER TABLE accounts_replacement RENAME TO accounts;
ALTER TABLE sessions_replacement RENAME TO sessions;

CREATE INDEX sessions_account ON sessions(account_id);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TRIGGER accounts_id_immutable BEFORE UPDATE OF id ON accounts
BEGIN SELECT RAISE(ABORT,'Account ID is immutable'); END;
CREATE TRIGGER accounts_revoke_sessions AFTER UPDATE OF password_hash,email ON accounts
BEGIN DELETE FROM sessions WHERE account_id=NEW.id; END;
CREATE TRIGGER memberships_revoke_sessions AFTER DELETE ON memberships
BEGIN DELETE FROM sessions WHERE account_id=OLD.user_id; END;
DELETE FROM verification_limits WHERE scope='image-recovery' OR scope LIKE 'recover:%'
  OR scope LIKE 'reset:%' OR scope LIKE 'manage-images:%' OR scope LIKE 'image-enrollment:%';
