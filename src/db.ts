// SQLite via Node's built-in node:sqlite (no native module to compile on the VPS).
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import type { Database, SqlValue } from './lib/database.ts';

export type Db = DatabaseSync;

let db: DatabaseSync | null = null;

export function openDb(path = process.env.DB_PATH ?? 'data/namaz.db'): DatabaseSync {
  if (db) return db;
  if (!existsSync(path)) throw new Error(`Database not found at ${path}. Run: npm run db:build`);
  db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');
  return db;
}

export function sqliteDatabase(db: DatabaseSync): Database {
  return {
    async first<T>(sql: string, ...values: SqlValue[]) {
      return (db.prepare(sql).get(...values) as T | undefined) ?? null;
    },
    async all<T>(sql: string, ...values: SqlValue[]) {
      return db.prepare(sql).all(...values) as T[];
    },
    async run(sql, ...values) {
      return Number(db.prepare(sql).run(...values).changes);
    },
    async batch(queries) {
      db.exec('BEGIN');
      try {
        for (const [sql, ...values] of queries) db.prepare(sql).run(...values);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
