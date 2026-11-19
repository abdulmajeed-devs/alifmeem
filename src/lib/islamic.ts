// Islamic calendar helpers: upcoming events, Hijri month tables, date conversion.
// Dates follow the Umm al-Qura calendar (+ HIJRI_OFFSET_DAYS). Pakistan's actual dates are
// set by the Ruet-e-Hilal Committee after moon sighting and can differ by a day.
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
  date: YMD;            // the Hijri day itself
  night: boolean;       // observed on the night before (evening of date - 1)
  daysUntil: number;
};

type Def = { id: string; name: string; about: string; m: number; d: number; night?: boolean };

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
export function upcomingEvents(today: YMD, offset: number, ramadan: RamadanPeriod | null): IslamicEvent[] {
  const out: IslamicEvent[] = [];
  const found = new Set<string>();
  for (let i = 0; i < 380 && found.size < DEFS.length; i++) {
    const d = addDays(today, i);
    const h = hijri(d, offset);
    for (const def of DEFS) {
      if (found.has(def.id) || h.m !== def.m || h.d !== def.d) continue;
      found.add(def.id);
      out.push({ id: def.id, name: def.name, about: def.about, hijri: { d: def.d, m: def.m }, date: d, night: !!def.night, daysUntil: diffDays(today, d) });
    }
  }
  if (ramadan) {
    const qadr = addDays(ramadan.start, 26); // 27 Ramadan
    out.push(
      { id: 'ramadan', name: 'Ramadan begins (first fast)', about: ramadan.announced ? 'Announced by the Ruet-e-Hilal Committee.' : `Expected date in Pakistan${ramadan.alternative ? ' (the Umm al-Qura calendar gives a day earlier)' : ''}; confirmed after moon sighting on 29 Sha'ban.`, hijri: { d: 1, m: 9 }, date: ramadan.start, night: false, daysUntil: diffDays(today, ramadan.start) },
      { id: 'laylat-al-qadr', name: 'Laylat al-Qadr (27th night)', about: 'Sought in the odd nights of the last ten days; the 27th is most widely observed in Pakistan.', hijri: { d: 27, m: 9 }, date: qadr, night: true, daysUntil: diffDays(today, qadr) },
      { id: 'eid-ul-fitr', name: 'Eid ul-Fitr', about: '1 Shawwal, the end of Ramadan; public holidays in Pakistan.', hijri: { d: 1, m: 10 }, date: ramadan.eid, night: false, daysUntil: diffDays(today, ramadan.eid) },
    );
  }
  return out.filter((e) => e.daysUntil >= 0).sort((a, b) => a.daysUntil - b.daysUntil);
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
