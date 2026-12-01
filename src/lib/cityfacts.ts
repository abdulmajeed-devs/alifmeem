// Page-specific data for city pages: the year at a glance, nearby-city comparison,
// and the Ramadan preview. Everything here is computed, so every city page differs.
import type { Conventions } from './config.ts';
import { annualSolarDays } from './annual-solar.ts';
import { addDays, type YMD } from './date.ts';
import { calculateHanafi, type Day } from './engine.ts';
import { bearing, compass, distanceKm } from './geo.ts';
import type { RamadanPeriod } from './ramadan.ts';
import type { Place, TimesSource } from './repo.ts';

export type Moment = { date: YMD; min: number };
export type YearOverview = {
  from: YMD; // 1st of the current month; the overview covers the next 12 months
  year: number;
  months: { date: YMD; fajr: number; sunrise: number; dhuhr: number; asr: number; maghrib: number; isha: number }[];
  earliestFajr: Moment; latestFajr: Moment;
  earliestMaghrib: Moment; latestMaghrib: Moment;
  longestDay: Moment; shortestDay: Moment; // min = minutes of daylight
};

const yearCache = new Map<string, YearOverview>();

/** The next 12 months from the 1st of `month` (local engine, Karachi method), cached per city and month. */
export function yearOverview(place: Place, month: { y: number; m: number }, conv: Conventions): YearOverview {
  const from: YMD = { y: month.y, m: month.m, d: 1 };
  const year = from.y;
  const key = `${place.id}:${from.y}-${from.m}:${conv.maghribOffsetMin}`;
  const hit = yearCache.get(key);
  if (hit) return hit;
  const months: YearOverview['months'] = [];
  let ef: Moment | null = null, lf: Moment | null = null, em: Moment | null = null, lm: Moment | null = null;
  let ld: Moment | null = null, sd: Moment | null = null;
  const length = (Date.UTC(from.y + 1, from.m - 1, 1) - Date.UTC(from.y, from.m - 1, 1)) / 86_400_000;
  let d = from;
  for (const c of annualSolarDays(place.lat, place.lon, from, length)) {
    const maghrib = c.sunset + conv.maghribOffsetMin;
    const day = c.sunset - c.sunrise;
    if (d.d === 1) {
      const full = calculateHanafi(place.lat, place.lon, d);
      months.push({ date: d, fajr: full.fajr, sunrise: full.sunrise, dhuhr: full.dhuhr, asr: full.asrHanafi, maghrib: full.sunset + conv.maghribOffsetMin, isha: full.isha });
    }
    if (!ef || c.fajr < ef.min) ef = { date: d, min: c.fajr };
    if (!lf || c.fajr > lf.min) lf = { date: d, min: c.fajr };
    if (!em || maghrib < em.min) em = { date: d, min: maghrib };
    if (!lm || maghrib > lm.min) lm = { date: d, min: maghrib };
    if (!ld || day > ld.min) ld = { date: d, min: day };
    if (!sd || day < sd.min) sd = { date: d, min: day };
    d = addDays(d, 1);
  }
  const out = { from, year, months, earliestFajr: ef!, latestFajr: lf!, earliestMaghrib: em!, latestMaghrib: lm!, longestDay: ld!, shortestDay: sd! };
  if (yearCache.size > 3000) yearCache.clear();
  yearCache.set(key, out);
  return out;
}

export type NearbyRow = { place: Place; km: number; direction: string; dFajr: number; dMaghrib: number };

/** Today's Fajr and Maghrib differences against the nearest city pages. */
export function compareNearby(target: Place, targetDay: Day, nearby: Place[], t: TimesSource, date: YMD): NearbyRow[] {
  return nearby.map((p) => {
    const d = t.day(p, date);
    return {
      place: p,
      km: Math.round(distanceKm(target.lat, target.lon, p.lat, p.lon)),
      direction: compass(bearing(target.lat, target.lon, p.lat, p.lon)),
      dFajr: d.fajr - targetDay.fajr,
      dMaghrib: d.maghrib - targetDay.maghrib,
    };
  });
}

export type RamadanPreview = {
  period: RamadanPeriod;
  first: Day;
  longest: { date: YMD; min: number };
  shortest: { date: YMD; min: number };
};

/** First-day times and the longest/shortest fast (Hanafi Sehri end to Iftar). */
export function ramadanPreview(period: RamadanPeriod, rows: { date: YMD; day: Day }[]): RamadanPreview | null {
  if (!rows.length) return null;
  const len = (d: Day) => d.iftar - d.sehriEnd;
  let longest = rows[0], shortest = rows[0];
  for (const r of rows) {
    if (len(r.day) > len(longest.day)) longest = r;
    if (len(r.day) < len(shortest.day)) shortest = r;
  }
  return {
    period, first: rows[0].day,
    longest: { date: longest.date, min: len(longest.day) },
    shortest: { date: shortest.date, min: len(shortest.day) },
  };
}

/** Rakats as commonly prayed in Pakistan (Hanafi). Sunnah before/after Fard; * = Sunnah ghair mu'akkadah. */
export const RAKATS: { prayer: string; before: string; fard: string; after: string; witr: string }[] = [
  { prayer: 'Fajr', before: '2', fard: '2', after: '–', witr: '–' },
  { prayer: 'Dhuhr', before: '4', fard: '4', after: '2', witr: '–' },
  { prayer: 'Asr', before: '4*', fard: '4', after: '–', witr: '–' },
  { prayer: 'Maghrib', before: '–', fard: '3', after: '2', witr: '–' },
  { prayer: 'Isha', before: '4*', fard: '4', after: '2', witr: '3' },
  { prayer: "Jumu'ah", before: '4', fard: '2', after: '4 + 2', witr: '–' },
];
