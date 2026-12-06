// Ramadan dates for the countdown and timetables.
// Order of precedence: RAMADAN_START / RAMADAN_EID in .env (set once Pakistan's Central
// Ruet-e-Hilal Committee announces; ignored automatically after that Eid), then
// PAKISTAN_EXPECTED below, then the Umm al-Qura calendar (+ HIJRI_OFFSET_DAYS).
import { addDays, hijri, parseYmd, type YMD } from './date.ts';

export type RamadanPeriod = {
  start: YMD;              // first fast (1 Ramadan)
  eid: YMD;                // Eid al-Fitr (1 Shawwal)
  days: number;            // fasts: 29 or 30
  announced: boolean;      // true once Ruet-e-Hilal has announced (RAMADAN_START set)
  eidAnnounced: boolean;   // Ramadan's start announcement does not confirm Eid
  alternative: YMD | null; // the other possible first fast while not announced
};

type RamadanSettings = { RAMADAN_START?: string; RAMADAN_EID?: string };

/**
 * Pakistan's expected first fast where it is likely to differ from the Umm al-Qura date.
 * Ramadan 1448: new moon Sat 6 Feb 2027 20:56 PKT, crescent about 21 h old at sunset on
 * 7 Feb, so Pakistan most likely starts Tue 9 Feb (calendar: Mon 8 Feb). Keyed by the
 * calendar's first fast.
 */
const PAKISTAN_EXPECTED: Record<string, string> = { '2027-02-08': '2027-02-09' };
const ymd = (d: YMD) => `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;

const key = (d: YMD) => d.y * 10000 + d.m * 100 + d.d;
const diffDays = (a: YMD, b: YMD) => Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);

function calendarPeriods(from: YMD, offset: number): RamadanPeriod[] {
  const out: RamadanPeriod[] = [];
  let start: YMD | null = null;
  for (let i = -40; i < 420 && out.length < 2; i++) {
    const d = addDays(from, i);
    const h = hijri(d, offset);
    if (h.m === 9 && h.d === 1) start = d;
    if (start && h.m === 10 && h.d === 1) {
      out.push({ start, eid: d, days: diffDays(start, d), announced: false, eidAnnounced: false, alternative: null });
      start = null;
    }
  }
  return out;
}

function announcedPeriod(periods: RamadanPeriod[], env: RamadanSettings): RamadanPeriod | null {
  const announcedStart = parseYmd(env.RAMADAN_START);
  if (!announcedStart) return null;
  const cal = periods.find((p) => Math.abs(diffDays(p.start, announcedStart)) <= 3);
  const announcedEid = parseYmd(env.RAMADAN_EID);
  const announcedDays = announcedEid ? diffDays(announcedStart, announcedEid) : 0;
  const eidAnnounced = announcedDays === 29 || announcedDays === 30;
  const eid = eidAnnounced ? announcedEid! : addDays(announcedStart, cal?.days ?? 30);
  return { start: announcedStart, eid, days: diffDays(announcedStart, eid), announced: true, eidAnnounced, alternative: null };
}

function expectedPeriod(cal: RamadanPeriod): RamadanPeriod {
  const expected = parseYmd(PAKISTAN_EXPECTED[ymd(cal.start)]);
  if (!expected) return cal;
  const shift = diffDays(cal.start, expected);
  return { ...cal, start: expected, eid: addDays(cal.eid, shift), alternative: cal.start };
}

/** The current Ramadan if one is running (until Eid day), otherwise the next one. */
export function ramadanPeriod(today: YMD, offset: number, env: RamadanSettings = {}): RamadanPeriod | null {
  const periods = calendarPeriods(today, offset);
  const announced = announcedPeriod(periods, env);
  if (announced && key(announced.eid) > key(today)) return announced;
  // Apply Pakistan's expected shift BEFORE choosing the current period. Otherwise
  // the last Pakistani fast can incorrectly display next year's Ramadan.
  return periods.map(expectedPeriod).find((p) => key(p.eid) > key(today)) ?? null;
}

/** The Ramadan that starts in a given Gregorian year, including after its Eid. */
export function ramadanPeriodForYear(year: number, offset: number, env: RamadanSettings = {}): RamadanPeriod | null {
  const periods = calendarPeriods({ y: year, m: 1, d: 1 }, offset);
  const announced = announcedPeriod(periods, env);
  if (announced?.start.y === year) return announced;
  return periods.map(expectedPeriod).find((p) => p.start.y === year) ?? null;
}

/** Minutes since PKT midnight on a date -> UTC epoch milliseconds. */
export const pktMs = (d: YMD, minutes: number) => Date.UTC(d.y, d.m - 1, d.d) + (minutes - 300) * 60_000;
