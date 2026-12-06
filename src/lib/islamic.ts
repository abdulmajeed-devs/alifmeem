// Islamic calendar helpers: upcoming events, Hijri month tables, date conversion.
// Calendar dates follow Umm al-Qura (+ HIJRI_OFFSET_DAYS). Pakistan's Central Ruet-e-Hilal Committee
// usually sights each new moon a day later (in 2026: Muharram, Rabi' al-Awwal and Dhu al-Hijjah all
// began a day after Umm al-Qura), so event dates are shown a day later, with the Umm al-Qura date
// as the alternative. Once a date is announced, pin it with EVENT_DATES (see .env.example).
import { addDays, hijri, type YMD } from './date.ts';
import type { RamadanPeriod } from './ramadan.ts';

export const HIJRI_MONTHS = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah',
  'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah',
];

export type IslamicEvent = {
  id: string;
  name: string;
  about: string;
  hijri: { d: number; m: number };
  hijriYear: number;
  date: YMD;              // expected date of the Hijri day in Pakistan
  alternative: YMD | null; // the other possible date (Umm al-Qura), unless announced
  announced: boolean;
  night: boolean;         // observed on the night before (evening of date - 1)
  daysUntil: number;
};

type Def = { id: string; name: string; about: string; m: number; d: number; night?: boolean };

/** Days Pakistan's sighting usually trails the Umm al-Qura calendar. */
export const PK_SHIFT_DAYS = 1;

/** Hijri day of every event with a page, including the Ramadan-based ones. */
export const EVENT_HIJRI: Record<string, { m: number; d: number; night: boolean }> = {
  'islamic-new-year': { m: 1, d: 1, night: false }, ashura: { m: 1, d: 10, night: false },
  'eid-milad-un-nabi': { m: 3, d: 12, night: false }, 'shab-e-miraj': { m: 7, d: 27, night: true },
  'shab-e-barat': { m: 8, d: 15, night: true }, 'laylat-al-qadr': { m: 9, d: 27, night: true },
  'eid-ul-fitr': { m: 10, d: 1, night: false }, 'day-of-arafah': { m: 12, d: 9, night: false },
  'eid-ul-adha': { m: 12, d: 10, night: false },
};

/** EVENT_DATES='{"shab-e-barat":"2027-01-24"}' pins announced dates (ignored once more than 3 days off). */
function announcedDates(env: Record<string, string | undefined>): Map<string, YMD> {
  const out = new Map<string, YMD>();
  try {
    const raw = JSON.parse(env.EVENT_DATES || '{}') as Record<string, string>;
    for (const [id, v] of Object.entries(raw)) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
      if (m) out.set(id, { y: +m[1], m: +m[2], d: +m[3] });
    }
  } catch { /* malformed: ignore */ }
  return out;
}

const DEFS: Def[] = [
  { id: 'islamic-new-year', name: 'Islamic New Year', m: 1, d: 1, about: 'First day of Muharram and of the new Hijri year.' },
  { id: 'ashura', name: 'Ashura', m: 1, d: 10, about: "10 Muharram. Many fast on the 9th and 10th; in Pakistan it is a public holiday (9th and 10th Muharram)." },
  { id: 'eid-milad-un-nabi', name: 'Eid Milad-un-Nabi', m: 3, d: 12, about: "12 Rabi' al-Awwal, observed in Pakistan as the birth of the Prophet ﷺ; a public holiday." },
  { id: 'shab-e-miraj', name: "Shab-e-Miraj", m: 7, d: 27, night: true, about: "The night of the Prophet's ﷺ journey, observed on the night before 27 Rajab." },
  { id: 'shab-e-barat', name: 'Shab-e-Barat', m: 8, d: 15, night: true, about: "The night of 15 Sha'ban, observed on the evening of 14 Sha'ban." },
  { id: 'day-of-arafah', name: 'Day of Arafah', m: 12, d: 9, about: '9 Dhu al-Hijjah. Fasting is recommended for those not performing Hajj.' },
  { id: 'eid-ul-adha', name: 'Eid ul-Adha', m: 12, d: 10, about: '10 Dhu al-Hijjah, the festival of sacrifice; public holidays in Pakistan.' },
];

const diffDays = (a: YMD, b: YMD) => Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);

/** Every event in the next ~12 months, soonest first. Ramadan dates use the shared period (announcement-aware). */
export function upcomingEvents(today: YMD, offset: number, ramadan: RamadanPeriod | null,
  env: Record<string, string | undefined> = {}): IslamicEvent[] {
  const out: IslamicEvent[] = [];
  const found = new Set<string>();
  const pinned = announcedDates(env);
  // Start a few days back: the Umm al-Qura day may have passed while Pakistan's is still ahead.
  for (let i = -3; i < 385 && found.size < DEFS.length; i++) {
    const uq = addDays(today, i);
    const h = hijri(uq, offset);
    for (const def of DEFS) {
      if (found.has(def.id) || h.m !== def.m || h.d !== def.d) continue;
      const expected = addDays(uq, PK_SHIFT_DAYS);
      const pin = pinned.get(def.id);
      const usePin = !!pin && Math.abs(diffDays(pin, expected)) <= 3;
      const date = usePin ? pin! : expected;
      if (diffDays(today, date) < 0) continue; // this year's has passed in Pakistan too
      found.add(def.id);
      out.push({ id: def.id, name: def.name, about: def.about, hijri: { d: def.d, m: def.m }, hijriYear: h.y, date,
        alternative: usePin ? null : uq, announced: usePin, night: !!def.night, daysUntil: diffDays(today, date) });
    }
  }
  if (ramadan) {
    const qadr = addDays(ramadan.start, 26); // 27 Ramadan
    const hy = hijri(ramadan.start, offset).y;
    const alt = (d: YMD) => (ramadan.alternative ? addDays(d, -diffDays(ramadan.alternative, ramadan.start)) : null);
    out.push(
      { id: 'ramadan', name: 'Ramadan begins (first fast)', about: ramadan.announced ? 'Announced by the Ruet-e-Hilal Committee.' : `Expected date in Pakistan${ramadan.alternative ? ' (the Umm al-Qura calendar gives a day earlier)' : ''}; confirmed after moon sighting on 29 Sha'ban.`, hijri: { d: 1, m: 9 }, hijriYear: hy, date: ramadan.start, alternative: ramadan.alternative, announced: ramadan.announced, night: false, daysUntil: diffDays(today, ramadan.start) },
      { id: 'laylat-al-qadr', name: 'Laylat al-Qadr (27th night)', about: 'Sought in the odd nights of the last ten days; the 27th is most widely observed in Pakistan.', hijri: { d: 27, m: 9 }, hijriYear: hy, date: qadr, alternative: alt(qadr), announced: ramadan.announced, night: true, daysUntil: diffDays(today, qadr) },
      { id: 'eid-ul-fitr', name: 'Eid ul-Fitr', about: '1 Shawwal, the end of Ramadan; public holidays in Pakistan.', hijri: { d: 1, m: 10 }, hijriYear: hy, date: ramadan.eid, alternative: ramadan.eidAnnounced ? null : alt(ramadan.eid), announced: ramadan.eidAnnounced, night: false, daysUntil: diffDays(today, ramadan.eid) },
    );
  }
  return out.filter((e) => e.daysUntil >= 0).sort((a, b) => a.daysUntil - b.daysUntil);
}

/** Expected Pakistan dates of one event for `count` Hijri years starting at `fromYear`. */
export function eventDatesByYear(id: string, fromYear: number, count: number, offset: number): { hijriYear: number; date: YMD; alternative: YMD }[] {
  const def = EVENT_HIJRI[id];
  if (!def) return [];
  const rows: { hijriYear: number; date: YMD; alternative: YMD }[] = [];
  for (let y = fromYear; y < fromYear + count; y++) {
    const uq = hijriToGregorian(y, def.m, def.d, offset);
    if (uq) rows.push({ hijriYear: y, date: addDays(uq, PK_SHIFT_DAYS), alternative: uq });
  }
  return rows;
}

/** All days of the Hijri month that contains `date`. */
export function hijriMonthDays(date: YMD, offset: number): { date: YMD; h: ReturnType<typeof hijri> }[] {
  let start = date;
  for (let i = 0; i < 31 && hijri(start, offset).d !== 1; i++) start = addDays(start, -1);
  const rows: { date: YMD; h: ReturnType<typeof hijri> }[] = [];
  const m = hijri(start, offset).m;
  for (let d = start, i = 0; i < 31; i++, d = addDays(d, 1)) {
    const h = hijri(d, offset);
    if (h.m !== m) break;
    rows.push({ date: d, h });
  }
  return rows;
}

/** Hijri (y, m, d) -> Gregorian, by estimating then checking nearby days. */
export function hijriToGregorian(y: number, m: number, d: number, offset: number): YMD | null {
  if (y < 1300 || y > 1600 || m < 1 || m > 12 || d < 1 || d > 30) return null;
  const days = Math.round((y - 1) * 354.36707 + (m - 1) * 29.530588 + (d - 1));
  const est = new Date(Date.UTC(622, 6, 16) + days * 86_400_000);
  const base = { y: est.getUTCFullYear(), m: est.getUTCMonth() + 1, d: est.getUTCDate() };
  for (let i = -4; i <= 4; i++) {
    const g = addDays(base, i);
    const h = hijri(g, offset);
    if (h.y === y && h.m === m && h.d === d) return g;
  }
  return null;
}
