// D1 access: places, cached AlAdhan months, and the "which source wins" logic.
import { coreFromMonth, type AladhanMonth } from './aladhan.ts';
import type { Conventions } from './config.ts';
import { addDays, daysInMonth, ymKey, type YMD } from './date.ts';
import { buildDay, calculateCore, type Core, type Day } from './engine.ts';

export type Place = {
  id: number; name: string; province: string; lat: number; lon: number;
  population: number; feature: string; slug: string; tier: number;
};

const PLACE_COLS = 'id, name, province, lat, lon, population, feature, slug, tier';

export const PROVINCE_NAMES: Record<string, string> = {
  punjab: 'Punjab',
  sindh: 'Sindh',
  'khyber-pakhtunkhwa': 'Khyber Pakhtunkhwa',
  balochistan: 'Balochistan',
  islamabad: 'Islamabad Capital Territory',
  'gilgit-baltistan': 'Gilgit-Baltistan',
  'azad-kashmir': 'Azad Kashmir',
};

export const getPlaceBySlug = (db: D1Database, slug: string) =>
  db.prepare(`SELECT ${PLACE_COLS} FROM places WHERE slug = ?`).bind(slug).first<Place>();

export const getPlaceById = (db: D1Database, id: number) =>
  db.prepare(`SELECT ${PLACE_COLS} FROM places WHERE id = ?`).bind(id).first<Place>();

export async function topPlaces(db: D1Database, province: string | null, limit: number) {
  const sql = province
    ? `SELECT ${PLACE_COLS} FROM places WHERE tier = 1 AND province = ? ORDER BY population DESC LIMIT ?`
    : `SELECT ${PLACE_COLS} FROM places WHERE tier = 1 ORDER BY population DESC LIMIT ?`;
  const stmt = province ? db.prepare(sql).bind(province, limit) : db.prepare(sql).bind(limit);
  return (await stmt.all<Place>()).results;
}

/** Prefix search; big places first. Uses the (tier, search) index so each query reads few rows. */
export async function searchPlaces(db: D1Database, q: string, limit = 10) {
  const key = q.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').trim();
  if (key.length < 2) return [];
  const hi = key + '￿';
  const sql = `SELECT ${PLACE_COLS} FROM places WHERE tier = ? AND search >= ? AND search < ? ORDER BY search LIMIT ?`;
  const [a, b] = await db.batch<Place>([
    db.prepare(sql).bind(1, key, hi, 50), // Tier A is small: take more, then rank by population
    db.prepare(sql).bind(2, key, hi, limit),
  ]);
  const big = a.results.sort((x, y) => y.population - x.population);
  return [...big, ...b.results].slice(0, limit);
}

/** Closest place to a coordinate (grows the search box until something is found). */
export async function nearestPlace(db: D1Database, lat: number, lon: number) {
  for (const box of [0.05, 0.2, 1]) {
    const row = await db
      .prepare(
        `SELECT ${PLACE_COLS} FROM places
         WHERE lat BETWEEN ?1 - ?3 AND ?1 + ?3 AND lon BETWEEN ?2 - ?3 AND ?2 + ?3
         ORDER BY (lat - ?1) * (lat - ?1) + (lon - ?2) * (lon - ?2), tier, population DESC LIMIT 1`,
      )
      .bind(lat, lon, box)
      .first<Place>();
    if (row) return row;
  }
  return null;
}

/** Per-request cache so a month view reads each AlAdhan row once. */
export class TimesSource {
  private months = new Map<string, Promise<AladhanMonth | null>>();
  constructor(private db: D1Database, private conv: Conventions) {}

  private month(placeId: number, ym: string) {
    const key = `${placeId}:${ym}`;
    let p = this.months.get(key);
    if (!p) {
      p = this.db
        .prepare('SELECT data FROM aladhan_months WHERE place_id = ? AND ym = ?')
        .bind(placeId, ym)
        .first<{ data: string }>()
        .then((r) => (r ? (JSON.parse(r.data) as AladhanMonth) : null));
      this.months.set(key, p);
    }
    return p;
  }

  /** AlAdhan for Tier A when cached, otherwise local calculation. */
  async core(place: Place, date: YMD): Promise<{ core: Core; source: Day['source'] }> {
    if (place.tier === 1) {
      const m = await this.month(place.id, ymKey(date));
      const core = m && coreFromMonth(m, date.d);
      if (core) return { core, source: 'aladhan' };
    }
    return { core: calculateCore(place.lat, place.lon, date), source: 'calculated' };
  }

  async day(place: Place, date: YMD): Promise<Day> {
    const [today, tomorrow] = await Promise.all([this.core(place, date), this.core(place, addDays(date, 1))]);
    return buildDay(today.core, tomorrow.core.fajr, this.conv, today.source);
  }

  async monthDays(place: Place, y: number, m: number): Promise<{ date: YMD; day: Day }[]> {
    const n = daysInMonth(y, m);
    const dates = Array.from({ length: n }, (_, i) => ({ y, m, d: i + 1 }));
    return Promise.all(dates.map(async (date) => ({ date, day: await this.day(place, date) })));
  }
}
