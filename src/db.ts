// SQLite via Node's built-in node:sqlite (no native module to compile on the VPS).
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';

export type Db = DatabaseSync;

let db: DatabaseSync | null = null;

export function openDb(path = process.env.DB_PATH ?? 'data/namaz.db'): DatabaseSync {
  if (db) return db;
  if (!existsSync(path)) throw new Error(`Database not found at ${path}. Run: npm run db:build`);
  db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');
  return db;
}
