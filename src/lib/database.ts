export type SqlValue = string | number | null;
export type Query = readonly [sql: string, ...values: SqlValue[]];

export interface Database {
  first<T>(sql: string, ...values: SqlValue[]): Promise<T | null>;
  all<T>(sql: string, ...values: SqlValue[]): Promise<T[]>;
  run(sql: string, ...values: SqlValue[]): Promise<number>;
  batch(queries: readonly Query[]): Promise<void>;
}
