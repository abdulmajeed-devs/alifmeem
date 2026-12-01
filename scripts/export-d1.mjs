import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import * as sqlite from 'node:sqlite';
import { parseArgs } from 'node:util';
import { quranTables } from './quran-data.mjs';

const { values } = parseArgs({ options: {
  source: { type: 'string' }, snapshot: { type: 'string' }, out: { type: 'string' },
} });
if (!values.snapshot || !values.out) {
  throw new Error('Usage: npm run d1:export -- --snapshot <private.db> --out <new-private-dir> [--source <live.db>]');
}

function privatePath(path) {
  const relativePath = relative(process.cwd(), resolve(path));
  if (!isAbsolute(relativePath) && relativePath !== '..' && !relativePath.startsWith(`..${sep}`)) {
    throw new Error('Keep the snapshot and SQL export outside the repository.');
  }
  return resolve(path);
}

const snapshot = privatePath(values.snapshot);
const out = privatePath(values.out);
if (existsSync(out)) throw new Error(`Export directory already exists: ${out}`);
if (values.source) {
  if (typeof sqlite.backup !== 'function') throw new Error('Use Node 22.16 or later to create an online SQLite snapshot.');
  if (existsSync(snapshot)) throw new Error(`Snapshot already exists: ${snapshot}`);
  mkdirSync(dirname(snapshot), { recursive: true });
  const source = new sqlite.DatabaseSync(values.source, { readOnly: true });
  try {
    await sqlite.backup(source, snapshot);
  } finally {
    source.close();
  }
}

function digestRows(rows, cols) {
  const hash = createHash('sha256');
  for (const row of rows) hash.update(JSON.stringify(cols.map((col) => row[col])) + '\n');
  return hash.digest('hex');
}

function sqlValue(value) {
  if (value === null) return 'NULL';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string') {
    if (value.includes('\0')) return `CAST(X'${Buffer.from(value).toString('hex')}' AS TEXT)`;
    return `'${value.replaceAll("'", "''")}'`;
  }
  throw new Error(`Unsupported SQLite value type: ${typeof value}`);
}

const places = {
  table: 'places', order: 'id',
  cols: ['id', 'name', 'province', 'lat', 'lon', 'population', 'elevation', 'feature', 'is_city', 'rank',
    'slug', 'search', 'near_id', 'near_km', 'near_bearing'],
};
const months = { table: 'aladhan_months', cols: ['place_id', 'ym', 'data', 'fetched_at'], order: 'place_id, ym' };
const quran = quranTables();
const select = ({ table, cols, order }) => `SELECT ${cols.join(', ')} FROM ${table} ORDER BY ${order}`;
const db = new sqlite.DatabaseSync(snapshot, { readOnly: true });
const MAX_STATEMENT = 80 * 1024;
const MAX_FILE = 8 * 1024 * 1024;

function exportTable(spec) {
  const prefix = `INSERT INTO ${spec.table} (${spec.cols.join(', ')}) VALUES `;
  const statements = [];
  let statement = prefix;
  let bytes = 0;
  let rows = 0;
  const files = [];
  const digest = createHash('sha256');
  const flushFile = () => {
    if (!statements.length) return;
    const text = statements.join('');
    const file = `${String(files.length + 1).padStart(3, '0')}-${spec.table}.sql`;
    writeFileSync(resolve(out, file), text, { flag: 'wx' });
    files.push({ file, sha256: createHash('sha256').update(text).digest('hex'), bytes });
    statements.length = 0;
    bytes = 0;
  };
  const flushStatement = () => {
    if (statement === prefix) return;
    const sql = statement + ';\n';
    const size = Buffer.byteLength(sql);
    if (bytes + size > MAX_FILE) flushFile();
    statements.push(sql);
    bytes += size;
    statement = prefix;
  };

  let statementBytes = Buffer.byteLength(prefix);
  for (const row of db.prepare(select(spec)).iterate()) {
    const values = spec.cols.map((col) => row[col]);
    digest.update(JSON.stringify(values) + '\n');
    const tuple = `(${values.map(sqlValue).join(',')})`;
    const size = Buffer.byteLength(tuple);
    if (size + Buffer.byteLength(prefix) + 2 > MAX_STATEMENT) throw new Error(`Oversized row in ${spec.table}`);
    if (statementBytes + size + 3 > MAX_STATEMENT) {
      flushStatement();
      statementBytes = Buffer.byteLength(prefix);
    }
    const delimiter = statement === prefix ? '' : ',';
    statement += delimiter + tuple;
    statementBytes += delimiter.length + size;
    rows++;
  }
  flushStatement();
  flushFile();
  return { table: spec.table, rows, sha256: digest.digest('hex'), files };
}

try {
  for (const table of quran) {
    if (digestRows(db.prepare(select(table)).iterate(), table.cols) !== digestRows(table.rows, table.cols)) {
      throw new Error(`${table.table} differs from data/quran.json. Use matching Quran source and snapshot before exporting.`);
    }
  }
  const snapshotHash = createHash('sha256');
  for await (const chunk of createReadStream(snapshot)) snapshotHash.update(chunk);
  let revision;
  try { revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { revision = null; }
  mkdirSync(out);
  const tables = [places, ...quran, months].map(exportTable);
  const { n: cityPages } = db.prepare('SELECT COUNT(*) AS n FROM places WHERE is_city = 1').get();
  const calendars = db.prepare(
    'SELECT ym, COUNT(*) AS n, MAX(fetched_at) AS last FROM aladhan_months GROUP BY ym ORDER BY ym',
  ).all();
  writeFileSync(resolve(out, 'manifest.json'), JSON.stringify({
    revision, snapshotSha256: snapshotHash.digest('hex'), cityPages, calendars, tables,
  }, null, 2) + '\n', { flag: 'wx' });
  console.log(`D1 export saved to ${out}`);
  for (const table of tables) console.log(`${table.table}: ${table.rows} rows, ${table.files.length} files`);
} finally {
  db.close();
}
