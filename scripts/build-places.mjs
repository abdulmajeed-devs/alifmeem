// Builds data/places.sql (D1 seed) from the GeoNames Pakistan dump.
// Usage: npm run data:build   (downloads PK.zip into data/raw/ on first run)
// Data: GeoNames, CC BY 4.0 — https://www.geonames.org/ (attribution required on the site).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { join } from 'node:path';

const RAW_DIR = 'data/raw';
const ZIP = join(RAW_DIR, 'PK.zip');
const OUT = 'data/places.sql';

const PROVINCES = {
  '02': 'balochistan',
  '03': 'khyber-pakhtunkhwa',
  '04': 'punjab',
  '05': 'sindh',
  '06': 'azad-kashmir',
  '07': 'gilgit-baltistan',
  '08': 'islamabad',
};
// Abandoned, historical, destroyed places are not shown.
const EXCLUDED_FEATURES = new Set(['PPLQ', 'PPLH', 'PPLW', 'PPLCH']);
const ADMIN_FEATURES = ['PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4'];
const ROWS_PER_INSERT = 400; // keeps each statement well under D1's 100 KB limit

async function ensureZip() {
  if (existsSync(ZIP)) return;
  mkdirSync(RAW_DIR, { recursive: true });
  console.log('Downloading GeoNames PK.zip ...');
  const res = await fetch('https://download.geonames.org/export/dump/PK.zip');
  if (!res.ok) throw new Error(`GeoNames download failed: HTTP ${res.status}`);
  writeFileSync(ZIP, Buffer.from(await res.arrayBuffer()));
}

// Minimal zip reader: finds one entry via the central directory and inflates it.
function readZipEntry(buf, wanted) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('Not a zip file');
  const entries = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < entries; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Bad central directory');
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    if (name === wanted) {
      const lNameLen = buf.readUInt16LE(localOffset + 26);
      const lExtraLen = buf.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + lNameLen + lExtraLen;
      const data = buf.subarray(start, start + compSize);
      if (method === 0) return data;
      if (method === 8) return inflateRawSync(data);
      throw new Error(`Unsupported zip method ${method}`);
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`${wanted} not found in zip`);
}

const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const sq = (s) => `'${String(s).replace(/'/g, "''")}'`;

await ensureZip();
const text = readZipEntry(readFileSync(ZIP), 'PK.txt').toString('utf8');

const places = [];
const skipped = [];
for (const line of text.split('\n')) {
  if (!line) continue;
  const c = line.split('\t');
  const [id, name, ascii, , lat, lon, fclass, fcode, , , admin1, , , , pop] = c;
  if (fclass !== 'P' || EXCLUDED_FEATURES.has(fcode)) continue;
  const province = PROVINCES[admin1];
  if (!province) { skipped.push(`${id} ${name} (admin1="${admin1}")`); continue; }
  const population = Number(pop) || 0;
  const tier = population > 0 || ADMIN_FEATURES.includes(fcode) ? 1 : 2;
  const base = slugify(ascii || name) || String(id);
  places.push({ id: Number(id), name, province, lat: Number(lat), lon: Number(lon),
    population, fcode, tier, base, search: (ascii || name).toLowerCase() });
}

// Biggest / most important place gets the clean URL; duplicates get "-<id>".
const rank = (f) => { const i = ADMIN_FEATURES.indexOf(f); return i < 0 ? 99 : i; };
places.sort((a, b) => a.tier - b.tier || b.population - a.population || rank(a.fcode) - rank(b.fcode) || a.id - b.id);
const used = new Set();
for (const p of places) {
  let slug = `${p.province}/${p.base}`;
  if (used.has(slug)) slug = `${p.province}/${p.base}-${p.id}`;
  used.add(slug);
  p.slug = slug;
}

const out = ['DELETE FROM places;'];
for (let i = 0; i < places.length; i += ROWS_PER_INSERT) {
  const rows = places.slice(i, i + ROWS_PER_INSERT).map((p) =>
    `(${p.id},${sq(p.name)},${sq(p.province)},${p.lat},${p.lon},${p.population},${sq(p.fcode)},${sq(p.slug)},${sq(p.search)},${p.tier})`);
  out.push(`INSERT INTO places (id,name,province,lat,lon,population,feature,slug,search,tier) VALUES\n${rows.join(',\n')};`);
}
writeFileSync(OUT, out.join('\n') + '\n');

const byProv = {};
for (const p of places) byProv[p.province] = (byProv[p.province] || 0) + 1;
console.log(`Wrote ${OUT}: ${places.length} places (Tier A ${places.filter((p) => p.tier === 1).length}, Tier B ${places.filter((p) => p.tier === 2).length})`);
console.log('By province:', byProv);
if (skipped.length) console.log(`Skipped ${skipped.length} with no province:`, skipped.join('; '));
