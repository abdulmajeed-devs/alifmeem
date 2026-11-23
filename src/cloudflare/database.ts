import type { D1Database } from '@cloudflare/workers-types';
import type { Database, SqlValue } from '../lib/database.ts';

export function d1Database(db: D1Database): Database {
  const prepare = (sql: string, values: SqlValue[]) => db.prepare(sql).bind(...values);
  return {
    first<T>(sql: string, ...values: SqlValue[]) {
      return prepare(sql, values).first<T>();
    },
    async all<T>(sql: string, ...values: SqlValue[]) {
      return (await prepare(sql, values).all<T>()).results;
    },
    async run(sql, ...values) {
      return (await prepare(sql, values).run()).meta.changes;
    },
    async batch(queries) {
      await db.batch(queries.map(([sql, ...values]) => prepare(sql, values)));
    },
  };
}
