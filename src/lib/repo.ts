// Data access (node:sqlite, synchronous) and the "which source wins" logic.
import type { DatabaseSync } from 'node:sqlite';
import { coreFromMonth, type AladhanMonth } from './aladhan.ts';
import type { Conventions } from './config.ts';
import { addDays, ymKey, type YMD } from './date.ts';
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

const rows = (r: unknown) => r as Place[];
const row = (r: unknown) => (r as Place | undefined) ?? null;

export class Repo {
  constructor(private db: DatabaseSync) {}

  cityBySlug(slug: string) {
    return row(this.db.prepare(`SELECT ${COLS} FROM places WHERE is_city = 1 AND slug = ?`).get(slug));
  }

  byId(id: number) {
    return row(this.db.prepare(`SELECT ${COLS} FROM places WHERE id = ?`).get(id));
  }

  /** Cities ordered by importance (curated majors first). */
  topCities(province: string | null, limit: number) {
    return province
      ? rows(this.db.prepare(`SELECT ${COLS} FROM places WHERE is_city = 1 AND province = ? ORDER BY rank LIMIT ?`).all(province, limit))
      : rows(this.db.prepare(`SELECT ${COLS} FROM places WHERE is_city = 1 ORDER BY rank LIMIT ?`).all(limit));
  }

  /** All cities of a province, alphabetical (for the A–Z index). */
  citiesAlphabetical(province: string) {
    return rows(this.db.prepare(`SELECT ${COLS} FROM places WHERE is_city = 1 AND province = ? ORDER BY search`).all(province));
  }

  allCities() {
    return rows(this.db.prepare(`SELECT ${COLS} FROM places WHERE is_city = 1 ORDER BY rank`).all());
  }

  /** Prefix search: cities first (by importance), then villages/towns. */
  search(q: string, limit = 10): Place[] {
    const key = q.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').trim();
    if (key.length < 2) return [];
    const hi = key + '￿';
    const cities = rows(this.db.prepare(
      `SELECT ${COLS} FROM places WHERE is_city = 1 AND search >= ? AND search < ? ORDER BY rank LIMIT ?`,
    ).all(key, hi, limit));
    if (cities.length >= limit) return cities;
    const others = rows(this.db.prepare(
      `SELECT ${COLS} FROM places WHERE is_city = 0 AND search >= ? AND search < ? ORDER BY search LIMIT ?`,
    ).all(key, hi, limit - cities.length));
    return [...cities, ...others];
  }

  /** Closest place of any kind to a coordinate. */
  nearest(lat: number, lon: number, citiesOnly = false): Place | null {
    for (const box of [0.03, 0.1, 0.4, 2]) {
      const r = row(this.db.prepare(
        `SELECT ${COLS} FROM places
         WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? ${citiesOnly ? 'AND is_city = 1' : ''}
         ORDER BY (lat - ?) * (lat - ?) + (lon - ?) * (lon - ?) LIMIT 1`,
      ).get(lat - box, lat + box, lon - box, lon + box, lat, lat, lon, lon));
      if (r) return r;
    }
    return null;
  }

  /** Cities nearest to a place (excluding itself), for "nearby" links. */
  nearbyCities(p: Place, limit = 12): Place[] {
    const box = 1.2;
    return rows(this.db.prepare(
      `SELECT ${COLS} FROM places WHERE is_city = 1 AND id != ?
       AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?
       ORDER BY (lat - ?) * (lat - ?) + (lon - ?) * (lon - ?) LIMIT ?`,
    ).all(p.id, p.lat - box, p.lat + box, p.lon - box, p.lon + box, p.lat, p.lat, p.lon, p.lon, limit));
  }

  // ---- Quran ----
  surahs(): Surah[] {
    return this.db.prepare(`SELECT ${SURAH_COLS} FROM quran_surahs ORDER BY n`).all() as Surah[];
  }

  surah(slugOrNumber: string): Surah | null {
    const q = /^\d+$/.test(slugOrNumber) ? 'n = ?' : 'slug = ?';
    return (this.db.prepare(`SELECT ${SURAH_COLS} FROM quran_surahs WHERE ${q}`).get(slugOrNumber) as Surah | undefined) ?? null;
  }

  /** Surahs that share a juz (para) with this one, excluding itself. */
  surahsInJuz(s: Surah): Surah[] {
    return this.db.prepare(`SELECT ${SURAH_COLS} FROM quran_surahs WHERE n != ? AND juz_to >= ? AND juz_from <= ? ORDER BY n`).all(s.n, s.juz_from, s.juz_to) as Surah[];
  }

  /** Every ayah of the Quran in order, for search. */
  allAyahs(): { surah: number; n: number; ar: string; en: string }[] {
    return this.db.prepare('SELECT surah, n, ar, en FROM quran_ayahs ORDER BY surah, n').all() as { surah: number; n: number; ar: string; en: string }[];
  }

  ayahs(surah: number, only?: number[]): Ayah[] {
    const rows = this.db.prepare('SELECT n, ar, en FROM quran_ayahs WHERE surah = ? ORDER BY n').all(surah) as Ayah[];
    return only ? rows.filter((r) => only.includes(r.n)) : rows;
  }

  aladhanMonth(placeId: number, ym: string): AladhanMonth | null {
    const r = this.db.prepare('SELECT data FROM aladhan_months WHERE place_id = ? AND ym = ?').get(placeId, ym) as
      | { data: string } | undefined;
    return r ? (JSON.parse(r.data) as AladhanMonth) : null;
  }
}

/** Per-request helper: AlAdhan for city pages when cached, otherwise local calculation. */
export class TimesSource {
  private months = new Map<string, AladhanMonth | null>();
  constructor(private repo: Repo, private conv: Conventions) {}

  core(place: Place, date: YMD): { core: Core; source: Day['source'] } {
    if (place.is_city) {
      const key = `${place.id}:${ymKey(date)}`;
      if (!this.months.has(key)) this.months.set(key, this.repo.aladhanMonth(place.id, ymKey(date)));
      const m = this.months.get(key);
      const core = m && coreFromMonth(m, date.d);
      if (core) return { core, source: 'aladhan' };
    }
    return { core: calculateCore(place.lat, place.lon, date), source: 'calculated' };
  }

  day(place: Place, date: YMD): Day {
    const today = this.core(place, date);
    const tomorrow = this.core(place, addDays(date, 1));
    return buildDay(today.core, tomorrow.core.fajr, this.conv, today.source, calculateJafria(place.lat, place.lon, date));
  }

  /** `count` consecutive days starting at `from`. */
  days(place: Place, from: YMD, count: number): { date: YMD; day: Day }[] {
    return Array.from({ length: count }, (_, i) => {
      const date = addDays(from, i);
      return { date, day: this.day(place, date) };
    });
  }
}
