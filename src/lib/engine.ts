// Prayer-time engine. Pure functions only (no D1, no fetch) so it runs the
// same in the Worker and in Node verification scripts.
import { CalculationMethod, Coordinates, Madhab, PrayerTimes, Rounding } from 'adhan';
import type { Conventions } from './config.ts';
import { PKT_OFFSET_MIN, type YMD } from './date.ts';

/** Core astronomical times for one day, in minutes since PKT midnight. */
export type Core = {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asrHanafi: number;
  asrShafi: number;
  sunset: number;
  isha: number;
};

export type Window = { start: number; end: number };

export type Day = Core & {
  source: 'aladhan' | 'calculated';
  maghrib: number;
  sehriEnd: number;
  iftar: number;
  tahajjud: Window;
  ishraq: Window;
  chasht: Window;
  forbidden: { sunrise: Window; zawal: Window; sunset: Window };
};

const toPktMin = (d: Date) => Math.round(d.getTime() / 60_000 + PKT_OFFSET_MIN) % 1440;

function params(madhab: string) {
  // University of Islamic Sciences, Karachi: Fajr 18°, Isha 18°.
  const p = CalculationMethod.Karachi();
  p.madhab = madhab as typeof p.madhab;
  p.methodAdjustments.dhuhr = 0; // adhan's preset adds +1 min; AlAdhan and Pakistani sites don't
  p.rounding = Rounding.Nearest;
  return p;
}
const HANAFI = params(Madhab.Hanafi);
const SHAFI = params(Madhab.Shafi);

/** Local calculation (Tier B, and fallback for Tier A). */
export function calculateCore(lat: number, lon: number, date: YMD): Core {
  const coords = new Coordinates(lat, lon);
  // Noon UTC keeps the calendar date stable whatever the runtime's timezone.
  const when = new Date(Date.UTC(date.y, date.m - 1, date.d, 12));
  const h = new PrayerTimes(coords, when, HANAFI);
  const s = new PrayerTimes(coords, when, SHAFI);
  return {
    fajr: toPktMin(h.fajr),
    sunrise: toPktMin(h.sunrise),
    dhuhr: toPktMin(h.dhuhr),
    asrHanafi: toPktMin(h.asr),
    asrShafi: toPktMin(s.asr),
    sunset: toPktMin(h.sunset),
    isha: toPktMin(h.isha),
  };
}

/**
 * Adds Maghrib, Sehri/Iftar, nafl windows and forbidden windows to a core day.
 * `nextFajr` is tomorrow's Fajr (Tahajjud is the last third of tonight).
 */
export function buildDay(core: Core, nextFajr: number, c: Conventions, source: Day['source']): Day {
  const maghrib = core.sunset + c.maghribOffsetMin;
  // Night = Maghrib -> next Fajr. Tahajjud starts after two-thirds of it has passed.
  const night = nextFajr + 1440 - maghrib;
  const daylight = core.sunset - core.sunrise;
  const ishraqEnd = core.sunrise + Math.floor(daylight / 4);
  const zawalStart = core.dhuhr - c.zawalBeforeDhuhrMin;
  return {
    ...core,
    source,
    maghrib,
    sehriEnd: core.fajr,
    iftar: maghrib,
    tahajjud: { start: (maghrib + Math.floor((night * 2) / 3)) % 1440, end: nextFajr },
    ishraq: { start: core.sunrise + c.ishraqAfterSunriseMin, end: ishraqEnd },
    chasht: { start: ishraqEnd, end: zawalStart },
    forbidden: {
      sunrise: { start: core.sunrise, end: core.sunrise + c.forbiddenAfterSunriseMin },
      zawal: { start: zawalStart, end: core.dhuhr },
      sunset: { start: core.sunset - c.forbiddenBeforeSunsetMin, end: core.sunset },
    },
  };
}
