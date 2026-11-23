import { readFileSync } from 'node:fs';

export const surahColumns = [
  'n', 'slug', 'name', 'ar_name', 'meaning', 'type', 'ayah_count', 'rev_order',
  'rukus', 'juz_from', 'juz_to', 'sajda', 'words',
];
export const ayahColumns = ['surah', 'n', 'ar', 'en', 'juz'];

// Keep the original slug rules so existing Quran URLs stay stable.
const slugify = (name) => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  .replace(/^a[lrsdtnz]h?-/, '').replace(/aa/g, 'a').replace(/ii/g, 'i');

export function readQuran() {
  const { surahs } = JSON.parse(readFileSync('data/quran.json', 'utf8'));
  const used = new Set();
  const chapters = [];
  const ayahs = [];
  for (const s of surahs) {
    let slug = slugify(s.name);
    if (used.has(slug)) slug = `${slug}-${s.n}`;
    used.add(slug);
    chapters.push({
      n: s.n, slug, name: s.name, ar_name: s.ar_name, meaning: s.meaning, type: s.type, ayah_count: s.ayahs.length,
      rev_order: s.order, rukus: s.rukus, juz_from: s.juz[0], juz_to: s.juz[1], sajda: s.sajda.join(','), words: s.words,
    });
    s.ayahs.forEach(([ar, en], i) => ayahs.push({ surah: s.n, n: i + 1, ar, en, juz: s.ayah_juz[i] }));
  }
  chapters.sort((a, b) => a.n - b.n);
  ayahs.sort((a, b) => a.surah - b.surah || a.n - b.n);
  return { chapters, ayahs };
}

export function quranTables() {
  const { chapters, ayahs } = readQuran();
  return [
    { table: 'quran_surahs', cols: surahColumns, order: 'n', rows: chapters },
    { table: 'quran_ayahs', cols: ayahColumns, order: 'surah, n', rows: ayahs },
  ];
}
