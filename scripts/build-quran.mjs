// Arabic: Tanzil Uthmani text (verbatim, attribution required). English: Pickthall (1930, public domain).
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { quranTables } from './quran-data.mjs';

const db = new DatabaseSync(process.env.DB_PATH ?? 'data/namaz.db');
const tables = quranTables();
db.exec('BEGIN');
try {
  db.exec('DROP TABLE IF EXISTS quran_ayahs; DROP TABLE IF EXISTS quran_surahs;');
  db.exec(readFileSync('db/schema.sql', 'utf8'));
  for (const { table, cols, rows } of tables) {
    const insert = db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`);
    for (const row of rows) insert.run(...cols.map((c) => row[c]));
  }
  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
} finally {
  db.close();
}
console.log(`Quran loaded: ${tables[0].rows.length} surahs, ${tables[1].rows.length} ayahs`);
