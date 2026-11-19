// AlAdhan API client (https://aladhan.com, free, no key). Used for Tier A places only.
import type { Core } from './engine.ts';

const BASE = 'https://api.aladhan.com/v1';

/** Stored in D1 as JSON: one array per day, [fajr, sunrise, dhuhr, asrHanafi, asrShafi, sunset, isha]. */
export type AladhanMonth = { v: 1; days: number[][] };

const toMin = (s: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(s.trim());
  if (!m) throw new Error(`Bad time "${s}"`);
  return +m[1] * 60 + +m[2];
};

async function fetchCalendar(lat: number, lon: number, y: number, m: number, school: 0 | 1) {
  const url = `${BASE}/calendar/${y}/${m}?latitude=${lat}&longitude=${lon}&method=1&school=${school}&timezonestring=Asia/Karachi`;
  const res = await fetch(url, { headers: { 'User-Agent': 'alifmeem-namaz (Cloudflare Worker)' } });
  if (!res.ok) throw new Error(`AlAdhan HTTP ${res.status}`);
  const body = (await res.json()) as { code: number; data: { timings: Record<string, string> }[] };
  if (body.code !== 200 || !Array.isArray(body.data)) throw new Error('AlAdhan bad payload');
  return body.data.map((d) => d.timings);
}

export async function fetchAladhanMonth(lat: number, lon: number, y: number, m: number): Promise<AladhanMonth> {
  const hanafi = await fetchCalendar(lat, lon, y, m, 1);
  const shafi = await fetchCalendar(lat, lon, y, m, 0);
  const expected = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (hanafi.length !== expected || shafi.length !== expected) throw new Error('AlAdhan day count mismatch');
  const days = hanafi.map((t, i) => [
    toMin(t.Fajr), toMin(t.Sunrise), toMin(t.Dhuhr), toMin(t.Asr), toMin(shafi[i].Asr), toMin(t.Sunset), toMin(t.Isha),
  ]);
  return { v: 1, days };
}

export function coreFromMonth(month: AladhanMonth, day: number): Core | null {
  const r = month.days[day - 1];
  if (!r || r.length !== 7) return null;
  const [fajr, sunrise, dhuhr, asrHanafi, asrShafi, sunset, isha] = r;
  return { fajr, sunrise, dhuhr, asrHanafi, asrShafi, sunset, isha };
}
