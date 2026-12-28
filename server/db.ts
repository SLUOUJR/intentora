import { chmodSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Each entry runs once, in order; never edit a shipped migration, add a new one.
const MIGRATIONS = [
  `CREATE TABLE users (
     id TEXT PRIMARY KEY,
     username TEXT NOT NULL UNIQUE COLLATE NOCASE,
     password_hash TEXT NOT NULL,
     created_at TEXT NOT NULL
   );
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     created_at TEXT NOT NULL,
     expires_at TEXT NOT NULL
   );
   CREATE INDEX sessions_user ON sessions(user_id);
   CREATE TABLE projects (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     name TEXT NOT NULL,
     data TEXT NOT NULL,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );
   CREATE INDEX projects_user ON projects(user_id, updated_at);`,
  `CREATE TABLE user_settings (
     user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     data TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );
   CREATE TABLE library_blocks (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     data TEXT NOT NULL,
     created_at TEXT NOT NULL
   );
   CREATE INDEX library_blocks_user ON library_blocks(user_id, created_at);
   CREATE TABLE project_versions (
     id TEXT PRIMARY KEY,
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     name TEXT NOT NULL,
     kind TEXT NOT NULL,
     data TEXT NOT NULL,
     created_at TEXT NOT NULL
   );
   CREATE INDEX project_versions_project ON project_versions(project_id, created_at);`,
  `ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'member';
   ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
   ALTER TABLE users ADD COLUMN totp_secret TEXT;
   ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE users ADD COLUMN totp_last_step INTEGER NOT NULL DEFAULT 0;
   UPDATE users SET role = 'owner' WHERE id = (SELECT id FROM users ORDER BY created_at, rowid LIMIT 1);
   CREATE UNIQUE INDEX users_single_owner ON users(role) WHERE role = 'owner';
   ALTER TABLE sessions ADD COLUMN id TEXT;
   ALTER TABLE sessions ADD COLUMN last_seen_at TEXT;
   ALTER TABLE sessions ADD COLUMN user_agent TEXT NOT NULL DEFAULT '';
   UPDATE sessions SET id = lower(hex(randomblob(16))), last_seen_at = created_at;
   CREATE UNIQUE INDEX sessions_id ON sessions(id);
   CREATE TABLE recovery_codes (
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     code_hash TEXT NOT NULL,
     PRIMARY KEY (user_id, code_hash)
   );
   CREATE TABLE plans (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     position INTEGER NOT NULL,
     is_default INTEGER NOT NULL DEFAULT 0,
     max_projects INTEGER NOT NULL,
     max_versions INTEGER NOT NULL,
     max_blocks INTEGER NOT NULL,
     max_storage_bytes INTEGER NOT NULL
   );
   CREATE UNIQUE INDEX plans_single_default ON plans(is_default) WHERE is_default = 1;
   INSERT INTO plans VALUES
     ('free', 'Free', 1, 1, 3, 10, 10, 52428800),
     ('pro', 'Pro', 2, 0, 50, 40, 100, 1073741824),
     ('studio', 'Studio', 3, 0, 500, 40, 100, 5368709120);
   CREATE TABLE subscriptions (
     user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     plan_id TEXT NOT NULL REFERENCES plans(id),
     started_at TEXT NOT NULL,
     expires_at TEXT
   );
   CREATE TABLE plan_requests (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
     plan_id TEXT NOT NULL REFERENCES plans(id),
     note TEXT NOT NULL,
     created_at TEXT NOT NULL
   );
   CREATE TABLE access_links (
     id TEXT PRIMARY KEY,
     token_hash TEXT NOT NULL UNIQUE,
     kind TEXT NOT NULL,
     user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
     plan_id TEXT REFERENCES plans(id),
     created_at TEXT NOT NULL,
     expires_at TEXT NOT NULL
   );
   CREATE TABLE audit_events (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     at TEXT NOT NULL,
     action TEXT NOT NULL,
     actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
     target_id TEXT REFERENCES users(id) ON DELETE SET NULL,
     detail TEXT NOT NULL DEFAULT '',
     address TEXT NOT NULL DEFAULT ''
   );
   CREATE INDEX audit_events_at ON audit_events(at);
   CREATE TABLE instance_settings (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   );`,
];

export type Database = DatabaseSync;

export function openDatabase(dataDir: string | null): Database {
  let location = ':memory:';
  if (dataDir) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    location = join(dataDir, 'intentora.db');
  }
  const db = new DatabaseSync(location);
  // Other accounts on the computer must not read it. Windows ignores these modes and relies on the folder's own permissions.
  if (dataDir) {
    chmodSync(dataDir, 0o700);
    chmodSync(location, 0o600);
  }
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
  migrate(db);
  return db;
}

function migrate(db: Database): void {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number } | undefined;
  const current = row?.user_version ?? 0;
  for (let version = current; version < MIGRATIONS.length; version += 1) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[version] ?? '');
      db.exec(`PRAGMA user_version = ${version + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
}

export function transaction<T>(db: Database, run: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const outcome = run();
    db.exec('COMMIT');
    return outcome;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
