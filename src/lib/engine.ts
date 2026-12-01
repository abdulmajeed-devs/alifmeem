// Prayer-time engine. Pure functions only (no D1, no fetch) so it runs the
// same in the Worker and in Node verification scripts.
import { CalculationMethod, CalculationParameters, Coordinates, Madhab, PrayerTimes, Rounding } from 'adhan';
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

/**
 * Fiqh Jafria times as Pakistani Jafria timetables publish them:
 * - Iftar/Maghrib when the sun is 4.5° below the horizon (the reddish glow has passed);
 * - Sehri ends 10 minutes before the standard Fajr (precautionary imsak).
 * Calibrated against Express Tribune's Fiqa e Jafri Ramazan table for Karachi
 * (19–21 Feb 2026: Iftar 18:45/18:46/18:47 vs ours 18:45/18:46/18:46; Sehri Fajr − 10/11 min).
 */
export const JAFRIA_SEHRI_BEFORE_FAJR_MIN = 10;
export type Jafria = { maghrib: number };

export type Day = Core & {
  source: 'aladhan' | 'calculated';
  jafria: { sehriEnd: number; iftar: number };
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

const JAFARI = (() => {
  const p = new CalculationParameters('Other', 16, 14, 0, 4.5);
  p.rounding = Rounding.Nearest;
  return p;
})();

/** Jafria Maghrib, always calculated locally (AlAdhan is only fetched for the Hanafi/Shafi'i set). */
export function calculateJafria(lat: number, lon: number, date: YMD): Jafria {
  const t = new PrayerTimes(new Coordinates(lat, lon), new Date(Date.UTC(date.y, date.m - 1, date.d, 12)), JAFARI);
  return { maghrib: toPktMin(t.maghrib) };
}

// Noon UTC keeps the calendar date stable whatever the runtime's timezone.
const noonUTC = (date: YMD) => new Date(Date.UTC(date.y, date.m - 1, date.d, 12));

function hanafiTimes(h: PrayerTimes): Omit<Core, 'asrShafi'> {
  return {
    fajr: toPktMin(h.fajr),
    sunrise: toPktMin(h.sunrise),
    dhuhr: toPktMin(h.dhuhr),
    asrHanafi: toPktMin(h.asr),
    sunset: toPktMin(h.sunset),
    isha: toPktMin(h.isha),
  };
}

export function calculateHanafi(lat: number, lon: number, date: YMD) {
  return hanafiTimes(new PrayerTimes(new Coordinates(lat, lon), noonUTC(date), HANAFI));
}

/** Local calculation (Tier B, and fallback for Tier A). */
export function calculateCore(lat: number, lon: number, date: YMD): Core {
  const coords = new Coordinates(lat, lon);
  const when = noonUTC(date);
  const hanafi = hanafiTimes(new PrayerTimes(coords, when, HANAFI));
  const shafi = new PrayerTimes(coords, when, SHAFI);
  return { ...hanafi, asrShafi: toPktMin(shafi.asr) };
}

/**
 * Adds Maghrib, Sehri/Iftar, nafl windows and forbidden windows to a core day.
 * `nextFajr` is tomorrow's Fajr (Tahajjud is the last third of tonight).
 */
export function buildDay(core: Core, nextFajr: number, c: Conventions, source: Day['source'], jafria: Jafria): Day {
  const maghrib = core.sunset + c.maghribOffsetMin;
  // Night = Maghrib -> next Fajr. Tahajjud starts after two-thirds of it has passed.
  const night = nextFajr + 1440 - maghrib;
  const daylight = core.sunset - core.sunrise;
  const ishraqEnd = core.sunrise + Math.floor(daylight / 4);
  const zawalStart = core.dhuhr - c.zawalBeforeDhuhrMin;
  return {
    ...core,
    source,
    jafria: { sehriEnd: core.fajr - JAFRIA_SEHRI_BEFORE_FAJR_MIN, iftar: jafria.maghrib },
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
