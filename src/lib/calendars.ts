import { addDays, hijri, type YMD } from './date.ts';
import { PK_SHIFT_DAYS } from './islamic.ts';
import type { RamadanPeriod } from './ramadan.ts';

export const CALENDARS_PATH = '/calendars';
export const RAMADAN_CALENDAR_YEAR = 2027;
export const RAMADAN_CALENDAR_PATH = `/ramadan-calendar-${RAMADAN_CALENDAR_YEAR}`;

const FIRST_YEAR = 2020;
const LAST_YEAR = RAMADAN_CALENDAR_YEAR;
export const CALENDAR_YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => LAST_YEAR - i);
export const calendarYearPath = (year: number) => `${CALENDARS_PATH}/${year}`;

type CalendarDay = { date: YMD; hijriDay: number };
type CalendarMonth = { month: number; year: number; days: CalendarDay[] };
export type CalendarYear = { year: number; months: CalendarMonth[] };

const epochDay = (d: YMD) => Date.UTC(d.y, d.m - 1, d.d) / 86_400_000;
const daysBetween = (from: YMD, to: YMD) => epochDay(to) - epochDay(from);
const monthLength = (days: number) => Math.min(30, Math.max(29, days));

/** Build one Gregorian year grouped by Hijri month using the site's Pakistan estimate. */
export function islamicCalendarYear(year: number, offset: number, ramadan: RamadanPeriod | null): CalendarYear {
  const starts: { date: YMD; month: number; year: number }[] = [];
  // Include the adjacent month starts so the edge months retain their Hijri day numbers.
  const first = addDays({ y: year, m: 1, d: 1 }, -31);
  const end = addDays({ y: year + 1, m: 1, d: 1 }, 31);
  for (let date = first; daysBetween(date, end) >= 0; date = addDays(date, 1)) {
    const h = hijri(date, offset - PK_SHIFT_DAYS);
    if (h.d === 1) starts.push({ date, month: h.m, year: h.y });
  }

  const ramadanYear = ramadan ? hijri(ramadan.start, offset).y : null;
  const anchor = starts.findIndex((start) => start.month === 9 && start.year === ramadanYear);
  if (ramadan && anchor >= 0 && starts[anchor + 1]) {
    starts[anchor].date = ramadan.start;
    starts[anchor + 1].date = ramadan.eid;
    // Adjust neighbouring estimated boundaries only where a month would fall outside 29–30 days.
    for (let i = anchor - 1; i >= 0; i--) {
      const next = starts[i + 1].date;
      const span = daysBetween(starts[i].date, next);
      if (span === monthLength(span)) break;
      starts[i].date = addDays(next, -monthLength(span));
    }
    for (let i = anchor + 2; i < starts.length; i++) {
      const previous = starts[i - 1].date;
      const span = daysBetween(previous, starts[i].date);
      if (span === monthLength(span)) break;
      starts[i].date = addDays(previous, monthLength(span));
    }
  }

  const months: CalendarMonth[] = [];
  for (let i = 0; i + 1 < starts.length; i++) {
    const { date: start, month, year: hijriYear } = starts[i];
    const span = daysBetween(start, starts[i + 1].date);
    const days = Array.from({ length: span }, (_, day) => ({ date: addDays(start, day), hijriDay: day + 1 }))
      .filter((day) => day.date.y === year);
    if (days.length) months.push({ month, year: hijriYear, days });
  }
  return { year, months };
}
