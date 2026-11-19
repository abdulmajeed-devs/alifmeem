// Loads data/quran.json into SQLite (quran_surahs, quran_ayahs). Run by `npm run db:build`.
// Arabic: Tanzil Uthmani text (verbatim, attribution required). English: Pickthall (1930, public domain).
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(process.env.DB_PATH ?? 'data/namaz.db');
db.exec('DROP TABLE IF EXISTS quran_ayahs; DROP TABLE IF EXISTS quran_surahs;'); // columns may change between versions
db.exec(readFileSync('db/schema.sql', 'utf8'));
const { surahs } = JSON.parse(readFileSync('data/quran.json', 'utf8'));
// URL slugs as people search them: "Ar-Rahmaan" -> "rahman", "Al-Faatiha" -> "fatiha".
const slugify = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  .replace(/^a[lrsdtnz]h?-/, '').replace(/aa/g, 'a').replace(/ii/g, 'i');

db.exec('BEGIN');
const s = db.prepare('INSERT INTO quran_surahs (n, slug, name, ar_name, meaning, type, ayah_count, rev_order, rukus, juz_from, juz_to, sajda, words) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
const a = db.prepare('INSERT INTO quran_ayahs (surah, n, ar, en, juz) VALUES (?,?,?,?,?)');
const used = new Set();
for (const x of surahs) {
  let slug = slugify(x.name);
  if (used.has(slug)) slug = `${slug}-${x.n}`;
  used.add(slug);
  s.run(x.n, slug, x.name, x.ar_name, x.meaning, x.type, x.ayahs.length, x.order, x.rukus, x.juz[0], x.juz[1], x.sajda.join(','), x.words);
  x.ayahs.forEach(([ar, en], i) => a.run(x.n, i + 1, ar, en, x.ayah_juz[i]));
}
db.exec('COMMIT');
console.log(`Quran loaded: ${surahs.length} surahs, ${surahs.reduce((t, x) => t + x.ayahs.length, 0)} ayahs`);
