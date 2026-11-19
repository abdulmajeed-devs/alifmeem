// Builds data/namaz.db from GeoNames (all ~149k populated places) and picks the
// ~800 places that get a public city page.
// Usage: npm run db:build   (downloads GeoNames PK.zip into data/raw/ if missing)
// City selection = GeoNames places with a population or admin seat (599)
//                + notable towns from Wikidata (≥4 Wikipedia articles, via data/wikidata-sitelinks.json).
// Data: GeoNames (CC BY 4.0), Wikidata (CC0).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';

const ZIP = 'data/raw/PK.zip';
const DB = process.env.DB_PATH ?? 'data/namaz.db';

const PROVINCES = {
  '02': 'balochistan', '03': 'khyber-pakhtunkhwa', '04': 'punjab', '05': 'sindh',
  '06': 'azad-kashmir', '07': 'gilgit-baltistan', '08': 'islamabad',
};
const EXCLUDED = new Set(['PPLQ', 'PPLH', 'PPLW', 'PPLCH']);
const ADMIN = ['PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4'];
const MIN_SITELINKS = 4;

// Real order of Pakistan's biggest cities (2023 census, approx.). GeoNames populations
// are unreliable (some towns carry district totals), so these lead every list.
const MAJORS = [
  'Karachi', 'Lahore', 'Faisalabad', 'Rawalpindi', 'Gujranwala', 'Multan', 'Hyderabad', 'Peshawar',
  'Islamabad', 'Quetta', 'Sargodha', 'Bahawalpur', 'Sialkot', 'Sukkur', 'Larkana', 'Sheikhupura',
  'Rahim Yar Khan', 'Jhang', 'Dera Ghazi Khan', 'Gujrat', 'Sahiwal', 'Wah', 'Mardan', 'Kasur',
  'Okara', 'Mingora', 'Nawabshah', 'Chiniot', 'Kotri', 'Kamoke', 'Hafizabad', 'Sadiqabad',
  'Mirpur Khas', 'Burewala', 'Kohat', 'Khanewal', 'Dera Ismail Khan', 'Turbat', 'Muzaffargarh',
  'Abbottabad', 'Mandi Bahauddin', 'Shikarpur', 'Jacobabad', 'Jhelum', 'Khanpur', 'Khairpur',
  'Khuzdar', 'Pakpattan', 'Hub', 'Daska', 'Gojra', 'Muridke', 'Bahawalnagar', 'Jaranwala',
  'Chishtian', 'Attock', 'Vehari', 'Chakwal', 'Kamalia', 'Kot Addu', 'Wazirabad', 'Mansehra',
  'Layyah', 'Mirpur', 'Swabi', 'Chaman', 'Taxila', 'Nowshera', 'Khushab', 'Mianwali', 'Charsadda',
  'Bhakkar', 'Badin', 'Arifwala', 'Ghotki', 'Narowal', 'Muzaffarabad', 'Gilgit', 'Skardu', 'Gwadar',
  'Chitral', 'Zhob', 'Sibi', 'Loralai', 'Thatta', 'Dadu', 'Tando Allahyar', 'Umerkot', 'Bannu',
];
// GeoNames spelling for some majors (searched within the city candidates).
const ALIASES = {
  Sheikhupura: ['Shekhupura'], Jhang: ['Jhang Sadr', 'Jhang City'], Wah: ['Wah Cantonment', 'Wah'],
  Nawabshah: ['Nawabshah', 'Shaheed Benazirabad'], Mirpur: ['New Mirpur', 'Mirpur'], Mingora: ['Mingora', 'Saidu Sharif'],
  'Mirpur Khas': ['Mirpur Khas', 'Mirpurkhas'], Arifwala: ['Arifwala', 'Arif Wala'], 'Kot Addu': ['Kot Addu'],
  Hub: ['Hub', 'Hub Chauki'], Umerkot: ['Umarkot', 'Umerkot'],
};
// Majors whose GeoNames record is ambiguous or not flagged as a city: pin by geonameid.
const MAJOR_IDS = { Sadiqabad: 1181597, Daska: 1180436, Vehari: 1162813, Mirpur: 1169027, Umerkot: 1162959 };
// Records that are Wikidata mismatches or duplicates of another city page.
// Neighbourhoods inside big cities are covered by that city's page (province null = any).
const NOT_CITY = [
  ['Mandi Burewala', 'punjab'], ['Umerkot', 'punjab'], ['Umarkot', 'punjab'],
  ['Model Town', null], ['Latifabad', null], ['Kiamari', null], ['Malir Cantonment', null], ['Chamkani', null],
  ['Golra', null], ['Saidpur', 'islamabad'], ["Aun Hiraj's County", null], ['Salah', null], ['Churatta', null],
  ['Pakistan Employees Cooperative Housing Society', null], ['Karachi University Employees Co-operative Housing Society', null],
];
// Display-name fixes (GeoNames name -> what people search).
const DISPLAY = { Shekhupura: 'Sheikhupura', 'Jhang Sadr': 'Jhang', 'Wah': 'Wah Cantt', 'New Mirpur': 'Mirpur' };

function ensureZip() {
  if (existsSync(ZIP)) return Promise.resolve();
  mkdirSync('data/raw', { recursive: true });
  console.log('Downloading GeoNames PK.zip ...');
  return fetch('https://download.geonames.org/export/dump/PK.zip').then(async (r) => {
    if (!r.ok) throw new Error(`GeoNames HTTP ${r.status}`);
    writeFileSync(ZIP, Buffer.from(await r.arrayBuffer()));
  });
}

function readZipEntry(buf, wanted) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a zip file');
  let p = buf.readUInt32LE(e + 16);
  for (let i = 0, n = buf.readUInt16LE(e + 10); i < n; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42), name = buf.toString('utf8', p + 46, p + 46 + nl);
    if (name === wanted) {
      const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
      const data = buf.subarray(start, start + size);
      return method === 8 ? inflateRawSync(data) : data;
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error(`${wanted} not in zip`);
}

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const stripAccents = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '');
const rad = (d) => (d * Math.PI) / 180;
function km(a, b) {
  const x = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(x)));
}
function bearing(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

await ensureZip();
const sitelinks = JSON.parse(readFileSync('data/wikidata-sitelinks.json', 'utf8'));
const text = readZipEntry(readFileSync(ZIP), 'PK.txt').toString('utf8');

const places = [];
for (const line of text.split('\n')) {
  if (!line) continue;
  const c = line.split('\t');
  const [id, name, ascii, , lat, lon, fclass, fcode, , , admin1, , , , pop, elev, dem] = c;
  if (fclass !== 'P' || EXCLUDED.has(fcode) || !PROVINCES[admin1]) continue;
  let display = DISPLAY[name] ?? (ascii && stripAccents(name) === ascii ? ascii : name);
  const elevation = Number(elev) || (Number(dem) > -1000 ? Number(dem) : null) || null;
  places.push({
    id: Number(id), name: display, ascii: ascii || display, province: PROVINCES[admin1],
    lat: Number(lat), lon: Number(lon), population: Number(pop) || 0, elevation, feature: fcode,
    links: sitelinks[id] ?? 0, isCity: false, rank: null, slug: null,
  });
}

// --- Choose city pages ---
for (const p of places) {
  const tierA = p.population > 0 || ADMIN.includes(p.feature);
  const notable = p.links >= MIN_SITELINKS && p.feature !== 'PPLX' && !/^(Chak|Goth|Basti) /.test(p.name);
  p.isCity = (tierA || notable) && !NOT_CITY.some(([n, pr]) => n === p.name && (pr === null || pr === p.province));
}
const byId = new Map(places.map((p) => [p.id, p]));
for (const id of Object.values(MAJOR_IDS)) if (byId.has(id)) byId.get(id).isCity = true;
const cities = places.filter((p) => p.isCity);

// --- Rank: curated majors first, then Wikipedia notability, then population ---
const byAscii = new Map();
for (const c of cities) {
  const k = c.ascii.toLowerCase();
  if (!byAscii.has(k) || c.population > byAscii.get(k).population) byAscii.set(k, c);
}
const unmatched = [];
MAJORS.forEach((m, i) => {
  const c = MAJOR_IDS[m] ? byId.get(MAJOR_IDS[m]) : (ALIASES[m] ?? [m]).map((a) => byAscii.get(a.toLowerCase())).find(Boolean);
  if (c) { c.rank = i + 1; c.name = m === 'Wah' ? 'Wah Cantt' : m; c.ascii = c.name; }
  else unmatched.push(m);
});
cities
  .filter((c) => c.rank == null)
  .sort((a, b) => b.links - a.links || b.population - a.population || a.id - b.id)
  .forEach((c, i) => { c.rank = MAJORS.length + 1 + i; });

// --- Nearest city for every place (for a city: nearest other city) ---
for (const p of places) {
  let best = null, bestD = Infinity;
  for (const c of cities) {
    if (c.id === p.id) continue;
    const dLat = c.lat - p.lat, dLon = (c.lon - p.lon) * Math.cos(rad(p.lat));
    const d = dLat * dLat + dLon * dLon;
    if (d < bestD) { bestD = d; best = c; }
  }
  p.near = best;
  p.nearKm = best ? Math.round(km(p, best) * 10) / 10 : null;
  p.nearBearing = best ? Math.round(bearing(p, best)) : null;
}

// --- Slugs (cities only). Duplicate names get the nearest city's name appended. ---
const used = new Set();
for (const c of [...cities].sort((a, b) => a.rank - b.rank)) {
  const base = slugify(c.ascii) || String(c.id);
  let slug = `${c.province}/${base}`;
  if (used.has(slug)) slug = `${c.province}/${base}-${slugify(c.near?.ascii ?? String(c.id))}`;
  if (used.has(slug)) slug = `${c.province}/${base}-${c.id}`;
  used.add(slug);
  c.slug = slug;
}

// --- Write SQLite ---
mkdirSync('data', { recursive: true });
const db = new DatabaseSync(DB);
db.exec(readFileSync('db/schema.sql', 'utf8'));
db.exec('BEGIN');
db.exec('DELETE FROM places');
const ins = db.prepare(`INSERT INTO places (id,name,province,lat,lon,population,elevation,feature,is_city,rank,slug,search,near_id,near_km,near_bearing)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
for (const p of places) {
  ins.run(p.id, p.name, p.province, p.lat, p.lon, p.population, p.elevation, p.feature, p.isCity ? 1 : 0,
    p.rank, p.slug, p.name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, ''), p.near?.id ?? null, p.nearKm, p.nearBearing);
}
db.exec('COMMIT');
// Drop cached AlAdhan rows for places that are no longer cities.
db.exec('DELETE FROM aladhan_months WHERE place_id NOT IN (SELECT id FROM places WHERE is_city = 1)');
db.exec('ANALYZE');
db.close();

const byProv = {};
for (const c of cities) byProv[c.province] = (byProv[c.province] || 0) + 1;
console.log(`Wrote ${DB}: ${places.length} places, ${cities.length} city pages`);
console.log('City pages by province:', byProv);
console.log('Top 12:', [...cities].sort((a, b) => a.rank - b.rank).slice(0, 12).map((c) => c.name).join(', '));
if (unmatched.length) console.log('Majors not found in GeoNames:', unmatched.join(', '));
