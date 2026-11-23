import { Coordinates } from 'adhan';
import Astronomical from '../../node_modules/adhan/lib/esm/Astronomical.js';
import SolarCoordinates from '../../node_modules/adhan/lib/esm/SolarCoordinates.js';
import { PKT_OFFSET_MIN, type YMD } from './date.ts';

const SUNRISE_ANGLE = -50 / 60;
const KARACHI_FAJR_ANGLE = -18;
const SECONDS_PER_DAY = 86_400;
const MINUTES_PER_DAY = 1_440;
const solarByDay = new Map<number, InstanceType<typeof SolarCoordinates>>();

function solar(julianDay: number) {
  const cached = solarByDay.get(julianDay);
  if (cached) return cached;
  const coordinates = new SolarCoordinates(julianDay);
  if (solarByDay.size >= 2048) solarByDay.clear();
  solarByDay.set(julianDay, coordinates);
  return coordinates;
}

// Use the same whole-second conversion as Adhan's TimeComponents before rounding to minutes.
function seconds(hours: number) {
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  const s = Math.floor((hours - (h + m / 60)) * 60 * 60);
  return h * 3600 + m * 60 + s;
}

const pktMinute = (s: number) => (Math.floor((s + 30) / 60) + PKT_OFFSET_MIN) % MINUTES_PER_DAY;

/** Fajr, sunrise and sunset for the annual city overview. Uses Adhan's Karachi angles
 * and half-night fallback, reusing date-only solar coordinates and tomorrow's sunrise.
 * The regular prayer engine still calculates the complete monthly rows.
 */
export function* annualSolarDays(lat: number, lon: number, from: YMD, length: number) {
  const observer = new Coordinates(lat, lon);
  const start = Astronomical.julianDay(from.y, from.m, from.d);
  const anglesForDay = (day: number) => {
    const previous = solar(day - 1);
    const today = solar(day);
    const next = solar(day + 1);
    const transit = Astronomical.approximateTransit(lon, today.apparentSiderealTime, today.rightAscension);
    const angle = (altitude: number, afterTransit: boolean) => seconds(Astronomical.correctedHourAngle(
      transit, altitude, observer, afterTransit, today.apparentSiderealTime,
      today.rightAscension, previous.rightAscension, next.rightAscension,
      today.declination, previous.declination, next.declination,
    ));
    return {
      sunrise: angle(SUNRISE_ANGLE, false),
      sunset: angle(SUNRISE_ANGLE, true),
      fajr: angle(KARACHI_FAJR_ANGLE, false),
    };
  };

  let current = anglesForDay(start);
  for (let i = 0; i < length; i++) {
    const next = anglesForDay(start + i + 1);
    const halfNight = (SECONDS_PER_DAY + next.sunrise - current.sunset) / 2;
    const safeFajr = current.sunrise - halfNight;
    const fajr = Number.isNaN(current.fajr) ? safeFajr : Math.max(safeFajr, current.fajr);
    yield { fajr: pktMinute(fajr), sunrise: pktMinute(current.sunrise), sunset: pktMinute(current.sunset) };
    current = next;
  }
}
