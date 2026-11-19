// Flags paragraphs repeated across many city pages (boilerplate risk).
// Usage: node scripts/check-uniqueness.mjs [count=60] [base=http://127.0.0.1:3000]
import { DatabaseSync } from 'node:sqlite';

const count = Number(process.argv[2]) || 60;
const base = process.argv[3] || 'http://127.0.0.1:3000';
const db = new DatabaseSync('data/namaz.db', { readOnly: true });
const all = db.prepare('SELECT slug FROM places WHERE is_city = 1 ORDER BY rank').all().map((r) => r.slug);
const step = Math.max(1, Math.floor(all.length / count));
const sample = all.filter((_, i) => i % step === 0).slice(0, count);

const seen = new Map();
let words = 0;
for (const slug of sample) {
  const html = await (await fetch(`${base}/${slug}`)).text();
  const main = html.match(/<main>([\s\S]*)<\/main>/)?.[1] ?? '';
  words += main.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  const blocks = [...main.matchAll(/<(p|dd|li)[^>]*>([\s\S]*?)<\/\1>/g)]
    .map((m) => m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
    .filter((t) => t.split(' ').length >= 12); // ignore short labels
  for (const t of new Set(blocks)) seen.set(t, (seen.get(t) ?? 0) + 1);
}
const limit = Math.ceil(sample.length * 0.05);
const repeated = [...seen.entries()].filter(([, n]) => n > limit).sort((a, b) => b[1] - a[1]);
console.log(`${sample.length} city pages, avg ${Math.round(words / sample.length)} words; ${seen.size} distinct long blocks`);
console.log(`Blocks on more than 5% of pages (${limit}+): ${repeated.length}`);
for (const [t, n] of repeated) console.log(`  ${n}/${sample.length}  ${t.slice(0, 110)}${t.length > 110 ? '…' : ''}`);
