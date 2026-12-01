// AlAdhan API client (https://aladhan.com, free, no key). Used for Tier A places only.
import type { Core } from './engine.ts';

const BASE = 'https://api.aladhan.com/v1';

/** Stored in D1 as JSON: one array per day, [fajr, sunrise, dhuhr, asrHanafi, asrShafi, sunset, isha]. */
export type AladhanMonth = { v: 1; days: number[][] };

const toMin = (s: string) => {
  const m = /^(\d{1,2}):(\d{2})(?:\s|$)/.exec(s?.trim() ?? '');
  if (!m || +m[1] > 23 || +m[2] > 59) throw new Error(`Bad time "${s}"`);
  return +m[1] * 60 + +m[2];
};

export class AladhanHttpError extends Error {
  readonly status: number;
  readonly retryAfter: string | null;

  constructor(status: number, retryAfter: string | null) {
    super(`AlAdhan HTTP ${status}`);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

type FetchOptions = { attempts?: number; beforeRequest?: () => void };

async function fetchCalendar(lat: number, lon: number, y: number, m: number, school: 0 | 1, options: FetchOptions) {
  const url = `${BASE}/calendar/${y}/${m}?latitude=${lat}&longitude=${lon}&method=1&school=${school}&timezonestring=Asia/Karachi`;
  // Retry busy responses (429/5xx) AND network errors (dropped connections, timeouts).
  const attempts = options.attempts ?? 5;
  for (let attempt = 0; ; attempt++) {
    options.beforeRequest?.();
    let res: Response;
    try {
      res = await fetch(url, { headers: { 'User-Agent': 'namaz-timings-pakistan/1.0' }, signal: AbortSignal.timeout(30_000) });
    } catch (err) {
      if (attempt + 1 >= attempts) throw err;
      await new Promise((r) => setTimeout(r, 3000 * 2 ** attempt));
      continue;
    }
    if (res.ok) {
      const body = (await res.json()) as { code: number; data: { timings: Record<string, string> }[] };
      if (body.code !== 200 || !Array.isArray(body.data)) throw new Error('AlAdhan bad payload');
      return body.data.map(({ timings }) => [
        toMin(timings.Fajr), toMin(timings.Sunrise), toMin(timings.Dhuhr),
        toMin(timings.Asr), toMin(timings.Sunset), toMin(timings.Isha),
      ]);
    }
    const error = new AladhanHttpError(res.status, res.headers.get('Retry-After'));
    void res.body?.cancel().catch(() => {});
    if (attempt + 1 >= attempts || (res.status !== 429 && res.status < 500)) throw error;
    await new Promise((r) => setTimeout(r, 3000 * 2 ** attempt)); // 3s, 6s, 12s, 24s, 48s
  }
}

export async function fetchAladhanMonth(lat: number, lon: number, y: number, m: number, options: FetchOptions = {}): Promise<AladhanMonth> {
  const hanafi = await fetchCalendar(lat, lon, y, m, 1, options);
  const shafi = await fetchCalendar(lat, lon, y, m, 0, options);
  const expected = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (hanafi.length !== expected || shafi.length !== expected) throw new Error('AlAdhan day count mismatch');
  const days = hanafi.map(([fajr, sunrise, dhuhr, asr, sunset, isha], i) => [
    fajr, sunrise, dhuhr, asr, shafi[i][3], sunset, isha,
  ]);
  return { v: 1, days };
}

export function coreFromMonth(month: AladhanMonth, day: number): Core | null {
  const r = month.days[day - 1];
  if (!Array.isArray(r) || r.length !== 7 || !r.every((n) => Number.isInteger(n) && n >= 0 && n < 1440)) return null;
  const [fajr, sunrise, dhuhr, asrHanafi, asrShafi, sunset, isha] = r;
  return { fajr, sunrise, dhuhr, asrHanafi, asrShafi, sunset, isha };
}
