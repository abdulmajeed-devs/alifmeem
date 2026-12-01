import type { Database } from './database.ts';
import { coreFromMonth, type AladhanMonth } from './aladhan.ts';
import type { Conventions } from './config.ts';
import { addDays, addMonths, ymKey, ymdKey, type YMD } from './date.ts';
import { buildDay, calculateCore, calculateJafria, type Core, type Day } from './engine.ts';

export type Place = {
  id: number; name: string; province: string; lat: number; lon: number;
  population: number; elevation: number | null; feature: string;
  is_city: number; rank: number | null; slug: string | null;
  near_id: number | null; near_km: number | null; near_bearing: number | null;
};

export type Surah = {
  n: number; slug: string; name: string; ar_name: string; meaning: string; type: string; ayah_count: number;
  rev_order: number; rukus: number; juz_from: number; juz_to: number; sajda: string; words: number;
};
const SURAH_COLS = 'n, slug, name, ar_name, meaning, type, ayah_count, rev_order, rukus, juz_from, juz_to, sajda, words';
export type Ayah = { n: number; ar: string; en: string };

const COLS ='id, name, province, lat, lon, population, elevation, feature, is_city, rank, slug, near_id, near_km, near_bearing';

export const PROVINCE_NAMES: Record<string, string> = {
  punjab: 'Punjab',
  sindh: 'Sindh',
  'khyber-pakhtunkhwa': 'Khyber Pakhtunkhwa',
  balochistan: 'Balochistan',
  islamabad: 'Islamabad Capital Territory',
  'gilgit-baltistan': 'Gilgit-Baltistan',
  'azad-kashmir': 'Azad Kashmir',
};

export type SearchAyah = Ayah & { surah: number };
type MonthRequest = { places: Place[]; from: YMD; count: number };

export class Repo {
  constructor(private db: Database) {}

  cityBySlug(slug: string) {
    return this.db.first<Place>(`SELECT ${COLS} FROM places WHERE is_city = 1 AND slug = ?`, slug);
  }

  byId(id: number) {
    return Number.isFinite(id) ? this.db.first<Place>(`SELECT ${COLS} FROM places WHERE id = ?`, id) : Promise.resolve(null);
  }

  async nearPlaces(places: Place[]) {
    const ids = [...new Set(places.flatMap((p) => p.near_id ? [p.near_id] : []))];
    const found = ids.length ? await this.db.all<Place>(
      `SELECT ${COLS} FROM places WHERE id IN (SELECT value FROM json_each(?))`, JSON.stringify(ids),
    ) : [];
    return new Map(found.map((p) => [p.id, p]));
  }

  /** Cities ordered by importance (curated majors first). */
  topCities(province: string | null, limit: number) {
    return province
      ? this.db.all<Place>(`SELECT ${COLS} FROM places WHERE is_city = 1 AND province = ? ORDER BY rank LIMIT ?`, province, limit)
      : this.db.all<Place>(`SELECT ${COLS} FROM places WHERE is_city = 1 ORDER BY rank LIMIT ?`, limit);
  }

  /** All cities of a province, alphabetical (for the A–Z index). */
  citiesAlphabetical(province: string) {
    return this.db.all<Place>(`SELECT ${COLS} FROM places WHERE is_city = 1 AND province = ? ORDER BY search`, province);
  }

  allCities() {
    return this.db.all<Place>(`SELECT ${COLS} FROM places WHERE is_city = 1 ORDER BY rank`);
  }

  /** Prefix search: cities first (by importance), then villages/towns. */
  async search(q: string, limit = 10): Promise<Place[]> {
    const key = q.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').trim();
    if (key.length < 2) return [];
    const hi = key + '￿';
    const cities = await this.db.all<Place>(
      `SELECT ${COLS} FROM places WHERE is_city = 1 AND search >= ? AND search < ? ORDER BY rank LIMIT ?`,
      key, hi, limit,
    );
    if (cities.length >= limit) return cities;
    const others = await this.db.all<Place>(
      `SELECT ${COLS} FROM places WHERE is_city = 0 AND search >= ? AND search < ? ORDER BY search LIMIT ?`,
      key, hi, limit - cities.length,
    );
    return [...cities, ...others];
  }

  /** Closest place of any kind to a coordinate. */
  async nearest(lat: number, lon: number, citiesOnly = false): Promise<Place | null> {
    for (const box of [0.03, 0.1, 0.4, 2]) {
      const r = await this.db.first<Place>(
        `SELECT ${COLS} FROM places
         WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? ${citiesOnly ? 'AND is_city = 1' : ''}
         ORDER BY (lat - ?) * (lat - ?) + (lon - ?) * (lon - ?) LIMIT 1`,
        lat - box, lat + box, lon - box, lon + box, lat, lat, lon, lon,
      );
      if (r) return r;
    }
    return null;
  }

  /** Cities nearest to a place (excluding itself), for "nearby" links. */
  nearbyCities(p: Place, limit = 12) {
    const box = 1.2;
    return this.db.all<Place>(
      `SELECT ${COLS} FROM places WHERE is_city = 1 AND id != ?
       AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?
       ORDER BY (lat - ?) * (lat - ?) + (lon - ?) * (lon - ?) LIMIT ?`,
      p.id, p.lat - box, p.lat + box, p.lon - box, p.lon + box, p.lat, p.lat, p.lon, p.lon, limit,
    );
  }

  // ---- Quran ----
  surahs() {
    return this.db.all<Surah>(`SELECT ${SURAH_COLS} FROM quran_surahs ORDER BY n`);
  }

  surah(slugOrNumber: string) {
    const n = /^\d+$/.test(slugOrNumber);
    if (n && !Number.isFinite(Number(slugOrNumber))) return Promise.resolve(null);
    return this.db.first<Surah>(`SELECT ${SURAH_COLS} FROM quran_surahs WHERE ${n ? 'n' : 'slug'} = ?`, n ? Number(slugOrNumber) : slugOrNumber);
  }

  allAyahs() {
    return this.db.all<SearchAyah>('SELECT surah, n, ar, en FROM quran_ayahs ORDER BY surah, n');
  }

  ayahs(surah: number, only?: number[]) {
    return only
      ? this.db.all<Ayah>('SELECT n, ar, en FROM quran_ayahs WHERE surah = ? AND n IN (SELECT value FROM json_each(?)) ORDER BY n', surah, JSON.stringify(only))
      : this.db.all<Ayah>('SELECT n, ar, en FROM quran_ayahs WHERE surah = ? ORDER BY n', surah);
  }

  async excerpts(refs: { surah: number; n: number }[]) {
    const rows = await this.db.all<SearchAyah>(
      `SELECT a.surah, a.n, a.ar, a.en
       FROM (SELECT DISTINCT json_extract(value, '$.surah') AS surah, json_extract(value, '$.n') AS n FROM json_each(?)) r
       CROSS JOIN quran_ayahs a ON a.surah = r.surah AND a.n = r.n
       ORDER BY a.surah, a.n`,
      JSON.stringify(refs),
    );
    return new Map(rows.map((r) => [`${r.surah}:${r.n}`, { n: r.n, ar: r.ar, en: r.en }]));
  }

  async aladhanMonths(pairs: [number, string][]) {
    if (!pairs.length) return new Map<string, AladhanMonth>();
    const rows = await this.db.all<{ place_id: number; ym: string; data: string }>(
      `SELECT a.place_id, a.ym, a.data FROM json_each(?) p
       CROSS JOIN aladhan_months a ON a.place_id = json_extract(p.value, '$[0]') AND a.ym = json_extract(p.value, '$[1]')`,
      JSON.stringify(pairs),
    );
    const months = new Map<string, AladhanMonth>();
    for (const r of rows) {
      try {
        const month = JSON.parse(r.data) as AladhanMonth;
        if (month?.v === 1 && Array.isArray(month.days)) months.set(`${r.place_id}:${r.ym}`, month);
      } catch { /* A malformed calendar uses the local calculation. */ }
    }
    return months;
  }

  async refreshStatus(now: string) {
    const [cities, months] = await Promise.all([
      this.db.first<{ n: number }>('SELECT COUNT(*) AS n FROM places WHERE is_city = 1'),
      this.db.all<{ ym: string; n: number; last: string }>(
        'SELECT ym, COUNT(*) AS n, MAX(fetched_at) AS last FROM aladhan_months GROUP BY ym ORDER BY ym',
      ),
    ]);
    return { today: now, cityPages: cities?.n ?? 0, months };
  }
}

/** Per-request helper: AlAdhan for city pages when cached, otherwise local calculation. */
export class TimesSource {
  private cores = new Map<string, { core: Core; source: Day['source'] }>();
  private daysByKey = new Map<string, Day>();

  private constructor(private months: Map<string, AladhanMonth>, private conv: Conventions) {}

  static async load(repo: Repo, conv: Conventions, ...ranges: MonthRequest[]) {
    const pairs = new Map<string, [number, string]>();
    for (const { places, from, count } of ranges) {
      // The last day's Tahajjud window also reads the following morning's Fajr.
      const end = ymKey(addDays(from, Math.max(1, count)));
      for (let month = { ...from, d: 1 }; ; month = addMonths(month, 1)) {
        const ym = ymKey(month);
        for (const place of places) if (place.is_city) pairs.set(`${place.id}:${ym}`, [place.id, ym]);
        if (ym === end) break;
      }
    }
    return new TimesSource(await repo.aladhanMonths([...pairs.values()]), conv);
  }

  core(place: Place, date: YMD): { core: Core; source: Day['source'] } {
    const key = `${place.id}:${ymdKey(date)}`;
    const hit = this.cores.get(key);
    if (hit) return hit;
    const month = place.is_city ? this.months.get(`${place.id}:${ymKey(date)}`) : undefined;
    const core = month && coreFromMonth(month, date.d);
    const value = core
      ? { core, source: 'aladhan' as const }
      : { core: calculateCore(place.lat, place.lon, date), source: 'calculated' as const };
    this.cores.set(key, value);
    return value;
  }

  day(place: Place, date: YMD): Day {
    const key = `${place.id}:${ymdKey(date)}`;
    const hit = this.daysByKey.get(key);
    if (hit) return hit;
    const today = this.core(place, date);
    const tomorrow = this.core(place, addDays(date, 1));
    const day = buildDay(today.core, tomorrow.core.fajr, this.conv, today.source, calculateJafria(place.lat, place.lon, date));
    this.daysByKey.set(key, day);
    return day;
  }

  /** `count` consecutive days starting at `from`. */
  days(place: Place, from: YMD, count: number): { date: YMD; day: Day }[] {
    return Array.from({ length: count }, (_, i) => {
      const date = addDays(from, i);
      return { date, day: this.day(place, date) };
    });
  }
}
