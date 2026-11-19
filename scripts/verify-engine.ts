// Checks the local engine against AlAdhan (core times) and the reference
// nafl formulas reproduced from salaah-times.com. Run: npm run verify
import { fetchAladhanMonth, coreFromMonth } from '../src/lib/aladhan.ts';
import { DEFAULT_CONVENTIONS } from '../src/lib/config.ts';
import { hhmm, pktToday } from '../src/lib/date.ts';
import { buildDay, calculateCore, calculateJafria, type Core } from '../src/lib/engine.ts';

const cities: Record<string, [number, number]> = {
  Karachi: [24.8608, 67.0104], Lahore: [31.558, 74.3507], Islamabad: [33.7215, 73.0433],
  Quetta: [30.1841, 67.0014], Peshawar: [34.008, 71.5785], Skardu: [35.2971, 75.6333], Gwadar: [25.1216, 62.3254],
};
const keys: (keyof Core)[] = ['fajr', 'sunrise', 'dhuhr', 'asrHanafi', 'asrShafi', 'sunset', 'isha'];
const today = pktToday();
let worst = 0;
for (const [name, [lat, lon]] of Object.entries(cities)) {
  const month = await fetchAladhanMonth(lat, lon, today.y, today.m);
  const diffs: Record<string, number> = {};
  for (let d = 1; d <= month.days.length; d++) {
    const api = coreFromMonth(month, d)!;
    const loc = calculateCore(lat, lon, { y: today.y, m: today.m, d });
    for (const k of keys) diffs[k] = Math.max(diffs[k] ?? 0, Math.abs(loc[k] - api[k]));
  }
  worst = Math.max(worst, ...Object.values(diffs));
  console.log(name.padEnd(10), 'max |local − AlAdhan| (min) this month:', JSON.stringify(diffs));
}

// Nafl formula check vs salaah-times.com Karachi, 17 Nov 2026 (Fajr 05:30, Sunrise 06:49,
// Dhuhr 12:17, Maghrib 17:44): Tahajjud 01:34, Ishraq 07:09–09:32, Chasht from 09:32.
const ref = calculateCore(24.8608, 67.0104, { y: 2026, m: 11, d: 17 });
// salaah-times ends the night at *today's* Fajr; the site uses tomorrow's Fajr (correct for
// tonight, ≤1 min later). Pass today's Fajr here to check the formula itself.
const day = buildDay({ ...ref, sunrise: 409, sunset: 1064, fajr: 330, dhuhr: 737 }, 330, DEFAULT_CONVENTIONS, 'calculated', calculateJafria(24.8608, 67.0104, { y: 2026, m: 11, d: 17 }));
const got = { tahajjud: hhmm(day.tahajjud.start), ishraq: `${hhmm(day.ishraq.start)}-${hhmm(day.ishraq.end)}`, chasht: hhmm(day.chasht.start) };
const want = { tahajjud: '01:34', ishraq: '07:09-09:32', chasht: '09:32' };
console.log('Nafl formulas  got:', JSON.stringify(got), ' expected:', JSON.stringify(want));
const naflOk = JSON.stringify(got) === JSON.stringify(want);
console.log(worst <= 2 && naflOk ? 'PASS' : 'CHECK', `(worst core diff ${worst} min, nafl ${naflOk ? 'match' : 'mismatch'})`);
