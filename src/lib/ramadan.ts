// Ramadan dates for the countdown.
// Default: Umm al-Qura calendar (+ HIJRI_OFFSET_DAYS). For Ramadan 1448 that gives
// 1 Ramadan = Mon 8 Feb 2027 (new moon Sat 6 Feb 2027 20:56 PKT; the crescent is ~21 h
// old at sunset on 7 Feb, so Pakistan may start on 8 or 9 Feb). Once the Central
// Ruet-e-Hilal Committee announces, set RAMADAN_START (first fast) and optionally
// RAMADAN_EID in .env — the override is ignored automatically after that Eid.
import { addDays, hijri, parseYmd, type YMD } from './date.ts';

export type RamadanPeriod = {
  start: YMD;      // first fast (1 Ramadan)
  eid: YMD;        // Eid al-Fitr (1 Shawwal)
  days: number;    // fasts: 29 or 30
  announced: boolean;
};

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
      out.push({ start, eid: d, days: diffDays(start, d), announced: false });
      start = null;
    }
  }
  return out;
}

/** The current Ramadan if one is running (until Eid day), otherwise the next one. */
export function ramadanPeriod(today: YMD, offset: number, env: { RAMADAN_START?: string; RAMADAN_EID?: string } = {}): RamadanPeriod | null {
  const periods = calendarPeriods(today, offset);
  const announcedStart = parseYmd(env.RAMADAN_START);
  if (announcedStart) {
    const cal = periods.find((p) => Math.abs(diffDays(p.start, announcedStart)) <= 3);
    const eid = parseYmd(env.RAMADAN_EID) ?? (cal ? addDays(announcedStart, cal.days) : addDays(announcedStart, 30));
    if (key(eid) > key(today)) return { start: announcedStart, eid, days: diffDays(announcedStart, eid), announced: true };
  }
  return periods.find((p) => key(p.eid) > key(today)) ?? null;
}

/** Minutes since PKT midnight on a date -> UTC epoch milliseconds. */
export const pktMs = (d: YMD, minutes: number) => Date.UTC(d.y, d.m - 1, d.d) + (minutes - 300) * 60_000;
