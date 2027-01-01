import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const MIGRATIONS: string[] = [
  `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT,
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    user_agent TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS lesson_progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id TEXT NOT NULL,
    lesson_id TEXT NOT NULL,
    visited_at INTEGER,
    completed_at INTEGER,
    PRIMARY KEY (user_id, topic_id, lesson_id)
  );
  CREATE INDEX IF NOT EXISTS idx_progress_user ON lesson_progress(user_id);

  CREATE TABLE IF NOT EXISTS daily_activity (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    visits INTEGER NOT NULL DEFAULT 0,
    completions INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
  );

  CREATE VIRTUAL TABLE IF NOT EXISTS content_fts USING fts5(
    topic_id, section_id, lesson_id, page UNINDEXED,
    title, body, title_folded, body_folded,
    tokenize = 'unicode61 remove_diacritics 2'
  );
  `,
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`,
  `DROP TABLE IF EXISTS content_fts;
   DROP TABLE IF EXISTS meta;`,
];

function resolveDbPath() {
  const configured = process.env.DB_PATH || '';
  if (configured) return path.resolve(configured);
  return path.resolve(process.cwd(), 'data', 'kasio.db');
}

export function openDb() {
  const file = resolveDbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  const current = db.pragma('user_version', { simple: true }) as number;
  for (let i = current; i < MIGRATIONS.length; i++) {
    const migration = MIGRATIONS[i];
    if (!migration) continue;
    const run = db.transaction(() => {
      db.exec(migration);
      db.pragma(`user_version = ${i + 1}`);
    });
    run();
  }
  return db;
}

const globalKey = '__kasio_db__';
export function useDb() {
  const g = globalThis as any;
  if (!g[globalKey]) g[globalKey] = openDb();
  return g[globalKey] as Database.Database;
}

export function closeDbForTests() {
  const g = globalThis as any;
  if (g[globalKey]) {
    try { g[globalKey].close(); } catch {}
    delete g[globalKey];
  }
}
