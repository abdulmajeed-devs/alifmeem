// Pakistan has one timezone (PKT, UTC+5) and no daylight saving,
// so all "local" date maths is a fixed +5h shift from UTC.
export const PKT_OFFSET_MIN = 300;

export type YMD = { y: number; m: number; d: number }; // m is 1-12

export function pktToday(now: Date = new Date()): YMD {
  const t = new Date(now.getTime() + PKT_OFFSET_MIN * 60_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

export function addDays(date: YMD, n: number): YMD {
  const t = new Date(Date.UTC(date.y, date.m - 1, date.d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

export function addMonths(date: YMD, n: number): YMD {
  const t = new Date(Date.UTC(date.y, date.m - 1 + n, 1));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: 1 };
}

export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

const pad = (n: number) => String(n).padStart(2, '0');
export const ymKey = (d: { y: number; m: number }) => `${d.y}-${pad(d.m)}`;
export const ymdKey = (d: YMD) => `${d.y}-${pad(d.m)}-${pad(d.d)}`;

export function parseYmd(s: string | undefined): YMD | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  if (!m) return null;
  const date = { y: +m[1], m: +m[2], d: +m[3] };
  if (date.m < 1 || date.m > 12 || date.d < 1 || date.d > daysInMonth(date.y, date.m)) return null;
  if (date.y < 2000 || date.y > 2100) return null;
  return date;
}

export function parseYm(s: string | undefined): { y: number; m: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(s ?? '');
  if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 2000 || +m[1] > 2100) return null;
  return { y: +m[1], m: +m[2] };
}

/** Seconds from `now` until the next PKT midnight (used for cache lifetimes). */
export function secondsUntilPktMidnight(now: Date = new Date()): number {
  const t = now.getTime() + PKT_OFFSET_MIN * 60_000;
  const next = Math.floor(t / 86_400_000 + 1) * 86_400_000;
  return Math.max(0, Math.floor((next - t) / 1000));
}

/** Minutes since PKT midnight -> "HH:MM" (24h). Wraps past midnight. */
export function hhmm(min: number): string {
  const v = ((min % 1440) + 1440) % 1440;
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
}

/** Minutes since PKT midnight -> "5:30 AM". */
export function h12(min: number): string {
  const v = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(v / 60);
  return `${((h + 11) % 12) + 1}:${pad(v % 60)} ${h < 12 ? 'AM' : 'PM'}`;
}

const HIJRI_MONTHS = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah',
  'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah',
];

const hijriFormat = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
  day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC',
});
type HijriDay = { d: number; m: number; y: number; text: string };
const hijriDays = new Map<number, HijriDay>();

/** Umm al-Qura Hijri date; `offsetDays` lets the site follow Pakistan's Ruet-e-Hilal (often -1). */
export function hijri(date: YMD, offsetDays = 0): HijriDay {
  const time = Date.UTC(date.y, date.m - 1, date.d + offsetDays, 12);
  const hit = hijriDays.get(time);
  if (hit) return hit;
  const parts = hijriFormat.formatToParts(time);
  const get = (k: string) => Number(parts.find((p) => p.type === k)?.value.replace(/\D/g, ''));
  const h = { d: get('day'), m: get('month'), y: get('year') };
  const result = { ...h, text: `${h.d} ${HIJRI_MONTHS[h.m - 1]} ${h.y} AH` };
  if (hijriDays.size >= 4096) hijriDays.clear();
  hijriDays.set(time, result);
  return result;
}
